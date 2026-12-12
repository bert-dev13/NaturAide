import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
  addIndexIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `docking_runs` has all
 * scientific docking and dedicated Python worker queue columns (including
 * `resultProvenance`, `compoundId`, `targetId`, `jobStatus`, `workerId`,
 * `lockedAt`, and `'VINA'` in `dataSource`).
 *
 * Non-destructive: never drops tables, truncates rows, or overwrites existing data.
 */
export const migration: Migration = {
  id: "030_researcher_docking_runs_worker_columns",
  name: "Researcher Docking Runs Provenance and Python Worker Queue Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (!(await tableExists(conn, "docking_runs"))) {
      return;
    }

    const runColumns: Array<[string, string]> = [
      ["compoundId", "INT NULL"],
      ["targetId", "INT NULL"],
      ["resultProvenance", "VARCHAR(64) NULL"],
      ["units", "VARCHAR(32) NULL"],
      ["dockingRank", "INT NULL"],
      ["supportingFileUrl", "VARCHAR(500) NULL"],
      ["referenceResult", "TINYINT(1) NULL DEFAULT 0"],
      ["jobStatus", "VARCHAR(32) NULL"],
      ["vinaVersion", "VARCHAR(120) NULL"],
      ["posesJson", "MEDIUMTEXT NULL"],
      ["vinaLog", "MEDIUMTEXT NULL"],
      ["stdoutText", "MEDIUMTEXT NULL"],
      ["stderrText", "MEDIUMTEXT NULL"],
      ["exitCode", "INT NULL"],
      ["configJson", "MEDIUMTEXT NULL"],
      ["ligandPrepJson", "TEXT NULL"],
      ["receptorPrepJson", "TEXT NULL"],
      ["outputPdbqtPath", "VARCHAR(500) NULL"],
      ["logPath", "VARCHAR(500) NULL"],
      ["startedAt", "DATETIME(3) NULL"],
      ["completedAt", "DATETIME(3) NULL"],
      ["errorMessage", "TEXT NULL"],
      ["poseCount", "INT NULL"],
      ["literatureJson", "MEDIUMTEXT NULL"],
      ["workerId", "VARCHAR(120) NULL"],
      ["lockedAt", "DATETIME(3) NULL"],
    ];

    for (const [colName, colDef] of runColumns) {
      await addColumnIfNotExists(conn, "docking_runs", colName, colDef);
    }

    // Safely extend dataSource ENUM to include 'VINA' without losing existing values
    const [enumRows]: any = await conn.query(
      `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'docking_runs' AND COLUMN_NAME = 'dataSource'`
    );
    const enumType = String(enumRows?.[0]?.t || "");
    if (enumType && !enumType.includes("'VINA'")) {
      await conn.query(
        `ALTER TABLE docking_runs MODIFY COLUMN dataSource
         ENUM('MANUAL_ENTRY','UPLOADED_RESULT','NOT_YET_RUN','VINA') NOT NULL DEFAULT 'NOT_YET_RUN'`
      );
    }

    await addIndexIfNotExists(
      conn,
      "docking_runs",
      "idx_dr_queue",
      "(resultProvenance, jobStatus)"
    );
  },
};
