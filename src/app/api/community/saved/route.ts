import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getLatestUserScreening } from "@/lib/safety-server";
import { getProductImageKind, resolvePlantImage, resolveProductImage } from "@/lib/record-images";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const screening = await getLatestUserScreening(session.id);
    if (!screening) {
      return NextResponse.json(
        { success: false, error: "Screening required", redirect: "/community/screening" },
        { status: 403 }
      );
    }
    if (screening.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED") {
      return NextResponse.json(
        { success: false, error: "Guidance required", redirect: "/community/guidance" },
        { status: 403 }
      );
    }

    // Saved plants
    const [savedPlants]: any = await pool.query(
      `
      SELECT p.id, p.slug, p.commonName, p.scientificName, p.category, p.simpleUse, p.badge, p.imageUrl, p.local_image_path, p.safetyNote, sp.createdAt as savedAt
      FROM saved_plants sp
      JOIN plants p ON sp.plantId = p.id
      WHERE sp.userId = ? AND p.is_pitahc = 1
      ORDER BY sp.createdAt DESC
      `,
      [session.id]
    );

    // Saved preparation guides
    const [savedGuides]: any = await pool.query(
      `
      SELECT pg.id, pg.title, pg.category, pg.plantId, pg.description, pg.whatYouNeed, pg.preparationSteps,
             pg.importantReminders, pg.storageGuidance, pg.safetyInformation,
             p.commonName as plantName, p.slug as plantSlug, spg.createdAt as savedAt
      FROM saved_preparation_guides spg
      JOIN preparation_guides pg ON spg.guideId = pg.id
      LEFT JOIN plants p ON pg.plantId = p.id
      WHERE spg.userId = ?
      ORDER BY spg.createdAt DESC
      `,
      [session.id]
    );

    // Saved herbal products: deterministic 1-to-1 latest regulatory record + primary plant subquery
    // (no outer GROUP BY -> 100% MySQL 9.7.4 ONLY_FULL_GROUP_BY safe and prevents cross-row field mixing)
    const [savedProducts]: any = await pool.query(
      `
      SELECT hp.id, hp.slug, hp.name, hp.brandName, hp.manufacturer, hp.productType, hp.dosageForm,
             hp.imageUrl, hp.image_path, hp.image_type, hp.original_image_url, hp.image_source, hp.image_source_url,
             hp.image_verified, hp.image_verified_at,
             prr.registrationNumber,
             (
               SELECT p.commonName
               FROM product_plants pp
               JOIN plants p ON pp.plantId = p.id
               WHERE pp.productId = hp.id
               ORDER BY pp.isPrimary DESC, pp.id ASC
               LIMIT 1
             ) as plantName,
             sp.createdAt as savedAt
      FROM saved_products sp
      JOIN herbal_products hp ON sp.productId = hp.id
      LEFT JOIN (
        SELECT prr1.productId, prr1.registrationNumber
        FROM product_regulatory_records prr1
        INNER JOIN (
          SELECT productId, MAX(id) AS latestId
          FROM product_regulatory_records
          GROUP BY productId
        ) latest_prr ON prr1.id = latest_prr.latestId
      ) prr ON hp.id = prr.productId
      WHERE sp.userId = ? AND hp.publicationStatus IN ('VERIFIED', 'PUBLISHED') AND hp.isPublished = 1
      ORDER BY sp.createdAt DESC
      `,
      [session.id]
    );

    return NextResponse.json({
      success: true,
      savedPlants: savedPlants.map((p: any) => ({
        ...p,
        imageUrl: resolvePlantImage(p.local_image_path || p.imageUrl),
        isSaved: true,
      })),
      savedProducts: savedProducts.map((p: any) => {
        const imageKind = getProductImageKind(p.image_path || p.imageUrl, p.image_verified, p.image_type);
        const resolvedImg = resolveProductImage(p.image_path || p.imageUrl, p.image_verified, imageKind);
        return {
          ...p,
          imageUrl: resolvedImg,
          image_path: resolvedImg,
          image_type: imageKind,
          image_verified: imageKind === "AUTHENTIC_PRODUCT",
          isSaved: true,
        };
      }),
      savedGuides: savedGuides.map((g: any) => ({ ...g, isSaved: true })),
    });
  } catch (error) {
    console.error("Error fetching saved items:", error);
    return NextResponse.json({ error: "Failed to fetch saved items" }, { status: 500 });
  }
}
