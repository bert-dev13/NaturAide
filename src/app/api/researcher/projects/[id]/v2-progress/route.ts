import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { calculateV2ProjectProgress } from "@/lib/v2-progress-service";
import { authorizeProjectAccess } from "@/lib/research-project-access";
import pool from "@/lib/db";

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

    const progress = await calculateV2ProjectProgress(projectId);

    // Only the owning Researcher may persist progressPercent; assigned Reviewers read without mutating
    if (session.role === "RESEARCHER") {
      await pool.query(
        "UPDATE research_projects SET progressPercent = ? WHERE id = ? AND researcherId = ?",
        [progress.overallProgressPercent, projectId, session.id]
      );
    }

    return NextResponse.json({ success: true, progress });
  } catch (error: unknown) {
    console.error("Error in v2 progress route:", error);
    return NextResponse.json({ error: "Failed to calculate progress" }, { status: 500 });
  }
}
