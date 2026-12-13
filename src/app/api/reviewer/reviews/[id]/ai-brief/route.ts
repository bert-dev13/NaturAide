import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/db-init";
import { getOrGenerateReviewBrief } from "@/lib/review-ai-service";
import { normalizeReviewAreaKeyOrNull } from "@/lib/expert-review-areas";
import {
  hasOverallSynthesisPermission,
  isPlainObject,
  parsePositiveSafeInt,
  resolveAuthorizedSpecialty,
} from "@/lib/reviewer-request-validation";

async function loadSubmissionSpecialtyAccess(submissionId: number, reviewerId: number) {
  const [allAssigned]: any = await pool.query(
    `SELECT specialtyNeeded FROM review_assignments WHERE submissionId = ? AND reviewerId = ?`,
    [submissionId, reviewerId]
  );

  let coverageRows: any[] = [];
  let coverageLookupSucceeded = false;
  try {
    const [cov]: any = await pool.query(
      `SELECT areaKey FROM review_area_coverage WHERE submissionId = ? AND reviewerId = ?`,
      [submissionId, reviewerId]
    );
    coverageRows = cov || [];
    coverageLookupSucceeded = true;
  } catch (covErr: unknown) {
    const dbErr = covErr as { code?: string; errno?: number } | null;
    if (dbErr?.code === "ER_NO_SUCH_TABLE" || dbErr?.errno === 1146) {
      // Fail closed for OVERALL synthesis when review_area_coverage does not exist,
      // while preserving valid specialty-specific access from review_assignments.
      console.warn("review_area_coverage table missing; failing closed for OVERALL access:", covErr);
      coverageRows = [];
      coverageLookupSucceeded = false;
    } else {
      throw covErr;
    }
  }

  const coverageAreaKeys: string[] = coverageRows.map((c: any) => String(c.areaKey || ""));

  const authorizedSpecialties: string[] = Array.from(
    new Set(
      [
        ...(allAssigned || []).map((a: any) => normalizeReviewAreaKeyOrNull(a.specialtyNeeded)),
        ...coverageAreaKeys.map((k) => normalizeReviewAreaKeyOrNull(k)),
      ].filter((k): k is NonNullable<typeof k> => k !== null)
    )
  );

  const canAccessOverall = hasOverallSynthesisPermission(coverageAreaKeys, {
    coverageLookupSucceeded,
  });

  return { authorizedSpecialties, canAccessOverall };
}

