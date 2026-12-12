import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration adding `batchCompositionJson`
 * to `research_batch_analyses` so each experimental batch preserves its exact
 * researcher-entered ingredient concentrations, quantities, units, and
 * recommended ranges independently of subsequent formulation revisions.
 */
export const migration: Migration = {
  id: "038_researcher_batch_composition_snapshot",
  name: "Researcher Batch Analyses Per-Batch Exact Composition Snapshot",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "research_batch_analyses"))) {
      return;
    }

    await addColumnIfNotExists(
      conn,
      "research_batch_analyses",
      "batchCompositionJson",
      "MEDIUMTEXT NULL"
    );
  },
};
