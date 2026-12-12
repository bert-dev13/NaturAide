import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
  addIndexIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `conversations` supports
 * Researcher and Reviewer AI Assistant project threads (`projectId` column and
 * widened `activeContextType` for `'RESEARCH_PROJECT'` / `'REVIEW_PROJECT'`).
 */
export const migration: Migration = {
  id: "037_assistant_conversations_project_columns",
  name: "Assistant Conversations Project Link and Context Type Compatibility",
  domain: "shared",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "conversations"))) {
      return;
    }

    await addColumnIfNotExists(conn, "conversations", "projectId", "INT(11) NULL");
    await addIndexIfNotExists(conn, "conversations", "idx_conv_project", "(projectId)");

    // Widen activeContextType ENUM so 'RESEARCH_PROJECT' and 'REVIEW_PROJECT' are accepted
    await conn.query(
      `ALTER TABLE conversations
       MODIFY COLUMN activeContextType VARCHAR(64) NOT NULL DEFAULT 'NONE'`
    );
  },
};
