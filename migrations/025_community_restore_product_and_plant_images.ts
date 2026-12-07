import type { Migration } from "../src/lib/migration-helpers";
import imageManifest from "../src/lib/botanical-images-manifest.json";

const AUTHENTIC_PRODUCT_IMAGES: Array<{
  slug: string;
  imagePath: string;
  originalImageUrl: string;
  imageSource: string;
  imageSourceUrl: string;
}> = [
  {
    slug: "ascof-lagundi-syrup",
    imagePath: "/images/products/ascof-lagundi-syrup.png",
    originalImageUrl: "https://www.pascuallab.com/uploads/optimized/products/99/ascof_grape_60ml.png",
    imageSource: "Pascual Laboratories Official Website",
    imageSourceUrl: "https://www.pascuallab.com/products/ascof-lagundi",
  },
  {
    slug: "ascof-forte-lagundi-tablet",
    imagePath: "/images/products/ascof-forte-lagundi-tablet.png",
    originalImageUrl: "https://www.pascuallab.com/uploads/optimized/products/89/ascof_tablet60.png",
    imageSource: "Pascual Laboratories Official Website",
    imageSourceUrl: "https://www.pascuallab.com/products/ascof-lagundi",
  },
  {
    slug: "ascof-lagundi-grape-syrup",
    imagePath: "/images/products/ascof-lagundi-grape-syrup.png",
    originalImageUrl: "https://www.pascuallab.com/uploads/optimized/products/99/ascof_grape_60ml.png",
    imageSource: "Pascual Laboratories Official Website",
    imageSourceUrl: "https://www.pascuallab.com/products/ascof-lagundi",
  },
  {
    slug: "re-leaf-sambong-tablet",
    imagePath: "/images/products/re-leaf-sambong-tablet.png",
    originalImageUrl: "https://pascualpharma.com/wp-content/uploads/2020/06/The-Original-Sambong-Product-Image_5.4.2026-2.png",
    imageSource: "Pascual Pharma Official Website",
    imageSourceUrl: "https://pascualpharma.com/portfolio-item/re-leaf/",
  },
  {
    slug: "tolak-angin-herbal-liquid",
    imagePath: "/images/products/tolak-angin-herbal-liquid.png",
    originalImageUrl: "https://www.sidomuncul.co.id/assets/images/product/produk-tolak-angin.png",
    imageSource: "PT Industri Jamu Dan Farmasi Sido Muncul Tbk Official Portal",
    imageSourceUrl: "https://www.sidomuncul.co.id/id/product/tolak_angin.html",
  },
  {
    slug: "atc-garlic-oil-capsule",
    imagePath: "/images/products/atc-garlic-oil-capsule.png",
    originalImageUrl: "https://atchealthcare.com.ph/wp-content/uploads/2020/05/Garlic-Oil-Main.png",
    imageSource: "ATC Healthcare Philippines Official Website",
    imageSourceUrl: "https://atchealthcare.com.ph/",
  },
  {
    slug: "plemex-forte-lagundi-syrup",
    imagePath: "/images/products/plemex-forte-lagundi-syrup.webp",
    originalImageUrl: "https://www.rosepharmacy.com/ph1/wp-content/uploads/2016/09/49912.png",
    imageSource: "Rose Pharmacy (Official Drugstore Catalog)",
    imageSourceUrl: "https://www.rosepharmacy.com/ph1/product/plemex-forte-syr-600mg-5ml-60ml/",
  },
  {
    slug: "plemex-for-kids-lagundi-syrup",
    imagePath: "/images/products/plemex-for-kids-lagundi-syrup.png",
    originalImageUrl: "https://www.rosepharmacy.com/ph1/wp-content/uploads/2016/09/49909.png",
    imageSource: "Rose Pharmacy (Official Drugstore Catalog)",
    imageSourceUrl: "https://www.rosepharmacy.com/ph1/product/plemex-syr-300mg-5ml-sweet-orange-60ml/",
  },
  {
    slug: "ritemed-lagundi-capsule",
    imagePath: "/images/products/ritemed-lagundi-600mg.jpg",
    originalImageUrl: "https://www.ritemed.com.ph/storage/app/uploads/public/66b/5ca/db2/66b5cadb2f61f693171816.jpg",
    imageSource: "RiteMed Philippines (Official Brand Website)",
    imageSourceUrl: "https://www.ritemed.com.ph/products/rm-lagundi-600-mg-tablet",
  },
  {
    slug: "re-leaf-sambong-250mg-tablet",
    imagePath: "/images/products/re-leaf-sambong-250mg-tablet.png",
    originalImageUrl: "https://cdn.shopify.com/s/files/1/0358/1335/9748/files/102502272.png?v=1687329069",
    imageSource: "ShopSuki Supermarket & Drugstore Catalog",
    imageSourceUrl: "https://shopsuki.ph/products/re-leaf-250mg-tablet-100s",
  },
  {
    slug: "propan-fit-garlic-capsule",
    imagePath: "/images/products/propan-fit-garlic-capsule.jpg",
    originalImageUrl: "https://cdn.shopify.com/s/files/1/0358/1335/9748/products/a13a1eb3-3c37-4672-a4cd-fc9c29a617e6.jpg?v=1708927668",
    imageSource: "ShopSuki Supermarket & Drugstore Catalog",
    imageSourceUrl: "https://shopsuki.ph/products/propan-fit-capsule",
  },
  {
    slug: "diavit-herbs-ampalaya-banaba-turmeric-capsule",
    imagePath: "/images/products/diavit-herbs-ampalaya-capsule.jpg",
    originalImageUrl: "https://diavitherbs.org/wp-content/uploads/2020/10/Diavitherbs_product_image_533x500_v2.jpg",
    imageSource: "Diavit Herbs Official Website",
    imageSourceUrl: "https://diavitherbs.org/",
  },
  {
    slug: "dok-natural-banaba-sambong-drops",
    imagePath: "/images/products/dok-natural-banaba-sambong-drops.jpg",
    originalImageUrl: "https://doknaturalofficial.com/cdn/shop/files/DN_HERBAL_DROPS_FDA.webp",
    imageSource: "Dok Natural Official Website",
    imageSourceUrl: "https://doknaturalofficial.com/products/dok-natural-herbal-drops",
  },
  {
    slug: "better-ampalaya-500-capsule",
    imagePath: "/images/products/better-ampalaya-500-capsule.jpg",
    originalImageUrl: "https://medsgo.ph/images/detailed/27/better_500.jpg",
    imageSource: "MedsGo Online Pharmacy Catalog",
    imageSourceUrl: "https://medsgo.ph/better-ampalaya-500-box-of-100-capsules.html",
  },
  {
    slug: "urisam-sambong-500mg-tablet",
    imagePath: "/images/products/urisam-sambong-500mg-tablet.webp",
    originalImageUrl: "https://medsgo.ph/images/detailed/41/Urisam.webp",
    imageSource: "MedsGo Online Pharmacy Catalog",
    imageSourceUrl: "https://medsgo.ph/urisam-500mg-box-of-100-tablets.html",
  },
  {
    slug: "herbakid-sambong-250mg-tablet",
    imagePath: "/images/products/herbakid-sambong-250mg-tablet.png",
    originalImageUrl: "https://medsgo.ph/images/thumbnails/400/400/detailed/23/Herbakid.png.png",
    imageSource: "MedsGo Online Pharmacy Catalog",
    imageSourceUrl: "https://medsgo.ph/herbakid-250mg-box-of-100-tablets.html",
  },
  {
    slug: "kidneygen-forte-sambong-500mg-tablet",
    imagePath: "/images/products/kidneygen-forte-sambong-500mg-tablet.jpg",
    originalImageUrl: "https://medsgo.ph/images/detailed/29/kidneygen_forte.jpg",
    imageSource: "MedsGo Online Pharmacy Catalog",
    imageSourceUrl: "https://medsgo.ph/kidneygen-forte-500mg-box-of-100-tablets.html",
  },
  {
    slug: "ofplemed-forte-lagundi-tablet",
    imagePath: "/images/products/ofplemed-forte-lagundi-tablet.png",
    originalImageUrl: "https://medsgo.ph/images/detailed/37/Ofplemed_Forte_9q78-pe.png",
    imageSource: "MedsGo Online Pharmacy Catalog",
    imageSourceUrl: "https://medsgo.ph/ofplemed-forte-600mg-box-of-100-tablets.html",
  },
];

