#!/usr/bin/env python3
"""
NaturAide Dedicated Molecular Docking Worker Service.

Runs as a standalone Railway service separate from the Next.js web application:
  1. Polls the shared MySQL docking queue (docking_runs, docking_ligand_preps,
     docking_targets) using row-level locking (FOR UPDATE SKIP LOCKED) so
     multiple worker replicas never process the same job.
  2. Executes RDKit/Meeko ligand preparation, Gemmi/Open Babel receptor
     preparation, and AutoDock Vina docking on Linux using portable artifact
     paths rooted at DOCKING_ARTIFACT_DIR (e.g. /data/docking-artifacts).
  3. Exposes a minimal, secret-authenticated HTTP API for health checks,
     engine capability detection, RDKit property calculation, immediate queue
     wakeups, and secure artifact retrieval by the Next.js application.
"""

from __future__ import annotations

import concurrent.futures
import hmac
import json
import logging
import math
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    import pymysql
    import pymysql.cursors
except ImportError:  # pragma: no cover - surfaced clearly at runtime
    pymysql = None  # type: ignore[assignment]


logging.basicConfig(
    level=os.environ.get("DOCKING_LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("naturaide.docking.worker")

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent.parent
WORKER_CLI = SCRIPT_DIR / "worker.py"

SITE_METHOD = "Co-crystallized ligand coordinates from RCSB PDB with 8 A padding on each side (minimum 20 A box)."
ALLOWED_ARTIFACT_EXTENSIONS = {".pdb", ".pdbqt", ".log"}
VINA_TABLE_RE = re.compile(r"^\s*(\d+)\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*$")
VINA_REMARK_RE = re.compile(r"REMARK VINA RESULT:\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)")


def get_worker_id() -> str:
    custom = os.environ.get("DOCKING_WORKER_ID", "").strip()
    if custom:
        return custom[:120]
    return f"{socket.gethostname()}-{os.getpid()}"[:120]


def get_artifact_dir() -> Path:
    configured = os.environ.get("DOCKING_ARTIFACT_DIR", "").strip()
    if configured:
        return Path(configured).resolve()
    if os.name != "nt" and Path("/data").exists():
        return Path("/data/docking-artifacts").resolve()
    return (PROJECT_ROOT / ".docking-artifacts").resolve()


def get_python_bin() -> str:
    configured = os.environ.get("DOCKING_PYTHON", "").strip()
    if configured and Path(configured).exists():
        return configured
    return sys.executable


def get_vina_bin() -> str:
    configured = os.environ.get("VINA_BIN", "").strip()
    if configured:
        return configured
    candidates = [
        shutil.which("vina"),
        "/usr/bin/vina",
        "/usr/local/bin/vina",
        str(PROJECT_ROOT / "tools" / "vina" / ("vina.exe" if os.name == "nt" else "vina")),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return "vina"


def get_timeout_seconds() -> int:
    try:
        val = int(os.environ.get("DOCKING_TIMEOUT_SECONDS", "900"))
        return max(60, min(val, 3600))
    except ValueError:
        return 900


def get_max_concurrency() -> int:
    raw = os.environ.get("MAX_CONCURRENT_DOCKING_JOBS", "").strip()
    if raw:
        try:
            parsed = int(raw)
            if parsed > 0:
                return min(4, parsed)
        except ValueError:
            pass
    cpus = os.cpu_count() or 2
    return max(1, min(2, cpus // 2 or 1))


def get_vina_cpu_count() -> int:
    cpus = os.cpu_count() or 2
    max_jobs = get_max_concurrency()
    return max(1, cpus // max_jobs)


def clip(value: Optional[str], limit: int = 32000) -> Optional[str]:
    if value is None:
        return None
    if len(value) <= limit:
        return value
    return value[:limit] + "\n...[truncated]"


def to_portable_path(file_path: Path | str) -> str:
    """Convert an artifact path under DOCKING_ARTIFACT_DIR into a portable POSIX relative path."""
    artifact_root = get_artifact_dir()
    resolved = Path(file_path).resolve()
    try:
        rel = resolved.relative_to(artifact_root)
        return rel.as_posix()
    except ValueError:
        return str(file_path).replace("\\", "/")


def resolve_artifact_path(stored_path: Optional[str]) -> Optional[Path]:
    """
    Resolve a stored artifact path (portable relative path or legacy absolute path)
    safely within DOCKING_ARTIFACT_DIR. Returns None on traversal or invalid input.
    """
    if not stored_path:
        return None
    raw = stored_path.strip().replace("\\", "/")
    if not raw or "\x00" in raw:
        return None

    artifact_root = get_artifact_dir()
    candidate = Path(raw)
    if candidate.is_absolute():
        resolved = candidate.resolve()
        try:
            resolved.relative_to(artifact_root)
            return resolved
        except ValueError:
            # Support legacy absolute paths that share the project-X/... suffix
            match = re.search(r"(project-\d+/.*)$", raw)
            if match:
                rel_candidate = (artifact_root / match.group(1)).resolve()
                try:
                    rel_candidate.relative_to(artifact_root)
                    return rel_candidate
                except ValueError:
                    return None
            return None

    # Reject explicit traversal segments
    parts = [p for p in raw.split("/") if p]
    if any(p in (".", "..") for p in parts):
        return None
    resolved = (artifact_root / Path(*parts)).resolve()
    try:
        resolved.relative_to(artifact_root)
        return resolved
    except ValueError:
        return None


def parse_db_config() -> Dict[str, Any]:
    """Read MySQL connection config from Railway or standard DB_* env vars."""
    url = os.environ.get("MYSQL_URL") or os.environ.get("DATABASE_URL")
    host = os.environ.get("DB_HOST") or os.environ.get("MYSQLHOST") or "127.0.0.1"
    port = int(os.environ.get("DB_PORT") or os.environ.get("MYSQLPORT") or "3306")
    user = os.environ.get("DB_USER") or os.environ.get("MYSQLUSER") or "root"
    password = os.environ.get("DB_PASSWORD")
    if password is None:
        password = os.environ.get("MYSQLPASSWORD") or ""
    database = os.environ.get("DB_NAME") or os.environ.get("MYSQLDATABASE") or "natureaide_db"

    if url and not os.environ.get("DB_HOST"):
        parsed = urllib.parse.urlparse(url)
        if parsed.hostname:
            host = parsed.hostname
        if parsed.port:
            port = parsed.port
        if parsed.username:
            user = urllib.parse.unquote(parsed.username)
        if parsed.password:
            password = urllib.parse.unquote(parsed.password)
        if parsed.path and parsed.path.strip("/"):
            database = parsed.path.strip("/")

    return {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "database": database,
        "charset": "utf8mb4",
        "autocommit": True,
        "connect_timeout": 10,
        "read_timeout": 30,
        "write_timeout": 30,
        "cursorclass": pymysql.cursors.DictCursor if pymysql else None,
    }


def open_db_connection(autocommit: bool = True):
    if pymysql is None:
        raise RuntimeError("PyMySQL is not installed in the docking worker environment.")
    cfg = parse_db_config()
    cfg["autocommit"] = autocommit
    return pymysql.connect(**cfg)


def run_worker_cli(args: List[str], timeout: int = 300) -> Dict[str, Any]:
    """Execute services/docking/worker.py in an isolated subprocess."""
    proc = subprocess.run(
        [get_python_bin(), str(WORKER_CLI), *args],
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    output = (proc.stdout or "").strip()
    if output:
        last_line = output.splitlines()[-1]
        try:
            return json.loads(last_line)
        except json.JSONDecodeError:
            pass
    err_text = (proc.stderr or proc.stdout or f"worker exited with code {proc.returncode}").strip()
    return {"ok": False, "error": err_text[:1000]}


def detect_engine() -> Dict[str, Any]:
    """Inspect AutoDock Vina and Python scientific dependencies."""
    vina_bin = get_vina_bin()
    python_bin = get_python_bin()
    artifact_dir = str(get_artifact_dir())
    tools: Dict[str, Optional[str]] = {
        "rdkit": None,
        "meeko": None,
        "gemmi": None,
        "openbabel": None,
        "obabel": None,
    }
    vina_version: Optional[str] = None
    vina_ok = False
    vina_error: Optional[str] = None

    try:
        proc = subprocess.run([vina_bin, "--version"], capture_output=True, text=True, timeout=15)
        out = f"{proc.stdout or ''} {proc.stderr or ''}".strip()
        if proc.returncode == 0 and out:
            vina_ok = True
            first_line = out.splitlines()[0].strip()
            match = re.search(r"AutoDock Vina\s+v?([0-9][0-9.]*)", first_line, re.IGNORECASE)
            vina_version = f"AutoDock Vina v{match.group(1)}" if match else first_line
        else:
            vina_error = out or f"AutoDock Vina exited with status {proc.returncode}."
    except Exception as exc:  # noqa: BLE001
        vina_error = str(exc)

    try:
        tool_resp = run_worker_cli(["tools"], timeout=30)
        if tool_resp.get("ok"):
            tools["rdkit"] = tool_resp.get("rdkit")
            tools["meeko"] = tool_resp.get("meeko")
            tools["gemmi"] = tool_resp.get("gemmi")
            tools["openbabel"] = tool_resp.get("openbabel")
            tools["obabel"] = tool_resp.get("obabel")
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed to inspect Python tools: %s", exc)

    prep_ready = bool(tools["rdkit"] and tools["meeko"] and tools["gemmi"] and (tools["obabel"] or tools["openbabel"]))
    missing = [k for k in ("rdkit", "meeko", "gemmi", "obabel") if not tools.get(k)]
    available = vina_ok and prep_ready
    error = None
    if not vina_ok:
        error = f"AutoDock Vina unavailable on docking worker: {vina_error or 'not found'}"
    elif not prep_ready:
        error = f"Preparation tools missing on docking worker: {', '.join(missing)}."

    return {
        "available": available,
        "vinaBin": vina_bin,
        "vinaVersion": vina_version,
        "pythonBin": python_bin,
        "tools": tools,
        "artifactDir": artifact_dir,
        "error": error,
        "checkedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "mode": "remote_worker",
    }


def inspect_pdbqt(file_path: Path, kind: str) -> Dict[str, Any]:
    if not file_path.exists():
        return {"ok": False, "atoms": 0, "error": f"Prepared {kind} file is missing."}
    text = file_path.read_text(encoding="utf-8", errors="ignore")
    lines = text.splitlines()
    atoms = sum(1 for ln in lines if ln.startswith(("ATOM", "HETATM")))
    if atoms == 0:
        return {"ok": False, "atoms": 0, "error": f"Prepared {kind} file has no atom coordinates."}
    if kind == "ligand":
        if not any(ln.startswith("ROOT") for ln in lines) or not any(ln.startswith("ENDROOT") for ln in lines):
            return {"ok": False, "atoms": atoms, "error": "Prepared ligand PDBQT is missing Vina torsion tree."}
        has_dummy = False
        for idx, ln in enumerate(lines):
            if ln.startswith("BRANCH"):
                next_line = lines[idx + 1] if idx + 1 < len(lines) else ""
                after_line = lines[idx + 2] if idx + 2 < len(lines) else ""
                if (
                    next_line.startswith(("ATOM", "HETATM"))
                    and re.search(r"\bHD\s*$", next_line)
                    and after_line.startswith("ENDBRANCH")
                ):
                    has_dummy = True
                    break
        return {"ok": True, "atoms": atoms, "hasDummyHydroxylBranches": has_dummy}
    return {"ok": True, "atoms": atoms}


def parse_vina_poses(stdout: str, output_pdbqt: Path) -> List[Dict[str, Any]]:
    poses: List[Dict[str, Any]] = []
    for line in stdout.splitlines():
        match = VINA_TABLE_RE.match(line)
        if match:
            poses.append(
                {
                    "mode": int(match.group(1)),
                    "affinity": float(match.group(2)),
                    "rmsdLower": float(match.group(3)),
                    "rmsdUpper": float(match.group(4)),
                }
            )
    if not poses and output_pdbqt.exists():
        text = output_pdbqt.read_text(encoding="utf-8", errors="ignore")
        for idx, match in enumerate(VINA_REMARK_RE.finditer(text), start=1):
            poses.append(
                {
                    "mode": idx,
                    "affinity": float(match.group(1)),
                    "rmsdLower": float(match.group(2)),
                    "rmsdUpper": float(match.group(3)),
                }
            )
    return poses


def fetch_pubchem_structure(cid: str) -> Optional[Dict[str, Any]]:
    clean_cid = re.sub(r"\D", "", cid or "")
    if not clean_cid:
        return None
    url = (
        f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{clean_cid}"
        "/property/IsomericSMILES,CanonicalSMILES,ConnectivitySMILES,MolecularFormula/JSON"
    )
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "NaturAide-DockingWorker/1.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        prop = (data.get("PropertyTable", {}).get("Properties") or [None])[0]
        if not prop:
            return None
        smiles = prop.get("IsomericSMILES") or prop.get("CanonicalSMILES") or prop.get("ConnectivitySMILES") or ""
        if not smiles:
            return None
        return {
            "smiles": str(smiles).strip(),
            "formula": prop.get("MolecularFormula"),
            "isomeric": bool(prop.get("IsomericSMILES")),
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("PubChem lookup failed for CID %s: %s", clean_cid, exc)
        return None


def download_and_prep_receptor(pdb_id: str, relative_prefix: str) -> Dict[str, Any]:
    clean_pdb = re.sub(r"[^A-Za-z0-9]", "", pdb_id or "").upper()
    if len(clean_pdb) != 4:
        return {"ok": False, "error": f"Invalid PDB ID: {pdb_id}"}

    prefix_path = resolve_artifact_path(relative_prefix)
    if prefix_path is None:
        return {"ok": False, "error": "Invalid receptor artifact prefix."}
    prefix_path.parent.mkdir(parents=True, exist_ok=True)

    raw_pdb = Path(f"{prefix_path}_raw.pdb")
    rcsb_url = f"https://files.rcsb.org/download/{clean_pdb}.pdb"
    try:
        req = urllib.request.Request(rcsb_url, headers={"User-Agent": "NaturAide-DockingWorker/1.0"})
        with urllib.request.urlopen(req, timeout=45) as resp:
            content = resp.read().decode("utf-8", errors="ignore")
        if "ATOM  " not in content:
            return {"ok": False, "error": f"RCSB returned no atomic coordinates for PDB {clean_pdb}."}
        raw_pdb.write_text(content, encoding="utf-8")
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"Could not download PDB {clean_pdb} from RCSB: {exc}"}

    sites_resp = run_worker_cli(["sites", "--pdb", str(raw_pdb)], timeout=120)
    prep_resp = run_worker_cli(["prep-receptor", "--pdb", str(raw_pdb), "--out", str(prefix_path)], timeout=300)
    if not prep_resp.get("ok"):
        return {"ok": False, "error": prep_resp.get("error") or "Receptor preparation failed."}

    return {
        "ok": True,
        "pdbqt": to_portable_path(prep_resp["pdbqt"]),
        "cleanPdb": to_portable_path(prep_resp["cleanPdb"]),
        "rawPdb": to_portable_path(raw_pdb),
        "chain": prep_resp.get("chain"),
        "residues": prep_resp.get("residues"),
        "atoms": prep_resp.get("atoms"),
        "title": prep_resp.get("title"),
        "method": prep_resp.get("method"),
        "sites": sites_resp.get("candidates", []) if sites_resp.get("ok") else [],
    }


def prep_ligand_artifact(smiles: str, relative_prefix: str) -> Dict[str, Any]:
    prefix_path = resolve_artifact_path(relative_prefix)
    if prefix_path is None:
        return {"ok": False, "error": "Invalid ligand artifact prefix."}
    prefix_path.parent.mkdir(parents=True, exist_ok=True)
    resp = run_worker_cli(["prep-ligand", "--smiles", smiles.strip(), "--out", str(prefix_path)], timeout=180)
    if not resp.get("ok"):
        return {"ok": False, "error": resp.get("error") or "Ligand preparation failed."}
    resp["pdbqt"] = to_portable_path(resp["pdbqt"])
    return resp


def safe_json(value: Any, fallback: Any) -> Any:
    if value is None:
        return fallback
    if isinstance(value, (dict, list)):
        return value
    try:
        return json.loads(str(value))
    except Exception:  # noqa: BLE001
        return fallback


def read_grid(raw: Any) -> Optional[Dict[str, Any]]:
    data = safe_json(raw, None)
    if not isinstance(data, dict):
        return None
    center = data.get("center")
    size = data.get("size")
    if isinstance(center, list) and len(center) == 3 and isinstance(size, list) and len(size) == 3:
        if all(isinstance(v, (int, float)) and math.isfinite(v) for v in center + size):
            return {
                "center": [float(v) for v in center],
                "size": [float(v) for v in size],
                "source": data.get("source") or "Configured binding site",
                "ligandLabel": data.get("ligandLabel"),
                "method": data.get("method") or SITE_METHOD,
            }
    return None


def read_settings(raw: Any) -> Dict[str, Any]:
    data = safe_json(raw, {})
    if not isinstance(data, dict):
        data = {}
    return {
        "exhaustiveness": int(data.get("exhaustiveness") or 8),
        "numModes": int(data.get("numModes") or 9),
        "seed": int(data.get("seed") if data.get("seed") is not None else 42),
        "energyRange": float(data.get("energyRange") or 3),
    }


def validate_search_box(grid: Dict[str, Any], settings: Dict[str, Any]) -> Optional[str]:
    if not all(5 <= float(s) <= 80 for s in grid["size"]):
        return "Grid box dimensions must be between 5 A and 80 A on each axis."
    if not (1 <= settings["exhaustiveness"] <= 64):
        return "Exhaustiveness must be between 1 and 64."
    if not (1 <= settings["numModes"] <= 20):
        return "Number of modes must be between 1 and 20."
    if not (1 <= settings["energyRange"] <= 10):
        return "Energy range must be between 1 and 10 kcal/mol."
    return None


class DockingQueueWorker:
    """Background MySQL queue poller and executor with atomic row locking."""

    def __init__(self) -> None:
        self.worker_id = get_worker_id()
        self.max_concurrency = get_max_concurrency()
        self.poll_interval = max(1.0, float(os.environ.get("DOCKING_POLL_INTERVAL_SECONDS", "2.5")))
        self.wake_event = threading.Event()
        self.stop_event = threading.Event()
        self.lock = threading.Lock()
        self.active_runs: set[int] = set()
        self.active_ligands: set[Tuple[int, int]] = set()
        self.active_targets: set[int] = set()
        self.executor = concurrent.futures.ThreadPoolExecutor(
            max_workers=self.max_concurrency + 2,
            thread_name_prefix="dock-worker",
        )
        self.thread = threading.Thread(target=self._loop, name="dock-poller", daemon=True)
        self.last_db_ok: bool = False
        self.last_db_error: Optional[str] = None
        self._schema_checked = False
        self._last_stale_check = 0.0

    def start(self) -> None:
        get_artifact_dir().mkdir(parents=True, exist_ok=True)
        self._ensure_worker_columns()
        self.thread.start()
        logger.info(
            "DockingQueueWorker started (worker_id=%s, max_concurrency=%d, artifact_dir=%s)",
            self.worker_id,
            self.max_concurrency,
            get_artifact_dir(),
        )

    def stop(self) -> None:
        self.stop_event.set()
        self.wake_event.set()
        self.executor.shutdown(wait=False, cancel_futures=False)

    def wake(self) -> None:
        self.wake_event.set()

    def status_snapshot(self) -> Dict[str, Any]:
        with self.lock:
            return {
                "workerId": self.worker_id,
                "maxConcurrency": self.max_concurrency,
                "activeRuns": sorted(self.active_runs),
                "activeLigandPreps": len(self.active_ligands),
                "activeTargetPreps": len(self.active_targets),
                "dbConnected": self.last_db_ok,
            }

    def _ensure_worker_columns(self) -> None:
        """Idempotently ensure required docking_runs columns and dataSource enum exist."""
        if self._schema_checked:
            return
        try:
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
                        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'docking_runs'
                        """
                    )
                    if not cur.fetchone():
                        return
                    required_cols = [
                        ("compoundId", "INT NULL"),
                        ("targetId", "INT NULL"),
                        ("resultProvenance", "VARCHAR(64) NULL"),
                        ("units", "VARCHAR(32) NULL"),
                        ("dockingRank", "INT NULL"),
                        ("supportingFileUrl", "VARCHAR(500) NULL"),
                        ("referenceResult", "TINYINT(1) NULL DEFAULT 0"),
                        ("jobStatus", "VARCHAR(32) NULL"),
                        ("vinaVersion", "VARCHAR(120) NULL"),
                        ("posesJson", "MEDIUMTEXT NULL"),
                        ("vinaLog", "MEDIUMTEXT NULL"),
                        ("stdoutText", "MEDIUMTEXT NULL"),
                        ("stderrText", "MEDIUMTEXT NULL"),
                        ("exitCode", "INT NULL"),
                        ("configJson", "MEDIUMTEXT NULL"),
                        ("ligandPrepJson", "TEXT NULL"),
                        ("receptorPrepJson", "TEXT NULL"),
                        ("outputPdbqtPath", "VARCHAR(500) NULL"),
                        ("logPath", "VARCHAR(500) NULL"),
                        ("startedAt", "DATETIME(3) NULL"),
                        ("completedAt", "DATETIME(3) NULL"),
                        ("errorMessage", "TEXT NULL"),
                        ("poseCount", "INT NULL"),
                        ("literatureJson", "MEDIUMTEXT NULL"),
                        ("workerId", "VARCHAR(120) NULL"),
                        ("lockedAt", "DATETIME(3) NULL"),
                    ]
                    for col_name, col_def in required_cols:
                        cur.execute(
                            """
                            SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
                            WHERE TABLE_SCHEMA = DATABASE()
                              AND TABLE_NAME = 'docking_runs'
                              AND COLUMN_NAME = %s
                            """,
                            (col_name,),
                        )
                        if not cur.fetchone():
                            cur.execute(f"ALTER TABLE docking_runs ADD COLUMN `{col_name}` {col_def}")
                    cur.execute(
                        """
                        SELECT COLUMN_TYPE AS t FROM INFORMATION_SCHEMA.COLUMNS
                        WHERE TABLE_SCHEMA = DATABASE()
                          AND TABLE_NAME = 'docking_runs'
                          AND COLUMN_NAME = 'dataSource'
                        """
                    )
                    enum_row = cur.fetchone()
                    enum_type = str((enum_row or {}).get("t") or "")
                    if enum_type and "'VINA'" not in enum_type:
                        cur.execute(
                            """
                            ALTER TABLE docking_runs MODIFY COLUMN dataSource
                            ENUM('MANUAL_ENTRY','UPLOADED_RESULT','NOT_YET_RUN','VINA')
                            NOT NULL DEFAULT 'NOT_YET_RUN'
                            """
                        )
                self._schema_checked = True
                self.last_db_ok = True
                self.last_db_error = None
            finally:
                conn.close()
        except Exception as exc:  # noqa: BLE001
            self.last_db_ok = False
            self.last_db_error = str(exc)
            logger.warning("Worker schema check deferred: %s", exc)

    def _loop(self) -> None:
        while not self.stop_event.is_set():
            try:
                if not self._schema_checked:
                    self._ensure_worker_columns()
                self._poll_once()
                self.last_db_ok = True
                self.last_db_error = None
            except Exception as exc:  # noqa: BLE001
                self.last_db_ok = False
                self.last_db_error = str(exc)
                logger.error("Queue poll error: %s", exc)
            self.wake_event.wait(timeout=self.poll_interval)
            self.wake_event.clear()

    def _poll_once(self) -> None:
        now = time.time()
        if now - self._last_stale_check > 30:
            self._recover_stale_runs()
            self._last_stale_check = now

        # 1. Pick up pending ligand preparations
        self._dispatch_pending_ligands()

        # 2. Pick up pending receptor preparations
        self._dispatch_pending_targets()

        # 3. Claim queued docking runs up to max_concurrency
        while not self.stop_event.is_set():
            with self.lock:
                slots_free = self.max_concurrency - len(self.active_runs)
            if slots_free <= 0:
                break
            claimed_id = self._claim_next_run()
            if claimed_id is None:
                break
            with self.lock:
                self.active_runs.add(claimed_id)
            self.executor.submit(self._execute_run_wrapper, claimed_id)

    def _recover_stale_runs(self) -> None:
        timeout_sec = get_timeout_seconds()
        stale_sec = timeout_sec + 60
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE docking_runs
                    SET jobStatus = 'FAILED',
                        engineStatus = 'TIMED_OUT',
                        bindingAffinity = NULL,
                        posesJson = NULL,
                        errorMessage = %s,
                        completedAt = NOW(3)
                    WHERE resultProvenance = 'NATUREAIDE_VINA'
                      AND jobStatus IN ('PREPARING', 'DOCKING', 'PROCESSING')
                      AND startedAt IS NOT NULL
                      AND TIMESTAMPDIFF(SECOND, startedAt, NOW(3)) > %s
                    """,
                    (
                        f"Docking execution timed out after {timeout_sec}s on worker. Click Retry to run again.",
                        stale_sec,
                    ),
                )
        finally:
            conn.close()

    def _claim_next_run(self) -> Optional[int]:
        """Atomically claim one QUEUED docking_runs row using FOR UPDATE SKIP LOCKED."""
        conn = open_db_connection(autocommit=False)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id FROM docking_runs
                    WHERE resultProvenance = 'NATUREAIDE_VINA'
                      AND jobStatus = 'QUEUED'
                    ORDER BY id ASC
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                    """
                )
                row = cur.fetchone()
                if not row:
                    conn.rollback()
                    return None
                run_id = int(row["id"])
                if self._schema_checked:
                    cur.execute(
                        """
                        UPDATE docking_runs
                        SET jobStatus = 'PREPARING',
                            engineStatus = 'PREPARING',
                            startedAt = COALESCE(startedAt, NOW(3)),
                            workerId = %s,
                            lockedAt = NOW(3)
                        WHERE id = %s AND jobStatus = 'QUEUED'
                        """,
                        (self.worker_id, run_id),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE docking_runs
                        SET jobStatus = 'PREPARING',
                            engineStatus = 'PREPARING',
                            startedAt = COALESCE(startedAt, NOW(3))
                        WHERE id = %s AND jobStatus = 'QUEUED'
                        """,
                        (run_id,),
                    )
                if cur.rowcount != 1:
                    conn.rollback()
                    return None
                conn.commit()
                logger.info("Claimed docking run %d", run_id)
                return run_id
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _dispatch_pending_ligands(self) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT projectId, compoundId FROM docking_ligand_preps
                    WHERE status = 'PREPARING'
                    ORDER BY id ASC
                    LIMIT 4
                    """
                )
                rows = cur.fetchall()
        finally:
            conn.close()

        for row in rows:
            key = (int(row["projectId"]), int(row["compoundId"]))
            with self.lock:
                if key in self.active_ligands:
                    continue
                self.active_ligands.add(key)
            self.executor.submit(self._prep_ligand_wrapper, key[0], key[1])

    def _dispatch_pending_targets(self) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, projectId FROM docking_targets
                    WHERE prepStatus = 'PREPARING' AND pdbId IS NOT NULL AND pdbId <> ''
                    ORDER BY id ASC
                    LIMIT 4
                    """
                )
                rows = cur.fetchall()
        finally:
            conn.close()

        for row in rows:
            target_id = int(row["id"])
            project_id = int(row["projectId"])
            with self.lock:
                if target_id in self.active_targets:
                    continue
                self.active_targets.add(target_id)
            self.executor.submit(self._prep_target_wrapper, project_id, target_id)

    def _prep_ligand_wrapper(self, project_id: int, compound_id: int) -> None:
        try:
            self.prepare_compound(project_id, compound_id)
        except Exception as exc:  # noqa: BLE001
            logger.error("Ligand prep failed (project=%d, compound=%d): %s", project_id, compound_id, exc)
        finally:
            with self.lock:
                self.active_ligands.discard((project_id, compound_id))

    def _prep_target_wrapper(self, project_id: int, target_id: int) -> None:
        try:
            self.prepare_target(project_id, target_id)
        except Exception as exc:  # noqa: BLE001
            logger.error("Target prep failed (project=%d, target=%d): %s", project_id, target_id, exc)
        finally:
            with self.lock:
                self.active_targets.discard(target_id)

    def _execute_run_wrapper(self, run_id: int) -> None:
        try:
            self.execute_run(run_id)
        except Exception as exc:  # noqa: BLE001
            logger.error("Docking run %d failed with unexpected error: %s", run_id, exc)
        finally:
            with self.lock:
                self.active_runs.discard(run_id)
            self.wake()

    def _upsert_ligand_prep(self, project_id: int, compound_id: int, fields: Dict[str, Any]) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id FROM docking_ligand_preps WHERE projectId = %s AND compoundId = %s LIMIT 1",
                    (project_id, compound_id),
                )
                existing = cur.fetchone()
                keys = list(fields.keys())
                vals = [fields[k] for k in keys]
                if not existing:
                    cols = ", ".join(keys)
                    placeholders = ", ".join(["%s"] * len(keys))
                    cur.execute(
                        f"INSERT INTO docking_ligand_preps (projectId, compoundId, {cols}) VALUES (%s, %s, {placeholders})",
                        (project_id, compound_id, *vals),
                    )
                else:
                    set_clause = ", ".join(f"{k} = %s" for k in keys)
                    cur.execute(
                        f"UPDATE docking_ligand_preps SET {set_clause} WHERE projectId = %s AND compoundId = %s",
                        (*vals, project_id, compound_id),
                    )
        finally:
            conn.close()

    def prepare_compound(self, project_id: int, compound_id: int) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT * FROM research_compounds WHERE id = %s AND projectId = %s LIMIT 1",
                    (compound_id, project_id),
                )
                compound = cur.fetchone()
        finally:
            conn.close()
        if not compound:
            return

        smiles = str(compound.get("smiles") or "").strip()
        formula = compound.get("molecularFormula")
        source = "Project compound record" if smiles else ""
        cid = re.sub(r"\D", "", str(compound.get("pubchemId") or ""))

        if not smiles and cid:
            fetched = fetch_pubchem_structure(cid)
            if not fetched:
                self._upsert_ligand_prep(
                    project_id,
                    compound_id,
                    {
                        "status": "FAILED",
                        "pubchemCid": cid,
                        "errorMessage": "Ligand preparation failed. PubChem did not return a structure for this CID.",
                    },
                )
                return
            smiles = fetched["smiles"]
            formula = formula or fetched.get("formula")
            source = f"PubChem CID {cid} ({'isomeric' if fetched.get('isomeric') else 'canonical'} SMILES)"
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE research_compounds SET smiles = %s WHERE id = %s AND (smiles IS NULL OR smiles = '')",
                        (smiles, compound_id),
                    )
            finally:
                conn.close()
        elif smiles and cid:
            source = f"Project compound record; PubChem CID {cid}"

        if not smiles:
            self._upsert_ligand_prep(
                project_id,
                compound_id,
                {"status": "FAILED", "errorMessage": "No molecular structure is recorded for this compound."},
            )
            return

        rel_prefix = f"project-{project_id}/ligands/{compound_id}"
        prepared = prep_ligand_artifact(smiles, rel_prefix)
        if not prepared.get("ok") or not prepared.get("pdbqt"):
            self._upsert_ligand_prep(
                project_id,
                compound_id,
                {
                    "status": "FAILED",
                    "smiles": smiles,
                    "pubchemCid": cid or None,
                    "formula": formula,
                    "structureSource": source,
                    "errorMessage": f"Ligand preparation failed. {prepared.get('error') or 'Could not convert to PDBQT.'}",
                },
            )
            return

        pdbqt_abs = resolve_artifact_path(prepared["pdbqt"])
        inspected = inspect_pdbqt(pdbqt_abs, "ligand") if pdbqt_abs else {"ok": False, "error": "Missing PDBQT path"}
        if not inspected.get("ok"):
            self._upsert_ligand_prep(
                project_id,
                compound_id,
                {
                    "status": "FAILED",
                    "smiles": smiles,
                    "structureSource": source,
                    "errorMessage": f"Ligand preparation failed. {inspected.get('error')}",
                },
            )
            return

        self._upsert_ligand_prep(
            project_id,
            compound_id,
            {
                "status": "READY",
                "smiles": smiles,
                "pubchemCid": cid or None,
                "formula": prepared.get("formula") or formula,
                "structureSource": source,
                "method": prepared.get("method"),
                "pdbqtPath": prepared["pdbqt"],
                "heavyAtoms": prepared.get("heavyAtoms"),
                "torsions": prepared.get("torsions"),
                "molecularWeight": prepared.get("molecularWeight"),
                "errorMessage": None,
                "preparedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
            },
        )
        logger.info("Prepared ligand project=%d compound=%d -> %s", project_id, compound_id, prepared["pdbqt"])

    def prepare_target(self, project_id: int, target_id: int) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT * FROM docking_targets WHERE id = %s AND projectId = %s LIMIT 1",
                    (target_id, project_id),
                )
                target = cur.fetchone()
        finally:
            conn.close()
        if not target or not target.get("pdbId"):
            return

        pdb_id = str(target["pdbId"]).strip().upper()
        rel_prefix = f"project-{project_id}/receptors/{pdb_id}"
        prepared = download_and_prep_receptor(pdb_id, rel_prefix)
        if not prepared.get("ok") or not prepared.get("pdbqt"):
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE docking_targets SET prepStatus = 'FAILED', prepError = %s WHERE id = %s",
                        (
                            f"Receptor preparation failed. {prepared.get('error') or 'PDB could not be converted.'}",
                            target_id,
                        ),
                    )
            finally:
                conn.close()
            return

        pdbqt_abs = resolve_artifact_path(prepared["pdbqt"])
        inspected = inspect_pdbqt(pdbqt_abs, "receptor") if pdbqt_abs else {"ok": False, "error": "Missing receptor PDBQT"}
        if not inspected.get("ok"):
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE docking_targets SET prepStatus = 'FAILED', prepError = %s WHERE id = %s",
                        (f"Receptor preparation failed. {inspected.get('error')}", target_id),
                    )
            finally:
                conn.close()
            return

        meta = safe_json(target.get("structureMeta"), {})
        if not isinstance(meta, dict):
            meta = {}
        next_meta = {
            **meta,
            "title": prepared.get("title") or meta.get("title"),
            "chain": prepared.get("chain"),
            "residues": prepared.get("residues"),
            "atoms": prepared.get("atoms") or inspected.get("atoms"),
            "pdbUrl": f"https://files.rcsb.org/download/{pdb_id}.pdb",
        }
        sites = prepared.get("sites") or []

        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE docking_targets
                    SET prepStatus = 'READY',
                        prepError = NULL,
                        prepMethod = %s,
                        receptorPdbqtPath = %s,
                        cleanPdbPath = %s,
                        structureMeta = %s,
                        detectedSites = %s,
                        preparedAt = NOW(3)
                    WHERE id = %s
                    """,
                    (
                        prepared.get("method"),
                        prepared["pdbqt"],
                        prepared.get("cleanPdb"),
                        json.dumps(next_meta),
                        json.dumps(sites),
                        target_id,
                    ),
                )
                current_grid = read_grid(target.get("gridConfigJson"))
                researcher_set = bool(current_grid and str(current_grid.get("source", "")).startswith("Researcher"))
                if not researcher_set and sites:
                    site = sites[0]
                    grid_payload = {
                        "center": site["center"],
                        "size": site["size"],
                        "source": (
                            f"Protein chain {site['chain']} geometric active region"
                            if site.get("resname") == "CENTER"
                            else f"Co-crystallized ligand {site['resname']} {site['chain']}:{site['seq']}"
                        ),
                        "ligandLabel": f"{site['resname']} {site['chain']}:{site['seq']}",
                        "method": SITE_METHOD,
                    }
                    cur.execute(
                        "UPDATE docking_targets SET gridConfigJson = %s WHERE id = %s AND projectId = %s",
                        (json.dumps(grid_payload), target_id, project_id),
                    )
                cur.execute("SELECT id, gridConfigJson FROM docking_setups WHERE projectId = %s LIMIT 1", (project_id,))
                setup_row = cur.fetchone()
                if not setup_row:
                    default_settings = {"exhaustiveness": 8, "numModes": 9, "seed": 42, "energyRange": 3}
                    cur.execute(
                        """
                        INSERT INTO docking_setups (projectId, softwareEngine, gridConfigJson, dockingParameters)
                        VALUES (%s, 'AutoDock Vina', %s, 'exhaustiveness = 8, num_modes = 9')
                        """,
                        (project_id, json.dumps(default_settings)),
                    )
        finally:
            conn.close()
        logger.info("Prepared receptor project=%d target=%d (%s) -> %s", project_id, target_id, pdb_id, prepared["pdbqt"])

    def _fail_run(
        self,
        run_id: int,
        message: str,
        *,
        timed_out: bool = False,
        exit_code: Optional[int] = None,
        stdout: Optional[str] = None,
        stderr: Optional[str] = None,
        log_text: Optional[str] = None,
        vina_version: Optional[str] = None,
    ) -> None:
        engine_status = "TIMED_OUT" if timed_out else "FAILED"
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE docking_runs
                    SET jobStatus = 'FAILED',
                        engineStatus = %s,
                        bindingAffinity = NULL,
                        posesJson = NULL,
                        errorMessage = %s,
                        completedAt = NOW(3),
                        exitCode = %s,
                        stdoutText = %s,
                        stderrText = %s,
                        vinaLog = %s,
                        vinaVersion = COALESCE(%s, vinaVersion)
                    WHERE id = %s
                    """,
                    (
                        engine_status,
                        clip(message, 4000),
                        exit_code,
                        clip(stdout),
                        clip(stderr),
                        clip(log_text),
                        vina_version,
                        run_id,
                    ),
                )
        finally:
            conn.close()

    def execute_run(self, run_id: int) -> None:
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM docking_runs WHERE id = %s LIMIT 1", (run_id,))
                run = cur.fetchone()
        finally:
            conn.close()
        if not run or run.get("resultProvenance") != "NATUREAIDE_VINA":
            return

        project_id = int(run["projectId"])
        compound_id = int(run["compoundId"])
        target_id = int(run["targetId"])

        engine = detect_engine()
        if not engine["available"] or not engine.get("vinaVersion"):
            self._fail_run(run_id, engine.get("error") or "AutoDock Vina unavailable on docking worker.")
            return

        # Ensure ligand prep is READY and artifact exists
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT * FROM docking_ligand_preps WHERE projectId = %s AND compoundId = %s LIMIT 1",
                    (project_id, compound_id),
                )
                prep = cur.fetchone()
        finally:
            conn.close()

        ligand_path = resolve_artifact_path(prep.get("pdbqtPath")) if prep else None
        ligand_check = inspect_pdbqt(ligand_path, "ligand") if ligand_path else {"ok": False}
        if (
            not prep
            or prep.get("status") != "READY"
            or not ligand_check.get("ok")
            or ligand_check.get("hasDummyHydroxylBranches")
        ):
            self.prepare_compound(project_id, compound_id)
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT * FROM docking_ligand_preps WHERE projectId = %s AND compoundId = %s LIMIT 1",
                        (project_id, compound_id),
                    )
                    prep = cur.fetchone()
            finally:
                conn.close()
            ligand_path = resolve_artifact_path(prep.get("pdbqtPath")) if prep else None
            ligand_check = inspect_pdbqt(ligand_path, "ligand") if ligand_path else {"ok": False}

        if not prep or not ligand_path or not ligand_check.get("ok"):
            self._fail_run(run_id, (prep or {}).get("errorMessage") or "Ligand preparation failed.")
            return

        # Ensure receptor prep is READY and artifact exists
        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM docking_targets WHERE id = %s LIMIT 1", (target_id,))
                target = cur.fetchone()
        finally:
            conn.close()

        receptor_path = resolve_artifact_path(target.get("receptorPdbqtPath")) if target else None
        receptor_check = inspect_pdbqt(receptor_path, "receptor") if receptor_path else {"ok": False}
        if not target or target.get("prepStatus") != "READY" or not receptor_check.get("ok"):
            self.prepare_target(project_id, target_id)
            conn = open_db_connection(autocommit=True)
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT * FROM docking_targets WHERE id = %s LIMIT 1", (target_id,))
                    target = cur.fetchone()
            finally:
                conn.close()
            receptor_path = resolve_artifact_path(target.get("receptorPdbqtPath")) if target else None
            receptor_check = inspect_pdbqt(receptor_path, "receptor") if receptor_path else {"ok": False}

        if not target or not receptor_path or not receptor_check.get("ok"):
            self._fail_run(run_id, (target or {}).get("prepError") or "Receptor preparation failed.")
            return

        grid = read_grid(target.get("gridConfigJson"))
        if not grid:
            self._fail_run(run_id, "Binding site configuration required.")
            return

        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT gridConfigJson FROM docking_setups WHERE projectId = %s LIMIT 1", (project_id,))
                setup_row = cur.fetchone()
        finally:
            conn.close()
        settings = read_settings(setup_row.get("gridConfigJson") if setup_row else None)
        problem = validate_search_box(grid, settings)
        if problem:
            self._fail_run(run_id, problem)
            return

        out_dir = get_artifact_dir() / f"project-{project_id}" / "jobs" / str(run_id)
        out_dir.mkdir(parents=True, exist_ok=True)
        poses_abs = out_dir / "poses.pdbqt"
        log_abs = out_dir / "vina.log"
        poses_portable = to_portable_path(poses_abs)
        log_portable = to_portable_path(log_abs)

        config_payload = {
            "center": {"x": grid["center"][0], "y": grid["center"][1], "z": grid["center"][2]},
            "size": {"x": grid["size"][0], "y": grid["size"][1], "z": grid["size"][2]},
            "exhaustiveness": settings["exhaustiveness"],
            "numModes": settings["numModes"],
            "seed": settings["seed"],
            "energyRange": settings["energyRange"],
            "gridSource": grid["source"],
            "gridMethod": grid["method"],
            "ligandPdbqt": to_portable_path(ligand_path),
            "receptorPdbqt": to_portable_path(receptor_path),
        }

        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE docking_runs
                    SET jobStatus = 'DOCKING',
                        engineStatus = 'DOCKING',
                        vinaVersion = %s,
                        configJson = %s,
                        ligandPrepJson = %s,
                        receptorPrepJson = %s
                    WHERE id = %s
                    """,
                    (
                        engine["vinaVersion"],
                        json.dumps(config_payload),
                        json.dumps(
                            {
                                "smiles": prep.get("smiles"),
                                "pubchemCid": prep.get("pubchemCid"),
                                "structureSource": prep.get("structureSource"),
                                "method": prep.get("method"),
                                "pdbqt": ligand_path.name,
                                "preparedAt": str(prep.get("preparedAt") or ""),
                            }
                        ),
                        json.dumps(
                            {
                                "pdbId": target.get("pdbId"),
                                "sourceUrl": target.get("sourceUrl"),
                                "method": target.get("prepMethod"),
                                "pdbqt": receptor_path.name,
                                "preparedAt": str(target.get("preparedAt") or ""),
                            }
                        ),
                        run_id,
                    ),
                )
        finally:
            conn.close()

        cmd = [
            get_vina_bin(),
            "--receptor",
            str(receptor_path),
            "--ligand",
            str(ligand_path),
            "--center_x",
            str(grid["center"][0]),
            "--center_y",
            str(grid["center"][1]),
            "--center_z",
            str(grid["center"][2]),
            "--size_x",
            str(grid["size"][0]),
            "--size_y",
            str(grid["size"][1]),
            "--size_z",
            str(grid["size"][2]),
            "--exhaustiveness",
            str(settings["exhaustiveness"]),
            "--num_modes",
            str(settings["numModes"]),
            "--seed",
            str(settings["seed"]),
            "--energy_range",
            str(settings["energyRange"]),
            "--out",
            str(poses_abs),
            "--cpu",
            str(get_vina_cpu_count()),
        ]

        timeout_sec = get_timeout_seconds()
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_sec)
            stdout = proc.stdout or ""
            stderr = proc.stderr or ""
            exit_code = proc.returncode
            log_abs.write_text(f"{stdout}\n{stderr}".strip() + "\n", encoding="utf-8")
        except subprocess.TimeoutExpired as exc:
            stdout = (exc.stdout.decode("utf-8", errors="ignore") if isinstance(exc.stdout, bytes) else (exc.stdout or ""))
            stderr = (exc.stderr.decode("utf-8", errors="ignore") if isinstance(exc.stderr, bytes) else (exc.stderr or ""))
            log_abs.write_text(f"{stdout}\n{stderr}\n[TIMED OUT after {timeout_sec}s]\n", encoding="utf-8")
            self._fail_run(
                run_id,
                f"AutoDock Vina timed out after {timeout_sec}s.",
                timed_out=True,
                stdout=stdout,
                stderr=stderr,
                log_text=stdout,
                vina_version=engine["vinaVersion"],
            )
            return
        except Exception as exc:  # noqa: BLE001
            self._fail_run(run_id, f"AutoDock Vina execution failed: {exc}", vina_version=engine["vinaVersion"])
            return

        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE docking_runs SET jobStatus = 'PROCESSING', engineStatus = 'PROCESSING' WHERE id = %s",
                    (run_id,),
                )
        finally:
            conn.close()

        poses = parse_vina_poses(stdout, poses_abs)
        if exit_code != 0 or not poses:
            self._fail_run(
                run_id,
                (stderr.strip() or stdout.strip() or "AutoDock Vina did not produce a binding affinity.")[:1000],
                exit_code=exit_code,
                stdout=stdout,
                stderr=stderr,
                log_text=stdout,
                vina_version=engine["vinaVersion"],
            )
            return

        best = min(poses, key=lambda p: p["affinity"])
        version = engine["vinaVersion"]

        conn = open_db_connection(autocommit=True)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE docking_runs SET
                        jobStatus = 'COMPLETED',
                        engineStatus = 'COMPLETED',
                        dataSource = 'VINA',
                        resultProvenance = 'NATUREAIDE_VINA',
                        bindingAffinity = %s,
                        units = 'kcal/mol',
                        dockingPose = %s,
                        dockingRank = %s,
                        poseCount = %s,
                        posesJson = %s,
                        vinaVersion = %s,
                        vinaLog = %s,
                        stdoutText = %s,
                        stderrText = %s,
                        exitCode = %s,
                        outputPdbqtPath = %s,
                        logPath = %s,
                        resultFilePath = %s,
                        errorMessage = NULL,
                        completedAt = NOW(3)
                    WHERE id = %s
                    """,
                    (
                        str(best["affinity"]),
                        f"Mode {best['mode']}",
                        best["mode"],
                        len(poses),
                        json.dumps(poses),
                        version,
                        clip(f"{stdout}\n{stderr}"),
                        clip(stdout),
                        clip(stderr),
                        exit_code,
                        poses_portable,
                        log_portable,
                        poses_abs.name,
                        run_id,
                    ),
                )
                try:
                    cur.execute(
                        """
                        DELETE FROM project_evidence_items
                        WHERE projectId = %s AND associatedResultType = 'DOCKING' AND associatedResultId = %s
                        """,
                        (project_id, run_id),
                    )
                    cur.execute(
                        """
                        INSERT INTO project_evidence_items (
                            projectId, evidenceClass, stageKey, title, summary, targetCompound, targetBiological,
                            assayOrEndpoint, numericalValue, unit, associatedResultId, associatedResultType,
                            isVerified, verificationSource
                        ) VALUES (%s, 'PREDICTED', 'docking', %s, %s, %s, %s, 'binding affinity', %s, 'kcal/mol', %s, 'DOCKING', 0, %s)
                        """,
                        (
                            project_id,
                            f"{run['ligandName']} x {run['targetProtein']}",
                            "AutoDock Vina predicted binding affinity. This is not experimental validation.",
                            run["ligandName"],
                            run["targetProtein"],
                            str(best["affinity"]),
                            run_id,
                            f"NatureAide · {version}",
                        ),
                    )
                except Exception as ev_exc:  # noqa: BLE001
                    logger.warning("Docking evidence catalog update failed for run %d: %s", run_id, ev_exc)
        finally:
            conn.close()

        logger.info("Completed docking run %d: best affinity = %s kcal/mol (%d poses)", run_id, best["affinity"], len(poses))


