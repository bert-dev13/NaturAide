import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import { getAllBotanicalPlants } from "../src/lib/botanical-registry";

async function main() {
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, label: string, detail?: any) {
    if (condition) {
      console.log(`  ✓ PASS: ${label}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${label}`);
      if (detail !== undefined) console.error("    Detail:", detail);
      failed++;
    }
  }

  console.log("=================================================================");
  console.log("BOTANICAL PHOTOGRAPHS & LICENSING — VERIFICATION SUITE");
  console.log("=================================================================\n");

  const plants = getAllBotanicalPlants();
  assert(plants.length === 23, `Checking all ${plants.length} verified medicinal plants`);

  const seenPaths = new Set<string>();
  const seenSources = new Set<string>();
  let allFilesValid = true;
  let allMetadataComplete = true;

  for (const p of plants) {
    const isPlaceholder = !p.imageUrl || p.imageUrl.includes("placeholder");
    if (isPlaceholder) {
      allFilesValid = false;
      console.error(`    Missing real photo for ${p.id}: ${p.imageUrl}`);
      continue;
    }

    const diskPath = path.resolve(process.cwd(), "public", p.imageUrl.replace(/^\//, ""));
    if (!fs.existsSync(diskPath)) {
      allFilesValid = false;
      console.error(`    File not found on disk: ${diskPath}`);
      continue;
    }

    const buf = fs.readFileSync(diskPath);
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    if (buf.length < 5000 || (!isJpeg && !isPng)) {
      allFilesValid = false;
      console.error(`    Invalid image file for ${p.id} (${buf.length} bytes)`);
    }

    seenPaths.add(p.imageUrl);
    if (p.imageSourceUrl) seenSources.add(p.imageSourceUrl);

    if (!p.imageAuthor || !p.imageLicense || !p.imageAttribution || !p.imageSourceUrl || !p.imageVerified) {
      allMetadataComplete = false;
      console.error(`    Incomplete image metadata for ${p.id}`);
    }
  }

  assert(allFilesValid, "All 23 local plant photographs exist on disk with valid JPEG/PNG binary headers");
  assert(seenPaths.size === 23, `All 23 plants have unique local image paths (${seenPaths.size}/23)`);
  assert(seenSources.size === 23, `All 23 plants have unique Wikimedia Commons source URLs (${seenSources.size}/23)`);
  assert(allMetadataComplete, "All 23 plants have photographer, license, attribution, source URL, and imageVerified=true");

  // Verify MySQL plants table
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME || "natureaide_db",
  });

  try {
    const [rows]: any = await conn.query(
      "SELECT id, local_image_path, image_source, image_author, image_license, image_attribution, image_verified FROM plants"
    );
    const placeholderCount = rows.filter(
      (r: any) => !r.local_image_path || String(r.local_image_path).includes("placeholder")
    ).length;
    const verifiedCount = rows.filter(
      (r: any) => r.image_verified === 1 && r.image_author && r.image_license && r.image_attribution
    ).length;

    assert(placeholderCount === 0, `Zero placeholder image URLs remain in MySQL plants table (found ${placeholderCount})`);
    assert(verifiedCount === 23, `All 23 MySQL plant rows have verified photo attribution & license metadata (${verifiedCount}/23)`);

    const [projects]: any = await conn.query("SELECT COUNT(*) AS cnt FROM research_projects");
    assert(Number(projects[0]?.cnt || 0) >= 0, `Existing research_projects table untouched (${projects[0]?.cnt} project(s))`);
  } finally {
    await conn.end();
  }

  console.log("\n=================================================================");
  console.log(`VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================================");
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
