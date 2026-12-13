import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { validateSavePayload } from "@/lib/community-save-validation";

function isDuplicateKeyError(err: unknown): boolean {
  const e = err as { code?: string; errno?: number } | null;
  return e?.code === "ER_DUP_ENTRY" || e?.errno === 1062;
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const validated = validateSavePayload(body);
    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    if (validated.type === "plant") {
      const plantId = validated.id;
      const [existing]: any = await pool.query(
        "SELECT id FROM saved_plants WHERE userId = ? AND plantId = ?",
        [session.id, plantId]
      );

      if (existing.length > 0) {
        await pool.query("DELETE FROM saved_plants WHERE userId = ? AND plantId = ?", [
          session.id,
          plantId,
        ]);
        return NextResponse.json({ success: true, saved: false, message: "Removed from saved plants" });
      }

      // Verify target plant exists and meets DOH/PITAHC verification rule
      const [plantCheck]: any = await pool.query(
        "SELECT id FROM plants WHERE id = ? AND is_pitahc = 1 LIMIT 1",
        [plantId]
      );
      if (!plantCheck || plantCheck.length === 0) {
        return NextResponse.json({ error: "Verified medicinal plant not found" }, { status: 404 });
      }

      try {
        await pool.query("INSERT INTO saved_plants (userId, plantId) VALUES (?, ?)", [
          session.id,
          plantId,
        ]);
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err;
      }
      return NextResponse.json({ success: true, saved: true, message: "Saved to My Herbal Guide" });
    }

    if (validated.type === "guide") {
      const guideId = validated.id;
      const [existing]: any = await pool.query(
        "SELECT id FROM saved_preparation_guides WHERE userId = ? AND guideId = ?",
        [session.id, guideId]
      );

      if (existing.length > 0) {
        await pool.query(
          "DELETE FROM saved_preparation_guides WHERE userId = ? AND guideId = ?",
          [session.id, guideId]
        );
        return NextResponse.json({ success: true, saved: false, message: "Removed from saved guides" });
      }

      const [guideCheck]: any = await pool.query(
        `SELECT pg.id
         FROM preparation_guides pg
         LEFT JOIN plants p ON pg.plantId = p.id
         WHERE pg.id = ? AND pg.status = 'APPROVED' AND (p.id IS NULL OR p.is_pitahc = 1)
         LIMIT 1`,
        [guideId]
      );
      if (!guideCheck || guideCheck.length === 0) {
        return NextResponse.json({ error: "Preparation guide not found" }, { status: 404 });
      }

      try {
        await pool.query(
          "INSERT INTO saved_preparation_guides (userId, guideId) VALUES (?, ?)",
          [session.id, guideId]
        );
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err;
      }
      return NextResponse.json({ success: true, saved: true, message: "Preparation guide saved" });
    }

    // validated.type === "product"
    const productId = validated.id;
    const [existing]: any = await pool.query(
      "SELECT id FROM saved_products WHERE userId = ? AND productId = ?",
      [session.id, productId]
    );

    if (existing.length > 0) {
      await pool.query(
        "DELETE FROM saved_products WHERE userId = ? AND productId = ?",
        [session.id, productId]
      );
      return NextResponse.json({ success: true, saved: false, message: "Removed from saved products" });
    }

    const [prodCheck]: any = await pool.query(
      "SELECT id FROM herbal_products WHERE id = ? AND publicationStatus IN ('VERIFIED', 'PUBLISHED') AND isPublished = 1 LIMIT 1",
      [productId]
    );
    if (!prodCheck || prodCheck.length === 0) {
      return NextResponse.json({ error: "Herbal product not found" }, { status: 404 });
    }

    try {
      await pool.query(
        "INSERT INTO saved_products (userId, productId) VALUES (?, ?)",
        [session.id, productId]
      );
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err;
    }
    return NextResponse.json({ success: true, saved: true, message: "Product saved to My Herbal Guide" });
  } catch (error) {
    console.error("Save/unsave error:", error);
    return NextResponse.json({ error: "Failed to update saved status" }, { status: 500 });
  }
}
