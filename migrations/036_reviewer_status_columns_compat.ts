import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration widening restrictive ENUM `status`
 * columns on review workflow tables (`review_section_status`, `review_submissions`,
 * `review_assignments`) to `VARCHAR(64)` and adding `review_section_status.notes`,
 * preventing strict-mode `WARN_DATA_TRUNCATED` errors for valid application
 * statuses such as `'NOT_REVIEWED'`, `'REVIEWED'`, `'NEEDS_REVISION'`, and `'IN_PROGRESS'`.
 */
export const migration: Migration = {
  id: "036_reviewer_status_columns_compat",
  name: "Reviewer Section, Submission, and Assignment Status Column Compatibility",
  domain: "reviewer",
  up: async (conn: DbExecutor) => {
    if (await tableExists(conn, "review_section_status")) {
      await conn.query(
        `ALTER TABLE review_section_status
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'NOT_REVIEWED'`
      );
      await addColumnIfNotExists(conn, "review_section_status", "notes", "TEXT NULL");
    }

    if (await tableExists(conn, "review_submissions")) {
      await conn.query(
        `ALTER TABLE review_submissions
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'SUBMITTED'`
      );
    }

    if (await tableExists(conn, "review_assignments")) {
      await conn.query(
        `ALTER TABLE review_assignments
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'PENDING'`
      );
    }
  },
};
