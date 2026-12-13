import {
  EXPERT_REVIEW_AREAS,
  normalizeReviewAreaKey,
  normalizeReviewAreaKeyOrNull,
  type ExpertReviewAreaKey,
} from "@/lib/expert-review-areas";

export const REVIEW_SECTION_TOTAL_STEPS: Record<"section1" | "section2" | "section3", number> = {
  section1: 6,
  section2: 7,
  section3: 3,
};

export const REVIEW_SECTION_TO_AREA: Record<"section1" | "section2" | "section3", ExpertReviewAreaKey> = {
  section1: "formulation",
  section2: "bioinformatics",
  section3: "pharmacology",
};

const VALID_SPECIALTY_KEYS = new Set<string>(EXPERT_REVIEW_AREAS.map((a) => a.key));
const VALID_SPECIALTY_INPUTS = new Set<string>(
  EXPERT_REVIEW_AREAS.flatMap((a) => [
    a.key.toLowerCase(),
    a.label.toLowerCase(),
    ...a.aliases.map((al) => al.toLowerCase()),
  ])
);

/**
 * Parses a strict positive safe integer from a number or digit-only string.
 * Rejects decimals, trailing garbage ("1abc"), zero, negatives, NaN, Infinity,
 * unsafe integers, booleans, objects, and arrays.
 */
export function parsePositiveSafeInt(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const REQUIRED_REVIEW_AREA_KEYS: readonly ExpertReviewAreaKey[] = EXPERT_REVIEW_AREAS.map(
  (a) => a.key
);

/**
 * Determines whether a reviewer has authorization for full-dossier OVERALL
 * synthesis on a submission.
 *
 * Determined EXCLUSIVELY from `review_area_coverage` records matching both
 * the authenticated `reviewerId` and the exact `submissionId`:
 * - Fails closed (`false`) if the `review_area_coverage` lookup failed or the
 *   table is missing (`coverageLookupSucceeded === false`).
 * - Never grants access based on an `"OVERALL"` string or `review_assignments`.
 * - Normalizes aliases via `normalizeReviewAreaKeyOrNull` and ignores unknown
 *   or unsupported values.
 * - Returns `true` ONLY when all three required specialties (`formulation`,
 *   `bioinformatics`, and `pharmacology`) are present.
 */
export function hasOverallSynthesisPermission(
  coverageAreaKeys: readonly unknown[],
  options: { coverageLookupSucceeded?: boolean } = {}
): boolean {
  if (options.coverageLookupSucceeded === false) {
    return false;
  }

  const normalizedSet = new Set<ExpertReviewAreaKey>();
  for (const raw of coverageAreaKeys) {
    if (typeof raw !== "string") continue;
    const normalized = normalizeReviewAreaKeyOrNull(raw);
    if (normalized) {
      normalizedSet.add(normalized);
    }
  }

  return REQUIRED_REVIEW_AREA_KEYS.every((reqKey) => normalizedSet.has(reqKey));
}

/**
 * Validates and authorizes a requested specialty key against the supported
 * review areas and the authenticated reviewer's assigned specialties.
 *
 * Fails closed for `OVERALL` unless `options.allowOverall === true` is explicitly
 * passed after verifying full-dossier permission.
 */
export function resolveAuthorizedSpecialty(
  rawSpecialty: unknown,
  defaultSpecialty: string,
  authorizedSpecialties: string[],
  options: { allowOverall?: boolean } = {}
): { ok: true; specialtyKey: string } | { ok: false; status: 400 | 403; error: string } {
  const allowOverall = options.allowOverall === true;

  if (rawSpecialty !== undefined && rawSpecialty !== null && rawSpecialty !== "") {
    if (typeof rawSpecialty !== "string") {
      return { ok: false, status: 400, error: "Invalid specialty parameter." };
    }
    const trimmed = rawSpecialty.trim();
    if (trimmed.toUpperCase() === "OVERALL") {
      if (!allowOverall) {
        return {
          ok: false,
          status: 403,
          error: "Access denied. Overall dossier synthesis requires full-dossier review authorization.",
        };
      }
      return { ok: true, specialtyKey: "OVERALL" };
    }

    const lowered = trimmed.toLowerCase();
    const normalized = normalizeReviewAreaKey(trimmed);
    const isRecognized =
      VALID_SPECIALTY_INPUTS.has(lowered) ||
      VALID_SPECIALTY_KEYS.has(lowered.replace(/-/g, "_")) ||
      lowered.includes("formulation") ||
      lowered.includes("bioinformatics") ||
      lowered.includes("in-silico") ||
      lowered.includes("in_silico") ||
      lowered.includes("docking") ||
      lowered.includes("pharmacology") ||
      lowered.includes("clinical") ||
      lowered.includes("toxicology") ||
      lowered.includes("botanical") ||
      lowered.includes("phytochem");

    if (!isRecognized || !VALID_SPECIALTY_KEYS.has(normalized)) {
      return { ok: false, status: 400, error: "Unsupported specialty key." };
    }

    const authSet = new Set(authorizedSpecialties.map((s) => normalizeReviewAreaKey(s)));
    if (!authSet.has(normalized)) {
      return {
        ok: false,
        status: 403,
        error: "Access denied. You are not assigned to the requested review specialty.",
      };
    }

    return { ok: true, specialtyKey: normalized };
  }

  if (typeof defaultSpecialty === "string" && defaultSpecialty.trim().toUpperCase() === "OVERALL") {
    if (!allowOverall) {
      return {
        ok: false,
        status: 403,
        error: "Access denied. Overall dossier synthesis requires full-dossier review authorization.",
      };
    }
    return { ok: true, specialtyKey: "OVERALL" };
  }

  const fallback = normalizeReviewAreaKey(defaultSpecialty);
  const authSet = new Set(authorizedSpecialties.map((s) => normalizeReviewAreaKey(s)));
  if (!authSet.has(fallback)) {
    return {
      ok: false,
      status: 403,
      error: "Access denied. You are not assigned to this review specialty.",
    };
  }
  return { ok: true, specialtyKey: fallback };
}

export type StepToggleValidation =
  | {
      ok: true;
      sectionKey: "section1" | "section2" | "section3";
      areaKey: ExpertReviewAreaKey;
      stepNumber: number;
      isApproved: boolean;
      submissionId: number | null;
    }
  | { ok: false; error: string };

export function validateStepTogglePayload(body: unknown): StepToggleValidation {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid request payload." };
  }

  const { sectionKey, stepNumber, isApproved, submissionId } = body;
  if (sectionKey !== "section1" && sectionKey !== "section2" && sectionKey !== "section3") {
    return { ok: false, error: "Invalid sectionKey." };
  }

  const parsedStep = parsePositiveSafeInt(stepNumber);
  const maxStep = REVIEW_SECTION_TOTAL_STEPS[sectionKey];
  if (parsedStep === null || parsedStep > maxStep) {
    return {
      ok: false,
      error: `Invalid stepNumber. Must be an integer between 1 and ${maxStep}.`,
    };
  }

  if (isApproved !== undefined && typeof isApproved !== "boolean") {
    return { ok: false, error: "isApproved must be a boolean." };
  }

  let parsedSubmissionId: number | null = null;
  if (submissionId !== undefined && submissionId !== null && submissionId !== "") {
    parsedSubmissionId = parsePositiveSafeInt(submissionId);
    if (parsedSubmissionId === null) {
      return { ok: false, error: "Invalid submissionId." };
    }
  }

  return {
    ok: true,
    sectionKey,
    areaKey: REVIEW_SECTION_TO_AREA[sectionKey],
    stepNumber: parsedStep,
    isApproved: isApproved ?? true,
    submissionId: parsedSubmissionId,
  };
}

