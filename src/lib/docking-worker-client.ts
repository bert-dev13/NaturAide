import type { EngineInfo, RdkitMolecularProperties } from "./docking-service";

export interface DockingWorkerConfig {
  url: string;
  secret: string;
}

export function getDockingWorkerConfig(): DockingWorkerConfig | null {
  const url = (process.env.DOCKING_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (!url) return null;
  const secret = (process.env.DOCKING_WORKER_SECRET || "").trim();
  return { url, secret };
}

export function isRemoteDockingWorkerEnabled(): boolean {
  return Boolean(getDockingWorkerConfig());
}

function buildAuthHeaders(secret: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }
  return headers;
}

async function fetchWithTimeout(input: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRemoteEngineInfo(): Promise<EngineInfo> {
  const cfg = getDockingWorkerConfig();
  const artifactDir = (process.env.DOCKING_ARTIFACT_DIR || "/data/docking-artifacts").trim();
  if (!cfg) {
    return {
      available: false,
      vinaBin: null,
      vinaVersion: null,
      pythonBin: null,
      tools: null,
      artifactDir,
      error: "Remote docking worker URL is not configured.",
    };
  }
  if (!cfg.secret) {
    return {
      available: false,
      vinaBin: null,
      vinaVersion: null,
      pythonBin: null,
      tools: null,
      artifactDir,
      error: "Docking worker authentication secret (DOCKING_WORKER_SECRET) is not configured.",
    };
  }

  try {
    const resp = await fetchWithTimeout(
      `${cfg.url}/engine`,
      { method: "GET", headers: buildAuthHeaders(cfg.secret) },
      8000
    );
    if (!resp.ok) {
      const msg =
        resp.status === 401
          ? "Docking worker rejected authentication credentials."
          : `Docking worker returned HTTP ${resp.status}.`;
      return {
        available: false,
        vinaBin: null,
        vinaVersion: null,
        pythonBin: null,
        tools: null,
        artifactDir,
        error: msg,
      };
    }
    const data = (await resp.json()) as Partial<EngineInfo>;
    return {
      available: Boolean(data.available),
      vinaBin: data.vinaBin ?? null,
      vinaVersion: data.vinaVersion ?? null,
      pythonBin: data.pythonBin ?? null,
      tools: data.tools ?? null,
      artifactDir: data.artifactDir || artifactDir,
      error: data.error || undefined,
    };
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "Network error";
    console.warn("[docking-worker-client] Engine status check failed:", reason);
    return {
      available: false,
      vinaBin: null,
      vinaVersion: null,
      pythonBin: null,
      tools: null,
      artifactDir,
      error: "Molecular docking worker service is currently unavailable. Queued jobs will run once the worker reconnects.",
    };
  }
}

export async function wakeDockingWorker(): Promise<boolean> {
  const cfg = getDockingWorkerConfig();
  if (!cfg || !cfg.secret) return false;
  try {
    const resp = await fetchWithTimeout(
      `${cfg.url}/wake`,
      {
        method: "POST",
        headers: { ...buildAuthHeaders(cfg.secret), "Content-Type": "application/json" },
        body: "{}",
      },
      4000
    );
    return resp.ok;
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "Network error";
    console.warn("[docking-worker-client] Wake signal failed (worker will pick up via DB poll):", reason);
    return false;
  }
}

export async function fetchRemoteRdkitProps(smiles: string): Promise<RdkitMolecularProperties> {
  const cfg = getDockingWorkerConfig();
  if (!cfg || !cfg.secret) {
    return { ok: false, error: "Docking worker is not configured for RDKit property calculation." };
  }
  try {
    const resp = await fetchWithTimeout(
      `${cfg.url}/calc-props`,
      {
        method: "POST",
        headers: { ...buildAuthHeaders(cfg.secret), "Content-Type": "application/json" },
        body: JSON.stringify({ smiles }),
      },
      25000
    );
    const data = (await resp.json().catch(() => null)) as RdkitMolecularProperties | null;
    if (!resp.ok || !data) {
      return { ok: false, error: data?.error || `Docking worker returned HTTP ${resp.status}.` };
    }
    return data;
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "Network error";
    return { ok: false, error: `Could not reach docking worker for RDKit calculation: ${reason}` };
  }
}

export async function fetchRemoteArtifactText(storedPath: string | null | undefined): Promise<string | null> {
  if (!storedPath) return null;
  const cfg = getDockingWorkerConfig();
  if (!cfg || !cfg.secret) return null;
  try {
    const url = `${cfg.url}/artifacts?path=${encodeURIComponent(storedPath)}`;
    const resp = await fetchWithTimeout(
      url,
      { method: "GET", headers: buildAuthHeaders(cfg.secret) },
      15000
    );
    if (!resp.ok) return null;
    return await resp.text();
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "Network error";
    console.warn("[docking-worker-client] Artifact fetch failed:", reason);
    return null;
  }
}
