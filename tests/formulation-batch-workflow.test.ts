import assert from "node:assert/strict";
import { buildDeterministicProposal } from "../src/lib/formulation-ai-service";
import {
  buildInitialBatchIngredients,
  computeBatchComposition,
  evaluateIngredientRange,
} from "../src/lib/batch-composition-helpers";

function runTests() {
  // 1. Formulation Development generates recommended concentration RANGES (never final exact values)
  const proposal = buildDeterministicProposal({
    projectId: 1,
    plantName: "Akapulko",
    plantScientificName: "Senna alata (L.) Roxb.",
    plantPart: "Leaves",
    dosageFormType: "Topical Hydrogel",
  });

  assert.ok(proposal.components.length >= 4, "Proposal should contain multiple ingredients");
  for (const ing of proposal.components) {
    assert.equal(
      ing.suggestedConcentration,
      null,
      `AI proposal must not assign a single final exact concentration for ${ing.ingredientName}`
    );
    assert.ok(ing.scientificRationale.length > 10, "Each ingredient must include rationale");
    assert.ok(ing.sourceReference.length > 3, "Each ingredient must include supporting reference");
  }

  const carbomer = proposal.components.find((c) => c.ingredientName.includes("Carbomer"));
  assert.ok(carbomer, "Carbomer 940 should be present for Topical Hydrogel");
  assert.equal(carbomer.minConcentration, 0.5);
  assert.equal(carbomer.maxConcentration, 1.5);
  assert.equal(carbomer.concentrationUnit, "% w/w");

  const botanical = proposal.components.find((c) => c.componentType === "ACTIVE_EXTRACT");
  assert.ok(botanical, "Active botanical extract should be present");
  assert.equal(botanical.minConcentration, null, "Must not fabricate range for unvalidated botanical active");
  assert.equal(botanical.maxConcentration, null);

  // 2 & 3. Create a batch from formulation and verify recommended ranges carry over without auto-assigning exact values
  const formulationComponents = proposal.components.map((c, idx) => ({
    id: idx + 1,
    ingredientName: c.ingredientName,
    componentType: c.componentType,
    roleOrFunction: c.functionalRole,
    minConcentration: c.minConcentration,
    maxConcentration: c.maxConcentration,
    concentrationUnit: c.concentrationUnit,
    isVehicle: c.isVehicle,
    isPhAdjuster: c.isPhAdjuster,
    sourceReference: c.sourceReference,
    concentrationValue: 0,
  }));

  const batchRows = buildInitialBatchIngredients(formulationComponents, null);
  assert.equal(batchRows.length, formulationComponents.length);
  const batchCarbomer = batchRows.find((r) => r.name.includes("Carbomer"));
  assert.ok(batchCarbomer);
  assert.equal(batchCarbomer.recommendedMin, 0.5);
  assert.equal(batchCarbomer.recommendedMax, 1.5);
  assert.equal(batchCarbomer.actualValue, null, "Researcher input must start empty");

  // 4 & 5. Enter exact in-range researcher values and verify acceptance + batch calculations
  const researcherEntered = batchRows.map((row) => {
    if (row.type === "ACTIVE_EXTRACT") return { ...row, actualValue: 5.0 };
    if (row.name.includes("Carbomer")) return { ...row, actualValue: 1.0 };
    if (row.name.includes("Glycerin")) return { ...row, actualValue: 5.0 };
    if (row.name.includes("Phenoxyethanol")) return { ...row, actualValue: 0.8 };
    if (row.isPhAdjuster) return { ...row, actualValue: 0.2 };
    return row; // Purified Water remains null (q.s. auto-balanced)
  });

  const computed = computeBatchComposition(researcherEntered, 500);
  assert.equal(computed.outOfRangeCount, 0, "All in-range values should pass range validation");
  assert.equal(computed.missingCount, 0, "All required values were entered");
  assert.equal(computed.isMassBalanced, true, "q.s. vehicle should balance batch to 100%");
  assert.equal(computed.totalMassGrams, 500);
  assert.equal(computed.activePercentage, 5);
  assert.equal(computed.activeMassGrams, 25);

  // 6. Verify out-of-range values produce clear warnings
  const tooHigh = evaluateIngredientRange(12, 5, 10, "% w/w", false, false);
  assert.equal(tooHigh.status, "ABOVE_MAX");
  assert.ok(tooHigh.message?.includes("exceeds the recommended maximum of 10 % w/w"));

  const tooLow = evaluateIngredientRange(0.2, 0.5, 1.5, "% w/w", false, false);
  assert.equal(tooLow.status, "BELOW_MIN");
  assert.ok(tooLow.message?.includes("below the recommended minimum of 0.5 % w/w"));

  const inRangeGrams = evaluateIngredientRange(150, 100, 200, "g", false, false);
  assert.equal(inRangeGrams.status, "WITHIN_RANGE");
  assert.equal(inRangeGrams.message, null);

  // 7 & 8. Historical batch retains its exact saved values even when Step 5 formulation ranges are revised
  const savedBatch1Snapshot = computed.ingredients;
  const revisedStep5Components = formulationComponents.map((c) =>
    c.ingredientName.includes("Carbomer")
      ? { ...c, minConcentration: 1.0, maxConcentration: 2.5 }
      : c
  );

  const restoredBatch1 = buildInitialBatchIngredients(revisedStep5Components, savedBatch1Snapshot);
  const restoredCarbomer = restoredBatch1.find((r) => r.name.includes("Carbomer"));
  assert.ok(restoredCarbomer);
  assert.equal(restoredCarbomer.actualValue, 1.0, "Historical batch exact value must remain unchanged");
  assert.equal(restoredCarbomer.recommendedMin, 0.5, "Historical batch original range snapshot must be preserved");
  assert.equal(restoredCarbomer.recommendedMax, 1.5);

  console.log("ALL 8 FORMULATION & BATCH WORKFLOW SCENARIOS PASSED!");
}

runTests();