export type ChecklistToggleValidation =
  | {
      ok: true;
      itemKey: string;
      checked: boolean;
      specialty: string | undefined;
    }
  | { ok: false; error: string };

export function validateChecklistTogglePayload(body: unknown): ChecklistToggleValidation {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid request payload." };
  }

  const { itemKey, checked, specialty } = body;
  if (typeof itemKey !== "string") {
    return { ok: false, error: "itemKey must be a non-empty string." };
  }
  const cleanKey = itemKey.trim();
  if (!cleanKey || cleanKey.length > 128) {
    return { ok: false, error: "itemKey must be between 1 and 128 characters." };
  }

  if (typeof checked !== "boolean") {
    return { ok: false, error: "checked must be a boolean." };
  }

  if (specialty !== undefined && specialty !== null && typeof specialty !== "string") {
    return { ok: false, error: "specialty must be a string." };
  }

  return {
    ok: true,
    itemKey: cleanKey,
    checked,
    specialty: typeof specialty === "string" ? specialty.trim() || undefined : undefined,
  };
}

export type AiRefineValidation =
  | {
      ok: true;
      rawComment: string;
      rawRecommendation: string;
      sectionName: string;
      areaKey: string;
      mode: "polish" | "structure" | "monograph" | "clarity";
    }
  | { ok: false; error: string };

const ALLOWED_REFINE_MODES = new Set(["polish", "structure", "monograph", "clarity"]);

export function validateAiRefinePayload(body: unknown): AiRefineValidation {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid request payload." };
  }

  const {
    rawComment,
    rawRecommendation = "",
    sectionName = "Section 1 · Formulation R&D",
    areaKey = "formulation",
    mode = "polish",
  } = body;

  if (typeof rawComment !== "string" || !rawComment.trim()) {
    return { ok: false, error: "Reviewer comment or observation is required for AI assistance." };
  }
  if (rawComment.length > 10000) {
    return { ok: false, error: "Reviewer comment exceeds maximum allowed length." };
  }

  if (rawRecommendation !== undefined && rawRecommendation !== null && typeof rawRecommendation !== "string") {
    return { ok: false, error: "rawRecommendation must be a string." };
  }
  if (typeof sectionName !== "string" || sectionName.length > 200) {
    return { ok: false, error: "Invalid sectionName." };
  }
  if (typeof areaKey !== "string" || areaKey.length > 100) {
    return { ok: false, error: "Invalid areaKey." };
  }
  const cleanMode = typeof mode === "string" && ALLOWED_REFINE_MODES.has(mode) ? mode : "polish";

  return {
    ok: true,
    rawComment: rawComment.trim(),
    rawRecommendation: typeof rawRecommendation === "string" ? rawRecommendation.trim() : "",
    sectionName: sectionName.trim() || "Section 1 · Formulation R&D",
    areaKey: areaKey.trim() || "formulation",
    mode: cleanMode as "polish" | "structure" | "monograph" | "clarity",
  };
}
