import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import { getLatestUserScreening } from "@/lib/safety-server";
import { getProductImageKind, resolvePlantImage, resolveProductImage } from "@/lib/record-images";
import { resolveCategoryIdFromConcern } from "@/lib/plant-use-categories";
import MobileAppHeader from "@/components/community/MobileAppHeader";
import HerbalGuideClient, {
  HerbalPlantItem,
  HerbalProductItem,
} from "@/components/community/HerbalGuideClient";

export const instant = false;

export default async function HerbalGuidePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; q?: string; concern?: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login?redirect=/community/herbal-guide");
  }

  // Health safety screening check
  const screening = await getLatestUserScreening(session.id);
  if (!screening) {
    redirect("/community/screening");
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const initialTab = resolvedParams.tab === "products" ? "products" : "plants";
  const initialQuery = resolvedParams.q || "";
  const initialCategory = resolveCategoryIdFromConcern(resolvedParams.concern);

  // 1. Query ONLY officially recognized DOH/PITAHC medicinal plants (is_pitahc = 1)
  const [plantRows]: any = await pool.query(`
    SELECT p.id, p.slug, p.commonName, p.scientificName, p.category, p.simpleUse,
           p.local_names, p.is_pitahc, p.imageUrl, p.local_image_path,
           pg.documented_uses, pg.traditionalUses,
           (SELECT COUNT(*) FROM traditional_preparations tp WHERE tp.plant_id = p.id AND tp.status = 'PUBLISHED') as prepCount,
           (SELECT COUNT(*) FROM preparation_references pr JOIN traditional_preparations tp2 ON tp2.id = pr.preparation_id WHERE tp2.plant_id = p.id) as prepRefCount,
           (SELECT COUNT(*) FROM scientific_references sr WHERE sr.source_verified = 1 AND (sr.plantOrIngredientStudied LIKE CONCAT('%', p.commonName, '%') OR sr.plantOrIngredientStudied LIKE CONCAT('%', p.scientificName, '%'))) as sciRefCount
    FROM plants p
    LEFT JOIN plant_guides pg ON pg.plantId = p.id
    WHERE p.is_pitahc = 1
    ORDER BY p.commonName ASC
  `);

  const plants: HerbalPlantItem[] = (plantRows || []).map((p: any) => {
    const prepCount = Number(p.prepCount) || 0;
    const prepRefCount = Number(p.prepRefCount) || 0;
    const sciRefCount = Number(p.sciRefCount) || 0;
    // Total verified sources: official monograph (1) + sci references + prep references
    const totalRefCount = 1 + sciRefCount + prepRefCount;

    return {
      id: p.id,
      slug: p.slug,
      commonName: p.commonName,
      scientificName: p.scientificName,
      category: p.category || "General Wellness",
      simpleUse: p.simpleUse || "",
      local_names: p.local_names || "",
      is_pitahc: Boolean(p.is_pitahc),
      imageUrl: resolvePlantImage(p.local_image_path || p.imageUrl),
      documented_uses: p.documented_uses || null,
      traditionalUses: p.traditionalUses || null,
      prepCount,
      refCount: totalRefCount,
    };
  });

  // 2. Query published commercial herbal products from MySQL with registration status & all linked plants
  let products: HerbalProductItem[] = [];
  try {
    const [productRows]: any = await pool.query(`
      SELECT hp.id, hp.slug, hp.name, hp.brandName, hp.manufacturer, hp.dosageForm, hp.dosageStrength,
             hp.productClassification, hp.productType, hp.image_path, hp.imageUrl,
             hp.image_type, hp.image_verified,
             prr.registrationNumber, prr.registrationStatus, prr.verification_status
      FROM herbal_products hp
      LEFT JOIN product_regulatory_records prr ON prr.productId = hp.id
      WHERE hp.isPublished = 1 AND hp.publicationStatus IN ('VERIFIED', 'PUBLISHED')
      ORDER BY hp.name ASC
    `);

    const [plantLinkRows]: any = await pool.query(`
      SELECT pp.productId, p.id, p.slug, p.commonName
      FROM product_plants pp
      JOIN plants p ON p.id = pp.plantId
      ORDER BY CASE WHEN pp.relationshipType = 'PRIMARY_ACTIVE_INGREDIENT' THEN 0 ELSE 1 END, p.commonName ASC
    `);

    const plantsByProduct = new Map<string, Array<{ id: string; slug: string; commonName: string }>>();
    for (const row of plantLinkRows || []) {
      const key = String(row.productId);
      if (!plantsByProduct.has(key)) plantsByProduct.set(key, []);
      const list = plantsByProduct.get(key)!;
      if (!list.some((p) => p.id === row.id)) {
        list.push({ id: row.id, slug: row.slug, commonName: row.commonName });
      }
    }

    products = (productRows || []).map((prod: any) => {
      const rawSrc = prod.image_path || prod.imageUrl;
      const imageKind = getProductImageKind(rawSrc, prod.image_verified, prod.image_type);
      const resolvedImg = resolveProductImage(rawSrc, prod.image_verified, imageKind);
      const linkedPlants = plantsByProduct.get(String(prod.id)) || [];
      const rawVer = String(prod.verification_status || "UNVERIFIED").toUpperCase();
      const verificationStatus: "VERIFIED" | "NEEDS_REVERIFICATION" | "UNVERIFIED" =
        rawVer === "VERIFIED" && prod.registrationNumber
          ? "VERIFIED"
          : rawVer === "NEEDS_REVERIFICATION"
          ? "NEEDS_REVERIFICATION"
          : "UNVERIFIED";

      return {
        id: prod.id,
        slug: prod.slug,
        name: prod.name,
        brandName: prod.brandName,
        manufacturer: prod.manufacturer,
        dosageForm: prod.dosageForm,
        dosageStrength: prod.dosageStrength || null,
        productClassification: prod.productClassification,
        productType: prod.productType,
        registrationNumber: prod.registrationNumber || null,
        registrationStatus: prod.registrationStatus || "Unverified",
        verificationStatus,
        image_path: resolvedImg,
        imageUrl: resolvedImg,
        image_type: imageKind,
        image_verified: imageKind === "AUTHENTIC_PRODUCT",
        mainPlantName: linkedPlants[0]?.commonName || null,
        mainPlantSlug: linkedPlants[0]?.slug || null,
        linkedPlants,
      };
    });
  } catch (err) {
    console.error("Error fetching herbal products for Community Herbal Guide:", err);
    products = [];
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#faf7f2]">
      <MobileAppHeader user={session} />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-28">
        <HerbalGuideClient
          plants={plants}
          products={products}
          initialTab={initialTab}
          initialQuery={initialQuery}
          initialCategory={initialCategory}
        />
      </main>
    </div>
  );
}
