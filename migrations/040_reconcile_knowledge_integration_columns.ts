import {
  Migration,
  DbExecutor,
  addColumnIfNotExists,
  tableExists,
} from "../src/lib/migration-helpers";

/**
 * 040_reconcile_knowledge_integration_columns
 *
 * Reconciles schema drift between migration 003_shared_knowledge_visibility
 * and 011_researcher_dossier_integration. Because 003 created four
 * knowledge_integration_* tables first, 011's CREATE TABLE IF NOT EXISTS
 * was a no-op on fresh databases (such as Railway MySQL 9.7.4), leaving
 * columns expected by Researcher & Reviewer routes missing.
 *
 * Forward-only, idempotent, non-destructive, and compatible with both
 * MariaDB 10.4 (local XAMPP) and MySQL 8+/9+ (Railway).
 */
export const migration: Migration = {
  id: "040_reconcile_knowledge_integration_columns",
  name: "Reconcile Knowledge Integration Table Columns Across 003 and 011",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (await tableExists(conn, "knowledge_integration_activity_logs")) {
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_activity_logs",
        "projectId",
        "INT(11) NULL"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_activity_logs",
        "actorId",
        "INT(11) NULL"
      );
    }

    if (await tableExists(conn, "knowledge_integration_decisions")) {
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_decisions",
        "versionNumber",
        "INT(11) NULL DEFAULT 1"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_decisions",
        "reviewerId",
        "INT(11) NULL"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_decisions",
        "decisionNotes",
        "TEXT NULL"
      );
    }

    if (await tableExists(conn, "knowledge_integration_comments")) {
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_comments",
        "commentType",
        "VARCHAR(64) NULL"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_comments",
        "severity",
        "VARCHAR(32) NULL"
      );
    }

    if (await tableExists(conn, "knowledge_integration_evidence_links")) {
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_evidence_links",
        "versionId",
        "INT(11) NULL"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_evidence_links",
        "evidenceReference",
        "TEXT NULL"
      );
      await addColumnIfNotExists(
        conn,
        "knowledge_integration_evidence_links",
        "notes",
        "TEXT NULL"
      );
    }
  },
};

export default migration;
