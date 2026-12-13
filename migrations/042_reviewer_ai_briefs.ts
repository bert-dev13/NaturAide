import { Migration, DbExecutor } from "../src/lib/migration-helpers";

/**
 * 042_reviewer_ai_briefs
 *
 * Creates the dedicated `review_ai_briefs` cache table for `review-ai-service.ts`
 * (`getOrGenerateReviewBrief`), separating its 1-row-per-(submissionId, specialtyKey)
 * upsert contract from `review_ai_summaries` (which stores multi-row versioned audit
 * history for `reviewer-ai-summary-service.ts`).
 *
 * Forward-only, idempotent, non-destructive, and compatible with both
 * MariaDB 10.4 (local XAMPP) and MySQL 8+/9+ (Railway).
 */
export const migration: Migration = {
  id: "042_reviewer_ai_briefs",
  name: "Create Dedicated Reviewer AI Briefs Cache Table",
  domain: "reviewer",
  up: async (conn: DbExecutor) => {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS review_ai_briefs (
        id INT(11) NOT NULL AUTO_INCREMENT,
        projectId INT(11) NOT NULL,
        submissionId INT(11) NOT NULL,
        versionTag VARCHAR(32) NOT NULL DEFAULT 'v1.0',
        specialtyKey VARCHAR(64) NOT NULL,
        executiveSummary LONGTEXT NULL,
        researchObjectives LONGTEXT NULL,
        formulationFindings LONGTEXT NULL,
        insilicoFindings LONGTEXT NULL,
        molecularDockingResults LONGTEXT NULL,
        scientificEvidence LONGTEXT NULL,
        potentialConcerns LONGTEXT NULL,
        missingEvidence LONGTEXT NULL,
        verificationPoints LONGTEXT NULL,
        checklistItems LONGTEXT NULL,
        sourceReferences LONGTEXT NULL,
        modelProvider VARCHAR(191) NULL,
        modelVersion VARCHAR(191) NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uniq_rab_sub_spec (submissionId, specialtyKey),
        KEY idx_rab_project (projectId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  },
};

export default migration;
