import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { analyzeProteinLigandInteractions } from "@/lib/interaction-analysis-service";
import { getDockingPaths, resolveArtifactPath } from "@/lib/docking-service";
import { fetchRemoteArtifactText, isRemoteDockingWorkerEnabled } from "@/lib/docking-worker-client";

// GET /api/researcher/projects/[id]/docking/structure-files?runId=123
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
    const { searchParams } = new URL(req.url);
    const runId = parseInt(searchParams.get("runId") || "", 10);

    if (isNaN(projectId) || isNaN(runId)) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    if (session.role === "RESEARCHER") {
      const [owned]: any = await pool.query(
        "SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1",
        [projectId, session.id]
      );
      if (!owned || owned.length === 0) {
        return NextResponse.json({ error: "Project not found or unauthorized" }, { status: 404 });
      }
    } else if (session.role === "REVIEWER") {
      const [assigned]: any = await pool.query(
        "SELECT id FROM review_assignments WHERE projectId = ? AND reviewerId = ? LIMIT 1",
        [projectId, session.id]
      );
      const [cov]: any =
        assigned?.length > 0
          ? [assigned]
          : await pool.query(
              "SELECT id FROM review_area_coverage WHERE projectId = ? AND reviewerId = ? LIMIT 1",
              [projectId, session.id]
            );
      if (!cov || cov.length === 0) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to review this project." },
          { status: 403 }
        );
      }
    }

    // Fetch run
    const [runRows]: any = await pool.query(
      `
      SELECT dr.*, dt.cleanPdbPath, dt.receptorPdbqtPath, dt.pdbId, dt.targetName
      FROM docking_runs dr
      LEFT JOIN docking_targets dt ON dr.targetId = dt.id
      WHERE dr.id = ? AND dr.projectId = ?
      LIMIT 1
      `,
      [runId, projectId]
    );

    if (runRows.length === 0) {
      return NextResponse.json({ error: "Docking run not found" }, { status: 404 });
    }

    const run = runRows[0];
    const pdbId = (run.pdbId || "").toLowerCase();

    const pdbIdUpper = (run.pdbId || "").toUpperCase();

    // Look for receptor file (local disk first, then remote docking worker volume)
    let receptorPdbText = "";
    const receptorCandidates = [
      run.cleanPdbPath,
      `project-${projectId}/receptors/${pdbIdUpper}_clean.pdb`,
      `project-${projectId}/receptors/${pdbId}_clean.pdb`,
      `project-${projectId}/receptors/${pdbIdUpper}_raw.pdb`,
      `project-${projectId}/receptors/${pdbId}_raw.pdb`,
      path.join(getDockingPaths().artifactDir, "_smoke", `${run.pdbId}.pdb`),
    ].filter(Boolean) as string[];

    for (const candidate of receptorCandidates) {
      const resolved = resolveArtifactPath(candidate);
      if (resolved && fs.existsSync(/*turbopackIgnore: true*/ resolved)) {
        receptorPdbText = fs.readFileSync(/*turbopackIgnore: true*/ resolved, "utf-8");
        break;
      }
    }
    if (!receptorPdbText && isRemoteDockingWorkerEnabled()) {
      for (const candidate of receptorCandidates.slice(0, 5)) {
        const fetched = await fetchRemoteArtifactText(candidate);
        if (fetched) {
          receptorPdbText = fetched;
          break;
        }
      }
    }

    // Look for ligand docked poses file (local disk first, then remote docking worker volume)
    let ligandPdbqtText = "";
    const ligandCandidates = [
      run.outputPdbqtPath,
      `project-${projectId}/jobs/${runId}/poses.pdbqt`,
    ].filter(Boolean) as string[];

    for (const candidate of ligandCandidates) {
      const resolved = resolveArtifactPath(candidate);
      if (resolved && fs.existsSync(/*turbopackIgnore: true*/ resolved)) {
        ligandPdbqtText = fs.readFileSync(/*turbopackIgnore: true*/ resolved, "utf-8");
        break;
      }
    }
    if (!ligandPdbqtText && isRemoteDockingWorkerEnabled()) {
      for (const candidate of ligandCandidates) {
        const fetched = await fetchRemoteArtifactText(candidate);
        if (fetched) {
          ligandPdbqtText = fetched;
          break;
        }
      }
    }

    // Analyze 2D/3D interactions if both structure files exist
    let interactionAnalysis = null;
    if (receptorPdbText && ligandPdbqtText) {
      interactionAnalysis = analyzeProteinLigandInteractions(receptorPdbText, ligandPdbqtText);

      // Persist interaction analysis summary in research_docking_syntheses / docking_runs
      await pool.query(
        `
        UPDATE docking_runs
        SET interactingResidues = ?
        WHERE id = ?
        `,
        [JSON.stringify(interactionAnalysis.uniqueResidues), runId]
      );

      // Also ensure research_docking_syntheses has baseline entry for V2 Step 6
      await pool.query(
        `
        INSERT INTO research_docking_syntheses (projectId, importantInteractions, keyFindings, status, updatedAt)
        VALUES (?, ?, ?, 'COMPLETED', CURRENT_TIMESTAMP(3))
        ON DUPLICATE KEY UPDATE
          importantInteractions = VALUES(importantInteractions),
          status = 'COMPLETED',
          updatedAt = CURRENT_TIMESTAMP(3)
        `,
        [projectId, interactionAnalysis.summary, `Key interacting residues: ${interactionAnalysis.uniqueResidues.join(", ")}`]
      );
    }

    return NextResponse.json({
      success: true,
      runId,
      pdbId: run.pdbId,
      ligandName: run.ligandName,
      targetProtein: run.targetProtein,
      bindingAffinity: run.bindingAffinity,
      hasReceptorFile: Boolean(receptorPdbText),
      hasLigandFile: Boolean(ligandPdbqtText),
      receptorPdb: receptorPdbText,
      ligandPdbqt: ligandPdbqtText,
      interactions: interactionAnalysis,
    });
  } catch (error: unknown) {
    console.error("Error retrieving docking structure files:", error);
    return NextResponse.json({ error: "Failed to load molecular structures" }, { status: 500 });
  }
}

