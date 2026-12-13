import { Migration, DbExecutor } from "../src/lib/migration-helpers";

/**
 * 041_reviewer_checklist_and_ai_summaries
 *
 * Ensures Reviewer Portal tables `review_checklist_progress` and
 * `review_ai_summaries` exist in both local MariaDB and Railway MySQL.
 * Previously `review_checklist_progress` was missing from all migrations
 * (causing ER_NO_SUCH_TABLE on checklist-toggle and ai-brief routes),
 * and `review_ai_summaries` was only created dynamically.
 *
 * Forward-only, idempotent, and non-destructive.
 */
export const migration: Migration = {
  id: "041_reviewer_checklist_and_ai_summaries",
  name: "Ensure Reviewer Checklist Progress and AI Summaries Tables",
  domain: "reviewer",
  up: async (conn: DbExecutor) => {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS review_checklist_progress (
        id INT(11) NOT NULL AUTO_INCREMENT,
        assignmentId INT(11) NOT NULL,
        submissionId INT(11) NOT NULL,
        reviewerId INT(11) NOT NULL,
        specialtyKey VARCHAR(64) NOT NULL,
        checkedItemKeys LONGTEXT NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uniq_rcp_assign_spec (assignmentId, specialtyKey),
        KEY idx_rcp_submission (submissionId),
        KEY idx_rcp_reviewer (reviewerId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS review_ai_summaries (
        id INT(11) NOT NULL AUTO_INCREMENT,
        projectId INT(11) NOT NULL,
        submissionId INT(11) NOT NULL,
        versionTag VARCHAR(32) NOT NULL DEFAULT 'v1.0',
        specialty VARCHAR(64) NOT NULL,
        reviewerId INT(11) DEFAULT NULL,
        summaryText TEXT NOT NULL,
        keyFindingsJson LONGTEXT NOT NULL,
        potentialIssuesJson LONGTEXT NOT NULL,
        checklistJson LONGTEXT NOT NULL,
        sourceReferencesJson LONGTEXT NOT NULL,
        manuscriptExtracted TINYINT(1) NOT NULL DEFAULT 0,
        manuscriptFileName VARCHAR(255) DEFAULT NULL,
        modelIdentifier VARCHAR(191) NOT NULL,
        isCurrentVersion TINYINT(1) NOT NULL DEFAULT 1,
        isLatestForSubmission TINYINT(1) NOT NULL DEFAULT 1,
        generatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        KEY idx_ras_proj_sub_spec (projectId, submissionId, specialty),
        KEY idx_ras_current (projectId, specialty, isCurrentVersion, isLatestForSubmission)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  },
};

export default migration;
