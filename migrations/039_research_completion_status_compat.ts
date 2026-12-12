import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring Step 4 final research
 * completion succeeds without strict-mode ENUM truncation or missing columns:
 * - Widens `research_dossiers.status`, `research_projects.status`, and
 *   `research_project_stages.status` to `VARCHAR(64)` so `'COMPLETED'` / `'APPROVED'`
 *   are accepted cleanly.
 * - Ensures `research_completions.isCompleted` and `review_submissions.isLocked` exist.
 */
export const migration: Migration = {
  id: "039_research_completion_status_compat",
  name: "Research Dossier and Project Completion Status Compatibility",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (await tableExists(conn, "research_dossiers")) {
      await conn.query(
        `ALTER TABLE research_dossiers
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'DRAFT'`
      );
    }

    if (await tableExists(conn, "research_projects")) {
      await conn.query(
        `ALTER TABLE research_projects
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'IN_PROGRESS'`
      );
    }

    if (await tableExists(conn, "research_project_stages")) {
      await conn.query(
        `ALTER TABLE research_project_stages
         MODIFY COLUMN status VARCHAR(64) NOT NULL DEFAULT 'NOT_STARTED'`
      );
    }

    if (await tableExists(conn, "research_completions")) {
      await addColumnIfNotExists(
        conn,
        "research_completions",
        "isCompleted",
        "TINYINT(1) NOT NULL DEFAULT 0"
      );
    }

    if (await tableExists(conn, "review_submissions")) {
      await addColumnIfNotExists(
        conn,
        "review_submissions",
        "isLocked",
        "TINYINT(1) NOT NULL DEFAULT 0"
      );
    }
  },
};
