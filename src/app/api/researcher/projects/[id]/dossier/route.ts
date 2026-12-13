import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";

export const instant = false;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parseInt(id, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    // 1. Project details
    const [projectRows]: any = await pool.query(
      `
      SELECT rp.*,
             COALESCE(p.commonName, rp.plantCustomName, 'Unspecified Plant') as plantName,
             p.scientificName as plantScientificName,
             p.category as plantFamily,
             COALESCE(p.local_image_path, p.imageUrl) as plantImageUrl
      FROM research_projects rp
      LEFT JOIN plants p ON rp.plantId = p.id
      WHERE rp.id = ? AND rp.researcherId = ?
      LIMIT 1
      `,
      [projectId, session.id]
    );

    if (projectRows.length === 0) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const project = projectRows[0];

    // 2. Stage 1: Plant Data & Literature
    const [plantDataRows]: any = await pool.query(
      `SELECT * FROM research_plant_data WHERE projectId = ? LIMIT 1`,
      [projectId]
    );
    const [evidenceReviewRows]: any = await pool.query(
      `SELECT * FROM research_evidence_reviews WHERE projectId = ? LIMIT 1`,
      [projectId]
    );
    const [literatureRows]: any = await pool.query(
      `SELECT * FROM literature_references WHERE projectId = ? ORDER BY year DESC, id DESC`,
      [projectId]
    );

    // 3. Stage 2: In-Silico & Compounds
    const [compoundRows]: any = await pool.query(
      `
      SELECT rc.*, isr.predictionType, isr.dataSource, isr.engineStatus,
             isr.resultSummary, isr.detailedMetrics, isr.resultProvenance
      FROM research_compounds rc
      LEFT JOIN insilico_results isr ON isr.compoundId = rc.id AND isr.projectId = rc.projectId
      WHERE rc.projectId = ?
      ORDER BY rc.id ASC
      `,
      [projectId]
    );

    // 4. Stage 3: Molecular Docking
    const [targetRows]: any = await pool.query(
      `SELECT * FROM docking_targets WHERE projectId = ? LIMIT 1`,
      [projectId]
    );
    const [dockingRuns]: any = await pool.query(
      `
      SELECT dr.*, COALESCE(rc.compoundName, dr.ligandName) as compoundName, dt.targetName, dt.pdbId
      FROM docking_runs dr
      LEFT JOIN research_compounds rc ON dr.compoundId = rc.id
      LEFT JOIN docking_targets dt ON dr.targetId = dt.id
      WHERE dr.projectId = ?
      ORDER BY dr.bindingAffinity ASC
      `,
      [projectId]
    );

    // 5. Stage 4: Formulation & Safety
    const [formulationRows]: any = await pool.query(
      `SELECT * FROM research_formulations WHERE projectId = ? ORDER BY id DESC LIMIT 1`,
      [projectId]
    );
    const currentFormulation = formulationRows[0] || null;

    let formulationSteps: any[] = [];
    if (currentFormulation) {
      const [stepRows]: any = await pool.query(
        `SELECT * FROM formulation_steps WHERE formulationId = ? ORDER BY stepNumber ASC`,
        [currentFormulation.id]
      );
      formulationSteps = stepRows;
    }

    const [safetyRows]: any = await pool.query(
      `SELECT * FROM research_safety_assessments WHERE projectId = ? ORDER BY id DESC LIMIT 1`,
      [projectId]
    );

    // 6. Stage 5: Research Integration & Synthesis
    const [completionRows]: any = await pool.query(
      `SELECT * FROM research_completions WHERE projectId = ? LIMIT 1`,
      [projectId]
    );

    // 7. Stage 6: Professional Review Submissions & Decisions
    const [submissionRows]: any = await pool.query(
      `
      SELECT rs.*, u.name as reviewerName, rp.specialty as reviewerSpecialty
      FROM review_submissions rs
      LEFT JOIN users u ON rs.assignedReviewerId = u.id
      LEFT JOIN reviewer_profiles rp ON u.id = rp.userId
      WHERE rs.projectId = ?
      ORDER BY rs.id DESC
      LIMIT 1
      `,
      [projectId]
    );
    const latestSubmission = submissionRows[0] || null;

    let latestDecision = null;
    let reviewHistory: any[] = [];

    if (latestSubmission) {
      const [decisionRows]: any = await pool.query(
        `
        SELECT rd.*, u.name as reviewerName, rp.specialty as reviewerSpecialty, rp.professionalTitle as reviewerTitle
        FROM review_decisions rd
        LEFT JOIN users u ON rd.reviewerId = u.id
        LEFT JOIN reviewer_profiles rp ON u.id = rp.userId
        WHERE rd.submissionId = ?
        ORDER BY rd.id DESC
        LIMIT 1
        `,
        [latestSubmission.id]
      );
      latestDecision = decisionRows[0] || null;
    }

    const [historyRows]: any = await pool.query(
      `
      SELECT rs.id, rs.versionTag, rs.reviewRound, rs.status, rs.submittedAt, rs.messageToReviewers,
             rd.decision, rd.overallAssessment, rd.requiredRevisions, rd.additionalRecommendations, rd.decidedAt,
             u.name as reviewerName
      FROM review_submissions rs
      LEFT JOIN review_decisions rd ON rd.submissionId = rs.id
      LEFT JOIN users u ON rs.assignedReviewerId = u.id
      WHERE rs.projectId = ?
      ORDER BY rs.reviewRound DESC, rs.id DESC
      `,
      [projectId]
    );
    reviewHistory = historyRows;

    // Snapshot fallback parsing if present
    let snapshot: any = null;
    if (latestSubmission?.snapshotData) {
      try {
        snapshot =
          typeof latestSubmission.snapshotData === "string"
            ? JSON.parse(latestSubmission.snapshotData)
            : latestSubmission.snapshotData;
      } catch {
        snapshot = null;
      }
    }

    // Assemble unified 6-stage dossier using real database/snapshot records only (no fabricated scientific fallbacks)
    const plantInfo = plantDataRows[0] || snapshot?.plantData || null;
    const evidenceInfo = evidenceReviewRows[0] || snapshot?.evidenceReview || null;
    const literatureList =
      literatureRows.length > 0 ? literatureRows : snapshot?.literature || [];
    const compoundsList =
      compoundRows.length > 0 ? compoundRows : snapshot?.compounds || [];
    const dockingList =
      dockingRuns.length > 0 ? dockingRuns : snapshot?.docking || [];
    const primaryTarget = targetRows[0] || snapshot?.primaryTarget || null;
    const formulationInfo = currentFormulation || snapshot?.formulation || null;
    const safetyInfo = safetyRows[0] || snapshot?.safetyRecord || null;
    const synthesisInfo = completionRows[0] || null;

    return NextResponse.json({
      success: true,
      project,
      stages: {
        stage1: {
          plant: plantInfo,
          evidence: evidenceInfo,
          literature: literatureList,
          count: literatureList.length,
        },
        stage2: {
          compounds: compoundsList,
          count: compoundsList.length,
        },
        stage3: {
          target: primaryTarget,
          runs: dockingList,
          count: dockingList.length,
        },
        stage4: {
          formulation: formulationInfo,
          steps: formulationSteps,
          safety: safetyInfo,
        },
        stage5: {
          synthesis: synthesisInfo,
        },
        stage6: {
          latestDecision,
          latestSubmission,
          reviewHistory,
        },
      },
    });
  } catch (error) {
    console.error("Error generating dossier:", error);
    return NextResponse.json(
      { error: "Failed to compile research dossier" },
      { status: 500 }
    );
  }
}

