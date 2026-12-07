import type { Migration } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "022_community_saved_products_and_reg_history",
  domain: "community",
  name: "Ensure saved_products and product_regulatory_verification_history tables exist",
  up: async (conn) => {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS saved_products (
        id INT(11) NOT NULL AUTO_INCREMENT,
        userId INT(11) NOT NULL,
        productId VARCHAR(191) NOT NULL,
        notes TEXT NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uniq_user_product (userId, productId),
        KEY idx_saved_prod_user (userId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_regulatory_verification_history (
        id INT(11) NOT NULL AUTO_INCREMENT,
        regulatory_record_id INT(11) NOT NULL,
        product_id VARCHAR(191) NOT NULL,
        previous_status VARCHAR(50) NULL,
        previous_verified_at DATETIME(3) NULL,
        previous_verified_by INT(11) NULL,
        previous_verification_method VARCHAR(100) NULL,
        previous_verification_notes TEXT NULL,
        verification_status ENUM('UNVERIFIED', 'VERIFIED', 'NEEDS_REVERIFICATION') NOT NULL DEFAULT 'UNVERIFIED',
        verification_method VARCHAR(100) NOT NULL DEFAULT 'MANUAL',
        verification_notes TEXT NULL,
        verified_by INT(11) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        KEY idx_prvh_record (regulatory_record_id),
        KEY idx_prvh_product (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  },
};

export default migration;