// GET /api/reviewer/reviews/[id]/ai-brief?specialty=...
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const assignmentId = parsePositiveSafeInt(id);
    if (assignmentId === null) {
      return NextResponse.json({ error: "Invalid assignment ID" }, { status: 400 });
    }

    // 1. Verify reviewer assignment ownership and retrieve project/submission info
    const [assignRows]: any = await pool.query(
      `
      SELECT ra.id, ra.submissionId, ra.projectId, ra.specialtyNeeded, ra.status,
             rs.versionTag, rp.title as projectTitle
      FROM review_assignments ra
      JOIN review_submissions rs ON ra.submissionId = rs.id
      JOIN research_projects rp ON ra.projectId = rp.id
      WHERE ra.id = ? AND ra.reviewerId = ?
      LIMIT 1
      `,
      [assignmentId, session.id]
    );

    if (assignRows.length === 0) {
      return NextResponse.json(
        { error: "Review assignment not found or access denied." },
        { status: 404 }
      );
    }

    const assignment = assignRows[0];
    const submissionId = assignment.submissionId;
    const projectId = assignment.projectId;

    // 2. Fetch all authorized specialties assigned to this reviewer for this submission
    const { authorizedSpecialties, canAccessOverall } = await loadSubmissionSpecialtyAccess(
      submissionId,
      session.id
    );

    // 3. Validate and authorize requested specialty against assigned specialties
    const { searchParams } = new URL(request.url);
    const specCheck = resolveAuthorizedSpecialty(
      searchParams.get("specialty"),
      assignment.specialtyNeeded,
      authorizedSpecialties,
      { allowOverall: canAccessOverall }
    );
    if (!specCheck.ok) {
      return NextResponse.json({ error: specCheck.error }, { status: specCheck.status });
    }
    const specialtyKey = specCheck.specialtyKey;

    // 4. Get or generate review brief
    const brief = await getOrGenerateReviewBrief(projectId, submissionId, specialtyKey, false);

    // 5. Fetch reviewer's checklist progress
    const [progressRows]: any = await pool.query(
      `SELECT checkedItemKeys FROM review_checklist_progress WHERE assignmentId = ? AND specialtyKey = ? LIMIT 1`,
      [assignmentId, specialtyKey]
    );

    let checkedKeys: string[] = [];
    if (progressRows.length > 0 && progressRows[0].checkedItemKeys) {
      try {
        checkedKeys =
          typeof progressRows[0].checkedItemKeys === "string"
            ? JSON.parse(progressRows[0].checkedItemKeys)
            : progressRows[0].checkedItemKeys;
      } catch {}
    }

    // Attach checked state to checklist items
    const checklistWithState = (brief.checklistItems || []).map((item) => ({
      ...item,
      checked: checkedKeys.includes(item.id),
    }));

    const defaultSpecialty =
      normalizeReviewAreaKeyOrNull(assignment.specialtyNeeded) ||
      authorizedSpecialties[0] ||
      (canAccessOverall ? "OVERALL" : "");

    return NextResponse.json({
      success: true,
      brief: {
        ...brief,
        checklistItems: checklistWithState,
      },
      checkedKeys,
      authorizedSpecialties,
      canAccessOverall,
      defaultSpecialty,
      activeSpecialty: specialtyKey,
      submissionId,
      projectId,
      versionTag: assignment.versionTag || "v1.0",
    });
  } catch (error: unknown) {
    console.error("Error in ai-brief GET route:", error);
    return NextResponse.json({ error: "Failed to load AI review brief" }, { status: 500 });
  }
}

// POST /api/reviewer/reviews/[id]/ai-brief
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const assignmentId = parsePositiveSafeInt(id);
    if (assignmentId === null) {
      return NextResponse.json({ error: "Invalid assignment ID" }, { status: 400 });
    }

    const [assignRows]: any = await pool.query(
      `SELECT ra.submissionId, ra.projectId, ra.specialtyNeeded
       FROM review_assignments ra
       JOIN review_submissions rs ON ra.submissionId = rs.id AND rs.projectId = ra.projectId
       WHERE ra.id = ? AND ra.reviewerId = ?
       LIMIT 1`,
      [assignmentId, session.id]
    );

    if (assignRows.length === 0) {
      return NextResponse.json({ error: "Assignment not found or unauthorized" }, { status: 404 });
    }

    const assignment = assignRows[0];

    let rawBody: unknown = {};
    const textBody = await request.text();
    if (textBody.trim()) {
      try {
        rawBody = JSON.parse(textBody);
      } catch {
        return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
      }
      if (!isPlainObject(rawBody)) {
        return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
      }
    }

    const { authorizedSpecialties, canAccessOverall } = await loadSubmissionSpecialtyAccess(
      assignment.submissionId,
      session.id
    );

    const specCheck = resolveAuthorizedSpecialty(
      (rawBody as Record<string, unknown>).specialty,
      assignment.specialtyNeeded,
      authorizedSpecialties,
      { allowOverall: canAccessOverall }
    );
    if (!specCheck.ok) {
      return NextResponse.json({ error: specCheck.error }, { status: specCheck.status });
    }
    const specialtyKey = specCheck.specialtyKey;

    // Force regenerate advisory AI brief (never modifies formal reviewer decisions)
    const brief = await getOrGenerateReviewBrief(
      assignment.projectId,
      assignment.submissionId,
      specialtyKey,
      true
    );

    return NextResponse.json({
      success: true,
      message: "AI review brief regenerated successfully.",
      brief,
    });
  } catch (error: unknown) {
    console.error("Error regenerating ai-brief:", error);
    return NextResponse.json({ error: "Failed to regenerate AI review brief" }, { status: 500 });
  }
}

