import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "021_community_herbal_products_and_guides_tables",
  domain: "community",
  name: "Ensure product_regulatory_records, product_plants, product_official_resources tables and plant_guides evidence columns exist",
  up: async (conn) => {
    // 1. product_plants join table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_plants (
        id INT(11) NOT NULL AUTO_INCREMENT,
        productId VARCHAR(191) NOT NULL,
        plantId VARCHAR(191) NOT NULL,
        isPrimary TINYINT(1) NOT NULL DEFAULT 1,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uq_product_plant (productId, plantId),
        KEY idx_pp_product (productId),
        KEY idx_pp_plant (plantId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. product_official_resources table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_official_resources (
        id INT(11) NOT NULL AUTO_INCREMENT,
        productId VARCHAR(191) NOT NULL,
        resourceName VARCHAR(255) NOT NULL,
        resourceType ENUM('MANUFACTURER', 'REGULATORY', 'GOVERNMENT_HEALTH', 'OFFICIAL_LABEL') NOT NULL DEFAULT 'REGULATORY',
        url VARCHAR(500) NOT NULL,
        lastVerifiedDate DATE NULL,
        description VARCHAR(500) NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        KEY idx_por_product (productId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. product_regulatory_records table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_regulatory_records (
        id INT(11) NOT NULL AUTO_INCREMENT,
        productId VARCHAR(191) NOT NULL,
        regulatoryAgency VARCHAR(150) NOT NULL DEFAULT 'Philippine FDA',
        registrationNumber VARCHAR(100) NOT NULL DEFAULT '',
        registrationStatus VARCHAR(100) NOT NULL DEFAULT 'Active',
        classification VARCHAR(100) NOT NULL DEFAULT 'Herbal Medicine',
        verificationSource VARCHAR(255) NOT NULL DEFAULT 'FDA Verification Portal',
        verificationUrl VARCHAR(500) NULL,
        issuanceDate DATE NULL,
        expiryDate DATE NULL,
        lastVerifiedDate DATE NULL,
        verification_status ENUM('UNVERIFIED', 'VERIFIED', 'NEEDS_REVERIFICATION') NOT NULL DEFAULT 'UNVERIFIED',
        verified_at DATETIME(3) NULL,
        verified_by INT(11) NULL,
        verification_method VARCHAR(100) NULL,
        verification_notes TEXT NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        KEY idx_prr_product (productId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await addColumnIfNotExists(conn, "product_regulatory_records", "issuanceDate", "DATE NULL AFTER verificationUrl");
    await addColumnIfNotExists(conn, "product_regulatory_records", "expiryDate", "DATE NULL AFTER issuanceDate");

    // 4. plant_guides evidence columns expected by Community plant detail pages
    await addColumnIfNotExists(conn, "plant_guides", "preclinical_evidence", "TEXT NULL AFTER verifiedBy");
    await addColumnIfNotExists(conn, "plant_guides", "clinical_evidence", "TEXT NULL AFTER preclinical_evidence");
    await addColumnIfNotExists(conn, "plant_guides", "contraindications", "TEXT NULL AFTER clinical_evidence");
    await addColumnIfNotExists(conn, "plant_guides", "documented_uses", "TEXT NULL AFTER contraindications");
  },
};

export default migration;
