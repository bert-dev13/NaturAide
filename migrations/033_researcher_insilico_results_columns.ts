import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `insilico_results`
 * has all columns and enum values required by the Stage 2 In-Silico Screening
 * API (`analysisCategory`, `engineTool`, `engineVersion`, `resultProvenance`,
 * and `'SYSTEM_CALCULATED'` in `dataSource`).
 */
export const migration: Migration = {
  id: "033_researcher_insilico_results_columns",
  name: "Researcher In-Silico Results Metadata and DataSource Enum Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "insilico_results"))) {
      return;
    }

    const cols: Array<[string, string]> = [
      ["analysisCategory", "VARCHAR(120) NULL"],
      ["engineTool", "VARCHAR(191) NULL"],
      ["engineVersion", "VARCHAR(100) NULL"],
      ["resultProvenance", "VARCHAR(64) NULL"],
    ];

    for (const [col, def] of cols) {
      await addColumnIfNotExists(conn, "insilico_results", col, def);
    }

    // Safely extend dataSource ENUM to include 'SYSTEM_CALCULATED'
    const [enumRows]: any = await conn.query(
      `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'insilico_results' AND COLUMN_NAME = 'dataSource'`
    );
    const enumType = String(enumRows?.[0]?.t || "");
    if (enumType && !enumType.includes("'SYSTEM_CALCULATED'")) {
      await conn.query(
        `ALTER TABLE insilico_results MODIFY COLUMN dataSource
         ENUM('MANUAL_ENTRY','EXTERNAL_UPLOAD','SYSTEM_PENDING','SYSTEM_CALCULATED')
         NOT NULL DEFAULT 'MANUAL_ENTRY'`
      );
    }
  },
};
