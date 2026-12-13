/**
 * NaturAide — Focused Migration 042 (`review_ai_briefs`) Regression Suite
 *
 * Clearly distinguishes:
 * - [LIVE-DB] Real migration & SQL cache/upsert execution against an isolated,
 *   disposable MariaDB/MySQL database (`__naturaide_mig_042_test_*`) that is
 *   created for this run and dropped in `finally`. Never modifies `natureaide_db`.
 * - [STATIC] Source-contract assertions for `src/lib/db-init.ts` registration order
 *   and `src/lib/review-ai-service.ts` table separation.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { getDbConfig } from "../src/lib/db-init";
import { migration as m041 } from "../migrations/041_reviewer_checklist_and_ai_summaries";
import { migration as m042 } from "../migrations/042_reviewer_ai_briefs";

const ROOT = path.resolve(__dirname, "..");

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

async function getTableColumns(conn: mysql.Connection, dbName: string, tableName: string) {
  const [rows]: any = await conn.query(
    `SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
     ORDER BY ORDINAL_POSITION ASC`,
    [dbName, tableName]
  );
  return rows as Array<{
    COLUMN_NAME: string;
    DATA_TYPE: string;
    IS_NULLABLE: string;
    COLUMN_DEFAULT: string | null;
  }>;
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
  for (const r of rows as Array<{
    INDEX_NAME: string;
    NON_UNIQUE: number;
    COLUMN_NAME: string;
  }>) {
    const entry = byIndex.get(r.INDEX_NAME) || {
      unique: Number(r.NON_UNIQUE) === 0,
      columns: [],
    };
    entry.columns.push(r.COLUMN_NAME);
    byIndex.set(r.INDEX_NAME, entry);
  }
  return byIndex;
}

const UPSERT_BRIEF_SQL = `
  INSERT INTO review_ai_briefs (
    projectId, submissionId, versionTag, specialtyKey,
    executiveSummary, researchObjectives, formulationFindings,
    insilicoFindings, molecularDockingResults, scientificEvidence,
    potentialConcerns, missingEvidence, verificationPoints,
    checklistItems, sourceReferences, modelProvider, modelVersion,
    createdAt, updatedAt
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
  ON DUPLICATE KEY UPDATE
    executiveSummary = VALUES(executiveSummary),
    researchObjectives = VALUES(researchObjectives),
    formulationFindings = VALUES(formulationFindings),
    insilicoFindings = VALUES(insilicoFindings),
    molecularDockingResults = VALUES(molecularDockingResults),
    scientificEvidence = VALUES(scientificEvidence),
    potentialConcerns = VALUES(potentialConcerns),
    missingEvidence = VALUES(missingEvidence),
    verificationPoints = VALUES(verificationPoints),
    checklistItems = VALUES(checklistItems),
    sourceReferences = VALUES(sourceReferences),
    modelProvider = VALUES(modelProvider),
    modelVersion = VALUES(modelVersion),
    updatedAt = CURRENT_TIMESTAMP(3)
`;

async function run() {
  console.log("=== MIGRATION 042 (review_ai_briefs) REGRESSION TEST SUITE ===\n");

  const config = getDbConfig();
  const tempDbName = `__naturaide_mig_042_test_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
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

    // -----------------------------------------------------------------------
    // 1. [LIVE-DB] Coexistence with 041 & exact 20-column schema (id + 19 inserted cols)
    // -----------------------------------------------------------------------
    await m041.up(testConn);
    await m042.up(testConn);

    const briefCols = await getTableColumns(testConn, tempDbName, "review_ai_briefs");
    assert.deepEqual(
      briefCols.map((c) => c.COLUMN_NAME),
      [
        "id",
        "projectId",
        "submissionId",
        "versionTag",
        "specialtyKey",
        "executiveSummary",
        "researchObjectives",
        "formulationFindings",
        "insilicoFindings",
        "molecularDockingResults",
        "scientificEvidence",
        "potentialConcerns",
        "missingEvidence",
        "verificationPoints",
        "checklistItems",
        "sourceReferences",
        "modelProvider",
        "modelVersion",
        "createdAt",
        "updatedAt",
      ]
    );
    const briefIdx = await getTableIndexes(testConn, tempDbName, "review_ai_briefs");
    assert.deepEqual(briefIdx.get("PRIMARY"), { unique: true, columns: ["id"] });
    assert.deepEqual(briefIdx.get("uniq_rab_sub_spec"), {
      unique: true,
      columns: ["submissionId", "specialtyKey"],
    });
    assert.deepEqual(briefIdx.get("idx_rab_project"), { unique: false, columns: ["projectId"] });
    console.log("[PASS] [LIVE-DB] [1/7] Migration 042 creates review_ai_briefs with exact 20 columns (id + 19 fields), PK, unique key, and project index");

    // -----------------------------------------------------------------------
    // 2. [LIVE-DB] Initial INSERT & cache SELECT work cleanly
    // -----------------------------------------------------------------------
    await testConn.query(UPSERT_BRIEF_SQL, [
      10,
      101,
      "v1.0",
      "formulation",
      "Initial executive summary",
      "Objectives v1",
      "Formulation v1",
      "In-silico v1",
      "Docking v1",
      "Evidence v1",
      "Concerns v1",
      "Missing v1",
      "Verification v1",
      JSON.stringify([{ id: "chk-1", text: "Check pH", category: "Formulation", critical: true }]),
      JSON.stringify([{ id: "ref-1", label: "Batch 1", sectionId: "section1", anchorId: "a1", badge: "LAB_OBSERVATION", detail: "pH 5.8" }]),
      "Deterministic Grounding Engine",
      "NaturAide-Grounded-v2.1",
    ]);

    const [cachedRows]: any = await testConn.query(
      `SELECT * FROM review_ai_briefs WHERE submissionId = ? AND specialtyKey = ? LIMIT 1`,
      [101, "formulation"]
    );
    assert.equal(cachedRows.length, 1);
    const initialId = Number(cachedRows[0].id);
    assert.equal(cachedRows[0].executiveSummary, "Initial executive summary");
    assert.deepEqual(JSON.parse(cachedRows[0].checklistItems)[0].id, "chk-1");
    console.log("[PASS] [LIVE-DB] [2/7] Initial INSERT and cache SELECT on review_ai_briefs succeed with JSON hydration");

    // -----------------------------------------------------------------------
    // 3. [LIVE-DB] Repeated INSERT/UPSERT updates same row without duplication
    // -----------------------------------------------------------------------
    await testConn.query(UPSERT_BRIEF_SQL, [
      10,
      101,
      "v1.0",
      "formulation",
      "Updated executive summary",
      "Objectives v2",
      "Formulation v2",
      "In-silico v2",
      "Docking v2",
      "Evidence v2",
      "Concerns v2",
      "Missing v2",
      "Verification v2",
      JSON.stringify([{ id: "chk-1", text: "Check pH updated", category: "Formulation", critical: true }]),
      JSON.stringify([]),
      "Together AI",
      "LLM-Enhanced Scientific Synthesis",
    ]);

    const [afterUpsert]: any = await testConn.query(
      `SELECT * FROM review_ai_briefs WHERE submissionId = ? AND specialtyKey = ?`,
      [101, "formulation"]
    );
    assert.equal(afterUpsert.length, 1);
    assert.equal(Number(afterUpsert[0].id), initialId);
    assert.equal(afterUpsert[0].executiveSummary, "Updated executive summary");
    assert.equal(afterUpsert[0].modelProvider, "Together AI");
    console.log("[PASS] [LIVE-DB] [3/7] Repeated INSERT ... ON DUPLICATE KEY UPDATE updates existing row in place without duplicates");

    // -----------------------------------------------------------------------
    // 4. [LIVE-DB] Different specialties coexist for the same submission
    // -----------------------------------------------------------------------
    await testConn.query(UPSERT_BRIEF_SQL, [
      10,
      101,
      "v1.0",
      "bioinformatics",
      "Bioinformatics executive summary",
      "Bio objectives",
      "N/A",
      "ADMET pass",
      "-8.5 kcal/mol",
      "Literature",
      "None",
      "None",
      "Verify RMSD",
      JSON.stringify([]),
      JSON.stringify([]),
      "Deterministic Grounding Engine",
      "NaturAide-Grounded-v2.1",
    ]);

    const [subRows]: any = await testConn.query(
      `SELECT specialtyKey FROM review_ai_briefs WHERE submissionId = ? ORDER BY specialtyKey ASC`,
      [101]
    );
    assert.deepEqual(
      subRows.map((r: any) => r.specialtyKey),
      ["bioinformatics", "formulation"]
    );
    console.log("[PASS] [LIVE-DB] [4/7] Multiple specialties coexist cleanly for the same submission in review_ai_briefs");

    // -----------------------------------------------------------------------
    // 5. [LIVE-DB] Re-running migration 042 is idempotent and preserves existing data
    // -----------------------------------------------------------------------
    await m042.up(testConn);
    const [countAfterRerun]: any = await testConn.query(
      `SELECT COUNT(*) AS cnt FROM review_ai_briefs WHERE submissionId = 101`
    );
    assert.equal(Number(countAfterRerun[0].cnt), 2);
    console.log("[PASS] [LIVE-DB] [5/7] Re-running migration 042 is idempotent and preserves existing rows");

    // -----------------------------------------------------------------------
    // 6. [LIVE-DB] Existing review_ai_summaries multi-row audit workflow remains unaffected
    // -----------------------------------------------------------------------
    await testConn.query(
      `INSERT INTO review_ai_summaries (
         projectId, submissionId, versionTag, specialty, reviewerId,
         summaryText, keyFindingsJson, potentialIssuesJson, checklistJson, sourceReferencesJson,
         modelIdentifier, isCurrentVersion, isLatestForSubmission
       ) VALUES (10, 101, 'v1.0', 'formulation', 5, 'Gen 1', '[]', '[]', '[]', '[]', 'model-a', 1, 0)`
    );
    await testConn.query(
      `INSERT INTO review_ai_summaries (
         projectId, submissionId, versionTag, specialty, reviewerId,
         summaryText, keyFindingsJson, potentialIssuesJson, checklistJson, sourceReferencesJson,
         modelIdentifier, isCurrentVersion, isLatestForSubmission
       ) VALUES (10, 101, 'v1.0', 'formulation', 5, 'Gen 2', '[]', '[]', '[]', '[]', 'model-a', 1, 1)`
    );
    const [summaryRows]: any = await testConn.query(
      `SELECT summaryText, isLatestForSubmission FROM review_ai_summaries WHERE projectId = 10 AND submissionId = 101 AND specialty = 'formulation' ORDER BY id ASC`
    );
    assert.equal(summaryRows.length, 2);
    assert.equal(summaryRows[0].summaryText, "Gen 1");
    assert.equal(Number(summaryRows[0].isLatestForSubmission), 0);
    assert.equal(summaryRows[1].summaryText, "Gen 2");
    assert.equal(Number(summaryRows[1].isLatestForSubmission), 1);
    console.log("[PASS] [LIVE-DB] [6/7] review_ai_summaries and review_ai_briefs coexist; multi-row audit history in review_ai_summaries is unaffected");

    // -----------------------------------------------------------------------
    // 7. [STATIC] db-init registration & review-ai-service table separation
    // -----------------------------------------------------------------------
    const dbInitSrc = readRepoFile("src/lib/db-init.ts");
    assert.match(dbInitSrc, /import \{ migration as m042 \} from "\.\.\/\.\.\/migrations\/042_reviewer_ai_briefs";/);
    const idx41 = dbInitSrc.indexOf("m041,");
    const idx42 = dbInitSrc.indexOf("m042,");
    assert.ok(idx41 > 0 && idx42 > idx41, "Expected m041 -> m042 registration order in db-init.ts");

    const briefServiceSrc = readRepoFile("src/lib/review-ai-service.ts");
    assert.match(briefServiceSrc, /SELECT \* FROM review_ai_briefs WHERE submissionId = \? AND specialtyKey = \? LIMIT 1/);
    assert.match(briefServiceSrc, /INSERT INTO review_ai_briefs \(/);
    assert.doesNotMatch(briefServiceSrc, /review_ai_summaries/);
    console.log("[PASS] [STATIC] [7/7] db-init.ts registers m042 after m041 and review-ai-service.ts targets review_ai_briefs exclusively");

    console.log("\nALL 7 MIGRATION 042 REGRESSION CHECKS PASSED.");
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
}

run().catch((err) => {
  console.error("MIGRATION 042 REGRESSION FAILED:", err);
  process.exitCode = 1;
});
