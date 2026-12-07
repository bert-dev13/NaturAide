import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getLatestUserScreening } from "@/lib/safety-server";
import { resolvePlantImage } from "@/lib/record-images";
import { buildConcernSqlClause } from "@/lib/plant-use-categories";

export async function GET(request: Request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const screening = await getLatestUserScreening(session.id);
    if (!screening) {
      return NextResponse.json(
        { success: false, error: "Health screening required before browsing herbal finder", redirect: "/community/screening" },
        { status: 403 }
      );
    }
    if (screening.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED") {
      return NextResponse.json(
        { success: false, error: "Recommendation-oriented herbal browsing is restricted based on safety screening", redirect: "/community/guidance" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const concern = searchParams.get("concern")?.trim() || category;

    // Community Herbal Guide strictly displays ONLY officially recognized DOH/PITAHC medicinal plants (is_pitahc = 1)
    let sql = `
      SELECT p.id, p.slug, p.commonName, p.scientificName, p.category, p.simpleUse, p.badge, p.imageUrl, p.local_image_path, p.safetyNote,
        p.botanical_synonyms, p.local_names, p.plant_parts_used, p.source_organization, p.source_url, p.is_pitahc,
        EXISTS(SELECT 1 FROM saved_plants sp WHERE sp.userId = ? AND sp.plantId = p.id) as isSaved
      FROM plants p
      WHERE p.is_pitahc = 1
    `;
    const params: any[] = [session.id];

    // Search supports common name, scientific name, botanical synonyms, local/vernacular names, and therapeutic use
    if (search) {
      sql += ` AND (p.commonName LIKE ? OR p.scientificName LIKE ? OR p.botanical_synonyms LIKE ? OR p.local_names LIKE ? OR p.simpleUse LIKE ? OR p.category LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term, term, term, term, term);
    }

    if (concern) {
      const concernFilter = buildConcernSqlClause(concern);
      if (concernFilter) {
        sql += ` AND ${concernFilter.clause}`;
        params.push(...concernFilter.params);
      }
    }

    sql += ` ORDER BY p.commonName ASC`;

    const [plants]: any = await pool.query(sql, params);

    return NextResponse.json({
      success: true,
      plants: plants.map((p: any) => ({
        ...p,
        imageUrl: resolvePlantImage(p.local_image_path || p.imageUrl),
        isSaved: Boolean(p.isSaved),
      })),
    });
  } catch (error) {
    console.error("Error fetching plants:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch plants" }, { status: 500 });
  }
}