import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "017_researcher_literature_references_compat_columns",
  domain: "researcher",
  name: "Ensure compatibility columns on literature_references (journalSource, doiOrUrl, scientificReferenceId, pubmedId)",
  up: async (conn) => {
    await addColumnIfNotExists(conn, "literature_references", "researcherId", "INT(11) DEFAULT NULL AFTER projectId");
    await addColumnIfNotExists(conn, "literature_references", "scientificReferenceId", "VARCHAR(191) DEFAULT NULL AFTER researcherId");
    await addColumnIfNotExists(conn, "literature_references", "pubmedId", "VARCHAR(64) DEFAULT NULL AFTER scientificReferenceId");
    await addColumnIfNotExists(conn, "literature_references", "journalSource", "VARCHAR(255) DEFAULT NULL AFTER year");
    await addColumnIfNotExists(conn, "literature_references", "doiOrUrl", "VARCHAR(500) DEFAULT NULL AFTER journalSource");
    await addColumnIfNotExists(conn, "literature_references", "documentUrl", "VARCHAR(500) DEFAULT NULL AFTER doiOrUrl");

    // Backfill from existing columns if present
    try {
      await conn.query(`
        UPDATE literature_references
        SET
          journalSource = COALESCE(journalSource, journal),
          doiOrUrl = COALESCE(doiOrUrl, doi),
          pubmedId = COALESCE(pubmedId, pmid)
        WHERE journalSource IS NULL OR doiOrUrl IS NULL OR pubmedId IS NULL
      `);
    } catch {
      // Ignore if legacy columns (journal/doi/pmid) don't exist in this DB variant
    }
  },
};

export default migration;
