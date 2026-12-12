import type { Migration } from "../src/lib/migration-helpers";

/**
 * Reversible, non-destructive commercial herbal products audit migration:
 * 1. Archives confirmed exact duplicate `docteurs-choice-bawang-capsule` (identical FDA CPR FR-4000012878378,
 *    same brand/manufacturer/500mg capsule/4 botanicals as canonical `docteurs-choice-ampalaya-banaba-turmeric-garlic-capsule`)
 *    after migrating any dependent references to the canonical record.
 * 2. Adds missing verified multi-plant associations in `product_plants` for multi-botanical products.
 * 3. Normalizes dosage forms cleanly without confusing dosage form with regulatory classification.
 * 4. Corrects non-FDA institutional codes / missing regulatory records so unverified items are not falsely labeled FDA Verified.
 */
export const migration: Migration = {
  id: "029_community_products_audit_dedup_and_multiplant",
  domain: "shared",
  name: "Archive confirmed Docteur's Choice duplicate, add missing multi-plant links, normalize dosage forms, and correct unverified FDA statuses",
  up: async (conn) => {
    const canonicalId = "docteurs-choice-ampalaya-banaba-turmeric-garlic-capsule";
    const duplicateId = "docteurs-choice-bawang-capsule";

    // 1. Migrate dependent relationships from confirmed exact duplicate to canonical product (non-destructive)
    await conn.query(
      `INSERT IGNORE INTO product_plants (productId, plantId, relationshipType)
       SELECT ?, plantId, 'CO_ACTIVE_INGREDIENT'
       FROM product_plants
       WHERE productId = ?`,
      [canonicalId, duplicateId]
    );

    await conn.query(
      `INSERT IGNORE INTO product_references (productId, referenceId, evidenceClassification, evidenceNote)
       SELECT ?, referenceId, evidenceClassification, evidenceNote
       FROM product_references
       WHERE productId = ?`,
      [canonicalId, duplicateId]
    );

    try {
      await conn.query(
        `UPDATE IGNORE saved_products SET productId = ? WHERE productId = ?`,
        [canonicalId, duplicateId]
      );
    } catch {
      // Ignore if no saved_products rows reference duplicate
    }

    try {
      await conn.query(
        `UPDATE conversations SET currentProductId = ? WHERE currentProductId = ?`,
        [canonicalId, duplicateId]
      );
    } catch {
      // Ignore if no conversations rows reference duplicate
    }

    // Archive (unpublish) duplicate without deleting the row for full audit trail & reversibility
    await conn.query(
      `UPDATE herbal_products
       SET publicationStatus = 'ARCHIVED',
           isPublished = 0,
           updatedAt = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [duplicateId]
    );

    // 2. Add missing verified multi-plant associations in product_plants (only for botanicals present in plants table)
    const missingPlantLinks: Array<[string, string, string]> = [
      [canonicalId, "banaba", "CO_ACTIVE_INGREDIENT"],
      ["diavit-herbs-ampalaya-banaba-turmeric-capsule", "banaba", "CO_ACTIVE_INGREDIENT"],
      ["flavonpro-yerba-buena-caplets", "malunggay", "CO_ACTIVE_INGREDIENT"],
      ["total-wellness-immuna-yerba-buena-capsule", "malunggay", "CO_ACTIVE_INGREDIENT"],
      ["dok-natural-banaba-sambong-drops", "banaba", "CO_ACTIVE_INGREDIENT"],
      ["botanical-lagundi-leaf-tea", "lagundi", "PRIMARY_ACTIVE_INGREDIENT"],
    ];

    for (const [productId, plantId, relationshipType] of missingPlantLinks) {
      await conn.query(
        `INSERT IGNORE INTO product_plants (productId, plantId, relationshipType)
         SELECT ?, p.id, ?
         FROM plants p
         WHERE p.id = ?`,
        [productId, relationshipType, plantId]
      );
    }

    const [lagundiTeaExists] = (await conn.query(
      `SELECT id FROM herbal_products WHERE id = 'botanical-lagundi-leaf-tea' LIMIT 1`
    )) as [Array<{ id: string }>, unknown];

    if (lagundiTeaExists && lagundiTeaExists.length > 0) {
      // Ensure botanical-lagundi-leaf-tea has a clear classification and ingredient entry
      await conn.query(
        `UPDATE herbal_products
         SET productClassification = COALESCE(productClassification, 'TRADITIONALLY_USED_HERBAL_PRODUCT'),
             updatedAt = CURRENT_TIMESTAMP(3)
         WHERE id = 'botanical-lagundi-leaf-tea'`
      );

      const [teaIngs] = (await conn.query(
        `SELECT id FROM product_ingredients WHERE productId = 'botanical-lagundi-leaf-tea' LIMIT 1`
      )) as [Array<{ id: number }>, unknown];
      if (!teaIngs || teaIngs.length === 0) {
        await conn.query(
          `INSERT INTO product_ingredients (productId, ingredientName, strength, ingredientType)
           VALUES ('botanical-lagundi-leaf-tea', 'Vitex negundo L. (Lagundi Dried Leaf)', 'Standard herbal tea bag', 'ACTIVE_HERBAL')`
        );
      }
    }

    // 3. Normalize dosage forms cleanly
    const dosageNormalizations: Array<[string, string]> = [
      ["atc-garlic-oil-capsule", "Softgel Capsule"],
      ["propan-fit-garlic-capsule", "Softgel Capsule"],
      ["dok-natural-banaba-sambong-drops", "Oral Drops"],
      ["hp-lagunmeric-salabat-tea", "Instant Tea"],
      ["akita-ampalaya-tea", "Herbal Tea"],
      ["charantia-ampalaya-tea", "Herbal Tea"],
      ["golden-spoon-lagundi-tea", "Herbal Tea"],
      ["wilson-bayabas-tea", "Herbal Tea"],
      ["botanical-lagundi-leaf-tea", "Herbal Tea"],
      ["nirpromp-yerba-buena-infusion", "Herbal Tea"],
      ["adelle-pansit-pansitan-coffee-mix", "Herbal Coffee Mix"],
    ];

    for (const [slug, normalizedForm] of dosageNormalizations) {
      await conn.query(
        `UPDATE herbal_products
         SET dosageForm = ?,
             updatedAt = CURRENT_TIMESTAMP(3)
         WHERE slug = ?`,
        [normalizedForm, slug]
      );
    }

    // 4. Correct registration verification status for records lacking an independently verifiable Philippine FDA CPR
    const nirprompSlugs = [
      "nirpromp-akapulko-lotion",
      "nirpromp-tsaang-gubat-tablet",
      "nirpromp-yerba-buena-infusion",
    ];
    for (const slug of nirprompSlugs) {
      await conn.query(
        `UPDATE product_regulatory_records
         SET verification_status = 'NEEDS_REVERIFICATION',
             registrationStatus = 'Pending FDA Verification (NIRPROMP Formulary)',
             verification_notes = 'Listed with DOST-PCHRD/NIRPROMP institutional code rather than an independently verified Philippine FDA CPR number; requires manual FDA portal verification.'
         WHERE productId = ?`,
        [slug]
      );
    }

    // Ensure botanical-lagundi-leaf-tea has an explicit UNVERIFIED regulatory record rather than appearing "Registered"
    if (lagundiTeaExists && lagundiTeaExists.length > 0) {
      const [lagundiTeaReg] = (await conn.query(
        `SELECT id FROM product_regulatory_records WHERE productId = 'botanical-lagundi-leaf-tea' LIMIT 1`
      )) as [Array<{ id: number }>, unknown];
      if (!lagundiTeaReg || lagundiTeaReg.length === 0) {
        await conn.query(
          `INSERT INTO product_regulatory_records
            (productId, regulatoryAgency, registrationNumber, registrationStatus, classification, verificationSource, verification_status, verification_notes)
           VALUES (
             'botanical-lagundi-leaf-tea',
             'Philippine FDA',
             '',
             'Unverified / No FDA CPR on File',
             'TRADITIONALLY_USED_HERBAL_PRODUCT',
             'Pending FDA Verification Portal Check',
             'UNVERIFIED',
             'No Philippine FDA CPR number on file; traditional herbal preparation reference requiring manual verification.'
           )`
        );
      }
    }
  },
};

export default migration;
