# NaturAide — Railway Production Docking Worker Deployment Guide

This guide documents how to deploy NaturAide's dedicated Python 3.11 molecular docking worker service on Railway alongside the existing Next.js web application and Railway MySQL database.

## Architecture Overview

1. **Next.js Web Service (`naturaide`)** — Continues deploying via root `railpack.json` (Node.js 22). Creates docking jobs in MySQL (`docking_runs`, `docking_ligand_preps`, `docking_targets`), notifies the worker via private HTTP (`POST /wake`), checks engine status (`GET /engine`), computes RDKit properties (`POST /calc-props`), and fetches 3D structure files (`GET /artifacts?path=...`).
2. **Python Docking Worker Service (`naturaide-docking-worker`)** — Dedicated Docker service built from `services/docking/Dockerfile` (Python 3.11, AutoDock Vina, RDKit, Meeko, Gemmi, Open Babel, NumPy, SciPy, Pillow, PyMySQL). Polls the shared Railway MySQL queue using `SELECT ... FOR UPDATE SKIP LOCKED` for atomic multi-worker job claiming, executes ligand/receptor preparation and AutoDock Vina runs, and writes all persistent artifacts to `/data/docking-artifacts`.
3. **Railway MySQL (`mysql`)** — Shared relational database and durable job queue.
4. **Railway Volume** — Mounted exclusively on the Python docking worker at `/data/docking-artifacts`.

---

## Required Environment Variables

### A. Python Docking Worker Service (`naturaide-docking-worker`)

| Variable | Value / Reference | Required | Notes |
|---|---|---|---|
| `DB_HOST` | `${{MySQL.MYSQLHOST}}` | Yes | Railway private MySQL host (e.g. `mysql.railway.internal`) |
| `DB_PORT` | `${{MySQL.MYSQLPORT}}` | Yes | Usually `3306` |
| `DB_USER` | `${{MySQL.MYSQLUSER}}` | Yes | Railway MySQL username |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` | Yes | Railway MySQL password |
| `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` | Yes | `naturaide` |
| `DOCKING_WORKER_SECRET` | `<32+ char random secret>` | Yes | Must exactly match the Next.js service's `DOCKING_WORKER_SECRET` |
| `DOCKING_ARTIFACT_DIR` | `/data/docking-artifacts` | Yes | Must match the Railway Volume mount path |
| `VINA_BIN` | `/usr/bin/vina` | Recommended | Default in Dockerfile |
| `DOCKING_PYTHON` | `/usr/local/bin/python` | Recommended | Default in Dockerfile |
| `DOCKING_TIMEOUT_SECONDS` | `900` | Optional | Per-job AutoDock Vina timeout in seconds |
| `MAX_CONCURRENT_DOCKING_JOBS` | `2` | Optional | Max parallel Vina jobs per worker replica (1–4) |
| `DOCKING_POLL_INTERVAL_SECONDS` | `2.5` | Optional | MySQL queue polling interval |
| `PORT` | `8080` | Optional | Railway automatically injects `PORT` |

### B. Next.js Web Service (`naturaide`)

Add these two variables to the existing Next.js service in Railway (keep all existing `DB_*`, `AUTH_SECRET`, and AI provider variables unchanged):

| Variable | Value | Required | Notes |
|---|---|---|---|
| `DOCKING_WORKER_URL` | `http://naturaide-docking-worker.railway.internal:8080` | Yes | Use the worker's Railway Private Network URL (no public domain needed) |
| `DOCKING_WORKER_SECRET` | `<same 32+ char random secret>` | Yes | Sent via `Authorization: Bearer <secret>` header |
| `DOCKING_ARTIFACT_DIR` | `/data/docking-artifacts` | Optional | Used as logical root for portable path display |
| `DOCKING_TIMEOUT_SECONDS` | `900` | Optional | Should match worker timeout |

> **Security:** Do **not** generate a public Railway domain for `naturaide-docking-worker`. Keep it accessible only over Railway's private network (`*.railway.internal`) and protected by `DOCKING_WORKER_SECRET`.

---

## Railway Volume Configuration

1. Open the **`naturaide-docking-worker`** service in Railway.
2. Go to **Volumes** → **Add Volume**.
3. Set **Mount Path** to:
   ```text
   /data/docking-artifacts
   ```
4. Confirm `DOCKING_ARTIFACT_DIR=/data/docking-artifacts` is set in the worker's Variables tab.

All ligand `.pdbqt`, receptor `_raw.pdb`/`_clean.pdb`/`.pdbqt`, docked `poses.pdbqt`, and `vina.log` files are stored under `/data/docking-artifacts/project-<id>/...` and referenced in MySQL using portable relative paths (e.g. `project-13/jobs/42/poses.pdbqt`), ensuring they survive redeployments and work identically across Linux and local Windows development.

---

## Manual Deployment Steps on Railway

1. **Commit and push** the repository changes to your GitHub branch.
2. **Create the worker service** in the same Railway project as `naturaide` and `MySQL`:
   - Click **+ New** → **GitHub Repo** → select the NaturAide repository.
   - Rename the service to `naturaide-docking-worker`.
3. **Configure build & config path** on `naturaide-docking-worker`:
   - In **Settings → Config-as-code**, set Railway Config File Path to:
     `services/docking/railway.json`
   - (Alternatively, in **Settings → Build**, select **Dockerfile** and set Dockerfile Path to `services/docking/Dockerfile`, keeping Root Directory at `/`.)
   - Verify Healthcheck Path is `/health`.
   - Do **not** enable a public domain; note the Private Networking hostname (e.g. `naturaide-docking-worker.railway.internal`).
4. **Attach the persistent Volume** at `/data/docking-artifacts`.
5. **Generate a strong shared secret** (e.g. `openssl rand -hex 32`) and set `DOCKING_WORKER_SECRET` on **both** `naturaide-docking-worker` and `naturaide`.
6. **Add all environment variables** listed above to `naturaide-docking-worker` and `DOCKING_WORKER_URL` + `DOCKING_WORKER_SECRET` to `naturaide`.
7. **Deploy `naturaide-docking-worker` first** and verify in its deploy logs:
   - `Scientific stack OK: ...` during Docker build.
   - `DockingQueueWorker started ...` and `Docking worker HTTP server listening on 0.0.0.0:8080`.
   - Railway healthcheck `/health` passes with HTTP 200.
8. **Redeploy `naturaide` (Next.js)** so it picks up `DOCKING_WORKER_URL` and `DOCKING_WORKER_SECRET`.
9. **Smoke test in production**:
   - Open a Researcher project's Stage 3 (Molecular Docking) page.
   - Verify the engine badge shows AutoDock Vina as available (served via the remote worker).
   - Queue a ligand/receptor preparation and docking run, confirm status transitions (`QUEUED` → `PREPARING` → `DOCKING` → `COMPLETED`), and open the 3D pose viewer to verify structure files load from `/data/docking-artifacts`.
