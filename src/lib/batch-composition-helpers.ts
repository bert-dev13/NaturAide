/**
 * Pure helpers for Batch Preparation & Analysis composition calculations and
 * range validation.
 *
 * Separates:
 *   1. Formulation Development recommended concentration RANGES (min–max + unit)
 *   2. Batch Analysis researcher-entered EXACT values (actual concentration or quantity)
 *   3. Batch mass/percentage calculations derived strictly from researcher inputs
 */

export type IngredientRangeStatus =
  | "WITHIN_RANGE"
  | "BELOW_MIN"
  | "ABOVE_MAX"
  | "UNSPECIFIED_RANGE"
  | "QS_AUTO"
  | "MISSING";

export interface BatchIngredientSpec {
  id: string | number;
  name: string;
  role: string;
  type: string;
  isVehicle: boolean;
  isPhAdjuster: boolean;
  recommendedMin: number | null;
  recommendedMax: number | null;
  unit: string;
  sourceReference?: string | null;
  /** Exact concentration or quantity entered by the researcher for this batch. */
  actualValue: number | null;
}

export interface ComputedBatchIngredient extends BatchIngredientSpec {
  /** Resolved percentage (% w/w or % v/v) used in mass-balance calculations. */
  effectivePercentage: number;
  /** Resolved mass/amount in grams for this batch. */
  calculatedMassGrams: number;
  rangeStatus: IngredientRangeStatus;
  validationMessage: string | null;
}

export interface ComputedBatchSummary {
  ingredients: ComputedBatchIngredient[];
  totalPercentage: number;
  totalMassGrams: number;
  activePercentage: number;
  activeMassGrams: number;
  excipientMassGrams: number;
  enteredCount: number;
  requiredCount: number;
  outOfRangeCount: number;
  missingCount: number;
  isMassBalanced: boolean;
}

export function isPercentUnit(unit: string | null | undefined): boolean {
  const u = (unit || "% w/w").trim().toLowerCase();
  return u.includes("%") || u === "pct" || u === "percent";
}

export function formatRecommendedRange(
  min: number | null | undefined,
  max: number | null | undefined,
  unit: string | null | undefined,
  isVehicle?: boolean,
  isPhAdjuster?: boolean
): string {
  if (isVehicle) return "q.s. to 100% w/w";
  if (isPhAdjuster && (min == null || max == null)) return "q.s. to target pH";
  const u = (unit || "% w/w").trim();
  if (min != null && max != null && Number.isFinite(min) && Number.isFinite(max)) {
    return `${min}–${max} ${u}`;
  }
  if (min != null && Number.isFinite(min)) return `≥ ${min} ${u}`;
  if (max != null && Number.isFinite(max)) return `≤ ${max} ${u}`;
  return "No range specified";
}

export function evaluateIngredientRange(
  actualValue: number | null,
  min: number | null,
  max: number | null,
  unit: string,
  isVehicle: boolean,
  isPhAdjuster: boolean
): { status: IngredientRangeStatus; message: string | null } {
  if (isVehicle && actualValue === null) {
    return { status: "QS_AUTO", message: null };
  }
  if (actualValue === null || !Number.isFinite(actualValue)) {
    if (isPhAdjuster) {
      return { status: "UNSPECIFIED_RANGE", message: null };
    }
    return {
      status: "MISSING",
      message: "Enter the actual concentration or quantity used in this batch.",
    };
  }
  if (actualValue < 0) {
    return {
      status: "BELOW_MIN",
      message: "Value cannot be negative.",
    };
  }

  const u = (unit || "% w/w").trim();
  if (min !== null && Number.isFinite(min) && actualValue < min) {
    return {
      status: "BELOW_MIN",
      message: `Entered ${actualValue} ${u} is below the recommended minimum of ${min} ${u}.`,
    };
  }
  if (max !== null && Number.isFinite(max) && actualValue > max) {
    return {
      status: "ABOVE_MAX",
      message: `Entered ${actualValue} ${u} exceeds the recommended maximum of ${max} ${u}.`,
    };
  }
  if (min !== null || max !== null) {
    return { status: "WITHIN_RANGE", message: null };
  }
  return { status: "UNSPECIFIED_RANGE", message: null };
}

function toNullableNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number.parseFloat(String(raw).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * Builds initial BatchIngredientSpec rows from either:
 *   - A historical batch's saved snapshot (immutable when Step 5 changes), OR
 *   - The current Step 5 formulation components (carrying over min/max ranges
 *     and leaving actualValue empty unless a legacy exact value existed).
 */
export function buildInitialBatchIngredients(
  formulationComponents: any[],
  savedBatchSnapshot?: any[] | null
): BatchIngredientSpec[] {
  if (Array.isArray(savedBatchSnapshot) && savedBatchSnapshot.length > 0) {
    return savedBatchSnapshot.map((item, idx) => ({
      id: item.id ?? `snap-${idx + 1}`,
      name: String(item.name || item.ingredientName || item.componentName || `Ingredient ${idx + 1}`),
      role: String(item.role || item.roleOrFunction || item.roleInFormulation || "Compounding Excipient"),
      type: String(item.type || item.componentType || "EXCIPIENT"),
      isVehicle: Boolean(item.isVehicle || item.type === "VEHICLE" || item.componentType === "VEHICLE"),
      isPhAdjuster: Boolean(item.isPhAdjuster),
      recommendedMin: toNullableNumber(item.recommendedMin ?? item.minConcentration),
      recommendedMax: toNullableNumber(item.recommendedMax ?? item.maxConcentration),
      unit: String(item.unit || item.concentrationUnit || "% w/w"),
      sourceReference: item.sourceReference ?? null,
      actualValue: toNullableNumber(
        item.actualValue ?? item.actualPercentage ?? item.targetPercentage
      ),
    }));
  }

  if (!Array.isArray(formulationComponents) || formulationComponents.length === 0) {
    return [];
  }

  return formulationComponents.map((c, idx) => {
    const name = String(c.componentName || c.ingredientName || c.name || `Ingredient ${idx + 1}`);
    const role = String(c.roleOrFunction || c.roleInFormulation || c.role || "Compounding Excipient");
    const type = String(c.componentType || c.type || "EXCIPIENT");
    const isVehicle = Boolean(
      c.isVehicle ||
        type === "VEHICLE" ||
        role.toLowerCase().includes("vehicle") ||
        role.toLowerCase().includes("q.s") ||
        name.toLowerCase().includes("purified water")
    );
    const isPhAdjuster = Boolean(c.isPhAdjuster || role.toLowerCase().includes("ph"));
    const unit = String(c.concentrationUnit || c.unit || (isVehicle ? "% w/w" : "% w/w"));
    const recommendedMin = toNullableNumber(c.minConcentration);
    const recommendedMax = toNullableNumber(c.maxConcentration);

    // Do NOT auto-populate researcher actualValue from AI recommendations.
    // Only carry over a positive legacy concentrationValue if no range was defined.
    const legacyConc = toNullableNumber(c.concentrationValue);
    const actualValue =
      recommendedMin === null && recommendedMax === null && !isVehicle && legacyConc !== null && legacyConc > 0
        ? legacyConc
        : null;

    return {
      id: c.id ?? idx + 1,
      name,
      role,
      type,
      isVehicle,
      isPhAdjuster,
      recommendedMin,
      recommendedMax,
      unit: unit === "q.s." ? "% w/w" : unit,
      sourceReference: c.sourceReference ?? null,
      actualValue,
    };
  });
}

function convertActualToMassAndPct(
  actualValue: number,
  unit: string,
  batchSizeGrams: number
): { pct: number; massGrams: number } {
  const safeBatch = Math.max(0.0001, batchSizeGrams);
  const u = (unit || "% w/w").trim().toLowerCase();
  if (isPercentUnit(u)) {
    return {
      pct: actualValue,
      massGrams: (safeBatch * actualValue) / 100,
    };
  }
  if (u === "mg") {
    const grams = actualValue / 1000;
    return {
      pct: (grams / safeBatch) * 100,
      massGrams: grams,
    };
  }
  // Direct mass/volume in g or mL (assuming ~1 g/mL for aqueous batch weight)
  return {
    pct: (actualValue / safeBatch) * 100,
    massGrams: actualValue,
  };
}

/**
 * Computes exact batch composition strictly from researcher-entered values.
 * If a continuous vehicle row has actualValue === null, it balances to 100%
 * (q.s.) based on the sum of researcher-entered ingredients.
 */
export function computeBatchComposition(
  specs: BatchIngredientSpec[],
  batchSizeGrams: number
): ComputedBatchSummary {
  const safeBatch = Math.max(1, Number(batchSizeGrams) || 500);

  // First pass: sum all non-auto-vehicle researcher-entered percentages
  let enteredNonVehiclePct = 0;
  for (const item of specs) {
    if (item.isVehicle && item.actualValue === null) continue;
    if (item.actualValue !== null && Number.isFinite(item.actualValue) && item.actualValue >= 0) {
      const { pct } = convertActualToMassAndPct(item.actualValue, item.unit, safeBatch);
      enteredNonVehiclePct += pct;
    }
  }

  let activePercentage = 0;
  let activeMassGrams = 0;
  let totalPercentage = 0;
  let totalMassGrams = 0;
  let enteredCount = 0;
  let requiredCount = 0;
  let outOfRangeCount = 0;
  let missingCount = 0;

  const computed: ComputedBatchIngredient[] = specs.map((item) => {
    const { status, message } = evaluateIngredientRange(
      item.actualValue,
      item.recommendedMin,
      item.recommendedMax,
      item.unit,
      item.isVehicle,
      item.isPhAdjuster
    );

    if (!item.isVehicle && !item.isPhAdjuster) {
      requiredCount += 1;
      if (item.actualValue !== null && Number.isFinite(item.actualValue)) {
        enteredCount += 1;
      }
    } else if (item.actualValue !== null && Number.isFinite(item.actualValue)) {
      enteredCount += 1;
    }

    if (status === "BELOW_MIN" || status === "ABOVE_MAX") {
      outOfRangeCount += 1;
    } else if (status === "MISSING") {
      missingCount += 1;
    }

    let effectivePercentage = 0;
    let calculatedMassGrams = 0;

    if (item.isVehicle && item.actualValue === null) {
      effectivePercentage = enteredNonVehiclePct > 0 ? Math.max(0, 100 - enteredNonVehiclePct) : 0;
      calculatedMassGrams = (safeBatch * effectivePercentage) / 100;
    } else if (item.actualValue !== null && Number.isFinite(item.actualValue) && item.actualValue >= 0) {
      const converted = convertActualToMassAndPct(item.actualValue, item.unit, safeBatch);
      effectivePercentage = converted.pct;
      calculatedMassGrams = converted.massGrams;
    }

    totalPercentage += effectivePercentage;
    totalMassGrams += calculatedMassGrams;

    const isActive =
      item.type === "ACTIVE" ||
      item.type === "ACTIVE_EXTRACT" ||
      item.type === "ACTIVE_BOTANICAL" ||
      item.role.toLowerCase().includes("active") ||
      item.name.toLowerCase().includes("extract");
    if (isActive) {
      activePercentage += effectivePercentage;
      activeMassGrams += calculatedMassGrams;
    }

    return {
      ...item,
      effectivePercentage: Number(effectivePercentage.toFixed(4)),
      calculatedMassGrams: Number(calculatedMassGrams.toFixed(4)),
      rangeStatus: status,
      validationMessage: message,
    };
  });

  const excipientMassGrams = Math.max(0, totalMassGrams - activeMassGrams);
  const isMassBalanced = totalPercentage > 0 && Math.abs(totalPercentage - 100) < 0.05;

  return {
    ingredients: computed,
    totalPercentage: Number(totalPercentage.toFixed(2)),
    totalMassGrams: Number(totalMassGrams.toFixed(2)),
    activePercentage: Number(activePercentage.toFixed(2)),
    activeMassGrams: Number(activeMassGrams.toFixed(2)),
    excipientMassGrams: Number(excipientMassGrams.toFixed(2)),
    enteredCount,
    requiredCount,
    outOfRangeCount,
    missingCount,
    isMassBalanced,
  };
}
