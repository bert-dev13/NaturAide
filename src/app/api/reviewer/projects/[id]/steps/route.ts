import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import pool from "@/lib/db";
import {
  assertReviewerPermissionForSpecialty,
  ensureReviewTables,
  getProjectApprovedSteps,
  SECTION_TO_AREA_MAP,
  toggleStepApproval,
} from "@/lib/expert-review-assignment";
import { normalizeReviewAreaKey } from "@/lib/expert-review-areas";
import { authorizeProjectAccess } from "@/lib/research-project-access";
import {
  parsePositiveSafeInt,
  validateStepTogglePayload,
} from "@/lib/reviewer-request-validation";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "REVIEWER" && session.role !== "RESEARCHER")) {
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

    await ensureReviewTables();

    // Resolve submissionId: validate if explicitly supplied; otherwise default to latest submission
    // for backward compatibility with callers that omit ?submissionId=.
    const { searchParams } = new URL(request.url);
    const rawSubmissionId = searchParams.get("submissionId");
    let effectiveSubmissionId: number | null = null;

    if (rawSubmissionId !== null && rawSubmissionId.trim() !== "") {
      const parsedSubId = parsePositiveSafeInt(rawSubmissionId);
      if (parsedSubId === null) {
        return NextResponse.json({ error: "Invalid submissionId" }, { status: 400 });
      }
      const [subRows]: any = await pool.query(
        "SELECT id FROM review_submissions WHERE id = ? AND projectId = ? LIMIT 1",
        [parsedSubId, projectId]
      );
      if (!subRows || subRows.length === 0) {
        return NextResponse.json(
          { error: "Submission not found for this project." },
          { status: 400 }
        );
      }
      effectiveSubmissionId = parsedSubId;
    } else {
      const [latestSub]: any = await pool.query(
        "SELECT id FROM review_submissions WHERE projectId = ? ORDER BY reviewRound DESC, id DESC LIMIT 1",
        [projectId]
      );
      effectiveSubmissionId = latestSub?.[0]?.id ? Number(latestSub[0].id) : null;
    }

    const approvedSteps =
      effectiveSubmissionId !== null
        ? await getProjectApprovedSteps(projectId, effectiveSubmissionId)
        : { section1: [], section2: [], section3: [] };

    return NextResponse.json({
      success: true,
      projectId,
      submissionId: effectiveSubmissionId,
      approvedSteps,
    });
  } catch (error: unknown) {
    console.error("GET /api/reviewer/projects/[id]/steps error:", error);
    return NextResponse.json(
      { error: "Failed to load approved steps" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized: Reviewer access required." }, { status: 401 });
    }

    const { id } = await params;
    const projectId = parsePositiveSafeInt(id);
    if (projectId === null) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const validated = validateStepTogglePayload(rawBody);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const access = await authorizeProjectAccess(session, projectId, { allowAssignedReviewer: true });
    if (!access.allowed) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    await ensureReviewTables();

    // Resolve and verify submission belongs to this exact project
    let effectiveSubmissionId = validated.submissionId;
    if (effectiveSubmissionId !== null) {
      const [subRows]: any = await pool.query(
        "SELECT id FROM review_submissions WHERE id = ? AND projectId = ? LIMIT 1",
        [effectiveSubmissionId, projectId]
      );
      if (!subRows || subRows.length === 0) {
        return NextResponse.json(
          { error: "Submission not found for this project." },
          { status: 400 }
        );
      }
    } else {
      const [latestSub]: any = await pool.query(
        "SELECT id FROM review_submissions WHERE projectId = ? ORDER BY reviewRound DESC, id DESC LIMIT 1",
        [projectId]
      );
      if (!latestSub || latestSub.length === 0) {
        return NextResponse.json(
          { error: "No review submission found for this project." },
          { status: 404 }
        );
      }
      effectiveSubmissionId = Number(latestSub[0].id);
    }

    const areaKey = SECTION_TO_AREA_MAP[validated.sectionKey];

    // Verify reviewer is specifically assigned to this specialty on this project/submission,
    // and that the assignment is not already COMPLETED.
    const [assignRows]: any = await pool.query(
      `SELECT id, specialtyNeeded, status
       FROM review_assignments
       WHERE projectId = ? AND submissionId = ? AND reviewerId = ?`,
      [projectId, effectiveSubmissionId, session.id]
    );
    const matchingAssignments = (assignRows || []).filter(
      (r: any) => normalizeReviewAreaKey(r.specialtyNeeded) === areaKey
    );

    const [covRows]: any = await pool.query(
      `SELECT id, areaKey, status
       FROM review_area_coverage
       WHERE projectId = ? AND submissionId = ? AND reviewerId = ?`,
      [projectId, effectiveSubmissionId, session.id]
    );
    const matchingCoverage = (covRows || []).filter(
      (r: any) => normalizeReviewAreaKey(r.areaKey) === areaKey
    );

    if (matchingAssignments.length === 0 && matchingCoverage.length === 0) {
      return NextResponse.json(
        { error: "Access denied. You are not assigned to this section's review specialty." },
        { status: 403 }
      );
    }

    const hasCompletedAssignment = matchingAssignments.some(
      (r: any) => String(r.status || "").toUpperCase() === "COMPLETED"
    );
    if (hasCompletedAssignment) {
      return NextResponse.json(
        { error: "This review assignment is already completed and cannot be modified." },
        { status: 409 }
      );
    }

    // Enforce specialty permissions, self-review prevention, and locked-submission checks
    try {
      await assertReviewerPermissionForSpecialty({
        reviewerId: session.id,
        projectId,
        submissionId: effectiveSubmissionId,
        areaKey,
        requireUnlocked: true,
      });
    } catch (permErr: unknown) {
      const e = permErr as { status?: number; message?: string } | null;
      const status = e?.status && e.status >= 400 && e.status < 500 ? e.status : 403;
      return NextResponse.json(
        { error: e?.message || "Permission denied for this review specialty." },
        { status }
      );
    }

    const result = await toggleStepApproval(
      projectId,
      validated.sectionKey,
      validated.stepNumber,
      session.id,
      validated.isApproved,
      effectiveSubmissionId
    );

    return NextResponse.json({
      success: true,
      projectId,
      ...result,
    });
  } catch (error: unknown) {
    console.error("POST /api/reviewer/projects/[id]/steps error:", error);
    return NextResponse.json(
      { error: "Failed to toggle step approval" },
      { status: 500 }
    );
  }
}

