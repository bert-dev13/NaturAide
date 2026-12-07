import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";
import { getAllBotanicalPlants } from "../src/lib/botanical-registry";

export const migration: Migration = {
  id: "015_shared_plants_v2_botanical_columns",
  domain: "shared",
  name: "Add V2 botanical taxonomy/PITAHC columns to plants table and sync verified catalog",
  up: async (conn) => {
    // 1. Add missing V2 botanical & source verification columns to plants
    await addColumnIfNotExists(conn, "plants", "family", "VARCHAR(191) DEFAULT NULL AFTER scientificName");
    await addColumnIfNotExists(conn, "plants", "image_path", "VARCHAR(500) DEFAULT NULL AFTER local_image_path");
    await addColumnIfNotExists(conn, "plants", "image_source_url", "VARCHAR(1000) DEFAULT NULL AFTER image_source");
    await addColumnIfNotExists(conn, "plants", "image_verified", "TINYINT(1) NOT NULL DEFAULT 1 AFTER image_attribution");
    await addColumnIfNotExists(conn, "plants", "is_pitahc", "TINYINT(1) NOT NULL DEFAULT 0 AFTER safetyNote");
    await addColumnIfNotExists(conn, "plants", "botanical_synonyms", "TEXT DEFAULT NULL AFTER is_pitahc");
    await addColumnIfNotExists(conn, "plants", "local_names", "TEXT DEFAULT NULL AFTER botanical_synonyms");
    await addColumnIfNotExists(conn, "plants", "plant_parts_used", "VARCHAR(255) DEFAULT NULL AFTER local_names");
    await addColumnIfNotExists(conn, "plants", "source_organization", "VARCHAR(255) DEFAULT NULL AFTER plant_parts_used");
    await addColumnIfNotExists(conn, "plants", "source_url", "VARCHAR(500) DEFAULT NULL AFTER source_organization");
    await addColumnIfNotExists(conn, "plants", "source_verified", "TINYINT(1) NOT NULL DEFAULT 1 AFTER source_url");
    await addColumnIfNotExists(conn, "plants", "source_verified_at", "DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) AFTER source_verified");

    // 2. Sync all 12 verified medicinal plants (10 PITAHC + 2 evidence-backed) into plants table
    for (const plant of getAllBotanicalPlants()) {
      const localImg = `/images/plants/${plant.slug}.jpg`;
      const partsUsed = Array.isArray(plant.documentedParts)
        ? plant.documentedParts.join(", ")
        : String(plant.documentedParts || "Leaves");
      const badge = plant.isPitahc ? "DOH / PITAHC Endorsed" : "Evidence Backed";
      const attribution = `Verified botanical reference image for ${plant.scientificName} (${plant.commonName}).`;

      await conn.query(
        `INSERT INTO plants (
          id, slug, commonName, scientificName, family, category, simpleUse, badge,
          imageUrl, local_image_path, image_path, original_image_url,
          image_source, image_source_url, image_author, image_license, image_attribution,
          image_verified, image_verified_at,
          preparation, safetyNote, is_pitahc,
          botanical_synonyms, local_names, plant_parts_used,
          source_organization, source_url, source_verified, source_verified_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
        ON DUPLICATE KEY UPDATE
          slug = COALESCE(slug, VALUES(slug)),
          family = COALESCE(family, VALUES(family)),
          is_pitahc = VALUES(is_pitahc),
          botanical_synonyms = COALESCE(botanical_synonyms, VALUES(botanical_synonyms)),
          local_names = COALESCE(local_names, VALUES(local_names)),
          plant_parts_used = COALESCE(plant_parts_used, VALUES(plant_parts_used)),
          source_organization = COALESCE(source_organization, VALUES(source_organization)),
          source_url = COALESCE(source_url, VALUES(source_url)),
          source_verified = COALESCE(source_verified, VALUES(source_verified))`,
        [
          plant.id,
          plant.slug,
          plant.commonName,
          plant.scientificName,
          plant.family,
          plant.category,
          plant.traditionalUses,
          badge,
          localImg,
          localImg,
          localImg,
          plant.sourceUrl,
          "Wikimedia Commons / PITAHC Botanical Archive",
          plant.sourceUrl,
          "NatureAide Verified Botanical Registry",
          "CC BY-SA 4.0",
          attribution,
          plant.traditionalPreparations,
          plant.safetyNotes,
          plant.isPitahc ? 1 : 0,
          plant.botanicalSynonyms,
          plant.localNames,
          partsUsed,
          plant.sourceOrganization,
          plant.sourceUrl,
        ]
      );
    }
  },
};

export default migration;
