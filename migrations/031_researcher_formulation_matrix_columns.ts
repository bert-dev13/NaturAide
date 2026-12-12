import {
  Migration,
  DbExecutor,
  tableExists,
  addColumnIfNotExists,
} from "../src/lib/migration-helpers";

/**
 * Idempotent, MySQL 8/9-compatible migration ensuring `research_formulations`
 * and `formulation_components` have all columns required by the Stage 4
 * Formulation Matrix API (`totalTargetMassVolume`, `targetBatchSize`,
 * `formulationReferences`, component concentration bounds, and nullable
 * `researchPurpose` / `versionId` for strict SQL mode compatibility).
 */
export const migration: Migration = {
  id: "031_researcher_formulation_matrix_columns",
  name: "Researcher Formulation Matrix and Component Compatibility Columns",
  domain: "researcher",
  up: async (conn: DbExecutor) => {
    if (await tableExists(conn, "research_formulations")) {
      const formulationCols: Array<[string, string]> = [
        ["totalTargetMassVolume", "VARCHAR(100) NULL"],
        ["targetBatchSize", "VARCHAR(100) NULL"],
        ["formulationReferences", "TEXT NULL"],
        ["aiProposalJson", "LONGTEXT NULL"],
        ["aiGeneratedAt", "TIMESTAMP NULL DEFAULT NULL"],
        ["dosageFormType", "VARCHAR(100) NULL"],
        ["researcherRationale", "TEXT NULL"],
      ];
      for (const [col, def] of formulationCols) {
        await addColumnIfNotExists(conn, "research_formulations", col, def);
      }

      // Allow formulation-matrix INSERT without requiring researchPurpose in strict mode
      await conn.query(
        `ALTER TABLE research_formulations MODIFY COLUMN researchPurpose TEXT NULL`
      );
    }

    if (await tableExists(conn, "formulation_components")) {
      const componentCols: Array<[string, string]> = [
        ["componentType", "VARCHAR(64) NULL"],
        ["roleOrFunction", "VARCHAR(150) NULL"],
        ["concentrationValue", "DECIMAL(12, 4) NULL"],
        ["concentrationUnit", "VARCHAR(50) NULL"],
        ["minConcentration", "DECIMAL(12, 4) NULL"],
        ["maxConcentration", "DECIMAL(12, 4) NULL"],
        ["isAiSuggested", "TINYINT(1) NULL DEFAULT 0"],
        ["sourceReference", "VARCHAR(255) NULL"],
        ["evidenceStatus", "VARCHAR(100) NULL"],
        ["materialId", "INT(11) NULL"],
        ["inventoryStatus", "VARCHAR(32) NULL"],
        ["isVehicle", "TINYINT(1) NULL DEFAULT 0"],
        ["isPhAdjuster", "TINYINT(1) NULL DEFAULT 0"],
      ];
      for (const [col, def] of componentCols) {
        await addColumnIfNotExists(conn, "formulation_components", col, def);
      }

      // Allow formulation-matrix INSERT without requiring versionId in strict mode
      await conn.query(
        `ALTER TABLE formulation_components MODIFY COLUMN versionId INT(11) NULL DEFAULT NULL`
      );
    }
  },
};
