import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

/**
 * Unified persistent upload storage resolver for NaturAide.
 *
 * On Railway production, set UPLOAD_STORAGE_DIR=/data/uploads backed by a
 * mounted Railway Volume so manuscripts and research attachments persist
 * across container rebuilds and redeployments.
 *
 * In local development (when UPLOAD_STORAGE_DIR is unset), defaults to
 * `<repo>/storage/uploads` (outside `public/` so private files are never
 * served statically without authentication).
 */
export function getUploadStorageRoot(): string {
  const configured = (process.env.UPLOAD_STORAGE_DIR || "").trim();
  if (configured) {
    return path.resolve(/*turbopackIgnore: true*/ configured);
  }
  return path.resolve(/*turbopackIgnore: true*/ path.join(process.cwd(), "storage", "uploads"));
}

export function getResearchUploadsDir(): string {
  return path.join(getUploadStorageRoot(), "research");
}

export function getLegacyResearchUploadsDir(): string {
  return path.resolve(/*turbopackIgnore: true*/ path.join(process.cwd(), "public", "uploads", "research"));
}

export function getManuscriptProjectDir(projectId: number): string {
  return path.join(getUploadStorageRoot(), "manuscripts", `project-${projectId}`);
}

export function getLegacyManuscriptProjectDir(projectId: number): string {
  return path.resolve(
    /*turbopackIgnore: true*/ path.join(process.cwd(), "storage", "manuscripts", `project-${projectId}`)
  );
}

/**
 * Converts a stored manuscript filename into a portable relative path stored in
 * `research_manuscripts.storagePath` (e.g., `manuscripts/project-12/123_paper.pdf`).
 */
export function toPortableManuscriptPath(projectId: number, storedFileName: string): string {
  const cleanName = path.basename(storedFileName);
  return `manuscripts/project-${projectId}/${cleanName}`;
}

/**
 * Safely validates a single filename (no directory separators, traversal, or null bytes).
 */
export function sanitizeSingleFilename(raw: string): string | null {
  if (!raw || raw.includes("\0") || raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    return null;
  }
  const base = path.basename(raw);
  if (!base || base === "." || base === "..") return null;
  return base;
}

/**
 * Resolves a manuscript `storagePath` (either portable relative path or legacy
 * absolute path) against the configured persistent volume first, then falls back
 * to legacy local directories for backward compatibility.
 */
export async function resolveExistingManuscriptPath(
  storedPath: string | null | undefined,
  projectId: number
): Promise<string | null> {
  const root = getUploadStorageRoot();
  const candidates: string[] = [];

  if (storedPath && !storedPath.includes("\0")) {
    const normalized = storedPath.replace(/\\/g, "/");
    if (!path.isAbsolute(storedPath) && !/^[A-Za-z]:\//.test(normalized)) {
      const joined = path.resolve(/*turbopackIgnore: true*/ root, normalized);
      if (joined.startsWith(root + path.sep) || joined === root) {
        candidates.push(joined);
      }
      // Also check legacy storage/manuscripts/project-<id>/<basename>
      const base = path.basename(normalized);
      if (base) {
        candidates.push(path.join(getLegacyManuscriptProjectDir(projectId), base));
      }
    } else {
      // Legacy absolute path: check persistent volume by basename first, then exact legacy path
      const base = path.basename(normalized);
      if (base) {
        candidates.push(path.join(getManuscriptProjectDir(projectId), base));
        candidates.push(path.join(getLegacyManuscriptProjectDir(projectId), base));
      }
      candidates.push(storedPath);
    }
  }

  for (const candidate of candidates) {
    try {
      const stat = await fsp.stat(/*turbopackIgnore: true*/ candidate);
      if (stat.isFile()) return candidate;
    } catch {
      // Try next candidate
    }
  }

  return null;
}

/**
 * Resolves a research attachment filename against `${UPLOAD_STORAGE_DIR}/research`
 * first, then falls back to legacy `public/uploads/research` for backward compatibility.
 */
export function resolveExistingResearchUploadPath(rawFilename: string): string | null {
  const safeName = sanitizeSingleFilename(rawFilename);
  if (!safeName) return null;

  const primaryDir = getResearchUploadsDir();
  const primaryPath = path.join(primaryDir, safeName);
  if (path.dirname(primaryPath) === primaryDir && fs.existsSync(/*turbopackIgnore: true*/ primaryPath)) {
    return primaryPath;
  }

  const legacyDir = getLegacyResearchUploadsDir();
  const legacyPath = path.join(legacyDir, safeName);
  if (path.dirname(legacyPath) === legacyDir && fs.existsSync(/*turbopackIgnore: true*/ legacyPath)) {
    return legacyPath;
  }

  return null;
}
