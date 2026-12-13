/**
 * Automated Community Portal Integrity, Scientific Verification & Edge-Case Audit Suite
 *
 * Non-destructive: runs read-only SQL checks and pure logic assertions.
 * Never modifies production or local user data. Uses pure ASCII output.
 */
import assert from "node:assert/strict";
import pool from "../src/lib/db";
import { buildConcernSqlClause, PLANT_USE_CATEGORY_RULES } from "../src/lib/plant-use-categories";
import { evaluateHealthScreening } from "../src/lib/safety-server";
import { buildGoogleMapsDirectionsUrl } from "../src/lib/facility-directions";
import { validateSavePayload } from "../src/lib/community-save-validation";

async function run() {
  console.log("=== COMMUNITY PORTAL AUTOMATED AUDIT SUITE ===\n");

  // 1. DOH/PITAHC Medicinal Plant Verification Rule
  const [pitahcRows]: any = await pool.query(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN is_pitahc = 1 THEN 1 ELSE 0 END) AS verified FROM plants"
  );
  const totalPlants = Number(pitahcRows[0].total);
  const verifiedPlants = Number(pitahcRows[0].verified);
  assert.ok(verifiedPlants >= 10, `Expected at least 10 DOH/PITAHC verified plants, got ${verifiedPlants}`);
  console.log(`[PASS] [1/7] DOH/PITAHC plant catalog verified (${verifiedPlants} verified / ${totalPlants} total)`);

  // 2. Therapeutic-Use Filters (Urinary & Kidney, Blood Sugar, Pain & Comfort, Joint & Uric Acid)
  const requiredConcerns = ["kidney", "blood-sugar", "pain", "joint"];
  for (const id of requiredConcerns) {
    const rule = PLANT_USE_CATEGORY_RULES.find((r) => r.id === id);
    assert.ok(rule, `Missing therapeutic filter rule: ${id}`);
    const sqlClause = buildConcernSqlClause(id);
    assert.ok(sqlClause, `Failed to build SQL clause for concern: ${id}`);
    const [matched]: any = await pool.query(
      `SELECT p.commonName FROM plants p WHERE p.is_pitahc = 1 AND ${sqlClause.clause}`,
      sqlClause.params
    );
    assert.ok(matched.length > 0, `Therapeutic filter '${rule.label}' returned 0 DOH plants`);
    console.log(`       - ${rule.label}: ${matched.map((r: any) => r.commonName).join(", ")}`);
  }
  console.log("[PASS] [2/7] All 4 critical therapeutic-use filters match verified DOH plants");

  // 3. Deterministic 1-to-1 Regulatory Join on Commercial Herbal Products (no GROUP BY, no row mixing)
  const [products]: any = await pool.query(`
    SELECT hp.id, hp.slug, hp.name,
           prr.id AS regulatoryId,
           prr.registrationNumber, prr.registrationStatus, prr.regulatoryAgency, prr.verification_status
    FROM herbal_products hp
    LEFT JOIN (
      SELECT prr1.id, prr1.productId, prr1.registrationNumber, prr1.registrationStatus,
             prr1.regulatoryAgency, prr1.verification_status
      FROM product_regulatory_records prr1
      INNER JOIN (
        SELECT productId, MAX(id) AS latestId
        FROM product_regulatory_records
        GROUP BY productId
      ) latest_prr ON prr1.id = latest_prr.latestId
    ) prr ON prr.productId = hp.id
    WHERE hp.publicationStatus IN ('VERIFIED', 'PUBLISHED') AND hp.isPublished = 1
    ORDER BY hp.name ASC
  `);
  const [expectedCountRows]: any = await pool.query(
    "SELECT COUNT(*) AS cnt FROM herbal_products WHERE publicationStatus IN ('VERIFIED', 'PUBLISHED') AND isPublished = 1"
  );
  assert.equal(products.length, Number(expectedCountRows[0].cnt), "Regulatory join must not drop or duplicate products");
  assert.ok(products.length > 0, "Expected published commercial herbal products");

  // Confirm MAX(id) matches regulatory-verification-service canonical ORDER BY id DESC LIMIT 1
  const [canonicalRegRows]: any = await pool.query(`
    SELECT hp.id,
           (SELECT pr2.id FROM product_regulatory_records pr2 WHERE pr2.productId = hp.id ORDER BY pr2.id DESC LIMIT 1) AS canonicalRegId
    FROM herbal_products hp
    WHERE hp.publicationStatus IN ('VERIFIED', 'PUBLISHED') AND hp.isPublished = 1
    ORDER BY hp.name ASC
  `);
  assert.equal(canonicalRegRows.length, products.length);
  for (let i = 0; i < products.length; i++) {
    assert.equal(
      products[i].regulatoryId ?? null,
      canonicalRegRows[i].canonicalRegId ?? null,
      `Regulatory record mismatch for product ${products[i].id}`
    );
  }

  const [dups]: any = await pool.query(`
    SELECT name, COUNT(*) AS cnt
    FROM herbal_products
    WHERE publicationStatus IN ('VERIFIED', 'PUBLISHED') AND isPublished = 1
    GROUP BY name
    HAVING cnt > 1
  `);
  assert.equal(dups.length, 0, `Found duplicate published products: ${JSON.stringify(dups)}`);
  console.log(`[PASS] [3/7] Herbal Products 1-to-1 regulatory join & canonical MAX(id) parity: ${products.length} published, 0 duplicates`);

  // 4. Saved Products Query (canonical visibility + 1-to-1 regulatory join + primary plant subquery)
  await pool.query(`
    SELECT hp.id, hp.slug, hp.name,
           prr.registrationNumber,
           (
             SELECT p.commonName
             FROM product_plants pp
             JOIN plants p ON pp.plantId = p.id
             WHERE pp.productId = hp.id
             ORDER BY pp.isPrimary DESC, pp.id ASC
             LIMIT 1
           ) as plantName,
           sp.createdAt as savedAt
    FROM saved_products sp
    JOIN herbal_products hp ON sp.productId = hp.id
    LEFT JOIN (
      SELECT prr1.productId, prr1.registrationNumber
      FROM product_regulatory_records prr1
      INNER JOIN (
        SELECT productId, MAX(id) AS latestId
        FROM product_regulatory_records
        GROUP BY productId
      ) latest_prr ON prr1.id = latest_prr.latestId
    ) prr ON hp.id = prr.productId
    WHERE sp.userId = -1 AND hp.publicationStatus IN ('VERIFIED', 'PUBLISHED') AND hp.isPublished = 1
    ORDER BY sp.createdAt DESC
  `);
  console.log("[PASS] [4/7] Saved Products canonical visibility + 1-to-1 regulatory + primary plant query executed cleanly");

  // 5. Save API Input Validation Edge Cases
  const invalidPayloads: unknown[] = [
    null,
    undefined,
    [],
    {},
    { type: "invalid", id: "1" },
    { type: "plant" },
    { type: "plant", id: null },
    { type: "plant", id: "" },
    { type: "plant", id: "   " },
    { type: "plant", id: {} },
    { type: "plant", id: ["lagundi"] },
    { type: "plant", id: true },
    { type: "plant", id: -1 },
    { type: "plant", id: 1.5 },
    { type: "guide", id: "" },
    { type: "guide", id: "   " },
    { type: "guide", id: "abc" },
    { type: "guide", id: "1abc" },
    { type: "guide", id: "0" },
    { type: "guide", id: "-5" },
    { type: "guide", id: -5 },
    { type: "guide", id: "1.5" },
    { type: "guide", id: 1.5 },
    { type: "guide", id: [1] },
    { type: "guide", id: { id: 1 } },
    { type: "product", id: null },
    { type: "product", id: "   " },
    { type: "product", id: [] },
  ];
  for (const payload of invalidPayloads) {
    const res = validateSavePayload(payload);
    assert.equal(res.valid, false, `Expected invalid payload to fail: ${JSON.stringify(payload)}`);
  }

  // Valid save payloads
  const vPlant = validateSavePayload({ type: "plant", id: " lagundi " });
  assert.deepEqual(vPlant, { valid: true, type: "plant", id: "lagundi" });
  const vGuideStr = validateSavePayload({ type: "guide", id: " 42 " });
  assert.deepEqual(vGuideStr, { valid: true, type: "guide", id: 42 });
  const vGuideNum = validateSavePayload({ type: "guide", id: 7 });
  assert.deepEqual(vGuideNum, { valid: true, type: "guide", id: 7 });
  const vProd = validateSavePayload({ type: "product", id: "prod-123" });
  assert.deepEqual(vProd, { valid: true, type: "product", id: "prod-123" });
  console.log(`[PASS] [5/7] Save API validation verified (${invalidPayloads.length} invalid edge cases rejected, 4 valid accepted)`);

  // 6. Health Screening Deterministic Safety Scoring
  const lowRisk = evaluateHealthScreening({
    ageGroup: "ADULT",
    age: 30,
    healthConcern: "Cough, Colds & Breathing",
    currentMedications: [],
    medicationDetails: "",
    knownAllergies: [],
    allergyDetails: "",
    isPregnantOrLactating: false,
    hasSevereSymptoms: false,
    hasOrganFailure: false,
  });
  assert.equal(lowRisk.result, "ELIGIBLE_TO_CONTINUE");

  const highRisk = evaluateHealthScreening({
    ageGroup: "ADULT",
    age: 30,
    healthConcern: "Cough, Colds & Breathing",
    currentMedications: ["blood_thinners"],
    medicationDetails: "",
    knownAllergies: [],
    allergyDetails: "",
    isPregnantOrLactating: true,
    hasSevereSymptoms: true,
    hasOrganFailure: false,
  });
  assert.equal(highRisk.result, "PROFESSIONAL_GUIDANCE_REQUIRED");
  console.log("[PASS] [6/7] Health Screening deterministic risk scoring verified (low-risk & high-risk)");

  // 7. Healthcare Facilities GPS-Origin Google Maps Directions Builder
  const withGps = buildGoogleMapsDirectionsUrl({
    destinationLat: 17.6132,
    destinationLng: 121.727,
    originLat: 17.6,
    originLng: 121.7,
  });
  const withGpsUrl = new URL(withGps);
  assert.equal(withGpsUrl.searchParams.get("origin"), "17.6,121.7");
  assert.equal(withGpsUrl.searchParams.get("destination"), "17.6132,121.727");

  const withoutGps = buildGoogleMapsDirectionsUrl({
    destinationLat: 17.6132,
    destinationLng: 121.727,
  });
  assert.equal(new URL(withoutGps).searchParams.get("origin"), null);
  console.log("[PASS] [7/7] Healthcare Facilities GPS directions verified (real origin when GPS set, no fake origin when absent)");

  console.log("\nALL 7 COMMUNITY PORTAL AUDIT CHECKS PASSED!");
  await pool.end();
}

run().catch(async (err) => {
  console.error("COMMUNITY AUDIT FAILED:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
