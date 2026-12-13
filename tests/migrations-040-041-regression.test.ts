/**
 * NaturAide — Focused Migration 040 & 041 Regression Suite
 *
 * Clearly distinguishes:
 * - [LIVE-DB] Real migration execution against an isolated, disposable MariaDB/MySQL
 *   database (`__naturaide_mig_040_041_test_*`) that is created for this run and
 *   dropped in `finally`. Never modifies `natureaide_db` or any existing data.
 * - [STATIC] Source-contract assertions for `src/lib/db-init.ts` registration order
 *   and `tests/reviewer-workstream-regression.test.ts` dependency on migration 041.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { getDbConfig } from "../src/lib/db-init";
import { migration as m040 } from "../migrations/040_reconcile_knowledge_integration_columns";
import { migration as m041 } from "../migrations/041_reviewer_checklist_and_ai_summaries";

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

async function run() {
  console.log("=== MIGRATION 040 & 041 REGRESSION TEST SUITE ===\n");

  const config = getDbConfig();
  const tempDbName = `__naturaide_mig_040_041_test_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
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
    // 1. [LIVE-DB] Migration 040: missing tables do not cause failure
    // -----------------------------------------------------------------------
    await m040.up(testConn);
    const [tablesAfterEmpty040]: any = await testConn.query(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
      [tempDbName]
    );
    assert.equal(tablesAfterEmpty040.length, 0);
    console.log("[PASS] [LIVE-DB] [1/6] Migration 040 succeeds cleanly when knowledge_integration_* tables are absent");

    // -----------------------------------------------------------------------
    // 2. [LIVE-DB] Migration 040: adds all 10 missing columns on 003-style tables
    //    without losing pre-existing data
    // -----------------------------------------------------------------------
    await testConn.query(`
      CREATE TABLE knowledge_integration_activity_logs (
        id INT(11) NOT NULL AUTO_INCREMENT,
        proposalId INT(11) NOT NULL,
        action VARCHAR(100) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await testConn.query(`
      CREATE TABLE knowledge_integration_decisions (
        id INT(11) NOT NULL AUTO_INCREMENT,
        proposalId INT(11) NOT NULL,
        decision VARCHAR(50) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await testConn.query(`
      CREATE TABLE knowledge_integration_comments (
        id INT(11) NOT NULL AUTO_INCREMENT,
        proposalId INT(11) NOT NULL,
        commentText TEXT NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await testConn.query(`
      CREATE TABLE knowledge_integration_evidence_links (
        id INT(11) NOT NULL AUTO_INCREMENT,
        proposalId INT(11) NOT NULL,
        sourceLabel VARCHAR(191) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await testConn.query(
      `INSERT INTO knowledge_integration_activity_logs (proposalId, action) VALUES (10, 'CREATED')`
    );
    await testConn.query(
      `INSERT INTO knowledge_integration_decisions (proposalId, decision) VALUES (10, 'APPROVED')`
    );
    await testConn.query(
      `INSERT INTO knowledge_integration_comments (proposalId, commentText) VALUES (10, 'Existing comment')`
    );
    await testConn.query(
      `INSERT INTO knowledge_integration_evidence_links (proposalId, sourceLabel) VALUES (10, 'PMID:12345')`
    );

    await m040.up(testConn);

    const expected040: Record<string, string[]> = {
      knowledge_integration_activity_logs: ["projectId", "actorId"],
      knowledge_integration_decisions: ["versionNumber", "reviewerId", "decisionNotes"],
      knowledge_integration_comments: ["commentType", "severity"],
      knowledge_integration_evidence_links: ["versionId", "evidenceReference", "notes"],
    };

    for (const [tbl, expectedCols] of Object.entries(expected040)) {
      const cols = await getTableColumns(testConn, tempDbName, tbl);
      const colNames = cols.map((c) => c.COLUMN_NAME);
      for (const expectedCol of expectedCols) {
        assert.ok(colNames.includes(expectedCol), `Expected column ${tbl}.${expectedCol} to be added by m040`);
      }
    }

    const decCols = await getTableColumns(testConn, tempDbName, "knowledge_integration_decisions");
    const verCol = decCols.find((c) => c.COLUMN_NAME === "versionNumber");
    assert.equal(String(verCol?.COLUMN_DEFAULT), "1");

    const [preservedDec]: any = await testConn.query(
      `SELECT proposalId, decision, versionNumber FROM knowledge_integration_decisions`
    );
    assert.equal(preservedDec.length, 1);
    assert.equal(preservedDec[0].decision, "APPROVED");
    assert.equal(Number(preservedDec[0].versionNumber), 1);
    console.log("[PASS] [LIVE-DB] [2/6] Migration 040 adds all 10 missing columns and preserves pre-existing rows");

    // -----------------------------------------------------------------------
    // 3. [LIVE-DB] Migration 040: idempotent re-run does not duplicate or overwrite
    // -----------------------------------------------------------------------
    await testConn.query(
      `UPDATE knowledge_integration_decisions SET versionNumber = 7, reviewerId = 42, decisionNotes = 'preserve-me' WHERE proposalId = 10`
    );
    const colCountsBefore: Record<string, number> = {};
    for (const tbl of Object.keys(expected040)) {
      colCountsBefore[tbl] = (await getTableColumns(testConn, tempDbName, tbl)).length;
    }

    await m040.up(testConn);

    for (const tbl of Object.keys(expected040)) {
      const colsAfter = await getTableColumns(testConn, tempDbName, tbl);
      assert.equal(colsAfter.length, colCountsBefore[tbl], `Column count changed on re-run for ${tbl}`);
    }
    const [afterRerunDec]: any = await testConn.query(
      `SELECT versionNumber, reviewerId, decisionNotes FROM knowledge_integration_decisions WHERE proposalId = 10`
    );
    assert.equal(Number(afterRerunDec[0].versionNumber), 7);
    assert.equal(Number(afterRerunDec[0].reviewerId), 42);
    assert.equal(afterRerunDec[0].decisionNotes, "preserve-me");
    console.log("[PASS] [LIVE-DB] [3/6] Migration 040 re-run is idempotent and does not duplicate or overwrite existing columns/data");

    // -----------------------------------------------------------------------
    // 4. [LIVE-DB] Migration 041: creates both Reviewer tables with exact keys & indexes
    // -----------------------------------------------------------------------
    await m041.up(testConn);

    const rcpCols = await getTableColumns(testConn, tempDbName, "review_checklist_progress");
    assert.deepEqual(
      rcpCols.map((c) => c.COLUMN_NAME),
      [
        "id",
        "assignmentId",
        "submissionId",
        "reviewerId",
        "specialtyKey",
        "checkedItemKeys",
        "createdAt",
        "updatedAt",
      ]
    );
    const rcpIdx = await getTableIndexes(testConn, tempDbName, "review_checklist_progress");
    assert.deepEqual(rcpIdx.get("PRIMARY"), { unique: true, columns: ["id"] });
    assert.deepEqual(rcpIdx.get("uniq_rcp_assign_spec"), {
      unique: true,
      columns: ["assignmentId", "specialtyKey"],
    });
    assert.deepEqual(rcpIdx.get("idx_rcp_submission"), { unique: false, columns: ["submissionId"] });
    assert.deepEqual(rcpIdx.get("idx_rcp_reviewer"), { unique: false, columns: ["reviewerId"] });

    const rasCols = await getTableColumns(testConn, tempDbName, "review_ai_summaries");
    assert.deepEqual(
      rasCols.map((c) => c.COLUMN_NAME),
      [
        "id",
        "projectId",
        "submissionId",
        "versionTag",
        "specialty",
        "reviewerId",
        "summaryText",
        "keyFindingsJson",
        "potentialIssuesJson",
        "checklistJson",
        "sourceReferencesJson",
        "manuscriptExtracted",
        "manuscriptFileName",
        "modelIdentifier",
        "isCurrentVersion",
        "isLatestForSubmission",
        "generatedAt",
      ]
    );
    const rasIdx = await getTableIndexes(testConn, tempDbName, "review_ai_summaries");
    assert.deepEqual(rasIdx.get("PRIMARY"), { unique: true, columns: ["id"] });
    assert.deepEqual(rasIdx.get("idx_ras_proj_sub_spec"), {
      unique: false,
      columns: ["projectId", "submissionId", "specialty"],
    });
    assert.deepEqual(rasIdx.get("idx_ras_current"), {
      unique: false,
      columns: ["projectId", "specialty", "isCurrentVersion", "isLatestForSubmission"],
    });
    console.log("[PASS] [LIVE-DB] [4/6] Migration 041 creates review_checklist_progress & review_ai_summaries with exact columns, PKs, unique keys, and indexes");

    // -----------------------------------------------------------------------
    // 5. [LIVE-DB] Migration 041: preserves existing tables/data & supports idempotent re-run + unique upsert
    // -----------------------------------------------------------------------
    await testConn.query(
      `INSERT INTO review_checklist_progress (assignmentId, submissionId, reviewerId, specialtyKey, checkedItemKeys)
       VALUES (100, 200, 300, 'formulation', '["k1"]')`
    );
    await testConn.query(
      `INSERT INTO review_ai_summaries (
         projectId, submissionId, versionTag, specialty, reviewerId,
         summaryText, keyFindingsJson, potentialIssuesJson, checklistJson, sourceReferencesJson,
         modelIdentifier
       ) VALUES (1, 200, 'v1.0', 'formulation', 300, 'Summary', '[]', '[]', '[]', '[]', 'test-model')`
    );

    // Re-run migration 041
    await m041.up(testConn);

    // Verify existing data preserved
    const [rasPreserved]: any = await testConn.query(`SELECT summaryText FROM review_ai_summaries`);
    assert.equal(rasPreserved.length, 1);
    assert.equal(rasPreserved[0].summaryText, "Summary");

    // Verify uniq_rcp_assign_spec enforces single row on ON DUPLICATE KEY UPDATE
    await testConn.query(
      `INSERT INTO review_checklist_progress (assignmentId, submissionId, reviewerId, specialtyKey, checkedItemKeys)
       VALUES (100, 200, 300, 'formulation', '["k1","k2"]')
       ON DUPLICATE KEY UPDATE checkedItemKeys = VALUES(checkedItemKeys)`
    );
    const [rcpPreserved]: any = await testConn.query(
      `SELECT checkedItemKeys FROM review_checklist_progress WHERE assignmentId = 100 AND specialtyKey = 'formulation'`
    );
    assert.equal(rcpPreserved.length, 1);
    assert.equal(rcpPreserved[0].checkedItemKeys, '["k1","k2"]');
    console.log("[PASS] [LIVE-DB] [5/6] Migration 041 re-run preserves existing tables/data and enforces uniq_rcp_assign_spec upsert");

    // -----------------------------------------------------------------------
    // 6. [STATIC] Registration order in src/lib/db-init.ts & Reviewer test dependency on 041
    // -----------------------------------------------------------------------
    const dbInitSrc = readRepoFile("src/lib/db-init.ts");
    assert.match(dbInitSrc, /import \{ migration as m040 \} from "\.\.\/\.\.\/migrations\/040_reconcile_knowledge_integration_columns";/);
    assert.match(dbInitSrc, /import \{ migration as m041 \} from "\.\.\/\.\.\/migrations\/041_reviewer_checklist_and_ai_summaries";/);
    const idx39 = dbInitSrc.indexOf("m039,");
    const idx40 = dbInitSrc.indexOf("m040,");
    const idx41 = dbInitSrc.indexOf("m041,");
    assert.ok(idx39 > 0 && idx40 > idx39 && idx41 > idx40, "Expected m039 -> m040 -> m041 order in getOrderedMigrations()");

    const reviewerTestSrc = readRepoFile("tests/reviewer-workstream-regression.test.ts");
    assert.match(reviewerTestSrc, /INSERT INTO review_checklist_progress/);
    assert.match(reviewerTestSrc, /ON DUPLICATE KEY UPDATE checkedItemKeys/);
    console.log("[PASS] [STATIC] [6/6] db-init.ts registers m040 & m041 in order and Reviewer regression suite genuinely depends on migration 041");

    console.log("\nALL 6 MIGRATION 040 & 041 REGRESSION CHECKS PASSED.");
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
  console.error("MIGRATION 040 & 041 REGRESSION FAILED:", err);
  process.exitCode = 1;
});
