/**
 * Resumable, idempotent, SHA-256 checksum-verified migration script to copy
 * legacy local manuscripts (`storage/manuscripts/`) and research uploads
 * (`public/uploads/research/`) into the persistent Railway Volume configured
 * via `UPLOAD_STORAGE_DIR` (e.g., `/data/uploads`).
 *
 * Safeguards:
 * - Never deletes original files.
 * - Never overwrites an existing destination file with different content
 *   (identical SHA-256 is skipped as already migrated; differing content is
 *   disambiguated with a short hash suffix).
 * - Verifies SHA-256 checksum after every copy before updating MySQL paths.
 * - Supports `--dry-run` to preview all actions without touching disk or DB.
 *
 * Usage:
 *   UPLOAD_STORAGE_DIR=/data/uploads npx tsx scripts/migrate-uploads-to-volume.ts --dry-run
 *   UPLOAD_STORAGE_DIR=/data/uploads npx tsx scripts/migrate-uploads-to-volume.ts
 */
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import pool from "../src/lib/db";
import {
  getLegacyManuscriptProjectDir,
  getLegacyResearchUploadsDir,
  getManuscriptProjectDir,
  getResearchUploadsDir,
  getUploadStorageRoot,
  toPortableManuscriptPath,
} from "../src/lib/upload-storage";

const DRY_RUN = process.argv.includes("--dry-run");

async function sha256File(filePath: string): Promise<string> {
  const buf = await fsp.readFile(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function copyVerified(
  srcPath: string,
  destDir: string,
  desiredFileName: string
): Promise<{ destPath: string; finalFileName: string; status: "COPIED" | "SKIPPED_IDENTICAL" | "DRY_RUN" }> {
  const srcHash = await sha256File(srcPath);
  let finalFileName = path.basename(desiredFileName);
  let destPath = path.join(destDir, finalFileName);

  if (fs.existsSync(destPath)) {
    const destHash = await sha256File(destPath);
    if (destHash === srcHash) {
      return { destPath, finalFileName, status: "SKIPPED_IDENTICAL" };
    }
    const ext = path.extname(finalFileName);
    const stem = path.basename(finalFileName, ext);
    finalFileName = `${stem}_${srcHash.slice(0, 8)}${ext}`;
    destPath = path.join(destDir, finalFileName);
  }

  if (DRY_RUN) {
    return { destPath, finalFileName, status: "DRY_RUN" };
  }

  await fsp.mkdir(destDir, { recursive: true });
  await fsp.copyFile(srcPath, destPath);

  const copiedHash = await sha256File(destPath);
  if (copiedHash !== srcHash) {
    await fsp.unlink(destPath).catch(() => {});
    throw new Error(`Checksum mismatch after copying ${srcPath} -> ${destPath}`);
  }

  return { destPath, finalFileName, status: "COPIED" };
}

async function migrateManuscripts() {
  console.log("\n=== 1. Migrating Research Manuscripts ===");
  const [rows]: any = await pool.query(
    `SELECT id, projectId, fileName, storagePath FROM research_manuscripts WHERE storagePath IS NOT NULL AND storagePath != ''`
  );

  let copied = 0;
  let skipped = 0;
  let missing = 0;

  for (const row of rows || []) {
    const projectId = Number(row.projectId);
    const stored = String(row.storagePath);
    const baseName = path.basename(stored.replace(/\\/g, "/"));
    const targetDir = getManuscriptProjectDir(projectId);

    // Locate source file (exact path or legacy storage/manuscripts/project-<id>/<baseName>)
    let srcPath: string | null = null;
    if (fs.existsSync(stored)) {
      srcPath = stored;
    } else {
      const legacyCandidate = path.join(getLegacyManuscriptProjectDir(projectId), baseName);
      if (fs.existsSync(legacyCandidate)) srcPath = legacyCandidate;
    }

    if (!srcPath) {
      // Check if already in persistent target dir
      const alreadyInTarget = path.join(targetDir, baseName);
      if (fs.existsSync(alreadyInTarget)) {
        const portable = toPortableManuscriptPath(projectId, baseName);
        if (stored !== portable && !DRY_RUN) {
          await pool.query("UPDATE research_manuscripts SET storagePath = ? WHERE id = ?", [portable, row.id]);
        }
        skipped++;
        console.log(`  [OK] Project ${projectId}: already in persistent volume (${portable})`);
      } else {
        missing++;
        console.warn(`  [MISSING] Project ${projectId}: source file not found (${stored})`);
      }
      continue;
    }

    const res = await copyVerified(srcPath, targetDir, baseName);
    const portablePath = toPortableManuscriptPath(projectId, res.finalFileName);

    if (!DRY_RUN && stored !== portablePath) {
      await pool.query("UPDATE research_manuscripts SET storagePath = ? WHERE id = ?", [
        portablePath,
        row.id,
      ]);
    }

    if (res.status === "COPIED" || res.status === "DRY_RUN") copied++;
    else skipped++;

    console.log(`  [${res.status}] Project ${projectId}: ${srcPath} -> ${res.destPath} (db: ${portablePath})`);
  }

  console.log(`Manuscripts summary: copied=${copied}, skipped=${skipped}, missing=${missing}`);
}

async function migrateResearchUploads() {
  console.log("\n=== 2. Migrating Research Attachments (public/uploads/research) ===");
  const legacyDir = getLegacyResearchUploadsDir();
  const targetDir = getResearchUploadsDir();

  if (!fs.existsSync(legacyDir)) {
    console.log("  No legacy public/uploads/research directory found — nothing to copy.");
    return;
  }

  const entries = await fsp.readdir(legacyDir, { withFileTypes: true });
  let copied = 0;
  let skipped = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const srcPath = path.join(legacyDir, entry.name);
    const res = await copyVerified(srcPath, targetDir, entry.name);
    if (res.status === "COPIED" || res.status === "DRY_RUN") copied++;
    else skipped++;
    console.log(`  [${res.status}] ${entry.name} -> ${res.destPath}`);
  }

  console.log(`Research uploads summary: copied=${copied}, skipped=${skipped}`);
}

(async () => {
  console.log(`Persistent upload root: ${getUploadStorageRoot()}`);
  console.log(`Mode: ${DRY_RUN ? "DRY RUN (no disk or DB changes)" : "LIVE MIGRATION (originals preserved)"}`);
  await migrateManuscripts();
  await migrateResearchUploads();
  await pool.end();
  console.log("\nDone.");
})().catch(async (err) => {
  console.error("Migration failed:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
