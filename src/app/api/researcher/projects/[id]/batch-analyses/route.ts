import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import { ensureV2ResearchSchema } from "@/lib/v2-research-schema";
import { authorizeProjectAccess } from "@/lib/research-project-access";

// GET /api/researcher/projects/[id]/batch-analyses
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "RESEARCHER" && session.role !== "REVIEWER")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parseInt(id, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true });
    if (!access.allowed) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const [rows]: any = await pool.query(
      "SELECT * FROM research_batch_analyses WHERE projectId = ? ORDER BY id DESC",
      [projectId]
    );

    return NextResponse.json({ success: true, batches: rows });
  } catch (error: unknown) {
    console.error("Error fetching batch analyses:", error);
    return NextResponse.json({ error: "Failed to fetch batch analyses" }, { status: 500 });
  }
}

// POST /api/researcher/projects/[id]/batch-analyses
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureV2ResearchSchema();
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parseInt(id, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: false });
    if (!access.allowed) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const {
      id: batchIdDb = null,
      formulationId = null,
      batchNumber,
      testDate = new Date().toISOString().slice(0, 10),
      appearance = "Planned Compounding",
      colorAppearance = "Pending Observation",
      pH = null,
      viscosity = null,
      density = null,
      stabilityCentrifuge = null,
      microbialLimitStatus = null,
      assayMethod = "HPLC-DAD Phytochemical Fingerprint Assay",
      assayResults = null,
      status = "Planned",
      notes = "",
      activeConcentrationPercent = 5.0,
      batchSizeGrams = 500,
      activeIngredientMass = null,
      excipientMassSum = null,
      massBalanceStatus = "Balanced (100.0%)",
      stabilityObservations = "",
      batchCompositionJson = undefined,
    } = body;

    if (typeof batchNumber !== "string" || !batchNumber.trim()) {
      return NextResponse.json({ error: "Batch number must be a non-empty string" }, { status: 400 });
    }

    // Validate optional formulationId: null/empty allowed; otherwise must be a positive safe integer belonging to this project
    let cleanFormulationId: number | null = null;
    if (formulationId !== null && formulationId !== undefined && formulationId !== "") {
      if (typeof formulationId === "number") {
        if (!Number.isSafeInteger(formulationId) || formulationId <= 0) {
          return NextResponse.json({ error: "formulationId must be a positive integer" }, { status: 400 });
        }
        cleanFormulationId = formulationId;
      } else if (typeof formulationId === "string" && /^[1-9]\d*$/.test(formulationId.trim())) {
        const parsedFormId = Number(formulationId.trim());
        if (!Number.isSafeInteger(parsedFormId) || parsedFormId <= 0) {
          return NextResponse.json({ error: "formulationId must be a positive integer" }, { status: 400 });
        }
        cleanFormulationId = parsedFormId;
      } else {
        return NextResponse.json({ error: "formulationId must be a positive integer" }, { status: 400 });
      }

      const [formRows]: any = await pool.query(
        "SELECT id FROM research_formulations WHERE id = ? AND projectId = ? LIMIT 1",
        [cleanFormulationId, projectId]
      );
      if (!formRows || formRows.length === 0) {
        return NextResponse.json(
          { error: "Selected formulation was not found for this project" },
          { status: 400 }
        );
      }
    }

    const parsedBatchSize = Number(batchSizeGrams);
    if (!Number.isFinite(parsedBatchSize) || parsedBatchSize <= 0) {
      return NextResponse.json({ error: "Batch size must be a positive number" }, { status: 400 });
    }

    let parsedActiveConc: number | null = null;
    if (activeConcentrationPercent !== null && activeConcentrationPercent !== undefined && activeConcentrationPercent !== "") {
      const n = Number(activeConcentrationPercent);
      if (!Number.isFinite(n) || n <= 0 || n > 100) {
        return NextResponse.json(
          { error: "Active concentration percent must be greater than 0 and at most 100" },
          { status: 400 }
        );
      }
      parsedActiveConc = n;
    }

    let cleanBatchCompositionJson: string | null | undefined = undefined;
    if (batchCompositionJson !== undefined) {
      if (batchCompositionJson === null || batchCompositionJson === "") {
        cleanBatchCompositionJson = null;
      } else if (typeof batchCompositionJson === "string") {
        try {
          JSON.parse(batchCompositionJson);
          cleanBatchCompositionJson = batchCompositionJson;
        } catch {
          return NextResponse.json(
            { error: "batchCompositionJson must be valid JSON" },
            { status: 400 }
          );
        }
      } else if (typeof batchCompositionJson === "object") {
        cleanBatchCompositionJson = JSON.stringify(batchCompositionJson);
      } else {
        return NextResponse.json(
          { error: "batchCompositionJson must be a JSON object, array, or valid JSON string" },
          { status: 400 }
        );
      }
    }

    // Clean numeric values for MySQL decimal/nullable columns
    const cleanPh = pH !== null && pH !== undefined && pH !== "" && !isNaN(Number(pH)) ? Number(pH) : null;
    const cleanViscosity = viscosity !== null && viscosity !== undefined && viscosity !== "" ? String(viscosity).trim() : null;
    const cleanActiveMass = activeIngredientMass !== null && activeIngredientMass !== "" && !isNaN(Number(activeIngredientMass)) ? Number(activeIngredientMass) : null;
    const cleanExcipientMass = excipientMassSum !== null && excipientMassSum !== "" && !isNaN(Number(excipientMassSum)) ? Number(excipientMassSum) : null;
    const cleanNotes = typeof notes === "object" && notes !== null ? JSON.stringify(notes) : String(notes || "");

    if (batchIdDb !== null && batchIdDb !== undefined && batchIdDb !== "") {
      let parsedBatchId: number | null = null;
      if (typeof batchIdDb === "number") {
        if (Number.isSafeInteger(batchIdDb) && batchIdDb > 0) {
          parsedBatchId = batchIdDb;
        }
      } else if (typeof batchIdDb === "string" && /^[1-9]\d*$/.test(batchIdDb.trim())) {
        const n = Number(batchIdDb.trim());
        if (Number.isSafeInteger(n) && n > 0) {
          parsedBatchId = n;
        }
      }
      if (parsedBatchId === null) {
        return NextResponse.json({ error: "Invalid batch ID" }, { status: 400 });
      }
      const updateCompositionSql =
        cleanBatchCompositionJson !== undefined ? ", batchCompositionJson = ?" : "";
      const updateParams = [
        cleanFormulationId,
        batchNumber.trim(),
        testDate,
        appearance,
        colorAppearance,
        cleanPh,
        cleanViscosity,
        density,
        stabilityCentrifuge,
        microbialLimitStatus,
        assayMethod,
        assayResults,
        status,
        cleanNotes,
        parsedActiveConc,
        parsedBatchSize,
        cleanActiveMass,
        cleanExcipientMass,
        massBalanceStatus,
        stabilityObservations,
        ...(cleanBatchCompositionJson !== undefined ? [cleanBatchCompositionJson] : []),
        parsedBatchId,
        projectId,
      ];
      const [updateResult]: any = await pool.query(
        `
        UPDATE research_batch_analyses
        SET formulationId = ?, batchNumber = ?, testDate = ?, appearance = ?,
            colorAppearance = ?, pH = ?, viscosity = ?, density = ?,
            stabilityCentrifuge = ?, microbialLimitStatus = ?, assayMethod = ?,
            assayResults = ?, status = ?, notes = ?, activeConcentrationPercent = ?,
            batchSizeGrams = ?, activeIngredientMass = ?, excipientMassSum = ?,
            massBalanceStatus = ?, stabilityObservations = ?${updateCompositionSql}, updatedAt = CURRENT_TIMESTAMP(3)
        WHERE id = ? AND projectId = ?
        `,
        updateParams
      );
      if (!updateResult || Number(updateResult.affectedRows || 0) === 0) {
        // Distinguish unchanged no-op update from nonexistent / cross-project batch ID
        const [existsRows]: any = await pool.query(
          "SELECT id FROM research_batch_analyses WHERE id = ? AND projectId = ? LIMIT 1",
          [parsedBatchId, projectId]
        );
        if (!existsRows || existsRows.length === 0) {
          return NextResponse.json(
            { error: "Batch analysis record not found for this project" },
            { status: 404 }
          );
        }
      }
      return NextResponse.json({ success: true, message: "Batch analysis updated successfully" });
    } else {
      const [result]: any = await pool.query(
        `
        INSERT INTO research_batch_analyses
          (projectId, formulationId, batchNumber, testDate, appearance, colorAppearance,
           pH, viscosity, density, stabilityCentrifuge, microbialLimitStatus, assayMethod,
           assayResults, status, notes, activeConcentrationPercent, batchSizeGrams,
           activeIngredientMass, excipientMassSum, massBalanceStatus, stabilityObservations,
           batchCompositionJson)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          projectId,
          cleanFormulationId,
          batchNumber.trim(),
          testDate,
          appearance,
          colorAppearance,
          cleanPh,
          cleanViscosity,
          density,
          stabilityCentrifuge,
          microbialLimitStatus,
          assayMethod,
          assayResults,
          status,
          cleanNotes,
          parsedActiveConc,
          parsedBatchSize,
          cleanActiveMass,
          cleanExcipientMass,
          massBalanceStatus,
          stabilityObservations,
          cleanBatchCompositionJson ?? null,
        ]
      );

      return NextResponse.json({
        success: true,
        id: result.insertId,
        message: "Batch analysis recorded successfully",
      });
    }
  } catch (error: unknown) {
    console.error("Error creating batch analysis:", error);
    return NextResponse.json({ error: "Failed to save batch analysis" }, { status: 500 });
  }
}

// DELETE /api/researcher/projects/[id]/batch-analyses?batchId=123
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parseInt(id, 10);
    const { searchParams } = new URL(req.url);
    const batchId = parseInt(searchParams.get("batchId") || "", 10);

    if (isNaN(projectId) || isNaN(batchId) || projectId <= 0 || batchId <= 0) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: false });
    if (!access.allowed) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const [delResult]: any = await pool.query(
      "DELETE FROM research_batch_analyses WHERE id = ? AND projectId = ?",
      [batchId, projectId]
    );

    if (!delResult || Number(delResult.affectedRows || 0) === 0) {
      return NextResponse.json({ error: "Batch analysis record not found for this project" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Batch analysis deleted successfully" });
  } catch (error: unknown) {
    console.error("Error deleting batch analysis:", error);
    return NextResponse.json({ error: "Failed to delete batch analysis" }, { status: 500 });
  }
}
