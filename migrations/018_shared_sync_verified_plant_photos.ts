import type { Migration } from "../src/lib/migration-helpers";
import imageManifest from "../src/lib/botanical-images-manifest.json";

export const migration: Migration = {
  id: "018_shared_sync_verified_plant_photos",
  domain: "shared",
  name: "Sync authentic Wikimedia Commons botanical photographs and attribution/license metadata for all 23 plants",
  up: async (conn) => {
    const entries = Object.entries(imageManifest as Record<string, any>);
    for (const [plantId, img] of entries) {
      await conn.query(
        `UPDATE plants
         SET
           imageUrl = ?,
           local_image_path = ?,
           image_path = ?,
           original_image_url = ?,
           image_source = ?,
           image_source_url = ?,
           image_author = ?,
           image_license = ?,
           image_attribution = ?,
           image_verified = ?,
           image_verified_at = IF(? = 1, NOW(), NULL),
           updatedAt = CURRENT_TIMESTAMP(3)
         WHERE id = ?`,
        [
          img.localImagePath,
          img.localImagePath,
          img.localImagePath,
          img.originalImageUrl || null,
          img.imageSource || "Wikimedia Commons",
          img.sourcePageUrl || null,
          img.imageAuthor || null,
          img.imageLicense || null,
          img.imageAttribution || null,
          img.imageVerified ? 1 : 0,
          img.imageVerified ? 1 : 0,
          plantId,
        ]
      );
    }
  },
};

export default migration;
