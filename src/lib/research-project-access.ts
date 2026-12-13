import pool from "@/lib/db";
import type { SessionUser } from "@/lib/auth";

export interface ProjectAccessResult {
  allowed: boolean;
  status?: 401 | 403 | 404;
  error?: string;
}

/**
 * Verifies that `researcherId` owns `projectId`.
 */
export async function isResearcherProjectOwner(
  projectId: number,
  researcherId: number
): Promise<boolean> {
  const [rows]: any = await pool.query(
    "SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1",
    [projectId, researcherId]
  );
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * Verifies that `reviewerId` is explicitly assigned to `projectId` via
 * `review_assignments` or `review_area_coverage`.
 */
export async function isReviewerAssignedToProject(
  projectId: number,
  reviewerId: number
): Promise<boolean> {
  try {
    const [assigned]: any = await pool.query(
      "SELECT id FROM review_assignments WHERE projectId = ? AND reviewerId = ? LIMIT 1",
      [projectId, reviewerId]
    );
    if (Array.isArray(assigned) && assigned.length > 0) return true;
  } catch (err: unknown) {
    const e = err as { code?: string; errno?: number } | null;
    if (e?.code !== "ER_NO_SUCH_TABLE" && e?.errno !== 1146) throw err;
  }

  try {
    const [coverage]: any = await pool.query(
      "SELECT id FROM review_area_coverage WHERE projectId = ? AND reviewerId = ? LIMIT 1",
      [projectId, reviewerId]
    );
    if (Array.isArray(coverage) && coverage.length > 0) return true;
  } catch (err: unknown) {
    const e = err as { code?: string; errno?: number } | null;
    if (e?.code !== "ER_NO_SUCH_TABLE" && e?.errno !== 1146) throw err;
  }

  return false;
}

/**
 * Unified project authorization guard for Researcher API endpoints.
 * - RESEARCHER: must own the project (`research_projects.researcherId = session.id`).
 * - REVIEWER (only when `allowAssignedReviewer` is true): must be assigned to the
 *   project via `review_assignments` or `review_area_coverage`.
 */
export async function authorizeProjectAccess(
  session: SessionUser | null,
  projectId: number,
  options: { allowAssignedReviewer?: boolean } = {}
): Promise<ProjectAccessResult> {
  if (!session) {
    return { allowed: false, status: 401, error: "Unauthorized" };
  }

  if (session.role === "RESEARCHER") {
    const owned = await isResearcherProjectOwner(projectId, session.id);
    if (!owned) {
      return {
        allowed: false,
        status: 404,
        error: "Project not found or unauthorized",
      };
    }
    return { allowed: true };
  }

  if (session.role === "REVIEWER" && options.allowAssignedReviewer) {
    const assigned = await isReviewerAssignedToProject(projectId, session.id);
    if (!assigned) {
      return {
        allowed: false,
        status: 403,
        error: "Access denied. You are not assigned to review this project.",
      };
    }
    return { allowed: true };
  }

  return { allowed: false, status: 403, error: "Forbidden" };
}
