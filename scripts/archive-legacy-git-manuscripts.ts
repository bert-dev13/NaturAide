/**
 * Safe, non-destructive archival script for the six legacy Git-tracked
 * development PDFs in `/app/storage/manuscripts/` to the mounted Railway
 * persistent volume at `/data/uploads/_legacy_git_manuscripts/`.
 *
 * Guarantees:
 * - Zero database access (never reads or modifies any MySQL table).
 * - Never moves, deletes, modifies, or overwrites source files.
 * - Verifies all 6 source files exist before copying anything.
 * - Enforces destination strictly inside the mounted persistent volume root
 *   (`/data/uploads` by default; never writes outside it).
 * - Computes SHA-256 of every source file and verifies destination SHA-256.
 * - If destination already exists:
 *     - Identical SHA-256 -> skips safely (idempotent).
 *     - Differing SHA-256 -> aborts safely without overwriting.
 * - Supports `--dry-run` for zero-write preview.
 *
 * Production usage (via Railway SSH):
 *   npx tsx scripts/archive-legacy-git-manuscripts.ts --dry-run
 *   npx tsx scripts/archive-legacy-git-manuscripts.ts
 */
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

export const LEGACY_GIT_MANUSCRIPTS = [
  "project-36/1794014173452_RESEARCHER-PROFESSIONAL_REVIEWER_FLOWCJART.pdf",
  "project-57/1794026519338_RESEARCHER-PROFESSIONAL_REVIEWER_FLOWCJART.pdf",
  "project-60/1794189600989_BRWF4289DA8732D.lan.lan.lan.lan_005661.pdf",
  "project-61/1794455059116_NatureAide_Test_Manuscript.pdf",
  "project-62/1794543365470_MEMO-sikat-26-00053.pdf",
  "project-63/1794791740437_Ilac-Cert_of_Employment.pdf",
] as const;

export interface ArchiveOptions {
  sourceRoot: string;
  volumeRoot: string;
  archiveSubdir?: string;
  dryRun?: boolean;
}

export interface ArchiveResult {
  copied: number;
  skipped: number;
  failed: number;
  verified: number;
  entries: Array<{
    relativePath: string;
    status: "COPIED" | "SKIPPED_IDENTICAL" | "DRY_RUN_WOULD_COPY" | "FAILED";
    sha256: string;
    destinationPath: string;
    error?: string;
  }>;
}

