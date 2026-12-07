import fs from "fs";
import path from "path";
import type { Migration } from "../src/lib/migration-helpers";

const NEWLY_GENERATED_PRODUCT_SLUGS: string[] = [
  "adelle-pansit-pansitan-coffee-mix",
  "bitteractive-ampalaya-capsule",
  "docteurs-choice-bawang-capsule",
  "phlemalis-lagundi-food-supplement-capsule",
  "hp-lagunmeric-salabat-tea",
  "naturemed-sambong-food-supplement-capsule",
  "nirpromp-akapulko-lotion",
  "nirpromp-yerba-buena-infusion",
  "nirpromp-tsaang-gubat-tablet",
  "super-leaf-sambong-500mg-tablet",
  "total-wellness-immuna-yerba-buena-capsule",
  "botanical-lagundi-leaf-tea",
];

export const migration: Migration = {
  id: "026_community_ai_product_images_remaining_12",
  domain: "shared",
  name: "Link AI-generated representative product packaging images for the remaining 12 commercial herbal products",
  up: async (conn) => {
    const generatedDir = path.join(process.cwd(), "public", "images", "products", "generated");

    for (const slug of NEWLY_GENERATED_PRODUCT_SLUGS) {
      const diskPath = path.join(generatedDir, `${slug}.jpg`);
      if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size < 5000) {
        continue;
      }

      const imagePath = `/images/products/generated/${slug}.jpg`;
      await conn.query(
        `UPDATE herbal_products
         SET imageUrl = ?,
             image_path = ?,
             local_image_path = ?,
             image_type = 'AI_REPRESENTATIVE',
             image_source = 'NatureAide AI Generated Representative Image',
             image_verified = 0,
             updatedAt = CURRENT_TIMESTAMP(3)
         WHERE slug = ?
           AND (image_type IS NULL OR image_type != 'AUTHENTIC_PRODUCT' OR image_verified = 0)`,
        [imagePath, imagePath, imagePath, slug]
      );
    }
  },
};

export default migration;
