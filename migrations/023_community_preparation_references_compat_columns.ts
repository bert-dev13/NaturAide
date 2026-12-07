import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "023_community_preparation_references_compat_columns",
  domain: "community",
  name: "Add structured citation columns to preparation_references (scientific_reference_id, source_type, source_title, etc.)",
  up: async (conn) => {
    await addColumnIfNotExists(conn, "preparation_references", "scientific_reference_id", "INT(11) NULL AFTER preparation_id");
    await addColumnIfNotExists(conn, "preparation_references", "source_type", "VARCHAR(100) NULL DEFAULT 'ETHNOBOTANICAL' AFTER scientific_reference_id");
    await addColumnIfNotExists(conn, "preparation_references", "source_title", "VARCHAR(500) NULL AFTER source_type");
    await addColumnIfNotExists(conn, "preparation_references", "organization_or_authors", "VARCHAR(500) NULL AFTER source_title");
    await addColumnIfNotExists(conn, "preparation_references", "publication_year", "INT(11) NULL AFTER organization_or_authors");
    await addColumnIfNotExists(conn, "preparation_references", "doi_or_pmid", "VARCHAR(191) NULL AFTER publication_year");
    await addColumnIfNotExists(conn, "preparation_references", "source_url", "VARCHAR(1000) NULL AFTER doi_or_pmid");

    try {
      await conn.query(`
        UPDATE preparation_references
        SET
          source_title = COALESCE(source_title, citation),
          source_url = COALESCE(source_url, reference_url)
        WHERE source_title IS NULL OR source_url IS NULL
      `);
    } catch {
      // Ignore if legacy citation/reference_url columns do not exist
    }
  },
};

export default migration;
