import assert from "node:assert/strict";
import { sanitizeAssistantOutput } from "../src/lib/ai/together-provider";
import { buildResearcherAssistantPrompt } from "../src/lib/researcher-assistant-grounding";
import { sanitizeHref } from "../src/components/shared/ScientificMarkdown";

function runTests() {
  // 1. Strip hidden <think> / <reasoning> blocks and internal planning narration
  const leaked = `<think>Let me think about the science and calculate the ratio.</think>

Let me structure a comprehensive explanation of the docking results.

## Direct Answer
AutoDock Vina predicted a binding score of -9.73 kcal/mol for Chrysophanol against 5KIR [PREDICTED].`;

  const cleaned = sanitizeAssistantOutput(leaked);
  assert.ok(!cleaned.includes("<think>"), "Must strip <think> blocks");
  assert.ok(!cleaned.includes("Let me think"), "Must strip internal planning narration");
  assert.ok(!cleaned.includes("Let me structure"), "Must strip drafting narration");
  assert.ok(cleaned.startsWith("## Direct Answer"), "Must preserve polished final answer");

  // 2. Preserve legitimate scientific explanations and calculations
  const legitimate = `## Scientific Interpretation
The predicted binding energy difference between COX-2 (-9.73 kcal/mol) and COX-1 (-7.90 kcal/mol) is ΔΔG = -1.83 kcal/mol [PREDICTED]. Because AutoDock Vina has an approximate scoring uncertainty of 1–2 kcal/mol, this difference does not establish experimental selectivity.`;
  assert.equal(sanitizeAssistantOutput(legitimate), legitimate);

  // 3. Reject pure unclosed internal monologue
  const pureThought = "Let me calculate the Boltzmann factor for this docking score.";
  assert.equal(sanitizeAssistantOutput(pureThought), "");

  // 4. Safe URL handling (prevent XSS / javascript: injection)
  assert.equal(sanitizeHref("https://pubmed.ncbi.nlm.nih.gov/12345678/"), "https://pubmed.ncbi.nlm.nih.gov/12345678/");
  assert.equal(sanitizeHref("mailto:research@naturaide.com"), "mailto:research@naturaide.com");
  assert.equal(sanitizeHref("javascript:alert(1)"), null);
  assert.equal(sanitizeHref("data:text/html,<script>alert(1)</script>"), null);

  // 5. System prompt enforces docking scientific reliability and 6-section structure
  const prompt = buildResearcherAssistantPrompt({
    id: 1,
    title: "Akapulko Topical Hydrogel",
    status: "IN_PROGRESS",
    currentStage: "docking",
    plantName: "Akapulko",
    plantScientificName: "Senna alata (L.) Roxb.",
    compounds: [{ name: "Chrysophanol", formula: "C15H10O4", mw: 254.24 }],
    dockingRuns: [
      {
        ligand: "Chrysophanol",
        target: "Cyclooxygenase-2",
        pdbId: "5KIR",
        affinity: "-9.73",
        engineStatus: "COMPLETED",
      },
    ],
    literature: [],
  });

  assert.ok(prompt.includes("NEVER convert docking score differences"), "Must forbid fold-selectivity conversion");
  assert.ok(prompt.includes("## Direct Answer"), "Must include structured response guidance");
  assert.ok(prompt.includes("## Limitations"), "Must include Limitations section");
  assert.ok(prompt.includes("NEVER output internal planning narration"), "Must forbid planning traces");

  console.log("ALL RESEARCH AI QUALITY & RELIABILITY TESTS PASSED!");
}

runTests();