export async function sha256File(filePath: string): Promise<string> {
  const buf = await fsp.readFile(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function assertInsideRoot(targetPath: string, rootPath: string): void {
  const resolvedRoot = path.resolve(rootPath);
  const resolvedTarget = path.resolve(targetPath);
  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error(
      `Refusing to archive outside persistent volume root (${resolvedRoot}): ${resolvedTarget}`
    );
  }
}

export async function archiveLegacyGitManuscripts(
  options: ArchiveOptions
): Promise<ArchiveResult> {
  const sourceRoot = path.resolve(options.sourceRoot);
  const volumeRoot = path.resolve(options.volumeRoot);
  const archiveSubdir = options.archiveSubdir || "_legacy_git_manuscripts";
  const destRoot = path.resolve(volumeRoot, archiveSubdir);
  const dryRun = Boolean(options.dryRun);

  // 1. Confirm destination is strictly inside the mounted persistent volume root
  assertInsideRoot(destRoot, volumeRoot);

  // Verify the persistent volume root exists and is a directory (and writable)
  let volStat: fs.Stats;
  try {
    volStat = await fsp.stat(volumeRoot);
  } catch {
    throw new Error(
      `Persistent volume root does not exist or is not mounted: ${volumeRoot}`
    );
  }
  if (!volStat.isDirectory()) {
    throw new Error(`Persistent volume root is not a directory: ${volumeRoot}`);
  }
  await fsp.access(volumeRoot, fs.constants.W_OK);

  // 2. Verify ALL six source files exist before beginning any copy
  const missingSources: string[] = [];
  for (const rel of LEGACY_GIT_MANUSCRIPTS) {
    const srcPath = path.resolve(sourceRoot, rel);
    try {
      const st = await fsp.stat(srcPath);
      if (!st.isFile()) missingSources.push(srcPath);
    } catch {
      missingSources.push(srcPath);
    }
  }
  if (missingSources.length > 0) {
    throw new Error(
      `Aborting archival: ${missingSources.length} required source file(s) missing:\n  - ${missingSources.join("\n  - ")}`
    );
  }

  // 3. Calculate SHA-256 for every source file and perform safe archival
  const result: ArchiveResult = {
    copied: 0,
    skipped: 0,
    failed: 0,
    verified: 0,
    entries: [],
  };

  for (const rel of LEGACY_GIT_MANUSCRIPTS) {
    const srcPath = path.resolve(sourceRoot, rel);
    const destPath = path.resolve(destRoot, rel);
    assertInsideRoot(destPath, volumeRoot);

    const srcHash = await sha256File(srcPath);

    // Check if destination already exists
    let destExists = false;
    try {
      const st = await fsp.stat(destPath);
      destExists = st.isFile();
    } catch {
      destExists = false;
    }

    if (destExists) {
      const destHash = await sha256File(destPath);
      if (destHash === srcHash) {
        result.skipped++;
        result.verified++;
        result.entries.push({
          relativePath: rel,
          status: "SKIPPED_IDENTICAL",
          sha256: srcHash,
          destinationPath: destPath,
        });
        continue;
      }

      // Checksum differs -> stop safely without overwriting
      result.failed++;
      const errMsg = `Destination exists with DIFFERENT SHA-256 (source=${srcHash}, dest=${destHash}). Refusing to overwrite.`;
      result.entries.push({
        relativePath: rel,
        status: "FAILED",
        sha256: srcHash,
        destinationPath: destPath,
        error: errMsg,
      });
      throw new Error(`Safe stop on ${rel}: ${errMsg}`);
    }

    if (dryRun) {
      result.entries.push({
        relativePath: rel,
        status: "DRY_RUN_WOULD_COPY",
        sha256: srcHash,
        destinationPath: destPath,
      });
      continue;
    }

    // Copy file (COPYFILE_EXCL guarantees atomic refusal to overwrite)
    await fsp.mkdir(path.dirname(destPath), { recursive: true });
    await fsp.copyFile(srcPath, destPath, fs.constants.COPYFILE_EXCL);

    // Verify destination SHA-256 matches source SHA-256
    const destHash = await sha256File(destPath);
    if (destHash !== srcHash) {
      result.failed++;
      const errMsg = `Post-copy SHA-256 mismatch (source=${srcHash}, dest=${destHash}).`;
      result.entries.push({
        relativePath: rel,
        status: "FAILED",
        sha256: srcHash,
        destinationPath: destPath,
        error: errMsg,
      });
      throw new Error(`Verification failed for ${rel}: ${errMsg}`);
    }

    result.copied++;
    result.verified++;
    result.entries.push({
      relativePath: rel,
      status: "COPIED",
      sha256: srcHash,
      destinationPath: destPath,
    });
  }

  return result;
}

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const sourceRoot = parseArg("--source-root") || "/app/storage/manuscripts";
  const volumeRoot = parseArg("--volume-root") || process.env.UPLOAD_STORAGE_DIR || "/data/uploads";

  // Production guard: unless explicitly overridden with --volume-root for local testing,
  // enforce /data/uploads as the persistent volume root.
  if (!parseArg("--volume-root") && path.resolve(volumeRoot) !== path.resolve("/data/uploads")) {
    throw new Error(
      `Refusing to run archival outside /data/uploads (resolved: ${path.resolve(volumeRoot)}). Set UPLOAD_STORAGE_DIR=/data/uploads.`
    );
  }

  console.log("=== NaturAide Legacy Git Manuscript Archival ===");
  console.log(`Mode:        ${dryRun ? "DRY RUN (no files written)" : "LIVE ARCHIVAL (non-destructive copy)"}`);
  console.log(`Source root: ${path.resolve(sourceRoot)}`);
  console.log(`Volume root: ${path.resolve(volumeRoot)}`);
  console.log(`Destination: ${path.resolve(volumeRoot, "_legacy_git_manuscripts")}`);
  console.log("");

  const result = await archiveLegacyGitManuscripts({
    sourceRoot,
    volumeRoot,
    dryRun,
  });

  for (const entry of result.entries) {
    console.log(`[${entry.status}] ${entry.relativePath}`);
    console.log(`  SHA-256: ${entry.sha256}`);
    console.log(`  Dest:    ${entry.destinationPath}`);
  }

  console.log("\n=== Archival Summary ===");
  console.log(
    `Total: ${LEGACY_GIT_MANUSCRIPTS.length} | Copied: ${result.copied} | Skipped: ${result.skipped} | Verified: ${result.verified} | Failed: ${result.failed}`
  );
}

// Run CLI only when executed directly (allows importing in unit tests)
const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).includes("archive-legacy-git-manuscripts");

if (isDirectRun) {
  main().catch((err) => {
    console.error("\nARCHIVAL STOPPED SAFELY:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
