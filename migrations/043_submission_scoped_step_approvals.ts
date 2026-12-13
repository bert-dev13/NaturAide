import {
  Migration,
  DbExecutor,
  addIndexIfNotExists,
  indexExists,
} from "../src/lib/migration-helpers";

/**
 * 043_submission_scoped_step_approvals
 *
 * Replaces the project-wide unique index `uq_rsa_proj_sec_step (projectId, sectionKey, stepNumber)`
 * on `review_step_approvals` with a submission-version-scoped unique index
 * `uq_rsa_proj_sub_sec_step (projectId, submissionId, sectionKey, stepNumber)`.
 *
 * Preserves all existing approval records (including legacy rows where `submissionId IS NULL`)
 * without deleting, merging, or rewriting historical data.
 *
 * Forward-only, idempotent, non-destructive, and compatible with both
 * MariaDB 10.4 (local XAMPP) and MySQL 8+/9+ (Railway).
 */
export const migration: Migration = {
  id: "043_submission_scoped_step_approvals",
  name: "Scope review_step_approvals Unique Key by Submission Version",
  domain: "reviewer",
  up: async (conn: DbExecutor) => {
    // Ensure table exists on fresh databases with the version-scoped unique key
    await conn.query(`
      CREATE TABLE IF NOT EXISTS review_step_approvals (
        id INT(11) NOT NULL AUTO_INCREMENT,
        projectId INT(11) NOT NULL,
        submissionId INT(11) NULL,
        sectionKey VARCHAR(32) NOT NULL,
        stepNumber INT(11) NOT NULL,
        reviewerId INT(11) NOT NULL,
        approvedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uq_rsa_proj_sub_sec_step (projectId, submissionId, sectionKey, stepNumber),
        KEY idx_rsa_proj (projectId),
        KEY idx_rsa_proj_sub (projectId, submissionId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure supporting non-unique indexes exist before dropping the legacy unique index
    await addIndexIfNotExists(conn, "review_step_approvals", "idx_rsa_proj", "(projectId)");
    await addIndexIfNotExists(
      conn,
      "review_step_approvals",
      "idx_rsa_proj_sub",
      "(projectId, submissionId)"
    );

    // Drop legacy project-wide unique index if present
    if (await indexExists(conn, "review_step_approvals", "uq_rsa_proj_sec_step")) {
      await conn.query("ALTER TABLE `review_step_approvals` DROP INDEX `uq_rsa_proj_sec_step`");
    }

    // Add submission-version-scoped unique index if not yet present
    if (!(await indexExists(conn, "review_step_approvals", "uq_rsa_proj_sub_sec_step"))) {
      await conn.query(
        "ALTER TABLE `review_step_approvals` ADD UNIQUE KEY `uq_rsa_proj_sub_sec_step` (`projectId`, `submissionId`, `sectionKey`, `stepNumber`)"
      );
    }
  },
};

export default migration;
