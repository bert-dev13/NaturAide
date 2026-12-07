import pool from "../src/lib/db";
import { createSessionToken, COOKIE_NAME } from "../src/lib/auth";
import { GET as communityPlantsGet } from "../src/app/api/community/plants/route";
import { GET as communityPlantDetailGet } from "../src/app/api/community/plants/[slug]/route";
import { GET as researcherPlantsGet } from "../src/app/api/researcher/plants/route";
import { GET as plantsSearchGet } from "../src/app/api/plants/search/route";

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
  console.log("ROLE-BASED PLANT VISIBILITY — SERVER-SIDE VERIFICATION SUITE");
  console.log("=================================================================\n");

  const [commUsers]: any = await pool.query("SELECT id, email, role, name FROM users WHERE role = 'COMMUNITY' LIMIT 1");
  const [resUsers]: any = await pool.query("SELECT id, email, role, name FROM users WHERE role = 'RESEARCHER' LIMIT 1");
  const [revUsers]: any = await pool.query("SELECT id, email, role, name FROM users WHERE role = 'REVIEWER' LIMIT 1");

  const commUser = commUsers[0];
  const resUser = resUsers[0];
  const revUser = revUsers[0];

  assert(!!commUser && !!resUser && !!revUser, "Test accounts exist for COMMUNITY, RESEARCHER, and REVIEWER");

  // Ensure community user has an eligible screening record for API access
  const [scr]: any = await pool.query(
    "SELECT id FROM community_health_screenings WHERE userId = ? AND evaluationResult = 'ELIGIBLE_TO_CONTINUE' LIMIT 1",
    [commUser.id]
  );
  if (scr.length === 0) {
    await pool.query(
      `INSERT INTO community_health_screenings (userId, responsesJson, evaluationResult, reasonSummary)
       VALUES (?, '{}', 'ELIGIBLE_TO_CONTINUE', 'Test eligible screening')`,
      [commUser.id]
    );
  }

  const commToken = await createSessionToken(commUser);
  const resToken = await createSessionToken(resUser);
  const revToken = await createSessionToken(revUser);

  // 1. COMMUNITY ROLE — PITAHC ONLY
  console.log("[1/3] Testing COMMUNITY Role (PITAHC-Only Server Enforcement)...");
  const commListRes = await communityPlantsGet(
    new Request("http://localhost:3000/api/community/plants?all=true", {
      headers: { Cookie: `${COOKIE_NAME}=${commToken}` },
    })
  );
  const commListData = await commListRes.json();
  assert(commListRes.status === 200, "GET /api/community/plants returns 200 OK");
  assert(commListData.plants.length === 10, `Community receives strictly 10 PITAHC plants even with ?all=true (got ${commListData.plants.length})`);
  assert(
    commListData.plants.every((p: any) => Boolean(p.is_pitahc)),
    "Every plant returned to Community has is_pitahc = true"
  );
  assert(
    !commListData.plants.some((p: any) => p.id === "calabash" || p.id === "ginger" || p.id === "turmeric"),
    "Non-PITAHC plants (Calabash, Ginger, Turmeric) excluded from Community listing"
  );

  const commCalabashRes = await communityPlantDetailGet(
    new Request("http://localhost:3000/api/community/plants/calabash", {
      headers: { Cookie: `${COOKIE_NAME}=${commToken}` },
    }),
    { params: Promise.resolve({ slug: "calabash" }) }
  );
  assert(commCalabashRes.status === 404, `Direct Community access to non-PITAHC 'calabash' blocked with 404 (got ${commCalabashRes.status})`);

  const commSambongRes = await communityPlantDetailGet(
    new Request("http://localhost:3000/api/community/plants/sambong", {
      headers: { Cookie: `${COOKIE_NAME}=${commToken}` },
    }),
    { params: Promise.resolve({ slug: "sambong" }) }
  );
  assert(commSambongRes.status === 200, `Direct Community access to PITAHC 'sambong' allowed with 200 (got ${commSambongRes.status})`);

  // 2. RESEARCHER ROLE — FULL BOTANICAL REGISTRY
  console.log("\n[2/3] Testing RESEARCHER Role (Complete 23-Plant Catalog)...");
  const resListRes = await researcherPlantsGet(
    new Request("http://localhost:3000/api/researcher/plants", {
      headers: { Cookie: `${COOKIE_NAME}=${resToken}` },
    })
  );
  const resListData = await resListRes.json();
  assert(resListRes.status === 200, "GET /api/researcher/plants returns 200 for RESEARCHER");
  assert(resListData.plants.length === 23, `Researcher receives complete 23-plant catalog (got ${resListData.plants.length})`);
  assert(
    resListData.plants.some((p: any) => p.id === "calabash") &&
      resListData.plants.some((p: any) => p.id === "malunggay") &&
      resListData.plants.some((p: any) => p.id === "sambong"),
    "Researcher can access both non-PITAHC (Calabash, Malunggay) and PITAHC (Sambong) plants"
  );

  // 3. REVIEWER ROLE — FULL BOTANICAL REGISTRY INCLUDING NON-PITAHC PROJECTS
  console.log("\n[3/3] Testing REVIEWER Role (Complete 23-Plant Catalog & Non-PITAHC Details)...");
  const revListRes = await researcherPlantsGet(
    new Request("http://localhost:3000/api/researcher/plants", {
      headers: { Cookie: `${COOKIE_NAME}=${revToken}` },
    })
  );
  const revListData = await revListRes.json();
  assert(revListRes.status === 200, "GET /api/researcher/plants returns 200 for REVIEWER");
  assert(revListData.plants.length === 23, `Reviewer receives complete 23-plant catalog (got ${revListData.plants.length})`);

  const revCalabashDetail = await plantsSearchGet(
    new Request("http://localhost:3000/api/plants/search?id=calabash", {
      headers: { Cookie: `${COOKIE_NAME}=${revToken}` },
    })
  );
  const revCalabashData = await revCalabashDetail.json();
  assert(revCalabashDetail.status === 200, "Reviewer can inspect non-PITAHC plant details (Calabash) via /api/plants/search");
  assert(
    revCalabashData.plant?.scientificName === "Crescentia cujete L.",
    `Calabash details returned accurately for Reviewer (${revCalabashData.plant?.scientificName})`
  );

  console.log("\n=================================================================");
  console.log(`VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================================");
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
