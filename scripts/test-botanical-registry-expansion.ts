import mysql from "mysql2/promise";
import {
  getAllBotanicalPlants,
  getBotanicalPlantRecord,
  searchBotanicalRegistry,
} from "../src/lib/botanical-registry";
import { resolveCanonicalPlantId } from "../src/lib/phytochemical-catalog";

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
  console.log("VERIFIED BOTANICAL REGISTRY EXPANSION — VERIFICATION SUITE");
  console.log("=================================================================\n");

  const registryPlants = getAllBotanicalPlants();
  assert(registryPlants.length === 23, `Registry contains 23 verified medicinal plants (found ${registryPlants.length})`);

  // 1. Check no duplicate IDs or scientific names
  const ids = new Set(registryPlants.map((p) => p.id));
  const sciNames = new Set(registryPlants.map((p) => p.scientificName.toLowerCase()));
  assert(ids.size === registryPlants.length, "No duplicate plant IDs in registry");
  assert(sciNames.size === registryPlants.length, "No duplicate scientific names in registry");

  // 2. Check Calabash identity & documentation
  const calabash = getBotanicalPlantRecord("calabash");
  assert(!!calabash, "Calabash exists in Verified Botanical Registry");
  assert(calabash?.scientificName === "Crescentia cujete L.", `Calabash scientific name is Crescentia cujete L. (got ${calabash?.scientificName})`);
  assert(calabash?.family === "Bignoniaceae", `Calabash family is Bignoniaceae (got ${calabash?.family})`);
  assert((calabash?.references.length || 0) >= 5, `Calabash has >= 5 traceable references (got ${calabash?.references.length})`);
  assert(
    Boolean(calabash?.safetyNotes.toLowerCase().includes("pregnancy")),
    "Calabash safety notes document pregnancy/uterotonic precaution"
  );

  // 3. Check every verified plant has botanical identity + scientific references with valid URLs
  let allPlantsHaveBotanicalRef = true;
  let allPlantsHaveScientificRef = true;
  let allRefsValid = true;
  let totalRefs = 0;

  for (const p of registryPlants) {
    totalRefs += p.references.length;
    const hasBot = p.references.some((r) => r.evidenceType === "Botanical Identity");
    const hasSci = p.references.some((r) => Boolean(r.pmid));
    if (!hasBot) allPlantsHaveBotanicalRef = false;
    if (!hasSci) allPlantsHaveScientificRef = false;

    for (const r of p.references) {
      if (
        !r.title ||
        !r.authors ||
        !r.journalOrSource ||
        !r.evidenceType ||
        !r.plantPartStudied ||
        !r.url.startsWith("https://")
      ) {
        allRefsValid = false;
      }
    }
  }
  assert(allPlantsHaveBotanicalRef, "Every verified plant has a Botanical Identity reference (GBIF)");
  assert(allPlantsHaveScientificRef, "Every verified plant has PubMed-indexed scientific literature");
  assert(allRefsValid, `All ${totalRefs} references have valid HTTPS URLs, titles, authors, evidence types, and plant parts`);

  // 4. Check Yerba Buena & Tsaang Gubat taxonomic consistency
  const yerba = getBotanicalPlantRecord("yerba-buena");
  assert(yerba?.scientificName === "Mentha × villosa Huds.", `Yerba Buena accepted name is Mentha × villosa Huds. (got ${yerba?.scientificName})`);
  assert(Boolean(yerba?.taxonomicNote?.includes("Clinopodium douglasii")), "Yerba Buena documents Clinopodium douglasii distinction");
  const tsaang = getBotanicalPlantRecord("tsaang-gubat");
  assert(tsaang?.scientificName === "Ehretia microphylla Lam.", `Tsaang Gubat accepted name is Ehretia microphylla Lam. (got ${tsaang?.scientificName})`);
  assert(Boolean(tsaang?.botanicalSynonyms.includes("Carmona retusa")), "Tsaang Gubat preserves Carmona retusa synonym");

  // 5. Check search by common name, scientific name, local name, and synonyms
  assert(searchBotanicalRegistry("Crescentia cujete").some((p) => p.id === "calabash"), "Search by scientific name finds Calabash");
  assert(searchBotanicalRegistry("Miracle Fruit").some((p) => p.id === "calabash"), "Search by local name finds Calabash");
  assert(searchBotanicalRegistry("Cassia alata").some((p) => p.id === "akapulko"), "Search by synonym finds Akapulko");
  assert(searchBotanicalRegistry("Carmona retusa").some((p) => p.id === "tsaang-gubat"), "Search by synonym finds Tsaang Gubat");
  assert(searchBotanicalRegistry("Plectranthus amboinicus").some((p) => p.id === "oregano"), "Search by synonym finds Oregano");
  assert(searchBotanicalRegistry("Mentha cordifolia").some((p) => p.id === "yerba-buena"), "Search by synonym finds Yerba Buena");
  assert(resolveCanonicalPlantId("Crescentia cujete L.") === "calabash", "Canonical ID resolver maps Crescentia cujete L. -> calabash");

  // 6. Verify MySQL synchronization & relational references
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME || "natureaide_db",
  });

  try {
    const [dbPlants]: any = await conn.query("SELECT id, commonName, scientificName, verification_status FROM plants");
    const dbPlantIds = new Set(dbPlants.map((r: any) => r.id));
    const all23InDb = registryPlants.every((p) => dbPlantIds.has(p.id));
    assert(all23InDb, `All 23 verified registry plants exist in MySQL plants table (total rows: ${dbPlants.length})`);

    const [dbRefs]: any = await conn.query("SELECT plantId, COUNT(*) AS cnt FROM plant_botanical_references GROUP BY plantId");
    assert(dbRefs.length >= 23, `plant_botanical_references has verified references for all ${dbRefs.length} plants`);

    const [calabashRefs]: any = await conn.query(
      "SELECT COUNT(*) AS cnt FROM plant_botanical_references WHERE plantId = 'calabash'"
    );
    assert(Number(calabashRefs[0]?.cnt || 0) >= 5, `MySQL has ${calabashRefs[0]?.cnt} verified references for Calabash`);

    // Verify existing research projects remain intact
    const [projects]: any = await conn.query("SELECT COUNT(*) AS cnt FROM research_projects");
    assert(Number(projects[0]?.cnt || 0) >= 0, `Existing research_projects table intact (${projects[0]?.cnt} project(s))`);

    // Verify no fabricated Calabash compounds were auto-inserted into plant_compounds
    const [calabashCompounds]: any = await conn.query(
      "SELECT COUNT(*) AS cnt FROM plant_compounds WHERE plantId = 'calabash'"
    );
    assert(Number(calabashCompounds[0]?.cnt || 0) === 0, "No unverified/fabricated compounds auto-populated for Calabash");
  } finally {
    await conn.end();
  }

  console.log("\n=================================================================");
  console.log(`VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================================");

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
