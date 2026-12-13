import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { authorizeProjectAccess } from "@/lib/research-project-access";
import { parsePositiveSafeInt } from "@/lib/reviewer-request-validation";
import { loadFormulationRdWorkspaceData } from "@/lib/formulation-rd-workspace-data";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parsePositiveSafeInt(id);
    if (projectId === null) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true });
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error || "Access denied. You are not assigned to review this project." },
        { status: access.status || 403 }
      );
    }

    const data = await loadFormulationRdWorkspaceData(projectId);
    if (!data) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    console.error("formulation-workspace GET error:", err);
    return NextResponse.json(
      { error: "Failed to load formulation workspace" },
      { status: 500 }
    );
  }
}
