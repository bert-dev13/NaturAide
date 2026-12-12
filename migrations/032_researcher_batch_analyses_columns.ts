import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `research_batch_analyses`
 * has all columns required by Step 6 (Batch Analysis) routes:
 * `colorAppearance`, `activeConcentrationPercent`, `batchSizeGrams`,
 * `activeIngredientMass`, `excipientMassSum`, `massBalanceStatus`,
 * and `stabilityObservations`.
 */
export const migration: Migration = {
  id: "032_researcher_batch_analyses_columns",
  name: "Researcher Batch Analyses QC and Mass Balance Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "research_batch_analyses"))) {
      return;
    }

    const batchCols: Array<[string, string]> = [
      ["colorAppearance", "VARCHAR(255) NULL"],
      ["activeConcentrationPercent", "DECIMAL(8, 2) NULL"],
      ["batchSizeGrams", "DECIMAL(12, 2) NULL"],
      ["activeIngredientMass", "DECIMAL(12, 4) NULL"],
      ["excipientMassSum", "DECIMAL(12, 4) NULL"],
      ["massBalanceStatus", "VARCHAR(100) NULL"],
      ["stabilityObservations", "TEXT NULL"],
    ];

    for (const [col, def] of batchCols) {
      await addColumnIfNotExists(conn, "research_batch_analyses", col, def);
    }
  },
};