const GENERATED_REPRESENTATIVE_SLUGS: string[] = [
  "actimed-lagundi-syrup",
  "akita-ampalaya-tea",
  "bellevine-pansit-pansitan-capsule",
  "charantia-ampalaya-capsule",
  "charantia-ampalaya-tea",
  "docteurs-choice-ampalaya-banaba-turmeric-garlic-capsule",
  "flavonpro-yerba-buena-caplets",
  "golden-spoon-lagundi-tea",
  "guavidone-bayabas-antiseptic-solution",
  "lakapulko-antifungal-lotion",
  "nocof-lagundi-strawberry-syrup",
  "nutra-heal-akapulko-lotion",
  "pitahc-akapulko-soap",
  "pitahc-bayabas-soap",
  "pitahc-lagundi-tablet",
  "pitahc-sambong-tablet",
  "pitahc-tsaang-gubat-tablet",
  "pitahc-yerba-buena-tablet",
  "rhenalaid-sambong-500mg-tablet",
  "triherbgi-tsaang-gubat-capsule",
  "uricare-sambong-250mg-tablet",
  "wilson-bayabas-tea",
];

export const migration: Migration = {
  id: "025_community_restore_product_and_plant_images",
  domain: "shared",
  name: "Restore verified commercial herbal product packaging images and ensure botanical plant photo mappings are intact",
  up: async (conn) => {
    // 1. Restore all verified authentic commercial product packaging photos
    for (const item of AUTHENTIC_PRODUCT_IMAGES) {
      await conn.query(
        `UPDATE herbal_products
         SET imageUrl = ?,
             image_path = ?,
             local_image_path = ?,
             image_type = 'AUTHENTIC_PRODUCT',
             original_image_url = ?,
             image_source = ?,
             image_source_url = ?,
             image_verified = 1,
             image_verified_at = COALESCE(image_verified_at, NOW()),
             updatedAt = CURRENT_TIMESTAMP(3)
         WHERE slug = ?`,
        [
          item.imagePath,
          item.imagePath,
          item.imagePath,
          item.originalImageUrl,
          item.imageSource,
          item.imageSourceUrl,
          item.slug,
        ]
      );
    }

    // 2. Restore all existing representative packaging images for products without authentic manufacturer photos
    for (const slug of GENERATED_REPRESENTATIVE_SLUGS) {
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
         WHERE slug = ?`,
        [imagePath, imagePath, imagePath, slug]
      );
    }

    // 3. Ensure no herbal product uses a medicinal plant photo (/images/plants/*) or NULL path as packaging
    await conn.query(
      `UPDATE herbal_products
       SET imageUrl = '/images/products/placeholder.svg',
           image_path = '/images/products/placeholder.svg',
           local_image_path = '/images/products/placeholder.svg',
           image_type = 'PLACEHOLDER',
           image_verified = 0,
           updatedAt = CURRENT_TIMESTAMP(3)
       WHERE image_path IS NULL
          OR image_path = ''
          OR image_path LIKE '/images/plants/%'
          OR imageUrl LIKE '/images/plants/%'
          OR image_path LIKE '%placeholder.svg'`
    );

    // 4. Verify all 23 botanical registry plant photo paths (including all 10 PITAHC plants) remain intact
    const entries = Object.entries(
      imageManifest as Record<string, { localImagePath?: string; imageVerified?: boolean }>
    );
    for (const [plantId, img] of entries) {
      if (!img?.localImagePath) continue;
      await conn.query(
        `UPDATE plants
         SET imageUrl = ?,
             local_image_path = ?,
             image_path = ?,
             image_verified = ?,
             updatedAt = CURRENT_TIMESTAMP(3)
         WHERE id = ?
           AND (
             imageUrl IS NULL OR imageUrl = '' OR imageUrl LIKE '%placeholder%'
             OR local_image_path IS NULL OR local_image_path = '' OR local_image_path LIKE '%placeholder%'
           )`,
        [
          img.localImagePath,
          img.localImagePath,
          img.localImagePath,
          img.imageVerified ? 1 : 0,
          plantId,
        ]
      );
    }
  },
};

export default migration;
