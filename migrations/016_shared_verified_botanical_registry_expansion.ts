import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";
import { getAllBotanicalPlants } from "../src/lib/botanical-registry";

export const migration: Migration = {
  id: "016_shared_verified_botanical_registry_expansion",
  domain: "shared",
  name: "Expand verified botanical registry to 23 medicinal plants (incl. Calabash) and persist plant_botanical_references",
  up: async (conn) => {
    // 1. Add metadata & verification columns to plants table safely
    await addColumnIfNotExists(
      conn,
      "plants",
      "verification_status",
      "VARCHAR(40) NOT NULL DEFAULT 'VERIFIED' AFTER source_verified_at"
    );
    await addColumnIfNotExists(
      conn,
      "plants",
      "botanical_description",
      "TEXT DEFAULT NULL AFTER botanical_synonyms"
    );
    await addColumnIfNotExists(
      conn,
      "plants",
      "taxonomic_note",
      "TEXT DEFAULT NULL AFTER botanical_description"
    );
    await addColumnIfNotExists(
      conn,
      "plants",
      "pharmacopeia_status",
      "VARCHAR(255) DEFAULT NULL AFTER is_pitahc"
    );

    // 2. Create relational table for traceable botanical & scientific references per plant
    await conn.query(`
      CREATE TABLE IF NOT EXISTS plant_botanical_references (
        id INT(11) NOT NULL AUTO_INCREMENT,
        plantId VARCHAR(191) NOT NULL,
        refKey VARCHAR(191) NOT NULL,
        title VARCHAR(500) NOT NULL,
        authors VARCHAR(500) NOT NULL,
        publicationYear INT(11) DEFAULT NULL,
        journalOrSource VARCHAR(255) NOT NULL,
        doi VARCHAR(191) DEFAULT NULL,
        pmid VARCHAR(64) DEFAULT NULL,
        url VARCHAR(1000) NOT NULL,
        evidenceType VARCHAR(100) NOT NULL,
        plantPartStudied VARCHAR(255) NOT NULL,
        notes TEXT DEFAULT NULL,
        verified TINYINT(1) NOT NULL DEFAULT 1,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY idx_pbr_plant_ref (plantId, refKey),
        KEY idx_pbr_plant (plantId),
        KEY idx_pbr_pmid (pmid),
        CONSTRAINT fk_pbr_plant FOREIGN KEY (plantId) REFERENCES plants(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Synchronize all 23 verified plants idempotently (preserving existing IDs and project links)
    const plants = getAllBotanicalPlants();
    for (const plant of plants) {
      const partsUsed = Array.isArray(plant.documentedParts)
        ? plant.documentedParts.join(", ")
        : String(plant.documentedParts || "Leaves");
      const badge = plant.isPitahc ? "DOH / PITAHC Endorsed" : "Verified Research Catalog";
      const attribution = `Verified botanical reference profile for ${plant.scientificName} (${plant.commonName}).`;

      await conn.query(
        `INSERT INTO plants (
          id, slug, commonName, scientificName, family, category, simpleUse, badge,
          imageUrl, local_image_path, image_path, original_image_url,
          image_source, image_source_url, image_author, image_license, image_attribution,
          image_verified, image_verified_at,
          preparation, safetyNote, is_pitahc, pharmacopeia_status,
          botanical_synonyms, botanical_description, taxonomic_note,
          local_names, plant_parts_used,
          source_organization, source_url, source_verified, source_verified_at,
          verification_status
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          1, NOW(),
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?,
          ?, ?, 1, NOW(),
          ?
        )
        ON DUPLICATE KEY UPDATE
          slug = VALUES(slug),
          scientificName = VALUES(scientificName),
          family = VALUES(family),
          is_pitahc = VALUES(is_pitahc),
          pharmacopeia_status = VALUES(pharmacopeia_status),
          botanical_synonyms = VALUES(botanical_synonyms),
          botanical_description = VALUES(botanical_description),
          taxonomic_note = VALUES(taxonomic_note),
          local_names = VALUES(local_names),
          plant_parts_used = VALUES(plant_parts_used),
          source_organization = VALUES(source_organization),
          source_url = VALUES(source_url),
          source_verified = 1,
          verification_status = VALUES(verification_status),
          updatedAt = CURRENT_TIMESTAMP(3)`,
        [
          plant.id,
          plant.slug,
          plant.commonName,
          plant.scientificName,
          plant.family,
          plant.category,
          plant.traditionalUses,
          badge,
          plant.imageUrl,
          plant.imageUrl,
          plant.imageUrl,
          plant.sourceUrl,
          plant.sourceOrganization,
          plant.sourceUrl,
          "NatureAide Verified Botanical Registry",
          "CC BY-SA 4.0",
          attribution,
          plant.traditionalPreparations,
          plant.safetyNotes,
          plant.isPitahc ? 1 : 0,
          plant.pharmacopeiaStatus,
          plant.botanicalSynonyms,
          plant.botanicalDescription,
          plant.taxonomicNote || null,
          plant.localNames,
          partsUsed,
          plant.sourceOrganization,
          plant.sourceUrl,
          plant.verificationStatus,
        ]
      );

      // 4. Sync all verified references for this plant
      for (const ref of plant.references) {
        await conn.query(
          `INSERT INTO plant_botanical_references (
            plantId, refKey, title, authors, publicationYear, journalOrSource,
            doi, pmid, url, evidenceType, plantPartStudied, notes, verified
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
          ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            authors = VALUES(authors),
            publicationYear = VALUES(publicationYear),
            journalOrSource = VALUES(journalOrSource),
            doi = VALUES(doi),
            pmid = VALUES(pmid),
            url = VALUES(url),
            evidenceType = VALUES(evidenceType),
            plantPartStudied = VALUES(plantPartStudied),
            notes = VALUES(notes),
            verified = 1,
            updatedAt = CURRENT_TIMESTAMP(3)`,
          [
            plant.id,
            ref.id,
            ref.title,
            ref.authors,
            ref.year,
            ref.journalOrSource,
            ref.doi || null,
            ref.pmid || null,
            ref.url,
            ref.evidenceType,
            ref.plantPartStudied,
            ref.notes || null,
          ]
        );
      }
    }
  },
};

export default migration;
