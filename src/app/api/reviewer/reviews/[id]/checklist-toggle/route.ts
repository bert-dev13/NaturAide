import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/db-init";
import { normalizeReviewAreaKeyOrNull } from "@/lib/expert-review-areas";
import {
  hasOverallSynthesisPermission,
  parsePositiveSafeInt,
  resolveAuthorizedSpecialty,
  validateChecklistTogglePayload,
} from "@/lib/reviewer-request-validation";

// POST /api/reviewer/reviews/[id]/checklist-toggle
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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const validated = validateChecklistTogglePayload(rawBody);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    // Verify assignment, reviewer ownership, project-submission consistency, and lock state
    const [assignRows]: any = await pool.query(
      `SELECT ra.submissionId, ra.projectId, ra.specialtyNeeded, ra.status AS assignmentStatus,
              rs.isLocked, rs.status AS submissionStatus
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

    // Prevent checklist mutations on locked/approved submissions or completed assignments
    const subStatus = String(assignment.submissionStatus || "").toUpperCase();
    const assignStatus = String(assignment.assignmentStatus || "").toUpperCase();
    if (
      Number(assignment.isLocked) === 1 ||
      subStatus === "APPROVED" ||
      subStatus === "COMPLETED" ||
      assignStatus === "COMPLETED"
    ) {
      return NextResponse.json(
        { error: "This review is locked or completed and its checklist cannot be modified." },
        { status: 409 }
      );
    }

    // Authorize requested specialty against this reviewer's assigned specialties for this submission
    const [allAssigned]: any = await pool.query(
      `SELECT specialtyNeeded FROM review_assignments WHERE submissionId = ? AND reviewerId = ?`,
      [assignment.submissionId, session.id]
    );
    let coverageRows: any[] = [];
    let coverageLookupSucceeded = false;
    try {
      const [cov]: any = await pool.query(
        `SELECT areaKey FROM review_area_coverage WHERE submissionId = ? AND reviewerId = ?`,
        [assignment.submissionId, session.id]
      );
      coverageRows = cov || [];
      coverageLookupSucceeded = true;
    } catch (covErr: unknown) {
      const dbErr = covErr as { code?: string; errno?: number } | null;
      if (dbErr?.code === "ER_NO_SUCH_TABLE" || dbErr?.errno === 1146) {
        // Fail closed for OVERALL checklist writes when review_area_coverage does not exist,
        // while preserving valid specialty-specific access from review_assignments.
        console.warn("review_area_coverage table missing; failing closed for OVERALL checklist access:", covErr);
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

    const specCheck = resolveAuthorizedSpecialty(
      validated.specialty,
      assignment.specialtyNeeded,
      authorizedSpecialties,
      { allowOverall: canAccessOverall }
    );
    if (!specCheck.ok) {
      return NextResponse.json({ error: specCheck.error }, { status: specCheck.status });
    }
    const specialtyKey = specCheck.specialtyKey;
    const { itemKey, checked } = validated;

    // Fetch existing checked items
    const [existingRows]: any = await pool.query(
      `SELECT id, checkedItemKeys FROM review_checklist_progress WHERE assignmentId = ? AND specialtyKey = ? LIMIT 1`,
      [assignmentId, specialtyKey]
    );

    let checkedKeys: string[] = [];
    if (existingRows.length > 0 && existingRows[0].checkedItemKeys) {
      try {
        const parsed =
          typeof existingRows[0].checkedItemKeys === "string"
            ? JSON.parse(existingRows[0].checkedItemKeys)
            : existingRows[0].checkedItemKeys;
        if (Array.isArray(parsed)) {
          checkedKeys = parsed.filter((k): k is string => typeof k === "string");
        }
      } catch {}
    }

    if (checked) {
      if (!checkedKeys.includes(itemKey)) {
        checkedKeys.push(itemKey);
      }
    } else {
      checkedKeys = checkedKeys.filter((k) => k !== itemKey);
    }

    // Persist with unique-key upsert (uniq_rcp_assign_spec)
    await pool.query(
      `
      INSERT INTO review_checklist_progress (assignmentId, submissionId, reviewerId, specialtyKey, checkedItemKeys, updatedAt)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))
      ON DUPLICATE KEY UPDATE
        checkedItemKeys = VALUES(checkedItemKeys),
        updatedAt = CURRENT_TIMESTAMP(3)
      `,
      [assignmentId, assignment.submissionId, session.id, specialtyKey, JSON.stringify(checkedKeys)]
    );

    return NextResponse.json({
      success: true,
      itemKey,
      checked,
      checkedKeys,
    });
  } catch (error: unknown) {
    console.error("Error in checklist-toggle route:", error);
    return NextResponse.json({ error: "Failed to update checklist item" }, { status: 500 });
  }
}

