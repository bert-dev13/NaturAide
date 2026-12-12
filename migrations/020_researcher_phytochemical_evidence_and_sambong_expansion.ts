import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";
import {
  ensurePlantCompoundsTable,
  syncPhytochemicalCatalog,
} from "../src/lib/phytochemical-catalog";

export const migration: Migration = {
  id: "020_researcher_phytochemical_evidence_and_sambong_expansion",
  domain: "researcher",
  name: "Add evidenceClassification, isomericSmiles, and inchiKey to plant_compounds and sync expanded Sambong catalog",
  up: async (conn) => {
    await ensurePlantCompoundsTable(conn);

    await addColumnIfNotExists(
      conn,
      "plant_compounds",
      "isomericSmiles",
      "VARCHAR(500) DEFAULT NULL AFTER smiles"
    );
    await addColumnIfNotExists(
      conn,
      "plant_compounds",
      "inchiKey",
      "VARCHAR(64) DEFAULT NULL AFTER isomericSmiles"
    );
    await addColumnIfNotExists(
      conn,
      "plant_compounds",
      "evidenceClassification",
      "VARCHAR(64) DEFAULT 'EXPERIMENTALLY_IDENTIFIED' AFTER verificationStatus"
    );

    // Sync curated + expanded catalog (preserving existing IDs and relationships)
    await syncPhytochemicalCatalog(conn);
  },
};

export default migration;
