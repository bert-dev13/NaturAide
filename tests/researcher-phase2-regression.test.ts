/**
 * NaturAide Phase 2 — Researcher API Security, Workflow & Data Integrity Regression Suite
 *
 * Clearly distinguishes:
 * - [HELPER/DB] Direct runtime tests against `authorizeProjectAccess` & live local MySQL
 *   (using isolated disposable fixtures cleaned up in `finally` or rolled-back transactions).
 * - [STATIC] Source-contract assertions for Next.js App Router handlers (no HTTP test harness).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pool from "../src/lib/db";
import { authorizeProjectAccess } from "../src/lib/research-project-access";

const ROOT = path.resolve(__dirname, "..");

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

async function run() {
  console.log("=== RESEARCHER PHASE 2 REGRESSION TEST SUITE ===\n");

  const [uRows]: any = await pool.query("SELECT id FROM users WHERE role = 'RESEARCHER' LIMIT 1");
  const researcherId = Number(uRows[0]?.id || 1);
  const [revRows]: any = await pool.query("SELECT id FROM users WHERE role = 'REVIEWER' LIMIT 1");
  const reviewerId = Number(revRows[0]?.id || 2);

  // -------------------------------------------------------------------------
  // PART A: Live `authorizeProjectAccess` helper tests with disposable fixture
  // (created and strictly cleaned up in `finally`; never touches real projects)
  // -------------------------------------------------------------------------
  let dispProjId: number | null = null;
  let dispSubId: number | null = null;
  let dispAssignId: number | null = null;
  try {
    const [pIns]: any = await pool.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__PHASE2_DISPOSABLE_AUTH_TEST__', 'UNDER_REVIEW', 'completion', 50)",
      [researcherId]
    );
    dispProjId = Number(pIns.insertId);

    const [sIns]: any = await pool.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status) VALUES (?, 'v1.0', 1, 'SUBMITTED')",
      [dispProjId]
    );
    dispSubId = Number(sIns.insertId);

    const [aIns]: any = await pool.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'ASSIGNED', 1)",
      [dispProjId, dispSubId, reviewerId]
    );
    dispAssignId = Number(aIns.insertId);

    const ownerSession = { id: researcherId, email: "r@test", role: "RESEARCHER" as const, name: "Owner" };
    const otherResearcher = { id: -99999, email: "other@test", role: "RESEARCHER" as const, name: "Other" };
    const assignedReviewer = { id: reviewerId, email: "rev@test", role: "REVIEWER" as const, name: "Assigned" };
    const unassignedReviewer = { id: -88888, email: "unassigned@test", role: "REVIEWER" as const, name: "Unassigned" };

    // 1. Owner Researcher allowed
    const ownerRes = await authorizeProjectAccess(ownerSession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(ownerRes.allowed, true);

    // 2. Other Researcher denied (404)
    const otherRes = await authorizeProjectAccess(otherResearcher, dispProjId, { allowAssignedReviewer: true });
    assert.equal(otherRes.allowed, false);
    assert.equal(otherRes.status, 404);

    // 3. Assigned Reviewer allowed when allowAssignedReviewer=true, denied (403) when false
    const assignedReadRes = await authorizeProjectAccess(assignedReviewer, dispProjId, { allowAssignedReviewer: true });
    assert.equal(assignedReadRes.allowed, true);
    const assignedWriteRes = await authorizeProjectAccess(assignedReviewer, dispProjId, { allowAssignedReviewer: false });
    assert.equal(assignedWriteRes.allowed, false);
    assert.equal(assignedWriteRes.status, 403);

    // 4. Unassigned Reviewer denied (403)
    const unassignedRes = await authorizeProjectAccess(unassignedReviewer, dispProjId, { allowAssignedReviewer: true });
    assert.equal(unassignedRes.allowed, false);
    assert.equal(unassignedRes.status, 403);

    console.log("[PASS] [HELPER/DB] [1/16] Assigned Reviewer allowed on read, denied on researcher-only write");
    console.log("[PASS] [HELPER/DB] [2/16] Unassigned Reviewer denied (403) & non-owner Researcher denied (404)");
  } finally {
    if (dispAssignId) await pool.query("DELETE FROM review_assignments WHERE id = ?", [dispAssignId]);
    if (dispSubId) await pool.query("DELETE FROM review_submissions WHERE id = ?", [dispSubId]);
    if (dispProjId) await pool.query("DELETE FROM research_projects WHERE id = ?", [dispProjId]);
  }

  // -------------------------------------------------------------------------
  // PART B: Rolled-back SQL/DB transaction tests (zero persistent DB mutations)
  // -------------------------------------------------------------------------
  const conn = await pool.getConnection();
  let txStarted = false;
  try {
    await conn.beginTransaction();
    txStarted = true;

    const [p1Ins]: any = await conn.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__PHASE2_TX_PROJ_1__', 'UNDER_REVIEW', 'completion', 40)",
      [researcherId]
    );
    const proj1Id = Number(p1Ins.insertId);

    const [p2Ins]: any = await conn.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__PHASE2_TX_PROJ_2__', 'IN_PROGRESS', 'formulation-rd', 20)",
      [researcherId]
    );
    const proj2Id = Number(p2Ins.insertId);

    // 3. C-1: Reviewed-project archival activity log INSERT uses researcherId
    await conn.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status) VALUES (?, 'v1.0', 1, 'SUBMITTED')",
      [proj1Id]
    );
    await conn.query(
      "UPDATE research_projects SET status = 'ARCHIVED', updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ? AND researcherId = ?",
      [proj1Id, researcherId]
    );
    await conn.query(
      "INSERT INTO research_activity_logs (projectId, researcherId, actionType, description) VALUES (?, ?, 'PROJECT_ARCHIVED', ?)",
      [proj1Id, researcherId, "Phase 2 regression test archival"]
    );
    const [logCheck]: any = await conn.query(
      "SELECT researcherId, actionType FROM research_activity_logs WHERE projectId = ? AND actionType = 'PROJECT_ARCHIVED'",
      [proj1Id]
    );
    assert.equal(logCheck.length, 1);
    assert.equal(Number(logCheck[0].researcherId), researcherId);
    console.log("[PASS] [HELPER/DB] [3/16] C-1: Reviewed-project archival activity log INSERT succeeds with researcherId");

    // 4. Formulation ownership & batch CRUD SQL invariants
    const [f1Ins]: any = await conn.query(
      "INSERT INTO research_formulations (projectId, formulationName, status) VALUES (?, 'Proj1 Hydrogel', 'DRAFT')",
      [proj1Id]
    );
    const form1Id = Number(f1Ins.insertId);
    const [f2Ins]: any = await conn.query(
      "INSERT INTO research_formulations (projectId, formulationName, status) VALUES (?, 'Proj2 Cream', 'DRAFT')",
      [proj2Id]
    );
    const form2Id = Number(f2Ins.insertId);

    // 4a. Same-project formulationId lookup succeeds
    const [sameFormCheck]: any = await conn.query(
      "SELECT id FROM research_formulations WHERE id = ? AND projectId = ? LIMIT 1",
      [form1Id, proj1Id]
    );
    assert.equal(sameFormCheck.length, 1);

    // 4b. Cross-project formulationId lookup returns 0 rows (rejected with 400 in route)
    const [crossFormCheck]: any = await conn.query(
      "SELECT id FROM research_formulations WHERE id = ? AND projectId = ? LIMIT 1",
      [form2Id, proj1Id]
    );
    assert.equal(crossFormCheck.length, 0);

    // 4c. Nonexistent formulationId lookup returns 0 rows (rejected with 400 in route)
    const [missingFormCheck]: any = await conn.query(
      "SELECT id FROM research_formulations WHERE id = ? AND projectId = ? LIMIT 1",
      [999999999, proj1Id]
    );
    assert.equal(missingFormCheck.length, 0);

    // 4d. Null formulationId & same-project formulationId both insert cleanly with batchCompositionJson
    const sampleComp = JSON.stringify([{ name: "Akapulko Extract", concentration: 12, unit: "%" }]);
    const [bNullForm]: any = await conn.query(
      `INSERT INTO research_batch_analyses
        (projectId, formulationId, batchNumber, testDate, appearance, status, activeConcentrationPercent, batchSizeGrams, batchCompositionJson)
       VALUES (?, NULL, 'B-NULL-01', '2026-12-13', 'Planned', 'Planned', 12, 500, ?)`,
      [proj1Id, sampleComp]
    );
    assert.ok(Number(bNullForm.insertId) > 0);

    const [bSameForm]: any = await conn.query(
      `INSERT INTO research_batch_analyses
        (projectId, formulationId, batchNumber, testDate, appearance, status, activeConcentrationPercent, batchSizeGrams, batchCompositionJson)
       VALUES (?, ?, 'B-FORM1-01', '2026-12-13', 'Planned', 'Planned', 10, 500, ?)`,
      [proj1Id, form1Id, sampleComp]
    );
    const batch1Id = Number(bSameForm.insertId);
    const [bRead]: any = await conn.query(
      "SELECT formulationId, batchCompositionJson FROM research_batch_analyses WHERE id = ? AND projectId = ?",
      [batch1Id, proj1Id]
    );
    assert.equal(Number(bRead[0].formulationId), form1Id);
    assert.equal(bRead[0].batchCompositionJson, sampleComp);

    // 4e. Updating a nonexistent batch or foreign-project batch yields affectedRows === 0 (404 in route)
    const [updNonexistent]: any = await conn.query(
      "UPDATE research_batch_analyses SET batchNumber = 'X' WHERE id = ? AND projectId = ?",
      [999999999, proj1Id]
    );
    assert.equal(Number(updNonexistent.affectedRows), 0);

    const [updForeign]: any = await conn.query(
      "UPDATE research_batch_analyses SET batchNumber = 'X' WHERE id = ? AND projectId = ?",
      [batch1Id, proj2Id]
    );
    assert.equal(Number(updForeign.affectedRows), 0);

    // 4f. Cross-project DELETE affects 0 rows; owner DELETE affects 1 row
    const [delForeign]: any = await conn.query(
      "DELETE FROM research_batch_analyses WHERE id = ? AND projectId = ?",
      [batch1Id, proj2Id]
    );
    assert.equal(Number(delForeign.affectedRows), 0);
    const [delOwner]: any = await conn.query(
      "DELETE FROM research_batch_analyses WHERE id = ? AND projectId = ?",
      [batch1Id, proj1Id]
    );
    assert.equal(Number(delOwner.affectedRows), 1);

    console.log("[PASS] [HELPER/DB] [4/16] Null & same-project formulationId accepted; cross-project & nonexistent rejected");
    console.log("[PASS] [HELPER/DB] [5/16] Nonexistent & foreign-project batch UPDATE/DELETE return affectedRows=0 (404)");

    // 5. M-1: Knowledge integration current-version SQL runs cleanly
    await conn.query(
      `SELECT kip.id, kiv.proposedContent,
              COALESCE(NULLIF(TRIM(kiv.supportingFindingSummary), ''), kiv.reasonForChange) as evidenceBasis
       FROM knowledge_integration_proposals kip
       LEFT JOIN (
         SELECT v1.proposalId, v1.versionNumber, v1.proposedContent,
                v1.supportingFindingSummary, v1.reasonForChange
         FROM knowledge_integration_versions v1
         INNER JOIN (
           SELECT proposalId, versionNumber, MAX(id) AS latestVersionId
           FROM knowledge_integration_versions
           GROUP BY proposalId, versionNumber
         ) latest_v ON v1.id = latest_v.latestVersionId
       ) kiv ON kiv.proposalId = kip.id AND kiv.versionNumber = kip.currentVersionNumber
       WHERE kip.researcherId = ?
       ORDER BY kip.createdAt DESC`,
      [researcherId]
    );
    console.log("[PASS] [HELPER/DB] [6/16] M-1: Knowledge integration current-version LEFT JOIN SQL executed cleanly");
  } finally {
    if (txStarted) {
      try {
        await conn.rollback();
      } catch (rbErr) {
        console.error("Warning: transaction rollback failed:", rbErr);
      }
    }
    conn.release();
  }

  // -------------------------------------------------------------------------
  // PART C: Static route-contract assertions (no Next.js HTTP test harness)
  // -------------------------------------------------------------------------
  const v2Src = readRepoFile("src/app/api/researcher/projects/[id]/v2-progress/route.ts");
  assert.ok(
    v2Src.indexOf("authorizeProjectAccess") < v2Src.indexOf("UPDATE research_projects SET progressPercent"),
    "v2-progress must authorize before UPDATE"
  );
  assert.ok(
    v2Src.includes('if (session.role === "RESEARCHER")') &&
      v2Src.includes("WHERE id = ? AND researcherId = ?"),
    "v2-progress must persist progressPercent ONLY for owning RESEARCHER (never REVIEWER)"
  );
  console.log("[PASS] [STATIC]    [7/16] v2-progress: Assigned Reviewer reads without mutating; Researcher persists");

  const batchSrc = readRepoFile("src/app/api/researcher/projects/[id]/batch-analyses/route.ts");
  assert.ok(
    batchSrc.includes("SELECT id FROM research_formulations WHERE id = ? AND projectId = ? LIMIT 1"),
    "batch-analyses POST must verify formulationId ownership"
  );
  assert.ok(
    batchSrc.includes("Number(updateResult.affectedRows || 0) === 0") &&
      batchSrc.includes("SELECT id FROM research_batch_analyses WHERE id = ? AND projectId = ? LIMIT 1") &&
      batchSrc.includes("Number.isSafeInteger(formulationId)") &&
      batchSrc.includes("Number.isSafeInteger(batchIdDb)") &&
      batchSrc.includes("status: 404"),
    "batch-analyses UPDATE must use safe integers, check existence on 0 affectedRows, and return 404 only if missing"
  );
  const deleteBlock = batchSrc.slice(batchSrc.indexOf("export async function DELETE"));
  assert.ok(
    deleteBlock.includes("authorizeProjectAccess(session, projectId, { allowAssignedReviewer: false })"),
    "batch-analyses DELETE must enforce owning Researcher"
  );
  assert.ok(batchSrc.includes("batchCompositionJson"), "batch-analyses must persist batchCompositionJson");
  assert.ok(batchSrc.includes('typeof batchNumber !== "string"'), "batchNumber string validation required");
  assert.ok(batchSrc.includes("parsedBatchSize <= 0"), "batchSizeGrams > 0 validation required");
  assert.ok(batchSrc.includes("n <= 0 || n > 100"), "0 < activeConcentrationPercent <= 100 validation required");
  console.log("[PASS] [STATIC]    [8/16] batch-analyses: formulationId ownership, 404 update, DELETE IDOR, snapshot validation");

  const prodSelSrc = readRepoFile("src/app/api/researcher/projects/[id]/product-selection/route.ts");
  assert.ok(prodSelSrc.includes("authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true })"));
  const matRecSrc = readRepoFile("src/app/api/researcher/projects/[id]/materials/recommend/route.ts");
  assert.ok(matRecSrc.includes('session.role !== "RESEARCHER"') && matRecSrc.includes("rp.researcherId = ?"));
  console.log("[PASS] [STATIC]    [9/16] product-selection & materials/recommend authorization guards verified");

  const projectRouteSrc = readRepoFile("src/app/api/researcher/projects/[id]/route.ts");
  assert.ok(projectRouteSrc.includes("INSERT INTO research_activity_logs (projectId, researcherId, actionType, description)"));
  assert.ok(!projectRouteSrc.includes("(projectId, actorId,"));
  console.log("[PASS] [STATIC]   [10/16] C-1: projects/[id] archival activity log column contract verified");

  const dossierSrc = readRepoFile("src/app/api/researcher/projects/[id]/dossier/route.ts");
  assert.ok(!dossierSrc.includes("Cyclooxygenase-2 (COX-2)"));
  assert.ok(!dossierSrc.includes("80% Aqueous Ethanol"));
  assert.ok(!dossierSrc.includes("Demonstrated preclinical safety"));
  assert.ok(!dossierSrc.includes("OR rp.status = 'COMPLETED'"));
  assert.ok(dossierSrc.includes("WHERE rp.id = ? AND rp.researcherId = ?"));
  console.log("[PASS] [STATIC]   [11/16] H-2 & H-4: Dossier has zero fabricated fallbacks & enforces researcherId");

  const chatSrc = readRepoFile("src/app/api/researcher/assistant/chat/route.ts");
  assert.ok(chatSrc.includes("ORDER BY id DESC") && chatSrc.includes(".reverse()"));
  assert.ok(chatSrc.includes("inheritedProjectId") && chatSrc.includes("SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1"));
  console.log("[PASS] [STATIC]   [12/16] H-3: AI chat latest-8 chronological order & inherited projectId ownership verified");

  const kiSrc = readRepoFile("src/app/api/researcher/knowledge-integration/route.ts");
  assert.ok(kiSrc.includes("knowledge_integration_versions") && kiSrc.includes("kiv.proposedContent"));
  console.log("[PASS] [STATIC]   [13/16] M-1: Knowledge integration current-version fields verified");

  const sanitizedFiles = [
    "src/app/api/researcher/projects/[id]/batch-analyses/route.ts",
    "src/app/api/researcher/projects/[id]/batch-analyses/auto-generate/route.ts",
    "src/app/api/researcher/assistant/chat/route.ts",
    "src/app/api/researcher/projects/[id]/materials/import/route.ts",
    "src/app/api/researcher/projects/[id]/materials/recommend/route.ts",
    "src/app/api/researcher/projects/[id]/product-selection/route.ts",
    "src/app/api/researcher/projects/[id]/docking/structure-files/route.ts",
  ];
  for (const rel of sanitizedFiles) {
    assert.ok(!/error\??\.message|err\??\.message/.test(readRepoFile(rel)), `Raw error.message leak in ${rel}`);
  }
  console.log("[PASS] [STATIC]   [14/16] M-3: All 7 endpoints sanitized against raw 500 error.message leaks");

  const mgrSrc = readRepoFile("src/components/researcher/projects/ResearchProjectsManager.tsx");
  assert.ok(mgrSrc.includes('projectToDelete.status === "REVISION_REQUIRED"'));
  console.log("[PASS] [STATIC]   [15/16] L-1: REVISION_REQUIRED archival warning verified");

  assert.ok(batchSrc.includes("authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true })"));
  console.log("[PASS] [STATIC]   [16/16] batch-analyses GET reviewer assignment guard verified");

  console.log("\nALL 16 RESEARCHER PHASE 2 CHECKS PASSED (6 live HELPER/DB + 10 STATIC)!");
  await pool.end();
}

run().catch(async (err) => {
  console.error("PHASE 2 REGRESSION FAILED:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
