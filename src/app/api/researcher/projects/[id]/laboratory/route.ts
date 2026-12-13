import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { authorizeProjectAccess } from "@/lib/research-project-access";
import { parsePositiveSafeInt } from "@/lib/reviewer-request-validation";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== "RESEARCHER" && session.role !== "REVIEWER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const projectId = parsePositiveSafeInt(id);
  if (projectId === null) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }
  const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true });
  if (!access.allowed) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  return NextResponse.json({
    success: true,
    message: "Laboratory Validation has been discontinued. The 6-stage workflow now proceeds directly from Stage 4 (Formulation & Safety) to Stage 5 (Research Integration).",
    redirectUrl: `/researcher/projects/${projectId}/completion-integration`,
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "RESEARCHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const projectId = parsePositiveSafeInt(id);
  if (projectId === null) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }
  const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: false });
  if (!access.allowed) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  return NextResponse.json({
    success: true,
    message: "Laboratory Validation has been discontinued. The 6-stage workflow now proceeds directly from Stage 4 (Formulation & Safety) to Stage 5 (Research Integration).",
    redirectUrl: `/researcher/projects/${projectId}/completion-integration`,
  });
}
