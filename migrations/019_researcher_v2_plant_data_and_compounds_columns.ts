import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "019_researcher_v2_plant_data_and_compounds_columns",
  domain: "researcher",
  name: "Add V2 columns to research_plant_data, research_compounds, and literature_references",
  up: async (conn) => {
    // 1. research_plant_data V2 columns
    await addColumnIfNotExists(conn, "research_plant_data", "family", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "localNames", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "partsStudied", "VARCHAR(255) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "ethnobotanicalNotes", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "knownConstituents", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "researchNotes", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "specimenSource", "VARCHAR(255) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "collectionDate", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "collectionLocation", "VARCHAR(255) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "sampleIdentifier", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "authenticatedBy", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "voucherSpecimenNumber", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "storageHandlingNotes", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "supportingDocumentUrl", "VARCHAR(500) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "materialType", "VARCHAR(100) DEFAULT 'Crude Extract'");
    await addColumnIfNotExists(conn, "research_plant_data", "extractionMethod", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractionSolvent", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractFractionName", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "authenticationStatus", "VARCHAR(50) DEFAULT 'NOT_DOCUMENTED'");
    await addColumnIfNotExists(conn, "research_plant_data", "selectionRationale", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "relevantCharacteristics", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "additionalBotanicalNotes", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "plantMaterialMass", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "solventConcentration", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "solventRatio", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractionTemperature", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractionDuration", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractYieldPercent", "VARCHAR(100) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "extractionReferences", "LONGTEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_plant_data", "isPublishedToCommunity", "TINYINT(1) NOT NULL DEFAULT 0");

    // Backfill legacy plantFamily / plantPart if present
    try {
      await conn.query(`
        UPDATE research_plant_data
        SET
          family = COALESCE(family, plantFamily),
          partsStudied = COALESCE(partsStudied, plantPart)
        WHERE family IS NULL OR partsStudied IS NULL
      `);
    } catch {
      // Ignore if legacy columns are absent
    }

    // Ensure unique key on projectId for ON DUPLICATE KEY UPDATE
    try {
      const [idxRows]: any = await conn.query(
        `SHOW INDEX FROM research_plant_data WHERE Column_name = 'projectId' AND Non_unique = 0`
      );
      if (!idxRows || idxRows.length === 0) {
        await conn.query(`ALTER TABLE research_plant_data ADD UNIQUE KEY uq_rpd_project (projectId)`);
      }
    } catch {
      // Ignore if duplicate rows exist or key already exists
    }

    // 2. research_compounds V2 columns
    await addColumnIfNotExists(conn, "research_compounds", "compoundClass", "VARCHAR(191) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_compounds", "sourceProvenance", "VARCHAR(100) DEFAULT 'VERIFIED_PLANT_DATABASE'");
    await addColumnIfNotExists(conn, "research_compounds", "plantSource", "VARCHAR(255) DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_compounds", "sourceReference", "TEXT DEFAULT NULL");
    await addColumnIfNotExists(conn, "research_compounds", "selectedForDocking", "TINYINT(1) NOT NULL DEFAULT 1");
    await addColumnIfNotExists(conn, "research_compounds", "preparationStatus", "VARCHAR(64) DEFAULT 'READY_FOR_DOCKING'");

    // 3. literature_references V2 columns
    await addColumnIfNotExists(conn, "literature_references", "plantOrCompound", "VARCHAR(255) DEFAULT NULL");
    await addColumnIfNotExists(conn, "literature_references", "sourceType", "VARCHAR(64) DEFAULT 'VERIFIED_DATABASE'");
    await addColumnIfNotExists(conn, "literature_references", "matrixCompleted", "TINYINT(1) NOT NULL DEFAULT 0");
  },
};

export default migration;
