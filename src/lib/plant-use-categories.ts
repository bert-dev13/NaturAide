export type PlantUseCategoryId =
  | "all"
  | "cough"
  | "skin"
  | "digestion"
  | "kidney"
  | "blood-sugar"
  | "pain"
  | "joint";

export interface PlantUseCategoryRule {
  id: Exclude<PlantUseCategoryId, "all">;
  label: string;
  /** Verified botanical/therapeutic terms matched against database fields */
  keywords: string[];
}

export const PLANT_USE_CATEGORY_RULES: PlantUseCategoryRule[] = [
  {
    id: "cough",
    label: "Cough & Respiratory",
    keywords: [
      "cough",
      "respiratory",
      "bronchodilator",
      "bronchospasm",
      "asthma",
      "pharyngitis",
      "cold",
      "colds",
      "influenza",
      "throat",
      "congestion",
    ],
  },
  {
    id: "skin",
    label: "Skin Concerns",
    keywords: [
      "skin",
      "antifungal",
      "fungal",
      "ringworm",
      "tinea",
      "eczema",
      "scabies",
      "mycoses",
      "wound",
      "wounds",
      "sores",
      "dermat",
      "antiseptic",
    ],
  },
  {
    id: "digestion",
    label: "Digestive Health",
    keywords: [
      "digestive",
      "digestion",
      "indigestion",
      "gastrointestinal",
      "stomach",
      "abdominal",
      "colic",
      "diarrhea",
      "antidiarrheal",
      "carminative",
      "intestinal",
      "nausea",
      "antispasmodic",
    ],
  },
  {
    id: "kidney",
    label: "Urinary & Kidney",
    keywords: [
      "kidney",
      "renal",
      "urinary",
      "diuretic",
      "diuresis",
      "urolithiasis",
      "calculi",
      "stone",
      "stones",
      "edema",
    ],
  },
  {
    id: "blood-sugar",
    label: "Blood Sugar",
    keywords: [
      "blood sugar",
      "glycemic",
      "hypoglycemic",
      "glucose",
      "diabetes",
      "insulin",
    ],
  },
  {
    id: "pain",
    label: "Pain & Comfort",
    keywords: [
      "pain",
      "analgesic",
      "headache",
      "toothache",
      "dysmenorrhea",
      "ache",
      "cramps",
    ],
  },
  {
    id: "joint",
    label: "Joint & Uric Acid",
    keywords: [
      "joint",
      "uric acid",
      "hyperuricemia",
      "gout",
      "gouty",
      "arthrit",
      "anti-arthritic",
      "musculoskeletal",
      "rheumat",
    ],
  },
];

export interface PlantTextFields {
  commonName?: string | null;
  scientificName?: string | null;
  local_names?: string | null;
  category?: string | null;
  simpleUse?: string | null;
  documented_uses?: string | null;
  traditionalUses?: string | null;
}

function buildTherapeuticCorpus(plant: PlantTextFields): string {
  return [
    plant.category,
    plant.simpleUse,
    plant.documented_uses,
    plant.traditionalUses,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function getPlantUseCategories(plant: PlantTextFields): Array<Exclude<PlantUseCategoryId, "all">> {
  const corpus = buildTherapeuticCorpus(plant);
  if (!corpus) return [];

  return PLANT_USE_CATEGORY_RULES.filter((rule) =>
    rule.keywords.some((kw) => corpus.includes(kw))
  ).map((rule) => rule.id);
}

export function plantMatchesUseCategory(
  plant: PlantTextFields,
  categoryId: string
): boolean {
  const normalized = (categoryId || "all").toLowerCase().trim();
  if (!normalized || normalized === "all") return true;

  const rule = PLANT_USE_CATEGORY_RULES.find((r) => r.id === normalized);
  const corpus = buildTherapeuticCorpus(plant);

  if (rule) {
    return rule.keywords.some((kw) => corpus.includes(kw));
  }

  // Fallback for custom concern strings
  return corpus.includes(normalized);
}

export function plantMatchesSearchQuery(
  plant: PlantTextFields,
  query: string
): boolean {
  const q = (query || "").toLowerCase().trim();
  if (!q) return true;

  const directCorpus = [
    plant.commonName,
    plant.scientificName,
    plant.local_names,
    plant.category,
    plant.simpleUse,
    plant.documented_uses,
    plant.traditionalUses,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (directCorpus.includes(q)) return true;

  // Also match if the search term corresponds to a therapeutic-use category that this plant belongs to
  const matchedCategories = getPlantUseCategories(plant);
  for (const catId of matchedCategories) {
    const rule = PLANT_USE_CATEGORY_RULES.find((r) => r.id === catId);
    if (!rule) continue;
    if (
      rule.label.toLowerCase().includes(q) ||
      rule.keywords.some((kw) => kw.includes(q) || q.includes(kw))
    ) {
      return true;
    }
  }

  return false;
}

export function resolveCategoryIdFromConcern(concern?: string | null): PlantUseCategoryId {
  if (!concern) return "all";
  const lower = concern.toLowerCase().trim();
  if (!lower || lower === "all" || lower === "all plants") return "all";

  for (const rule of PLANT_USE_CATEGORY_RULES) {
    if (
      rule.id === lower ||
      rule.label.toLowerCase().includes(lower) ||
      rule.keywords.some((kw) => lower.includes(kw))
    ) {
      return rule.id;
    }
  }
  return "all";
}

/**
 * Builds a parameterized SQL WHERE fragment for /api/community/plants?concern=...
 * matching against p.category, p.simpleUse, and optional plant_guides fields.
 */
export function buildConcernSqlClause(concern: string): {
  clause: string;
  params: string[];
} | null {
  const lower = concern.toLowerCase().trim();
  if (!lower || lower === "all" || lower === "all plants" || lower === "general botanical interest") {
    return null;
  }

  const matchedRule = PLANT_USE_CATEGORY_RULES.find(
    (r) =>
      r.id === lower ||
      r.label.toLowerCase().includes(lower) ||
      r.keywords.some((kw) => lower.includes(kw))
  );

  if (matchedRule) {
    const conditions: string[] = [];
    const params: string[] = [];
    for (const kw of matchedRule.keywords) {
      conditions.push("(p.category LIKE ? OR p.simpleUse LIKE ?)");
      const pattern = `%${kw}%`;
      params.push(pattern, pattern);
    }
    return {
      clause: `(${conditions.join(" OR ")})`,
      params,
    };
  }

  return {
    clause: "(p.category LIKE ? OR p.simpleUse LIKE ?)",
    params: [`%${concern}%`, `%${concern}%`],
  };
}
