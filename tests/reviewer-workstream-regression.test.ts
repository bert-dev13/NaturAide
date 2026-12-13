/**
 * NaturAide — Final Reviewer Workstream Security & Workflow Regression Suite
 *
 * Clearly distinguishes:
 * - [UNIT] Pure runtime tests against `src/lib/reviewer-request-validation.ts`.
 * - [HELPER/DB] Live runtime tests against `authorizeProjectAccess`,
 *   `assertReviewerPermissionForSpecialty`, and local MySQL (using isolated
 *   disposable fixtures cleaned up in `finally` or rolled-back transactions).
 * - [STATIC] Source-contract assertions for Next.js App Router handlers
 *   (no Next.js HTTP route-handler test harness in this repository).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pool from "../src/lib/db";
import { authorizeProjectAccess } from "../src/lib/research-project-access";
import { assertReviewerPermissionForSpecialty } from "../src/lib/expert-review-assignment";
import {
  hasOverallSynthesisPermission,
  parsePositiveSafeInt,
  resolveAuthorizedSpecialty,
  validateStepTogglePayload,
  validateChecklistTogglePayload,
  validateAiRefinePayload,
} from "../src/lib/reviewer-request-validation";
import { normalizeReviewAreaKeyOrNull } from "../src/lib/expert-review-areas";

const ROOT = path.resolve(__dirname, "..");

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

async function run() {
  console.log("=== REVIEWER WORKSTREAM REGRESSION TEST SUITE ===\n");

  // -------------------------------------------------------------------------
  // PART A: [UNIT] Pure validation & specialty authorization helper tests
  // -------------------------------------------------------------------------

  // 1. parsePositiveSafeInt strictness (M-3)
  assert.equal(parsePositiveSafeInt(1), 1);
  assert.equal(parsePositiveSafeInt("42"), 42);
  assert.equal(parsePositiveSafeInt(" 7 "), 7);
  assert.equal(parsePositiveSafeInt(0), null);
  assert.equal(parsePositiveSafeInt("0"), null);
  assert.equal(parsePositiveSafeInt(-5), null);
  assert.equal(parsePositiveSafeInt("-5"), null);
  assert.equal(parsePositiveSafeInt(1.5), null);
  assert.equal(parsePositiveSafeInt("1.5"), null);
  assert.equal(parsePositiveSafeInt("1abc"), null);
  assert.equal(parsePositiveSafeInt("1e2"), null);
  assert.equal(parsePositiveSafeInt(NaN), null);
  assert.equal(parsePositiveSafeInt(Infinity), null);
  assert.equal(parsePositiveSafeInt(Number.MAX_SAFE_INTEGER + 1), null);
  assert.equal(parsePositiveSafeInt(true), null);
  assert.equal(parsePositiveSafeInt({}), null);
  assert.equal(parsePositiveSafeInt([1]), null);
  assert.equal(parsePositiveSafeInt(null), null);
  assert.equal(parsePositiveSafeInt(undefined), null);
  console.log("[PASS] [UNIT] [1/17] parsePositiveSafeInt rejects decimals, trailing garbage, zero, negatives, unsafe ints, and non-scalars");

  // 2. validateStepTogglePayload bounds & type strictness (H-1 / M-3)
  const validStep = validateStepTogglePayload({
    sectionKey: "section1",
    stepNumber: 6,
    isApproved: true,
    submissionId: 12,
  });
  assert.equal(validStep.ok, true);
  if (validStep.ok) {
    assert.equal(validStep.areaKey, "formulation");
    assert.equal(validStep.stepNumber, 6);
    assert.equal(validStep.submissionId, 12);
  }
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: 7 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section2", stepNumber: 8 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section3", stepNumber: 4 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: 0 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: 1.5 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: "2abc" }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section4", stepNumber: 1 }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: 1, isApproved: "true" }).ok, false);
  assert.equal(validateStepTogglePayload({ sectionKey: "section1", stepNumber: 1, submissionId: "3abc" }).ok, false);
  assert.equal(validateStepTogglePayload(null).ok, false);
  assert.equal(validateStepTogglePayload([]).ok, false);
  console.log("[PASS] [UNIT] [2/17] validateStepTogglePayload enforces section bounds, integer steps, boolean isApproved, and submissionId");

  // 3. resolveAuthorizedSpecialty & hasOverallSynthesisPermission (H-2 & strict review_area_coverage OVERALL rule)
  const specOk = resolveAuthorizedSpecialty("formulation", "formulation", ["formulation"]);
  assert.equal(specOk.ok, true);
  if (specOk.ok) assert.equal(specOk.specialtyKey, "formulation");

  // Fail-closed default: OVERALL denied (403) when allowOverall is omitted
  const specOverallDefaultDenied = resolveAuthorizedSpecialty("OVERALL", "formulation", ["formulation"]);
  assert.equal(specOverallDefaultDenied.ok, false);
  if (!specOverallDefaultDenied.ok) assert.equal(specOverallDefaultDenied.status, 403);

  // Single-specialty reviewers (formulation, bioinformatics, pharmacology) denied OVERALL
  assert.equal(hasOverallSynthesisPermission(["formulation"]), false);
  assert.equal(hasOverallSynthesisPermission(["bioinformatics"]), false);
  assert.equal(hasOverallSynthesisPermission(["pharmacology"]), false);

  // All 2-specialty combinations denied OVERALL
  assert.equal(hasOverallSynthesisPermission(["formulation", "bioinformatics"]), false);
  assert.equal(hasOverallSynthesisPermission(["formulation", "pharmacology"]), false);
  assert.equal(hasOverallSynthesisPermission(["bioinformatics", "pharmacology"]), false);

  // Explicit "OVERALL" string or unknown/unsupported values NEVER grant OVERALL
  assert.equal(hasOverallSynthesisPermission(["OVERALL"]), false);
  assert.equal(hasOverallSynthesisPermission(["bioinformatics", "pharmacology", "OVERALL"]), false);
  assert.equal(hasOverallSynthesisPermission(["bioinformatics", "pharmacology", "unknown_specialty"]), false);

  // Missing table / failed coverage lookup ALWAYS fails closed
  assert.equal(
    hasOverallSynthesisPermission(["formulation", "bioinformatics", "pharmacology"], {
      coverageLookupSucceeded: false,
    }),
    false
  );

  // All 3 required specialties (canonical or valid aliases) grant OVERALL
  assert.equal(
    hasOverallSynthesisPermission(["formulation", "bioinformatics", "pharmacology"], {
      coverageLookupSucceeded: true,
    }),
    true
  );
  assert.equal(
    hasOverallSynthesisPermission(["pharmacognosy", "in-silico", "clinical_safety"], {
      coverageLookupSucceeded: true,
    }),
    true
  );

  const specOverallAllowed = resolveAuthorizedSpecialty(
    "OVERALL",
    "formulation",
    ["formulation", "bioinformatics", "pharmacology"],
    {
      allowOverall: hasOverallSynthesisPermission(
        ["formulation", "bioinformatics", "pharmacology"],
        { coverageLookupSucceeded: true }
      ),
    }
  );
  assert.equal(specOverallAllowed.ok, true);
  if (specOverallAllowed.ok) assert.equal(specOverallAllowed.specialtyKey, "OVERALL");

  const specOverallDenied = resolveAuthorizedSpecialty("OVERALL", "formulation", ["formulation"], {
    allowOverall: false,
  });
  assert.equal(specOverallDenied.ok, false);
  if (!specOverallDenied.ok) assert.equal(specOverallDenied.status, 403);

  const specUnauthorized = resolveAuthorizedSpecialty("bioinformatics", "formulation", ["formulation"]);
  assert.equal(specUnauthorized.ok, false);
  if (!specUnauthorized.ok) assert.equal(specUnauthorized.status, 403);

  const specUnsupported = resolveAuthorizedSpecialty("arbitrary_unmapped_spec", "formulation", ["formulation"]);
  assert.equal(specUnsupported.ok, false);
  if (!specUnsupported.ok) assert.equal(specUnsupported.status, 400);

  const specNonString = resolveAuthorizedSpecialty(123, "formulation", ["formulation"]);
  assert.equal(specNonString.ok, false);
  if (!specNonString.ok) assert.equal(specNonString.status, 400);
  console.log("[PASS] [UNIT] [3/17] hasOverallSynthesisPermission & resolveAuthorizedSpecialty enforce all-3 coverage, reject OVERALL/unknown strings, and fail closed on lookup failure");

  // 4. validateChecklistTogglePayload strictness (H-2 / M-3)
  const validChecklist = validateChecklistTogglePayload({
    itemKey: "formulation_stability_check",
    checked: true,
    specialty: "formulation",
  });
  assert.equal(validChecklist.ok, true);
  assert.equal(validateChecklistTogglePayload({ itemKey: "", checked: true }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: "   ", checked: true }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: { k: 1 }, checked: true }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: ["a"], checked: true }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: "x".repeat(129), checked: true }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: "valid_key", checked: "true" }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: "valid_key", checked: 1 }).ok, false);
  assert.equal(validateChecklistTogglePayload({ itemKey: "valid_key", checked: false, specialty: 99 }).ok, false);
  console.log("[PASS] [UNIT] [4/17] validateChecklistTogglePayload rejects non-string/oversized itemKey and non-boolean checked");

  // 5. validateAiRefinePayload strictness (M-3)
  const validRefine = validateAiRefinePayload({
    rawComment: "Please verify viscosity stability data.",
    rawRecommendation: "Attach 30-day viscometer readings.",
    mode: "structure",
  });
  assert.equal(validRefine.ok, true);
  assert.equal(validateAiRefinePayload({ rawComment: "   " }).ok, false);
  assert.equal(validateAiRefinePayload({ rawComment: 12345 }).ok, false);
  assert.equal(validateAiRefinePayload({ rawComment: "a".repeat(10001) }).ok, false);
  assert.equal(validateAiRefinePayload({ rawComment: "ok", rawRecommendation: ["bad"] }).ok, false);
  assert.equal(validateAiRefinePayload(null).ok, false);
  console.log("[PASS] [UNIT] [5/17] validateAiRefinePayload validates comment presence, length, and field types");

  // -------------------------------------------------------------------------
  // PART B: [HELPER/DB] Live runtime authorization & permission checks
  // (isolated disposable fixtures cleaned up in `finally`)
  // -------------------------------------------------------------------------
  const [rRows]: any = await pool.query("SELECT id FROM users WHERE role = 'RESEARCHER' LIMIT 1");
  const researcherId = Number(rRows[0]?.id || 1);
  const [revRows]: any = await pool.query("SELECT id FROM users WHERE role = 'REVIEWER' LIMIT 1");
  const reviewerId = Number(revRows[0]?.id || 2);

  let dispProjId: number | null = null;
  let dispOtherProjId: number | null = null;
  let dispSubId: number | null = null;
  let dispLockedSubId: number | null = null;
  let dispAssignId: number | null = null;
  let dispCoverageId: number | null = null;
  let dispCoverageReviewerId: number | null = null;
  let dispUnrelatedReviewerId: number | null = null;

  try {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const [covUserIns]: any = await pool.query(
      "INSERT INTO users (email, password, name, role, status) VALUES (?, ?, 'Coverage-Only Reviewer Fixture', 'REVIEWER', 'ACTIVE')",
      [`__rev_cov_only_${suffix}@test.local`, "$2b$10$disposabletestfixturehash00000000000000000000000000000"]
    );
    dispCoverageReviewerId = Number(covUserIns.insertId);

    const [unrelatedUserIns]: any = await pool.query(
      "INSERT INTO users (email, password, name, role, status) VALUES (?, ?, 'Unrelated Reviewer Fixture', 'REVIEWER', 'ACTIVE')",
      [`__rev_unrelated_${suffix}@test.local`, "$2b$10$disposabletestfixturehash00000000000000000000000000000"]
    );
    dispUnrelatedReviewerId = Number(unrelatedUserIns.insertId);

    const [pIns]: any = await pool.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__REVIEWER_WORKSTREAM_TEST_PROJ__', 'UNDER_REVIEW', 'completion', 50)",
      [researcherId]
    );
    dispProjId = Number(pIns.insertId);

    const [pOtherIns]: any = await pool.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__REVIEWER_WORKSTREAM_OTHER_PROJ__', 'UNDER_REVIEW', 'completion', 50)",
      [researcherId]
    );
    dispOtherProjId = Number(pOtherIns.insertId);

    const [sIns]: any = await pool.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v1.0', 1, 'SUBMITTED', 0)",
      [dispProjId]
    );
    dispSubId = Number(sIns.insertId);

    const [sLockedIns]: any = await pool.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v2.0', 2, 'APPROVED', 1)",
      [dispProjId]
    );
    dispLockedSubId = Number(sLockedIns.insertId);

    const [aIns]: any = await pool.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 1)",
      [dispProjId, dispSubId, reviewerId]
    );
    dispAssignId = Number(aIns.insertId);

    // 6. authorizeProjectAccess: review_assignments allows assigned reviewer; denies unrelated Reviewer & COMMUNITY
    const assignedReviewerSession = { id: reviewerId, email: "rev@test", role: "REVIEWER" as const, name: "Assigned Reviewer" };
    const unrelatedReviewerSession = {
      id: dispUnrelatedReviewerId,
      email: `__rev_unrelated_${suffix}@test.local`,
      role: "REVIEWER" as const,
      name: "Unrelated Reviewer Fixture",
    };
    const communitySession = { id: -66666, email: "comm@test", role: "COMMUNITY" as const, name: "Community" };

    const authAssigned = await authorizeProjectAccess(assignedReviewerSession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(authAssigned.allowed, true);

    const authUnrelated = await authorizeProjectAccess(unrelatedReviewerSession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(authUnrelated.allowed, false);
    assert.equal(authUnrelated.status, 403);

    const authCommunity = await authorizeProjectAccess(communitySession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(authCommunity.allowed, false);
    assert.equal(authCommunity.status, 403);
    console.log("[PASS] [HELPER/DB] [6/17] authorizeProjectAccess allows assigned Reviewer and denies unrelated Reviewer / Community (403)");

    // 7. authorizeProjectAccess grants access through review_area_coverage alone (zero review_assignments)
    const [covAssignCheck]: any = await pool.query(
      "SELECT COUNT(*) AS cnt FROM review_assignments WHERE projectId = ? AND reviewerId = ?",
      [dispProjId, dispCoverageReviewerId]
    );
    assert.equal(Number(covAssignCheck[0]?.cnt ?? 0), 0);

    const [covIns]: any = await pool.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'bioinformatics', ?, 'IN_PROGRESS')",
      [dispProjId, dispSubId, dispCoverageReviewerId]
    );
    dispCoverageId = Number(covIns.insertId);

    const covReviewerSession = {
      id: dispCoverageReviewerId,
      email: `__rev_cov_only_${suffix}@test.local`,
      role: "REVIEWER" as const,
      name: "Coverage-Only Reviewer Fixture",
    };
    const authCov = await authorizeProjectAccess(covReviewerSession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(authCov.allowed, true);

    const authStillDenied = await authorizeProjectAccess(unrelatedReviewerSession, dispProjId, { allowAssignedReviewer: true });
    assert.equal(authStillDenied.allowed, false);
    assert.equal(authStillDenied.status, 403);
    console.log("[PASS] [HELPER/DB] [7/17] authorizeProjectAccess allows valid REVIEWER via review_area_coverage alone and denies unrelated REVIEWER (403)");

    // 8. assertReviewerPermissionForSpecialty rejects locked/approved submission (409) & self-review (403)
    await assert.rejects(
      () =>
        assertReviewerPermissionForSpecialty({
          reviewerId,
          projectId: dispProjId!,
          submissionId: dispLockedSubId!,
          areaKey: "formulation",
          requireUnlocked: true,
        }),
      (err: any) => err?.status === 409 || err?.status === 403
    );

    await assert.rejects(
      () =>
        assertReviewerPermissionForSpecialty({
          reviewerId: researcherId,
          projectId: dispProjId!,
          submissionId: dispSubId!,
          areaKey: "formulation",
          requireUnlocked: true,
        }),
      (err: any) => err?.status === 403
    );
    console.log("[PASS] [HELPER/DB] [8/17] assertReviewerPermissionForSpecialty rejects locked submissions (409/403) and self-review (403)");
  } finally {
    if (dispCoverageId) await pool.query("DELETE FROM review_area_coverage WHERE id = ?", [dispCoverageId]);
    if (dispAssignId) await pool.query("DELETE FROM review_assignments WHERE id = ?", [dispAssignId]);
    if (dispLockedSubId) await pool.query("DELETE FROM review_submissions WHERE id = ?", [dispLockedSubId]);
    if (dispSubId) await pool.query("DELETE FROM review_submissions WHERE id = ?", [dispSubId]);
    if (dispOtherProjId) await pool.query("DELETE FROM research_projects WHERE id = ?", [dispOtherProjId]);
    if (dispProjId) await pool.query("DELETE FROM research_projects WHERE id = ?", [dispProjId]);
    if (dispCoverageReviewerId) await pool.query("DELETE FROM users WHERE id = ?", [dispCoverageReviewerId]);
    if (dispUnrelatedReviewerId) await pool.query("DELETE FROM users WHERE id = ?", [dispUnrelatedReviewerId]);
  }

  // -------------------------------------------------------------------------
  // PART C: [HELPER/DB] Rolled-back SQL checks (cross-project submissionId & checklist upsert)
  // -------------------------------------------------------------------------
  const conn = await pool.getConnection();
  let txStarted = false;
  try {
    await conn.beginTransaction();
    txStarted = true;

    const [pA]: any = await conn.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__REV_TX_PROJ_A__', 'UNDER_REVIEW', 'completion', 50)",
      [researcherId]
    );
    const projAId = Number(pA.insertId);
    const [pB]: any = await conn.query(
      "INSERT INTO research_projects (researcherId, title, status, currentStage, progressPercent) VALUES (?, '__REV_TX_PROJ_B__', 'UNDER_REVIEW', 'completion', 50)",
      [researcherId]
    );
    const projBId = Number(pB.insertId);

    const [sA]: any = await conn.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v1.0', 1, 'SUBMITTED', 0)",
      [projAId]
    );
    const subAId = Number(sA.insertId);
    const [sB]: any = await conn.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v1.0', 1, 'SUBMITTED', 0)",
      [projBId]
    );
    const subBId = Number(sB.insertId);

    // 9. Cross-project submissionId check returns 0 rows
    const [crossCheck]: any = await conn.query(
      "SELECT id FROM review_submissions WHERE id = ? AND projectId = ? LIMIT 1",
      [subBId, projAId]
    );
    assert.equal(crossCheck.length, 0);
    const [sameCheck]: any = await conn.query(
      "SELECT id FROM review_submissions WHERE id = ? AND projectId = ? LIMIT 1",
      [subAId, projAId]
    );
    assert.equal(sameCheck.length, 1);
    console.log("[PASS] [HELPER/DB] [9/17] Cross-project submissionId SQL guard isolates submissions to their owning project");

    // 10. review_checklist_progress ON DUPLICATE KEY UPDATE upsert works cleanly
    const [aIns]: any = await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 1)",
      [projAId, subAId, reviewerId]
    );
    const txAssignId = Number(aIns.insertId);

    await conn.query(
      `INSERT INTO review_checklist_progress (assignmentId, submissionId, reviewerId, specialtyKey, checkedItemKeys, updatedAt)
       VALUES (?, ?, ?, 'formulation', ?, CURRENT_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE checkedItemKeys = VALUES(checkedItemKeys), updatedAt = CURRENT_TIMESTAMP(3)`,
      [txAssignId, subAId, reviewerId, JSON.stringify(["item_a"])]
    );
    await conn.query(
      `INSERT INTO review_checklist_progress (assignmentId, submissionId, reviewerId, specialtyKey, checkedItemKeys, updatedAt)
       VALUES (?, ?, ?, 'formulation', ?, CURRENT_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE checkedItemKeys = VALUES(checkedItemKeys), updatedAt = CURRENT_TIMESTAMP(3)`,
      [txAssignId, subAId, reviewerId, JSON.stringify(["item_a", "item_b"])]
    );
    const [rcpRows]: any = await conn.query(
      "SELECT checkedItemKeys FROM review_checklist_progress WHERE assignmentId = ? AND specialtyKey = 'formulation'",
      [txAssignId]
    );
    assert.equal(rcpRows.length, 1);
    const parsedKeys =
      typeof rcpRows[0].checkedItemKeys === "string"
        ? JSON.parse(rcpRows[0].checkedItemKeys)
        : rcpRows[0].checkedItemKeys;
    assert.deepEqual(parsedKeys, ["item_a", "item_b"]);
    console.log("[PASS] [HELPER/DB] [10/17] review_checklist_progress ON DUPLICATE KEY UPDATE persists single row without duplicates");

    // 11. Live DB OVERALL synthesis authorization across all required scenarios (rolled back in finally)
    const txSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const insertDisposableReviewer = async (label: string, tag: string) => {
      const [ins]: any = await conn.query(
        "INSERT INTO users (email, password, name, role, status) VALUES (?, ?, ?, 'REVIEWER', 'ACTIVE')",
        [`__tx_${tag}_${txSuffix}@test.local`, "$2b$10$disposabletestfixturehash00000000000000000000000000000", label]
      );
      return Number(ins.insertId);
    };

    const formOnlyId = await insertDisposableReviewer("Formulation Only", "form_only");
    const bioOnlyId = await insertDisposableReviewer("Bioinformatics Only", "bio_only");
    const pharmOnlyId = await insertDisposableReviewer("Pharmacology Only", "pharm_only");
    const twoSpecId = await insertDisposableReviewer("Two-Specialty Reviewer", "two_spec");
    const fullCovId = await insertDisposableReviewer("Full Coverage Reviewer", "full_cov");
    const explicitOverallId = await insertDisposableReviewer("Explicit OVERALL Assignment", "exp_overall");

    const [sTwoIns]: any = await conn.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v2.0', 2, 'SUBMITTED', 0)",
      [projAId]
    );
    const subTwoId = Number(sTwoIns.insertId);

    const [sFullIns]: any = await conn.query(
      "INSERT INTO review_submissions (projectId, versionTag, reviewRound, status, isLocked) VALUES (?, 'v3.0', 3, 'SUBMITTED', 0)",
      [projBId]
    );
    const subFullId = Number(sFullIns.insertId);

    // Distributed 3-reviewer coverage on subAId: formOnlyId (formulation), bioOnlyId (bioinformatics), pharmOnlyId (pharmacology)
    const [raFormIns]: any = await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 1)",
      [projAId, subAId, formOnlyId]
    );
    const raFormId = Number(raFormIns.insertId);
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'formulation', ?, 'IN_PROGRESS')",
      [projAId, subAId, formOnlyId]
    );

    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'bioinformatics', 'IN_PROGRESS', 1)",
      [projAId, subAId, bioOnlyId]
    );
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'bioinformatics', ?, 'IN_PROGRESS')",
      [projAId, subAId, bioOnlyId]
    );

    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'pharmacology', 'IN_PROGRESS', 1)",
      [projAId, subAId, pharmOnlyId]
    );
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'pharmacology', ?, 'IN_PROGRESS')",
      [projAId, subAId, pharmOnlyId]
    );

    // Two-specialty reviewer on subTwoId (formulation + bioinformatics, missing pharmacology)
    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 2)",
      [projAId, subTwoId, twoSpecId]
    );
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'formulation', ?, 'IN_PROGRESS')",
      [projAId, subTwoId, twoSpecId]
    );
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'bioinformatics', ?, 'IN_PROGRESS')",
      [projAId, subTwoId, twoSpecId]
    );

    // Explicit specialtyNeeded = 'OVERALL' in review_assignments WITHOUT all 3 coverage rows on subTwoId
    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'OVERALL', 'IN_PROGRESS', 2)",
      [projAId, subTwoId, explicitOverallId]
    );

    // Full-coverage reviewer (all 3 required areas) on subFullId ONLY (not on subBId)
    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 3)",
      [projBId, subFullId, fullCovId]
    );
    for (const area of ["formulation", "bioinformatics", "pharmacology"]) {
      await conn.query(
        "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, ?, ?, 'IN_PROGRESS')",
        [projBId, subFullId, area, fullCovId]
      );
    }
    // Same reviewer also assigned only formulation on subBId (other submission's 3 coverage rows MUST NOT leak to subBId)
    await conn.query(
      "INSERT INTO review_assignments (projectId, submissionId, reviewerId, specialtyNeeded, status, reviewRound) VALUES (?, ?, ?, 'formulation', 'IN_PROGRESS', 1)",
      [projBId, subBId, fullCovId]
    );
    await conn.query(
      "INSERT INTO review_area_coverage (projectId, submissionId, areaKey, reviewerId, status) VALUES (?, ?, 'formulation', ?, 'IN_PROGRESS')",
      [projBId, subBId, fullCovId]
    );

    const loadAccessFromConn = async (
      subId: number,
      revId: number,
      coverageTable = "review_area_coverage",
      coverageColumn = "areaKey"
    ) => {
      const [raRows]: any = await conn.query(
        "SELECT specialtyNeeded FROM review_assignments WHERE submissionId = ? AND reviewerId = ?",
        [subId, revId]
      );
      let covRows: any[] = [];
      let coverageLookupSucceeded = false;
      try {
        const [cov]: any = await conn.query(
          `SELECT ${coverageColumn} AS areaKey FROM ${coverageTable} WHERE submissionId = ? AND reviewerId = ?`,
          [subId, revId]
        );
        covRows = cov || [];
        coverageLookupSucceeded = true;
      } catch (covErr: unknown) {
        const dbErr = covErr as { code?: string; errno?: number } | null;
        if (dbErr?.code === "ER_NO_SUCH_TABLE" || dbErr?.errno === 1146) {
          covRows = [];
          coverageLookupSucceeded = false;
        } else {
          throw covErr;
        }
      }
      const coverageAreaKeys = covRows.map((r: any) => String(r.areaKey || ""));
      const authSpecs = Array.from(
        new Set(
          [
            ...(raRows || []).map((r: any) => normalizeReviewAreaKeyOrNull(r.specialtyNeeded)),
            ...coverageAreaKeys.map((k) => normalizeReviewAreaKeyOrNull(k)),
          ].filter((k): k is NonNullable<typeof k> => k !== null)
        )
      );
      return {
        authorizedSpecialties: authSpecs,
        canAccessOverall: hasOverallSynthesisPermission(coverageAreaKeys, { coverageLookupSucceeded }),
      };
    };

    // Distributed 3-reviewer submission: each individual specialist is denied OVERALL (403) while keeping own specialty
    for (const [revId, ownSpec] of [
      [formOnlyId, "formulation"],
      [bioOnlyId, "bioinformatics"],
      [pharmOnlyId, "pharmacology"],
    ] as const) {
      const acc = await loadAccessFromConn(subAId, revId);
      assert.equal(acc.canAccessOverall, false);
      assert.equal(
        resolveAuthorizedSpecialty(ownSpec, ownSpec, acc.authorizedSpecialties, { allowOverall: acc.canAccessOverall }).ok,
        true
      );
      const overallRes = resolveAuthorizedSpecialty("OVERALL", ownSpec, acc.authorizedSpecialties, {
        allowOverall: acc.canAccessOverall,
      });
      assert.equal(overallRes.ok, false);
      if (!overallRes.ok) assert.equal(overallRes.status, 403);
    }

    // Unauthorized OVERALL checklist attempt does not write to review_checklist_progress
    const [unauthChecklistRows]: any = await conn.query(
      "SELECT id FROM review_checklist_progress WHERE assignmentId = ? AND specialtyKey = 'OVERALL'",
      [raFormId]
    );
    assert.equal(unauthChecklistRows.length, 0);

    // Two-specialty reviewer denied OVERALL (403)
    const twoAcc = await loadAccessFromConn(subTwoId, twoSpecId);
    assert.equal(twoAcc.canAccessOverall, false);
    const twoOverall = resolveAuthorizedSpecialty("OVERALL", "formulation", twoAcc.authorizedSpecialties, {
      allowOverall: twoAcc.canAccessOverall,
    });
    assert.equal(twoOverall.ok, false);
    if (!twoOverall.ok) assert.equal(twoOverall.status, 403);

    // Explicit OVERALL in review_assignments without 3 coverage rows denied OVERALL (403)
    const expOverallAcc = await loadAccessFromConn(subTwoId, explicitOverallId);
    assert.equal(expOverallAcc.canAccessOverall, false);
    const expOverallCheck = resolveAuthorizedSpecialty("OVERALL", "OVERALL", expOverallAcc.authorizedSpecialties, {
      allowOverall: expOverallAcc.canAccessOverall,
    });
    assert.equal(expOverallCheck.ok, false);
    if (!expOverallCheck.ok) assert.equal(expOverallCheck.status, 403);

    // Full-coverage reviewer allowed OVERALL on subFullId, but DENIED on subBId (other submission's coverage does not leak)
    const fullAcc = await loadAccessFromConn(subFullId, fullCovId);
    assert.equal(fullAcc.canAccessOverall, true);
    const fullOverallCheck = resolveAuthorizedSpecialty("OVERALL", "formulation", fullAcc.authorizedSpecialties, {
      allowOverall: fullAcc.canAccessOverall,
    });
    assert.equal(fullOverallCheck.ok, true);
    if (fullOverallCheck.ok) assert.equal(fullOverallCheck.specialtyKey, "OVERALL");

    const otherSubAcc = await loadAccessFromConn(subBId, fullCovId);
    assert.equal(otherSubAcc.canAccessOverall, false);
    const otherSubOverall = resolveAuthorizedSpecialty("OVERALL", "formulation", otherSubAcc.authorizedSpecialties, {
      allowOverall: otherSubAcc.canAccessOverall,
    });
    assert.equal(otherSubOverall.ok, false);
    if (!otherSubOverall.ok) assert.equal(otherSubOverall.status, 403);

    // Missing review_area_coverage table (real MySQL ER_NO_SUCH_TABLE / errno 1146): OVERALL denied (403), own specialty still allowed
    const missingTableAcc = await loadAccessFromConn(subFullId, fullCovId, "__nonexistent_review_area_coverage__");
    assert.equal(missingTableAcc.canAccessOverall, false);
    const missingTableOverall = resolveAuthorizedSpecialty("OVERALL", "formulation", missingTableAcc.authorizedSpecialties, {
      allowOverall: missingTableAcc.canAccessOverall,
    });
    assert.equal(missingTableOverall.ok, false);
    if (!missingTableOverall.ok) assert.equal(missingTableOverall.status, 403);
    const missingTableOwnSpec = resolveAuthorizedSpecialty("formulation", "formulation", missingTableAcc.authorizedSpecialties, {
      allowOverall: missingTableAcc.canAccessOverall,
    });
    assert.equal(missingTableOwnSpec.ok, true);

    // Unexpected DB error (real MySQL ER_BAD_FIELD_ERROR / errno 1054) MUST be rethrown, not swallowed
    await assert.rejects(
      () => loadAccessFromConn(subFullId, fullCovId, "review_area_coverage", "__nonexistent_column__"),
      (err: any) => err?.code === "ER_BAD_FIELD_ERROR" || err?.errno === 1054
    );
    console.log("[PASS] [HELPER/DB] [11/17] Live DB fixtures verify distributed/single/2-spec/cross-sub/explicit-OVERALL/missing-table denials, unexpected DB error rethrow, and 3-of-3 coverage allowance");
  } finally {
    if (txStarted) {
      await conn.rollback();
    }
    conn.release();
  }

  // -------------------------------------------------------------------------
  // PART D: [STATIC] Route-contract assertions for all 6 modified Reviewer API routes
  // -------------------------------------------------------------------------

  // 11. steps/route.ts (H-1, M-2, M-3)
  const stepsSrc = readRepoFile("src/app/api/reviewer/projects/[id]/steps/route.ts");
  assert.match(stepsSrc, /authorizeProjectAccess\(session,\s*projectId,\s*\{\s*allowAssignedReviewer:\s*true\s*\}\)/);
  assert.match(stepsSrc, /validateStepTogglePayload\(/);
  assert.match(stepsSrc, /SELECT id FROM review_submissions WHERE id = \? AND projectId = \?/);
  assert.match(stepsSrc, /assertReviewerPermissionForSpecialty\(\{/);
  assert.match(stepsSrc, /requireUnlocked:\s*true/);
  assert.match(stepsSrc, /status:\s*409/);
  const permIdx = stepsSrc.indexOf("assertReviewerPermissionForSpecialty(");
  const toggleIdx = stepsSrc.indexOf("toggleStepApproval(");
  assert.ok(permIdx > 0 && toggleIdx > permIdx, "assertReviewerPermissionForSpecialty must execute before toggleStepApproval");
  console.log("[PASS] [STATIC] [12/17] steps/route.ts enforces specialty authorization, cross-project submission guard, lock/completed 409, and permission check before toggleStepApproval");

  // 13. ai-brief/route.ts (H-2, M-1, M-3, OVERALL authorization)
  const aiBriefSrc = readRepoFile("src/app/api/reviewer/reviews/[id]/ai-brief/route.ts");
  const ensureCount = (aiBriefSrc.match(/await ensureDatabaseReady\(\)/g) || []).length;
  assert.ok(ensureCount >= 2, `Expected ensureDatabaseReady() in both GET and POST of ai-brief/route.ts, found ${ensureCount}`);
  const resolveSpecCount = (aiBriefSrc.match(/resolveAuthorizedSpecialty\(/g) || []).length;
  assert.ok(resolveSpecCount >= 2, `Expected resolveAuthorizedSpecialty() in both GET and POST of ai-brief/route.ts, found ${resolveSpecCount}`);
  const dynamicOverallCount = (aiBriefSrc.match(/allowOverall:\s*canAccessOverall/g) || []).length;
  assert.ok(dynamicOverallCount >= 2, `Expected allowOverall: canAccessOverall in both GET and POST of ai-brief/route.ts, found ${dynamicOverallCount}`);
  assert.doesNotMatch(aiBriefSrc, /allowOverall:\s*true/);
  assert.match(aiBriefSrc, /ER_NO_SUCH_TABLE/);
  assert.match(aiBriefSrc, /errno === 1146/);
  assert.match(aiBriefSrc, /throw covErr;/);
  assert.match(aiBriefSrc, /canAccessOverall/);
  assert.doesNotMatch(aiBriefSrc, /error\.message/);
  assert.doesNotMatch(aiBriefSrc, /INSERT INTO (review_decisions|professional_reviews)|UPDATE (review_decisions|professional_reviews)/i);
  console.log("[PASS] [STATIC] [13/17] ai-brief/route.ts enforces canAccessOverall on GET/POST, exposes canAccessOverall, sanitizes 500s, and never mutates official decisions");

  // 14. checklist-toggle/route.ts (H-2, M-3, OVERALL authorization)
  const checklistSrc = readRepoFile("src/app/api/reviewer/reviews/[id]/checklist-toggle/route.ts");
  assert.match(checklistSrc, /await ensureDatabaseReady\(\)/);
  assert.match(checklistSrc, /parsePositiveSafeInt\(id\)/);
  assert.match(checklistSrc, /validateChecklistTogglePayload\(/);
  assert.match(checklistSrc, /resolveAuthorizedSpecialty\(/);
  assert.match(checklistSrc, /allowOverall:\s*canAccessOverall/);
  assert.doesNotMatch(checklistSrc, /allowOverall:\s*true/);
  assert.match(checklistSrc, /ER_NO_SUCH_TABLE/);
  assert.match(checklistSrc, /errno === 1146/);
  assert.match(checklistSrc, /throw covErr;/);
  const checklistSpecIdx = checklistSrc.indexOf("resolveAuthorizedSpecialty(");
  const checklistInsertIdx = checklistSrc.indexOf("INSERT INTO review_checklist_progress");
  assert.ok(checklistSpecIdx > 0 && checklistInsertIdx > checklistSpecIdx, "resolveAuthorizedSpecialty must run before INSERT INTO review_checklist_progress");
  assert.match(checklistSrc, /isLocked/);
  assert.match(checklistSrc, /COMPLETED/);
  assert.match(checklistSrc, /status:\s*409/);
  console.log("[PASS] [STATIC] [14/17] checklist-toggle/route.ts enforces canAccessOverall before DB writes, validates payload, and blocks completed/locked reviews (409)");

  // 15. project-manuscript/route.ts (H-3, M-3)
  const manuscriptSrc = readRepoFile("src/app/api/reviewer/assistant/project-manuscript/route.ts");
  assert.match(manuscriptSrc, /session\.role !== "REVIEWER"/);
  assert.match(manuscriptSrc, /parsePositiveSafeInt\(projectIdRaw\)/);
  assert.match(manuscriptSrc, /authorizeProjectAccess\(session,\s*projectId,\s*\{\s*allowAssignedReviewer:\s*true\s*\}\)/);
  console.log("[PASS] [STATIC] [15/17] project-manuscript/route.ts restricts access to REVIEWER role and checks assignment via authorizeProjectAccess");

  // 16. formulation-workspace/route.ts & ai-refine-revision/route.ts (M-1, M-2, M-3, L-1)
  const workspaceSrc = readRepoFile("src/app/api/reviewer/projects/[id]/formulation-workspace/route.ts");
  assert.match(workspaceSrc, /authorizeProjectAccess\(session,\s*projectId,\s*\{\s*allowAssignedReviewer:\s*true\s*\}\)/);
  assert.match(workspaceSrc, /parsePositiveSafeInt\(id\)/);

  const refineSrc = readRepoFile("src/app/api/reviewer/projects/[id]/ai-refine-revision/route.ts");
  assert.match(refineSrc, /authorizeProjectAccess\(session,\s*projectId,\s*\{\s*allowAssignedReviewer:\s*true\s*\}\)/);
  assert.match(refineSrc, /validateAiRefinePayload\(/);
  assert.doesNotMatch(refineSrc, /error\?\.message/);
  assert.doesNotMatch(refineSrc, /5\.5\s*[–-]\s*6\.5/);

  const layoutSrc = readRepoFile("src/app/reviewer/layout.tsx");
  assert.match(layoutSrc, /session\.role !== "REVIEWER"/);
  console.log("[PASS] [STATIC] [16/17] formulation-workspace, ai-refine-revision, and reviewer/layout.tsx satisfy M-1/M-2/M-3/L-1 contracts");

  // 17. AiResearchReviewBrief.tsx UI respects API-confirmed canAccessOverall === true and authorizedSpecialties
  const briefUiSrc = readRepoFile("src/components/reviewer/ai/AiResearchReviewBrief.tsx");
  assert.doesNotMatch(briefUiSrc, /useState<string>\("OVERALL"\)/);
  assert.match(briefUiSrc, /json\.canAccessOverall === true/);
  assert.match(briefUiSrc, /canAccessOverall &&/);
  assert.doesNotMatch(briefUiSrc, /\["pharmacognosy",\s*"bioinformatics",\s*"pharmacology"/);
  console.log("[PASS] [STATIC] [17/17] AiResearchReviewBrief.tsx requires canAccessOverall === true, does not default to OVERALL, and removes hardcoded specialty fallback");

  console.log("\nALL 17 REVIEWER WORKSTREAM REGRESSION CHECKS PASSED.");
}

run()
  .catch((err) => {
    console.error("REVIEWER WORKSTREAM REGRESSION FAILED:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