QUEUE_WORKER = DockingQueueWorker()


class WorkerHTTPHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002, A003
        logger.info("%s - %s", self.address_string(), format % args)

    def _send_json(self, status: int, payload: Dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_text(self, status: int, content: str, content_type: str = "text/plain; charset=utf-8") -> None:
        body = content.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _authenticate(self) -> bool:
        expected = os.environ.get("DOCKING_WORKER_SECRET", "").strip()
        if not expected:
            self._send_json(
                HTTPStatus.SERVICE_UNAVAILABLE,
                {"ok": False, "error": "Worker authentication secret is not configured."},
            )
            return False

        provided = ""
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            provided = auth_header[7:].strip()
        if not provided:
            provided = self.headers.get("X-Worker-Secret", "").strip()

        if not provided or not hmac.compare_digest(provided, expected):
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Unauthorized"})
            return False
        return True

    def _read_json_body(self) -> Optional[Dict[str, Any]]:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > 2_000_000:
            return {}
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            return parsed if isinstance(parsed, dict) else {}
        except Exception:  # noqa: BLE001
            return None

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        route = parsed.path.rstrip("/") or "/"

        if route == "/health":
            engine = detect_engine()
            artifact_dir = get_artifact_dir()
            storage_ok = False
            try:
                artifact_dir.mkdir(parents=True, exist_ok=True)
                probe = artifact_dir / ".healthcheck"
                probe.write_text("ok", encoding="utf-8")
                probe.unlink(missing_ok=True)
                storage_ok = True
            except Exception:  # noqa: BLE001
                storage_ok = False
            healthy = bool(engine["available"] and storage_ok)
            status_code = HTTPStatus.OK if healthy else HTTPStatus.SERVICE_UNAVAILABLE
            self._send_json(
                status_code,
                {
                    "ok": healthy,
                    "status": "ready" if healthy else "degraded",
                    "vinaAvailable": bool(engine["vinaVersion"]),
                    "tools": engine["tools"],
                    "storageWritable": storage_ok,
                    "worker": QUEUE_WORKER.status_snapshot(),
                },
            )
            return

        if not self._authenticate():
            return

        if route == "/engine":
            self._send_json(HTTPStatus.OK, detect_engine())
            return

        if route == "/artifacts":
            qs = urllib.parse.parse_qs(parsed.query)
            req_path = (qs.get("path") or [""])[0]
            resolved = resolve_artifact_path(req_path)
            if resolved is None or resolved.suffix.lower() not in ALLOWED_ARTIFACT_EXTENSIONS:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid artifact path."})
                return
            if not resolved.exists() or not resolved.is_file():
                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Artifact not found."})
                return
            content = resolved.read_text(encoding="utf-8", errors="ignore")
            self._send_text(HTTPStatus.OK, content)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:  # noqa: N802
        if not self._authenticate():
            return

        parsed = urllib.parse.urlparse(self.path)
        route = parsed.path.rstrip("/") or "/"
        body = self._read_json_body()
        if body is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid JSON body."})
            return

        if route == "/wake":
            QUEUE_WORKER.wake()
            self._send_json(HTTPStatus.OK, {"ok": True, "worker": QUEUE_WORKER.status_snapshot()})
            return

        if route == "/calc-props":
            smiles = str(body.get("smiles") or "").strip()
            if not smiles:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "SMILES is required."})
                return
            res = run_worker_cli(["calc-props", "--smiles", smiles], timeout=60)
            self._send_json(HTTPStatus.OK if res.get("ok") else HTTPStatus.UNPROCESSABLE_ENTITY, res)
            return

        if route == "/prep-ligand":
            smiles = str(body.get("smiles") or "").strip()
            rel_prefix = str(body.get("relativePrefix") or "").strip()
            if not smiles or not rel_prefix:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "smiles and relativePrefix are required."})
                return
            res = prep_ligand_artifact(smiles, rel_prefix)
            self._send_json(HTTPStatus.OK if res.get("ok") else HTTPStatus.UNPROCESSABLE_ENTITY, res)
            return

        if route == "/prep-receptor":
            pdb_id = str(body.get("pdbId") or "").strip()
            rel_prefix = str(body.get("relativePrefix") or "").strip()
            if not pdb_id or not rel_prefix:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "pdbId and relativePrefix are required."})
                return
            res = download_and_prep_receptor(pdb_id, rel_prefix)
            self._send_json(HTTPStatus.OK if res.get("ok") else HTTPStatus.UNPROCESSABLE_ENTITY, res)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Not found"})


def main() -> None:
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8080"))

    if not os.environ.get("DOCKING_WORKER_SECRET", "").strip():
        logger.warning("DOCKING_WORKER_SECRET is not set; authenticated HTTP endpoints will reject requests.")

    QUEUE_WORKER.start()
    server = ThreadingHTTPServer((host, port), WorkerHTTPHandler)

    def _handle_signal(signum: int, _frame: Any) -> None:
        logger.info("Received signal %d, shutting down docking worker...", signum)
        QUEUE_WORKER.stop()
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)

    logger.info("Docking worker HTTP server listening on %s:%d", host, port)
    try:
        server.serve_forever()
    finally:
        QUEUE_WORKER.stop()
        server.server_close()


if __name__ == "__main__":
    main()
