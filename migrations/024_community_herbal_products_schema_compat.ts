import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

export const migration: Migration = {
  id: "024_community_herbal_products_schema_compat",
  domain: "community",
  name: "Add relationshipType to product_plants and unique productId index on product_regulatory_records",
  up: async (conn) => {
    await addColumnIfNotExists(
      conn,
      "product_plants",
      "relationshipType",
      "VARCHAR(64) NOT NULL DEFAULT 'PRIMARY_ACTIVE_INGREDIENT' AFTER plantId"
    );

    try {
      const [idx]: any = await conn.query(
        "SHOW INDEX FROM product_regulatory_records WHERE Column_name = 'productId' AND Non_unique = 0"
      );
      if (!idx || idx.length === 0) {
        await conn.query("ALTER TABLE product_regulatory_records ADD UNIQUE KEY uq_prr_product (productId)");
      }
    } catch {
      // Ignore if already exists
    }
  },
};

export default migration;
