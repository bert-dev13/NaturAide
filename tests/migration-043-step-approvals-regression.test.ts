/**
 * NaturAide — Migration 043 & Submission-Version Isolation Regression Suite
 *
 * Clearly distinguishes:
 * - [LIVE-DB] Part A: Executes migration 043 directly against an isolated disposable
 *   database (`__naturaide_mig_043_test_*`), dropped in `finally`.
 * - [LIVE-DB/SERVICE] Part B: Executes real service functions (`toggleStepApproval`,
 *   `approveAllSectionSteps`, `getProjectApprovedSteps`, `syncCoverageFromStepApprovals`,
 *   `computeV2ProjectProgress`, `getResearchApprovalCompletionData`) against disposable
 *   fixtures in local MariaDB, cleaned up in `finally`.
 * - [STATIC] Part C: Verifies route-handler & db-init source contracts.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import pool from "../src/lib/db";
import { ensureDatabaseReady, getDbConfig } from "../src/lib/db-init";
import { migration as m043 } from "../migrations/043_submission_scoped_step_approvals";
import {
  approveAllSectionSteps,
  getProjectApprovedSteps,
  syncCoverageFromStepApprovals,
  toggleStepApproval,
} from "../src/lib/expert-review-assignment";
import { calculateV2ProjectProgress } from "../src/lib/v2-progress-service";
import { getProjectProfessionalApprovalState } from "../src/lib/research-approval-completion-service";

const ROOT = path.resolve(__dirname, "..");

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

async function getTableIndexes(conn: mysql.Connection, dbName: string, tableName: string) {
  const [rows]: any = await conn.query(
    `SELECT INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
     ORDER BY INDEX_NAME ASC, SEQ_IN_INDEX ASC`,
    [dbName, tableName]
  );
  const byIndex = new Map<string, { unique: boolean; columns: string[] }>();
  for (const r of rows as Array<{ INDEX_NAME: string; NON_UNIQUE: number; COLUMN_NAME: string }>) {
    const entry = byIndex.get(r.INDEX_NAME) || {
      unique: Number(r.NON_UNIQUE) === 0,
      columns: [],
    };
    entry.columns.push(r.COLUMN_NAME);
    byIndex.set(r.INDEX_NAME, entry);
  }
  return byIndex;
}

async function run() {
  console.log("=== MIGRATION 043 & VERSION-ISOLATED STEP APPROVALS REGRESSION SUITE ===\n");

  // -------------------------------------------------------------------------
  // PART A: [LIVE-DB] Isolated disposable database migration 043 tests
  // -------------------------------------------------------------------------
  const config = getDbConfig();
  const tempDbName = `__naturaide_mig_043_test_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  let adminConn: mysql.Connection | null = null;
  let testConn: mysql.Connection | null = null;

  try {
    adminConn = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      connectTimeout: 10000,
    });
    const [verRows]: any = await adminConn.query("SELECT VERSION() AS v");
    console.log(`[INFO] Connected to DB server version: ${verRows[0]?.v}`);

    await adminConn.query(
      `CREATE DATABASE \`${tempDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    testConn = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: tempDbName,
      connectTimeout: 10000,
    });

    // Seed legacy review_step_approvals table with old project-wide unique key + legacy NULL & non-NULL rows
    await testConn.query(`
      CREATE TABLE review_step_approvals (
        id INT(11) NOT NULL AUTO_INCREMENT,
        projectId INT(11) NOT NULL,
        submissionId INT(11) DEFAULT NULL,
        sectionKey VARCHAR(32) NOT NULL,
        stepNumber INT(11) NOT NULL,
        reviewerId INT(11) NOT NULL,
        approvedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uq_rsa_proj_sec_step (projectId, sectionKey, stepNumber),
        KEY idx_rsa_proj (projectId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await testConn.query(
      `INSERT INTO review_step_approvals (projectId, submissionId, sectionKey, stepNumber, reviewerId)
       VALUES (50, NULL, 'section1', 1, 7), (50, 10, 'section1', 2, 7)`
    );

    // 1. Run migration 043
    await m043.up(testConn);
    const idxAfter = await getTableIndexes(testConn, tempDbName, "review_step_approvals");
    assert.equal(idxAfter.has("uq_rsa_proj_sec_step"), false, "Legacy project-wide unique index must be dropped");
    assert.deepEqual(idxAfter.get("uq_rsa_proj_sub_sec_step"), {
      unique: true,
      columns: ["projectId", "submissionId", "sectionKey", "stepNumber"],
    });
    assert.deepEqual(idxAfter.get("idx_rsa_proj_sub"), {
      unique: false,
      columns: ["projectId", "submissionId"],
    });

    // Insert version-specific rows colliding on (projectId, sectionKey, stepNumber) but distinct submissionId
    await testConn.query(
      `INSERT INTO review_step_approvals (projectId, submissionId, sectionKey, stepNumber, reviewerId)
       VALUES (50, 10, 'section1', 1, 7), (50, 20, 'section1', 1, 8), (50, 20, 'section1', 2, 8)`
    );
    const [allLegacyAndNew]: any = await testConn.query(
      `SELECT submissionId, sectionKey, stepNumber FROM review_step_approvals WHERE projectId = 50 ORDER BY id ASC`
    );
    assert.equal(allLegacyAndNew.length, 5);
    assert.equal(allLegacyAndNew[0].submissionId, null);
    console.log("[PASS] [LIVE-DB] [1/10] Migration 043 swaps unique index, preserves legacy NULL rows, and allows per-submission approvals");

    // 2. Re-run migration 043 (idempotent)
    await m043.up(testConn);
    const [countAfterRerun]: any = await testConn.query(
      `SELECT COUNT(*) AS cnt FROM review_step_approvals WHERE projectId = 50`
    );
    assert.equal(Number(countAfterRerun[0].cnt), 5);
    const idxAfterRerun = await getTableIndexes(testConn, tempDbName, "review_step_approvals");
    assert.equal(idxAfterRerun.has("uq_rsa_proj_sec_step"), false);
    assert.equal(idxAfterRerun.has("uq_rsa_proj_sub_sec_step"), true);
    console.log("[PASS] [LIVE-DB] [2/10] Migration 043 re-run is idempotent and preserves all records and indexes");
  } finally {
    if (testConn) {
      try {
        await testConn.end();
      } catch {}
    }
    if (adminConn) {
      try {
        await adminConn.query(`DROP DATABASE IF EXISTS \`${tempDbName}\``);
      } finally {
        await adminConn.end();
      }
    }
  }

  // -------------------------------------------------------------------------
  // PART B: [LIVE-DB/SERVICE] End-to-end version isolation across services
  // (isolated disposable fixtures cleaned up in `finally`)
  // -------------------------------------------------------------------------
  await ensureDatabaseReady();

  const [rRows]: any = await pool.query("SELECT id FROM users WHERE role = 'RESEARCHER' LIMIT 1");
  const researcherId = Number(rRows[0]?.id || 1);

  const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  let revAId: number | null = null;
  let revBId: number | null = null;
  let projId: number | null = null;
  let subAId: number | null = null;
  let subBId: number | null = null;

  try {
    const [uA]: any = await pool.query(
      "INSERT INTO users (email, password, name, role, status) VALUES (?, ?, 'Rev A Iso', 'REVIEWER', 'ACTIVE')",
      [`__m043_revA_${suffix}@test.local`, "$2b$10$disposabletestfixturehash00000000000000000000000000000"]
    );
    revAId = Number(uA.insertId);
    const [uB]: any = await pool.query(
      "INSERT INTO users (email, password, name, role, status) VALUES (?, ?, 'Rev B Iso', 'REVIEWER', 'ACTIVE')",
      [`__m043_revB_${suffix}@test.local`, "$2b$10$disposabletestfixturehash00000000000000000000000000000"]
    );
    revBId = Number(uB.insertId);

    const [pIns]: any = await pool.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__M043_VERSION_ISO_TEST__', 'UNDER_REVIEW', 'completion', 70)",
      [researcherId]
    );
    projId = Number(pIns.insertId);

    const [sA]: any = await pool.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v1.0', 1, 'REVISION_REQUIRED', 0)",
      [projId]
    );
    subAId = Number(sA.insertId);
    const [sB]: any = await pool.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v2.0', 2, 'UNDER_REVIEW', 0)",
      [projId]
    );
    subBId = Number(sB.insertId);

    // Seed coverage, assignments, and OPEN feedback on both submissions
    for (const [subId, revId, round, vTag] of [
      [subAId, revAId, 1, "v1.0"],
      [subBId, revBId, 2, "v2.0"],
    ] as const) {
      await pool.query(
        "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'formulation', ?, 'PENDING')",
        [projId, subId, revId]
      );
      await pool.query(
        "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_REVIEW', ?)",
        [projId, subId, revId, round]
      );
      await pool.query(
        `INSERT INTO review_feedback (projectId, submissionId, reviewerId, reviewRound, sectionName, areaKey, reviewerName, comment, status, dossierVersionTag)
         VALUES (?, ?, ?, ?, 'Formulation', 'formulation', 'Reviewer', ?, 'OPEN', ?)`,
        [projId, subId, revId, round, `Open feedback for ${vTag}`, vTag]
      );
    }

    // Seed a legacy NULL submissionId approval row to verify it never interferes with Sub A or Sub B
    await pool.query(
      "INSERT INTO review_step_approvals (projectId, submissionId, sectionKey, stepNumber, reviewerId) VALUES (?, NULL, 'section2', 1, ?)",
      [projId, revAId]
    );

    // 3. Approving step 1 in Sub A does not appear in Sub B (and legacy NULL row does not leak)
    await toggleStepApproval(projId, "section1", 1, revAId, true, subAId);
    const stepsA1 = await getProjectApprovedSteps(projId, subAId);
    const stepsB1 = await getProjectApprovedSteps(projId, subBId);
    assert.deepEqual(stepsA1.section1, [1]);
    assert.deepEqual(stepsA1.section2, []);
    assert.deepEqual(stepsB1.section1, []);
    assert.deepEqual(stepsB1.section2, []);
    console.log("[PASS] [LIVE-DB/SERVICE] [3/10] Approving step in submission A does not appear in submission B; legacy NULL rows do not leak");

    // 4. Disapproving step 1 in Sub A does not delete its counterpart in Sub B
    await toggleStepApproval(projId, "section1", 1, revBId, true, subBId);
    await toggleStepApproval(projId, "section1", 1, revAId, false, subAId);
    const stepsA2 = await getProjectApprovedSteps(projId, subAId);
    const stepsB2 = await getProjectApprovedSteps(projId, subBId);
    assert.deepEqual(stepsA2.section1, []);
    assert.deepEqual(stepsB2.section1, [1]);
    console.log("[PASS] [LIVE-DB/SERVICE] [4/10] Disapproving step in submission A does not delete counterpart in submission B");

    // 5. Bulk approval in Sub A does not affect Sub B steps or Sub B feedback
    await approveAllSectionSteps(projId, "section1", revAId, subAId);
    const stepsA3 = await getProjectApprovedSteps(projId, subAId);
    const stepsB3 = await getProjectApprovedSteps(projId, subBId);
    assert.deepEqual(stepsA3.section1, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(stepsB3.section1, [1]);

    const [fbRows]: any = await pool.query(
      "SELECT submissionId, status FROM review_feedback WHERE projectId = ? ORDER BY submissionId ASC",
      [projId]
    );
    const fbA = fbRows.find((r: any) => Number(r.submissionId) === subAId);
    const fbB = fbRows.find((r: any) => Number(r.submissionId) === subBId);
    assert.equal(fbA?.status, "RESOLVED", "Sub A feedback should resolve when Sub A section1 is approved");
    assert.equal(fbB?.status, "OPEN", "Sub B feedback must remain OPEN when only Sub A is approved");
    console.log("[PASS] [LIVE-DB/SERVICE] [5/10] Bulk approveAllSectionSteps in submission A isolates submission B steps and feedback");

    // 6. Coverage synchronization for Sub B cannot use approvals or reviewer ownership from Sub A
    const healedB = await syncCoverageFromStepApprovals(projId, subBId);
    assert.equal(healedB, false);
    const [covBRows]: any = await pool.query(
      "SELECT status, reviewerId FROM review_area_coverage WHERE submissionId = ? AND areaKey = 'formulation'",
      [subBId]
    );
    assert.equal(covBRows[0]?.status, "PENDING");
    assert.equal(Number(covBRows[0]?.reviewerId), revBId);
    console.log("[PASS] [LIVE-DB/SERVICE] [6/10] syncCoverageFromStepApprovals for submission B ignores submission A approvals and reviewer ownership");

    // 7. Researcher completion service uses latestSubId (Sub B) only, not Sub A's 6/6 approval
    const completionData = await getProjectProfessionalApprovalState(projId);
    assert.ok(completionData, "Completion data should load for test project");
    assert.deepEqual(completionData.approvedStepsBySection?.section1, [1]);
    const formSpec = completionData.specialties.find((s) => s.areaKey === "formulation");
    assert.ok(formSpec, "Formulation specialty should be present");
    assert.notEqual(formSpec.status, "APPROVED", "Sub B formulation specialty must not inherit Sub A's approval");
    console.log("[PASS] [LIVE-DB/SERVICE] [7/10] getProjectProfessionalApprovalState returns step approvals for latest submission (Sub B) only");

    // 8. V2 progress service uses latestSubId (Sub B) only, not Sub A's 6/6 approval
    const v2Progress = await calculateV2ProjectProgress(projId);
    assert.deepEqual(v2Progress.approvedStepsBySection?.section1, [1]);
    assert.equal(v2Progress.sectionApprovalPercent?.section1, Math.round((1 / 6) * 100));
    console.log("[PASS] [LIVE-DB/SERVICE] [8/10] calculateV2ProjectProgress returns step approvals for latest submission (Sub B) only");

    // 9. Legacy NULL submissionId row is still intact after all versioned operations
    const [legacyRows]: any = await pool.query(
      "SELECT id FROM review_step_approvals WHERE projectId = ? AND submissionId IS NULL AND sectionKey = 'section2' AND stepNumber = 1",
      [projId]
    );
    assert.equal(legacyRows.length, 1);
    console.log("[PASS] [LIVE-DB/SERVICE] [9/10] Legacy NULL submissionId record remains preserved without interfering with versioned approvals");
  } finally {
    if (projId) {
      await pool.query("DELETE FROM review_step_approvals WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM review_feedback WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM professional_reviews WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM review_area_coverage WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM review_assignments WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM review_submissions WHERE projectId = ?", [projId]);
      await pool.query("DELETE FROM research_projects WHERE id = ?", [projId]);
    }
    if (revAId) await pool.query("DELETE FROM users WHERE id = ?", [revAId]);
    if (revBId) await pool.query("DELETE FROM users WHERE id = ?", [revBId]);
  }

  // -------------------------------------------------------------------------
  // PART C: [STATIC] Route-handler & db-init contracts
  // -------------------------------------------------------------------------
  const dbInitSrc = readRepoFile("src/lib/db-init.ts");
  assert.match(dbInitSrc, /import \{ migration as m043 \} from "\.\.\/\.\.\/migrations\/043_submission_scoped_step_approvals";/);
  assert.ok(dbInitSrc.indexOf("m043,") > dbInitSrc.indexOf("m042,"), "m043 must be registered after m042");

  const revProjRouteSrc = readRepoFile("src/app/api/reviewer/projects/[id]/route.ts");
  assert.match(revProjRouteSrc, /getProjectApprovedSteps\(projectId,\s*Number\(activeSub\.id\)\)/);
  assert.match(revProjRouteSrc, /WHERE projectId = \? AND submissionId = \? AND areaKey = \?/);

  const stepsRouteSrc = readRepoFile("src/app/api/reviewer/projects/[id]/steps/route.ts");
  assert.match(stepsRouteSrc, /searchParams\.get\("submissionId"\)/);
  assert.match(stepsRouteSrc, /getProjectApprovedSteps\(projectId,\s*effectiveSubmissionId\)/);
  console.log("[PASS] [STATIC] [10/10] db-init.ts, reviewer/projects/[id]/route.ts, and steps/route.ts enforce submission-scoped step approvals & feedback");

  console.log("\nALL 10 MIGRATION 043 & VERSION-ISOLATION REGRESSION CHECKS PASSED.");
}

run()
  .catch((err) => {
    console.error("MIGRATION 043 REGRESSION FAILED:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
