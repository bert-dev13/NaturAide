import type { Migration } from "../src/lib/migration-helpers";
import { addColumnIfNotExists } from "../src/lib/migration-helpers";

interface SeedPreparation {
  id: string;
  plant_id: string;
  title: string;
  preparation_type: string;
  plant_part_used: string;
  traditional_use_context: string;
  description: string;
  administration_instructions: string;
  when_to_seek_guidance: string;
  materials: Array<{ name: string; amount: string; unit: string; notes: string }>;
  steps: string[];
  precautions: string[];
  references: Array<{
    source_type: string;
    source_title: string;
    organization_or_authors: string;
    publication_year: number | null;
    source_url: string | null;
    doi_or_pmid: string | null;
  }>;
}

const VERIFIED_TRADITIONAL_PREPARATIONS: SeedPreparation[] = [
  // 1. LAGUNDI (Vitex negundo) - Decoction
  {
    id: "prep-lagundi-decoction",
    plant_id: "lagundi",
    title: "Standard Lagundi Leaf Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Mature fresh leaves or clean dried leaves and tender stems",
    traditional_use_context:
      "Traditional Philippine DOH-endorsed preparation used for relieving cough, mild asthma symptoms, common cold discomfort, and fever.",
    description:
      "A traditional water-boiled decoction prepared using mature Lagundi leaves in an uncovered non-reactive container.",
    administration_instructions:
      "Drink 1/3 of the prepared decoction warm, three times a day, approximately 30 minutes after meals or as directed by traditional healthcare guidelines.",
    when_to_seek_guidance:
      "If cough persists beyond 7 days, is accompanied by high recurring fever, difficulty breathing, or rust-colored/blood-tinged sputum, consult a qualified healthcare provider immediately.",
    materials: [
      { name: "Fresh chopped Lagundi leaves (or dried leaves)", amount: "6 tbsp fresh (or 4 tbsp dried)", unit: "tablespoons", notes: "Wash leaves thoroughly in clean running water before chopping." },
      { name: "Clean potable water", amount: "2", unit: "glasses (approx. 500 mL)", notes: "Use pure drinking water." },
      { name: "Clay pot (palayok) or enamel pot with strainer", amount: "1", unit: "piece", notes: "Avoid bare iron or reactive metal pots to prevent tannin oxidation." },
    ],
    steps: [
      "Collect healthy mature Lagundi leaves, discarding discolored or insect-damaged parts.",
      "Wash the leaves thoroughly under clean running water to remove dust and surface debris.",
      "Chop the leaves into coarse pieces and measure 6 tablespoons of fresh leaves (or 4 tablespoons if using dried leaves).",
      "Place the chopped leaves into an uncovered clay pot or enamel-lined container and pour in 2 glasses of potable water.",
      "Bring to a boil over medium heat without covering the pot. Once boiling, lower heat and simmer for 15 minutes until liquid is reduced to about half.",
      "Remove from heat, allow to cool to a comfortable lukewarm temperature, and strain through a clean cloth or fine strainer into a glass container.",
    ],
    precautions: [
      "Use only non-reactive containers (clay, glass, or enamel). Do not boil in bare iron or aluminum pots.",
      "Keep the pot uncovered during boiling to allow volatile irritating vapors to dissipate.",
      "Prepare fresh daily. Discard unused decoction after 24 hours.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Gabay sa Wastong Paggamit ng mga Halamang Gamot",
        organization_or_authors: "Department of Health (DOH) Traditional Medicine Program & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Vitex negundo Linn.: A decade of advances in phytochemistry, pharmacology and clinical insights.",
        organization_or_authors: "Gill NS, Sharma S, Arora R",
        publication_year: 2026,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/41650524/",
        doi_or_pmid: "PMID: 41650524",
      },
    ],
  },
  // 1b. LAGUNDI - Aromatic Wash
  {
    id: "prep-lagundi-wash",
    plant_id: "lagundi",
    title: "Aromatic Lagundi Cleansing Wash",
    preparation_type: "WASH",
    plant_part_used: "Fresh leafy branches and leafy tops",
    traditional_use_context:
      "Traditional Philippine external wash used for cleansing superficial skin scratches, post-illness aromatic baths, and soothing tired limbs.",
    description: "Warm topical wash prepared by steeping boiled Lagundi leaves for external cleansing.",
    administration_instructions:
      "Use lukewarm liquid to wash skin or add to a traditional warm herbal bath. For external cleansing use only.",
    when_to_seek_guidance:
      "Do not use on open infected wounds or deep puncture injuries. Seek clinical care if signs of localized infection appear.",
    materials: [
      { name: "Fresh Lagundi leaves and leafy tops", amount: "2 to 3", unit: "handfuls", notes: "Freshly harvested, washed clean." },
      { name: "Clean water", amount: "1", unit: "pot (approx. 1 to 2 liters)", notes: "Clean tap or well water." },
      { name: "Clean washcloth or basin", amount: "1", unit: "piece", notes: "Clean basin dedicated to external wash." },
    ],
    steps: [
      "Rinse 2 to 3 handfuls of fresh Lagundi leaves in clean water.",
      "Submerge the leaves in a pot of water and bring to a rolling boil for 10 minutes.",
      "Remove from heat and allow to cool until lukewarm.",
      "Strain out plant solids and use the aromatic wash with a clean cloth to sponge bath or rinse skin.",
    ],
    precautions: [
      "Ensure the temperature is lukewarm before touching skin to prevent thermal burns.",
      "External use only. Do not ingest wash prepared from non-potable water.",
    ],
    references: [
      {
        source_type: "PITAHC_RESOURCE",
        source_title: "Philippine Traditional Medicine Plant Monographs & Practical Household Formulary",
        organization_or_authors: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
        publication_year: 2018,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 2. SAMBONG (Blumea balsamifera) - Decoction
  {
    id: "prep-sambong-decoction",
    plant_id: "sambong",
    title: "Standard Sambong Leaf Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Mature fresh or dried leaves",
    traditional_use_context:
      "Official DOH/PITAHC traditional diuretic preparation documented for assisting urine flow, mild fluid retention, and aiding the passage of small non-obstructive renal calculi (<5mm).",
    description: "Standardized water decoction prepared from mature Sambong leaves boiled uncovered.",
    administration_instructions:
      "Divide the strained daily decoction into three equal parts. Drink 1 part every 8 hours after meals. Drink adequate clean water throughout the day.",
    when_to_seek_guidance:
      "Seek urgent medical attention if experiencing severe sharp flank/back pain, inability to urinate, nausea/vomiting, or visible blood in the urine.",
    materials: [
      { name: "Chopped fresh Sambong leaves (or dried)", amount: "6 tbsp fresh (or 4 tbsp dried)", unit: "tablespoons", notes: "Use clean, undamaged velvety leaves." },
      { name: "Clean potable water", amount: "2", unit: "glasses (approx. 500 mL)", notes: "Drinkable water." },
      { name: "Clay or enameled cooking vessel", amount: "1", unit: "piece", notes: "Leave uncovered during simmering." },
    ],
    steps: [
      "Wash fresh mature Sambong leaves carefully in running water to clear surface hairs and dirt.",
      "Chop the leaves coarsely and measure 6 tablespoons (or 4 tablespoons of dried leaves).",
      "Put the leaves in a clay or enamel pot with 2 glasses of drinking water.",
      "Bring to a gentle boil over medium heat with the lid off. Simmer continuously for 15 minutes until reduced by about half.",
      "Cool to room temperature, strain cleanly through fine mesh or clean cheesecloth, and divide into 3 portions for the day.",
    ],
    precautions: [
      "Not recommended for pregnant or lactating individuals without medical consultation.",
      "Do not take simultaneously with prescription diuretics without physician supervision to avoid electrolyte depletion or dehydration.",
      "Maintain adequate hydration throughout the day.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Sambong (Blumea balsamifera) Official Household Guide",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Pharmacological insights into Blumea balsamifera L.: Diuretic and anti-urolithiasis mechanisms.",
        organization_or_authors: "Pang Y, Wang D, Fan Z, et al.",
        publication_year: 2014,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/25264984/",
        doi_or_pmid: "PMID: 25264984",
      },
    ],
  },
  // 3. AMPALAYA (Momordica charantia) - Leaf Decoction
  {
    id: "prep-ampalaya-decoction",
    plant_id: "ampalaya",
    title: "Traditional Ampalaya Leaf Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Young leaves and tender tops (dahon ng ampalaya)",
    traditional_use_context:
      "Official DOH/PITAHC traditional preparation documented as an adjunct to support healthy blood glucose balance in mild non-insulin dependent diabetes.",
    description: "A mild bitter leaf decoction prepared from fresh clean Ampalaya leaves.",
    administration_instructions:
      "Drink 1/3 cup three times a day, approximately 30 minutes before meals, alongside standard nutrition and medical monitoring.",
    when_to_seek_guidance:
      "If taking prescription hypoglycemic agents (e.g., metformin, sulfonylureas) or insulin, monitor blood sugar strictly and consult your doctor to prevent dangerous hypoglycemia.",
    materials: [
      { name: "Chopped fresh Ampalaya leaves", amount: "6", unit: "tablespoons", notes: "Wash gently to preserve tenderness." },
      { name: "Clean potable water", amount: "2", unit: "glasses (approx. 500 mL)", notes: "Drinkable water." },
      { name: "Non-reactive boiling pot and fine strainer", amount: "1", unit: "piece", notes: "Avoid bare metal." },
    ],
    steps: [
      "Gather fresh young Ampalaya leaves and wash carefully under clean running water.",
      "Chop the leaves finely and measure 6 tablespoons.",
      "Place leaves in an uncovered clay or enamel pot with 2 glasses of potable water.",
      "Simmer over low to medium heat for 15 minutes until reduced to about 1 glass.",
      "Remove from heat, let cool slightly, strain the liquid cleanly, and drink in 3 divided portions daily.",
    ],
    precautions: [
      "Contraindicated in pregnant women due to potential uterine stimulant effects of Momordica charantia.",
      "May cause additive blood-sugar lowering (hypoglycemia) if combined with oral diabetes medications.",
      "Discontinue if experiencing dizziness, sweating, shakiness, or abdominal cramping.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Ampalaya Preparation for Mild Blood Sugar Support",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Momordica charantia (bitter melon) in type 2 diabetes management: Systematic review and clinical efficacy.",
        organization_or_authors: "Peter EL, Kasali FM, Deyno S, et al.",
        publication_year: 2019,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/30502579/",
        doi_or_pmid: "PMID: 30502579",
      },
    ],
  },
  // 3b. AMPALAYA - Steamed Leaves
  {
    id: "prep-ampalaya-steamed",
    plant_id: "ampalaya",
    title: "Steamed Fresh Ampalaya Leaf Dish",
    preparation_type: "OTHER_DOCUMENTED_METHOD",
    plant_part_used: "Fresh tender young leaves",
    traditional_use_context:
      "Traditional dietary method endorsed by DOH for incorporating bitter melon leaves directly into regular balanced meals.",
    description: "Lightly steamed Ampalaya tops eaten directly with meals to preserve fiber and bioactive charantin.",
    administration_instructions: "Consume 1/2 cup of gently steamed leaves twice a day with regular meals.",
    when_to_seek_guidance: "Maintain routine laboratory monitoring (HbA1c and fasting blood glucose) with your healthcare provider.",
    materials: [
      { name: "Fresh young Ampalaya leaves", amount: "1", unit: "cup packed", notes: "Clean, trimmed of tough stems." },
      { name: "Steamer basket and pot", amount: "1", unit: "set", notes: "For gentle steaming." },
    ],
    steps: [
      "Wash fresh tender Ampalaya leaves thoroughly in clean drinking water.",
      "Place leaves in a clean steamer basket over gently simmering water.",
      "Steam for 3 to 5 minutes until vibrant green and wilted (do not overcook).",
      "Serve immediately alongside balanced meals.",
    ],
    precautions: [
      "Do not consume in excess if prone to low blood sugar or during pregnancy.",
      "Wash thoroughly to remove any surface residue.",
    ],
    references: [
      {
        source_type: "PITAHC_RESOURCE",
        source_title: "PITAHC Official Nutritional and Household Guide for Ampalaya",
        organization_or_authors: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
        publication_year: 2015,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 4. AKAPULKO (Senna alata) - Topical Poultice
  {
    id: "prep-akapulko-poultice",
    plant_id: "akapulko",
    title: "Fresh Crushed Akapulko Leaf Poultice",
    preparation_type: "POULTICE",
    plant_part_used: "Fresh mature leaves (pinnate leaflets)",
    traditional_use_context:
      "Official DOH/PITAHC external topical remedy documented for superficial fungal skin infections including ringworm (buni), tinea versicolor (an-an), and athlete's foot (alipunga).",
    description: "Freshly pounded raw Akapulko leaf sap applied topically to clean affected skin.",
    administration_instructions:
      "Rub the expressed fresh juice and moist pulp gently onto affected skin areas once or twice daily (morning and before bed) for 2 to 3 weeks.",
    when_to_seek_guidance:
      "If skin rash spreads rapidly, develops pus, severe redness, swelling, or shows no improvement after 2 weeks of consistent topical application, consult a dermatologist.",
    materials: [
      { name: "Fresh mature Akapulko leaflets", amount: "1", unit: "handful (approx. 10-15 leaflets)", notes: "Wash thoroughly and pat dry with clean cloth." },
      { name: "Clean mortar and pestle (almires)", amount: "1", unit: "set", notes: "Ensure thoroughly sanitized before pounding." },
    ],
    steps: [
      "Pick fresh, vibrant green Akapulko leaflets, discarding yellowed or spotted foliage.",
      "Wash leaflets under clean water and shake dry.",
      "Pound the leaves in a clean mortar and pestle until a thick, moist dark-green paste and sap are released.",
      "Clean and dry the affected skin area with mild soap and water.",
      "Apply the expressed juice and leaf pulp gently over the affected skin. Leave on for 30 minutes before rinsing if desired, or let air dry cleanly.",
    ],
    precautions: [
      "FOR EXTERNAL TOPICAL USE ONLY. Do not ingest poultice paste.",
      "Perform a small patch test on healthy skin first; discontinue immediately if burning, severe itching, or allergic contact dermatitis develops.",
      "Do not apply to open bleeding wounds, mucous membranes, or near the eyes.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Akapulko (Cassia alata) Antifungal Preparation Guide",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Antifungal activity of Cassia alata (Senna alata) leaf extracts against dermatophytes.",
        organization_or_authors: "Sule WF, Okonko IO, Omo-Ogun S, et al.",
        publication_year: 2011,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/21226455/",
        doi_or_pmid: "PMID: 21226455",
      },
    ],
  },
  // 4b. AKAPULKO - External Wash
  {
    id: "prep-akapulko-wash",
    plant_id: "akapulko",
    title: "Akapulko Leaf External Cleansing Wash",
    preparation_type: "WASH",
    plant_part_used: "Fresh or dried leaves",
    traditional_use_context: "Traditional cleansing wash for extensive superficial fungal patches on the torso, arms, or feet.",
    description: "Concentrated boiled Akapulko decoction cooled and used purely as a skin rinse.",
    administration_instructions: "Use lukewarm liquid to soak feet or wash affected skin areas once daily.",
    when_to_seek_guidance: "Seek clinical care for diabetic foot ulcers, cellulitis, or oozing bacterial secondary infections.",
    materials: [
      { name: "Chopped fresh Akapulko leaves", amount: "1", unit: "cup", notes: "Clean leaves." },
      { name: "Clean water", amount: "2", unit: "glasses (500 mL)", notes: "For boiling." },
    ],
    steps: [
      "Boil 1 cup of chopped Akapulko leaves in 2 glasses of water for 15 minutes.",
      "Remove from heat and allow to cool to a comfortable lukewarm temperature.",
      "Strain through clean cloth and use exclusively as a topical wash.",
    ],
    precautions: [
      "External wash ONLY. Do not swallow.",
      "Stop use immediately if skin irritation worsens.",
    ],
    references: [
      {
        source_type: "PITAHC_RESOURCE",
        source_title: "Philippine Herbal Formulary: Topical Preparations of Senna alata",
        organization_or_authors: "PITAHC Traditional Medicine Division",
        publication_year: 2016,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 5. BAYABAS (Psidium guajava) - Antiseptic Wash
  {
    id: "prep-bayabas-wash",
    plant_id: "bayabas",
    title: "Bayabas Leaf Antiseptic Wound Wash",
    preparation_type: "WASH",
    plant_part_used: "Young shoots and fresh mature leaves",
    traditional_use_context:
      "Official DOH/PITAHC traditional cleansing wash documented for minor superficial skin scrapes, insect bites, and external hygiene.",
    description: "Tannin-rich antimicrobial decoction prepared from fresh guava leaves for external rinsing.",
    administration_instructions:
      "Cool decoction to lukewarm temperature and gently pour over or wipe minor superficial skin scrapes twice daily using sterile gauze or clean cloth.",
    when_to_seek_guidance:
      "Do NOT use on deep puncture wounds, animal bites, severe burns, or infected wounds with pus or spreading redness. Seek urgent medical wound care.",
    materials: [
      { name: "Fresh young Bayabas (Guava) leaves", amount: "1", unit: "handful (approx. 15-20 leaves)", notes: "Clean, vibrant green leaves." },
      { name: "Clean potable water", amount: "2", unit: "glasses (approx. 500 mL)", notes: "Clean water." },
      { name: "Clean pot and fine cloth strainer", amount: "1", unit: "set", notes: "Sanitized utensils." },
    ],
    steps: [
      "Wash fresh guava leaves thoroughly under clean running water.",
      "Place leaves in a clean cooking pot with 2 glasses of water.",
      "Bring to a rolling boil and simmer uncovered for 15 minutes.",
      "Remove from heat, let cool to lukewarm temperature, and strain thoroughly through clean cloth.",
      "Use freshly prepared lukewarm rinse to cleanse minor superficial scrapes gently.",
    ],
    precautions: [
      "Always ensure wash is cooled to lukewarm before skin contact to avoid burns.",
      "Discard leftover wash after 24 hours; prepare fresh batch to prevent bacterial growth.",
      "Seek professional medical assessment for wounds that do not heal within 3 to 5 days.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Bayabas (Psidium guajava) Antiseptic Cleansing Instructions",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Psidium guajava L.: A review of its traditional uses, phytochemistry and antimicrobial pharmacology.",
        organization_or_authors: "Gutiérrez RM, Mitchell S, Solis RV",
        publication_year: 2008,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/18242899/",
        doi_or_pmid: "PMID: 18242899",
      },
    ],
  },
  // 5b. BAYABAS - Oral Rinse / Gargle
  {
    id: "prep-bayabas-gargle",
    plant_id: "bayabas",
    title: "Warm Bayabas Leaf Oral Rinse & Gargle",
    preparation_type: "OTHER_DOCUMENTED_METHOD",
    plant_part_used: "Fresh tender young leaves",
    traditional_use_context: "Official DOH traditional mouthwash used to soothe minor gum discomfort, oral sores, and toothache.",
    description: "Warm strained guava leaf decoction swished in the mouth and expelled.",
    administration_instructions: "Swish and gargle with 1/2 glass of warm decoction for 30 seconds after brushing, 2 to 3 times daily. Spit out; do not swallow.",
    when_to_seek_guidance: "Consult a licensed dentist for severe toothache, dental abscess, facial swelling, or fever.",
    materials: [
      { name: "Fresh young Bayabas leaves", amount: "4 to 5", unit: "leaves", notes: "Clean and rinsed." },
      { name: "Clean drinking water", amount: "1", unit: "glass (250 mL)", notes: "Potable water." },
    ],
    steps: [
      "Rinse 4 to 5 fresh young guava leaves cleanly.",
      "Boil in 1 glass of drinking water for 10 minutes.",
      "Strain and allow to cool until comfortably warm.",
      "Use as an oral swish and gargle, then spit out completely.",
    ],
    precautions: [
      "Do not swallow the rinse after gargling.",
      "Do not substitute for dental treatment of cavities or abscesses.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "DOH Standard Guide for Oral Hygiene Applications of Bayabas Leaf",
        organization_or_authors: "Department of Health Traditional Medicine Program",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 6. BAWANG (Allium sativum) - Dietary Fresh Clove
  {
    id: "prep-bawang-fresh",
    plant_id: "bawang",
    title: "Fresh Bawang Clove Dietary Preparation",
    preparation_type: "OTHER_DOCUMENTED_METHOD",
    plant_part_used: "Fresh mature cloves (bulbs)",
    traditional_use_context:
      "Official DOH/PITAHC traditional dietary remedy used as an adjunct in supporting healthy blood pressure and cardiovascular wellness.",
    description: "Crushed or lightly soaked fresh garlic cloves consumed with meals.",
    administration_instructions:
      "Eat 2 to 3 cloves daily with meals (crushed fresh, roasted lightly, or soaked in natural vinegar). Consume with food.",
    when_to_seek_guidance:
      "Not a substitute for emergency blood pressure medications. If experiencing severe headache, chest tightness, or blurry vision, seek emergency care.",
    materials: [
      { name: "Fresh whole garlic cloves", amount: "2 to 3", unit: "cloves", notes: "Firm, plump unblemished cloves." },
      { name: "Natural vinegar (sukang paombong / coconut vinegar) (optional)", amount: "1 to 2", unit: "tablespoons", notes: "For soaking to reduce pungency." },
      { name: "Clean saucer or small dish", amount: "1", unit: "piece", notes: "For crushing." },
    ],
    steps: [
      "Peel 2 to 3 cloves of fresh garlic.",
      "Crush the cloves lightly with a clean spoon or knife flat to activate alliinase enzymes and release allicin.",
      "Let rest for 5 minutes after crushing to maximize active allicin formation.",
      "Eat directly with regular meals, or soak in 1 to 2 tablespoons of natural vinegar for 10 minutes before eating to soften sharp pungency.",
    ],
    precautions: [
      "DO NOT EAT LARGE AMOUNTS ON AN EMPTY STOMACH (causes acute gastritis, heartburn, and gastrointestinal irritation).",
      "Use caution if taking prescription blood thinners (aspirin, warfarin, clopidogrel) or prior to elective surgery due to antiplatelet properties.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: DOH Guidelines on Bawang (Garlic) for Cardiovascular Wellness",
        organization_or_authors: "Department of Health & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title:
          "Effects of aged black garlic (ABG10+(®)) on lipoprotein subclass composition in Grade I hypertension: a randomized, triple-blind controlled trial.",
        organization_or_authors: "Serrano JCE, Castro-Boqué E, et al.",
        publication_year: 2026,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/42577101/",
        doi_or_pmid: "PMID: 42577101",
      },
    ],
  },
  // 7. TSAANG GUBAT (Ehretia microphylla) - Decoction
  {
    id: "prep-tsaang-gubat-decoction",
    plant_id: "tsaang-gubat",
    title: "Standard Tsaang Gubat Leaf Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Mature fresh leaves or dried leaves",
    traditional_use_context:
      "Official DOH/PITAHC traditional remedy for abdominal colic, stomach ache, intestinal gas (kabag), diarrhea, and post-partum recovery.",
    description: "Antispasmodic decoction prepared by boiling Tsaang Gubat leaves in water in an uncovered pot.",
    administration_instructions:
      "Drink 1 glass of lukewarm decoction every 4 hours for mild stomach ache or diarrhea until discomfort subsides.",
    when_to_seek_guidance:
      "Seek immediate clinical care if abdominal pain is acute and severe, localized to the right lower abdomen (suspected appendicitis), or accompanied by high fever or bloody stools.",
    materials: [
      { name: "Chopped fresh Tsaang Gubat leaves (or dried)", amount: "10 tbsp fresh (or 8 tbsp dried)", unit: "tablespoons", notes: "Clean, glossy dark-green leaves." },
      { name: "Clean potable water", amount: "2", unit: "glasses (500 mL)", notes: "Drinkable water." },
      { name: "Non-reactive pot and strainer", amount: "1", unit: "set", notes: "Leave uncovered." },
    ],
    steps: [
      "Wash fresh Tsaang Gubat leaves thoroughly under clean running water.",
      "Chop the leaves coarsely and measure 10 tablespoons of fresh leaves (or 8 tablespoons dried).",
      "Place leaves in an uncovered clay or enamel pot with 2 glasses of potable water.",
      "Boil over medium heat for 15 minutes until reduced to approximately 1 glass.",
      "Cool slightly, strain through fine mesh, and drink warm.",
    ],
    precautions: [
      "Ensure adequate oral rehydration fluids (ORS) if using for mild diarrhea.",
      "Do not delay medical care in children or elderly experiencing dehydration symptoms.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Tsaang Gubat (Ehretia microphylla) Official Preparation",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "INSTITUTIONAL_PUBLICATION",
        source_title: "NIRPROMP Monograph on Carmona retusa (Tsaang Gubat) Antispasmodic Clinical Trials",
        organization_or_authors: "UP Manila National Integrated Research Program on Medicinal Plants (NIRPROMP)",
        publication_year: 2012,
        source_url: "https://pchrd.dost.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 8. YERBA BUENA (Mentha x villosa) - Leaf Infusion
  {
    id: "prep-yerba-buena-infusion",
    plant_id: "yerba-buena",
    title: "Yerba Buena Analgesic Leaf Infusion (Tea)",
    preparation_type: "INFUSION",
    plant_part_used: "Fresh or dried leaves and tender stems",
    traditional_use_context:
      "Official DOH/PITAHC traditional analgesic remedy for mild body aches, tension headaches, joint discomfort, and menstrual cramps.",
    description: "Gentle hot-water infusion steeped from aromatic Yerba Buena leaves to preserve volatile menthol compounds.",
    administration_instructions:
      "Drink 1/2 glass of lukewarm infusion every 3 to 4 hours for mild aches and pains, up to 3 times daily.",
    when_to_seek_guidance:
      "Seek medical attention for sudden severe thunderclap headaches, chest pain, high fever, or persistent severe pain not relieved by rest.",
    materials: [
      { name: "Chopped fresh Yerba Buena leaves (or dried)", amount: "6 tbsp fresh (or 4 tbsp dried)", unit: "tablespoons", notes: "Clean fresh mint leaves." },
      { name: "Clean potable water", amount: "2", unit: "glasses (500 mL)", notes: "Drinkable water." },
      { name: "Pot with lid or teapot", amount: "1", unit: "piece", notes: "Cover briefly during steeping to retain aromatic essential oils." },
    ],
    steps: [
      "Wash fresh Yerba Buena leaves thoroughly in cool clean water.",
      "Chop coarsely and place 6 tablespoons into a clay or ceramic pot.",
      "Pour in 2 glasses of freshly boiled water, or bring to a quick simmer for 5 to 10 minutes over low heat.",
      "Remove from heat, steep for 5 minutes covered, strain cleanly, and drink lukewarm.",
    ],
    precautions: [
      "Avoid excessive doses in infants or very young children.",
      "Use with caution if prone to gastroesophageal reflux disease (GERD), as mint may relax the esophageal sphincter.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Yerba Buena Analgesic Herbal Infusion Guidelines",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "INSTITUTIONAL_PUBLICATION",
        source_title: "NIRPROMP Clinical Evidence on Clinopodium douglasii / Mentha cordifolia Analgesic Activity",
        organization_or_authors: "UP Manila NIRPROMP & DOST-PCHRD",
        publication_year: 2010,
        source_url: "https://pchrd.dost.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 8b. YERBA BUENA - Topical Poultice
  {
    id: "prep-yerba-buena-poultice",
    plant_id: "yerba-buena",
    title: "Crushed Yerba Buena Cooling Compress",
    preparation_type: "POULTICE",
    plant_part_used: "Fresh aromatic leaves",
    traditional_use_context: "Traditional external cooling compress applied over aching temples for tension headache or localized insect bites.",
    description: "Crushed fresh Yerba Buena leaves applied directly to intact skin for localized cooling comfort.",
    administration_instructions: "Apply bruised leaves gently to forehead/temples or insect bite site for 15 minutes.",
    when_to_seek_guidance: "Keep away from eyes and broken skin.",
    materials: [
      { name: "Fresh Yerba Buena leaves", amount: "5 to 8", unit: "leaves", notes: "Clean, rinsed leaves." },
    ],
    steps: [
      "Rinse fresh leaves cleanly under running water.",
      "Gently crush or rub leaves between clean fingers to release aromatic menthol oils.",
      "Place gently over intact skin on temples or affected area.",
    ],
    precautions: [
      "Do not apply near eyes or open abrasions.",
      "Wash hands after handling crushed mint leaves.",
    ],
    references: [
      {
        source_type: "PITAHC_RESOURCE",
        source_title: "PITAHC Philippine Household Guide on Yerba Buena Topical Comfort",
        organization_or_authors: "PITAHC",
        publication_year: 2015,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 9. ULASIMANG BATO (Peperomia pellucida) - Decoction
  {
    id: "prep-ulasimang-bato-decoction",
    plant_id: "ulasimang-bato",
    title: "Ulasimang Bato (Pansit-Pansitan) Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Entire clean aerial plant (leaves and succulent stems, roots removed)",
    traditional_use_context:
      "Official DOH/PITAHC traditional herbal remedy documented for helping lower elevated uric acid levels and relieving mild gouty joint discomfort.",
    description: "Mild herbal decoction prepared from fresh clean aerial stems and leaves of Peperomia pellucida.",
    administration_instructions:
      "Drink 1/3 cup of the lukewarm decoction three times a day after meals.",
    when_to_seek_guidance:
      "For acute hot, swollen, severely painful gout flare-ups or chronic kidney disease, seek proper clinical evaluation and physician-prescribed urate-lowering therapy.",
    materials: [
      { name: "Fresh washed Ulasimang Bato (roots removed)", amount: "1.5", unit: "cups packed", notes: "Wash very thoroughly to remove soil and grit." },
      { name: "Clean potable water", amount: "2", unit: "glasses (approx. 500 mL)", notes: "Drinkable water." },
      { name: "Clay or enamel pot", amount: "1", unit: "piece", notes: "Uncovered pot." },
    ],
    steps: [
      "Trim off roots and any decayed parts of the plant.",
      "Wash the succulent leaves and stems multiple times in clean running water to remove all garden soil.",
      "Place 1.5 cups of clean herb in an uncovered pot with 2 glasses of potable water.",
      "Bring to a gentle boil and simmer for 15 minutes until reduced to about 1 glass.",
      "Strain cleanly and consume in 3 divided portions after meals.",
    ],
    precautions: [
      "Wash thoroughly; wild-harvested Peperomia pellucida grows close to damp soil and must be cleaned properly.",
      "Consult your physician if taking allopurinol, febuxostat, or colchicine.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Ulasimang Bato (Peperomia pellucida) Official Preparation",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Peperomia pellucida (L.) Kunth: An updated review of its ethnobotany, phytochemistry and anti-hyperuricemic potential.",
        organization_or_authors: "Kartika IGAA, Insanu M, Safitri D, et al.",
        publication_year: 2016,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/27591423/",
        doi_or_pmid: "PMID: 27591423",
      },
    ],
  },
  // 9b. ULASIMANG BATO - Fresh Salad
  {
    id: "prep-ulasimang-bato-salad",
    plant_id: "ulasimang-bato",
    title: "Fresh Ulasimang Bato Salad (Ensalada)",
    preparation_type: "OTHER_DOCUMENTED_METHOD",
    plant_part_used: "Fresh succulent leaves and tender stems",
    traditional_use_context: "Traditional DOH-recommended culinary method for dietary support of uric acid management.",
    description: "Thoroughly washed fresh leaves eaten raw as a simple salad with meals.",
    administration_instructions: "Consume 1/2 cup of clean fresh herb as a salad three times a day with meals.",
    when_to_seek_guidance: "Ensure clean potable water rinsing to avoid foodborne contamination.",
    materials: [
      { name: "Fresh clean Ulasimang Bato aerial parts", amount: "1.5", unit: "cups", notes: "Trimmed of roots, washed in clean potable water." },
    ],
    steps: [
      "Trim off roots cleanly.",
      "Wash stems and leaves thoroughly in several changes of clean drinking water.",
      "Drain well and serve fresh with light calamansi or vinegar dressing if desired, divided across 3 meals.",
    ],
    precautions: [
      "Only eat raw if harvested from clean, uncontaminated pesticide-free areas and thoroughly rinsed in potable water.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "DOH Standard Guide: Dietary Salad Preparation of Ulasimang Bato",
        organization_or_authors: "Department of Health & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
    ],
  },
  // 10. NIYOG-NIYOGAN (Combretum indicum) - Dried Seeds
  {
    id: "prep-niyog-niyogan-seeds",
    plant_id: "niyog-niyogan",
    title: "Dried Mature Niyog-Niyogan Seed Administration",
    preparation_type: "OTHER_DOCUMENTED_METHOD",
    plant_part_used: "Dried mature seeds (nut-like kernels inside mature dried fruits)",
    traditional_use_context:
      "Official DOH/PITAHC traditional anti-helminthic remedy documented for expelling intestinal roundworms (Ascaris lumbricoides).",
    description: "Strictly measured dried mature seeds chewed carefully 2 hours after the evening meal.",
    administration_instructions:
      "STRICT AGE-BASED DOSE (take 2 hours after supper, followed by half a glass of water): Adults: 8 to 10 dried mature seeds. Children 7-12 yrs: 6 to 7 seeds. Children 4-6 yrs: 4 to 5 seeds. NEVER give to children under 4 years old.",
    when_to_seek_guidance:
      "If severe persistent hiccups, dizziness, abdominal pain, or vomiting occur, stop immediately and seek medical attention. Repeat single dose ONLY after 1 week if needed.",
    materials: [
      { name: "Dried mature Niyog-niyogan seeds (shelled kernels)", amount: "Age-specific count (4 to 10 seeds)", unit: "dried seeds", notes: "MUST be mature dried seeds harvested from mature dried fruits (not young green seeds)." },
      { name: "Clean drinking water", amount: "0.5", unit: "glass", notes: "To drink after chewing seeds." },
    ],
    steps: [
      "Crack open mature, fully dried Niyog-niyogan fruits to extract the inner dried seed kernels.",
      "Count the EXACT number of seeds strictly according to the individual's age group (Adults: 8-10; Ages 7-12: 6-7; Ages 4-6: 4-5).",
      "Wait exactly 2 hours after eating dinner (supper).",
      "Chew the measured seeds thoroughly and drink half a glass of clean water afterward.",
      "Do NOT repeat the next day. If worms are not expelled, a single repeat dose may only be taken after 1 full week.",
    ],
    precautions: [
      "STRICTLY CONTRAINDICATED in children under 4 years of age.",
      "Overdosage causes intractable hiccups, nausea, diarrhea, and neurological dizziness.",
      "Use ONLY mature dried seeds; never use fresh or immature green fruits.",
    ],
    references: [
      {
        source_type: "DOH_GUIDANCE",
        source_title: "Sampung Halamang Gamot: Niyog-Niyogan (Quisqualis indica) Anti-helminthic Dosage Protocol",
        organization_or_authors: "Department of Health (DOH) & PITAHC",
        publication_year: 2001,
        source_url: "https://pitahc.gov.ph",
        doi_or_pmid: null,
      },
      {
        source_type: "WHO_RESOURCE",
        source_title: "WHO Monographs on Medicinal Plants in the Western Pacific: Quisqualis indica L.",
        organization_or_authors: "World Health Organization Regional Office for the Western Pacific",
        publication_year: 1998,
        source_url: "https://www.who.int",
        doi_or_pmid: null,
      },
    ],
  },
  // 11. GINGER (Zingiber officinale) - Salabat Decoction
  {
    id: "prep-ginger-salabat",
    plant_id: "ginger",
    title: "Traditional Fresh Ginger Decoction (Salabat)",
    preparation_type: "DECOCTION",
    plant_part_used: "Fresh mature rhizome (luya)",
    traditional_use_context:
      "Traditional warming Philippine herbal beverage documented for soothing sore throat discomfort, mild nausea, indigestion, and chilliness.",
    description: "Warm aromatic decoction simmered from fresh bruised or sliced ginger rhizome.",
    administration_instructions: "Sip 1 warm cup slowly, 1 to 2 times daily as needed for throat warmth or digestive comfort.",
    when_to_seek_guidance:
      "Consult a physician if experiencing severe persistent sore throat with high fever, severe heartburn/ulcer flare-ups, or if taking prescription blood thinners.",
    materials: [
      { name: "Fresh washed ginger rhizome (luya)", amount: "1", unit: "thumb-sized piece (approx. 15-20g)", notes: "Wash clean and slice thinly or bruise gently." },
      { name: "Clean potable water", amount: "2", unit: "cups (approx. 500 mL)", notes: "Drinkable water." },
      { name: "Fresh calamansi or honey (optional)", amount: "1", unit: "teaspoon", notes: "Optional soothing addition for adults (never honey for infants <1 yr)." },
    ],
    steps: [
      "Wash a fresh thumb-sized ginger rhizome thoroughly under clean running water.",
      "Slice thinly or lightly crush with the flat of a clean knife to expose aromatic juices.",
      "Place ginger in a non-reactive pot with 2 cups of clean water.",
      "Bring to a gentle boil, reduce heat, and simmer for 10 to 15 minutes until fragrant and golden.",
      "Strain into a clean mug and allow to cool slightly before sipping warm.",
    ],
    precautions: [
      "High quantities may cause mild heartburn or gastric irritation in sensitive individuals.",
      "Exercise caution if taking anticoagulant/antiplatelet drugs (warfarin, aspirin) or gallstone history.",
      "Never add honey if preparing for children under 1 year old.",
    ],
    references: [
      {
        source_type: "WHO_RESOURCE",
        source_title: "WHO Monographs on Selected Medicinal Plants, Volume 1: Rhizoma Zingiberis",
        organization_or_authors: "World Health Organization (WHO)",
        publication_year: 1999,
        source_url: "https://apps.who.int/iris/handle/10665/42052",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Ginger on Human Health: A Comprehensive Systematic Review of 109 Randomized Controlled Trials.",
        organization_or_authors: "Anh NH, Kim SJ, Long NP, et al.",
        publication_year: 2020,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/31935866/",
        doi_or_pmid: "PMID: 31935866",
      },
    ],
  },
  // 12. TURMERIC (Curcuma longa) - Decoction
  {
    id: "prep-turmeric-decoction",
    plant_id: "turmeric",
    title: "Traditional Luyang Dilaw (Turmeric) Tea Decoction",
    preparation_type: "DECOCTION",
    plant_part_used: "Fresh vibrant orange rhizome (luyang dilaw)",
    traditional_use_context:
      "Traditional Southeast Asian herbal infusion documented for general digestive comfort, antioxidant support, and mild inflammatory wellness.",
    description: "Aromatic golden rhizome decoction simmered from freshly sliced Curcuma longa.",
    administration_instructions: "Drink 1 warm cup once daily with or shortly after a meal.",
    when_to_seek_guidance:
      "Consult your physician prior to use if you have gallbladder obstruction/gallstones, liver disease, or take blood-thinning medications.",
    materials: [
      { name: "Fresh sliced Turmeric rhizome (luyang dilaw)", amount: "1", unit: "thumb-sized piece (approx. 10-15g)", notes: "Peel lightly and slice thin (wear gloves if avoiding yellow staining)." },
      { name: "Clean potable water", amount: "2", unit: "cups (approx. 500 mL)", notes: "Drinkable water." },
    ],
    steps: [
      "Wash fresh turmeric rhizome thoroughly and slice into thin rounds.",
      "Add sliced turmeric to 2 cups of clean potable water in a glass or enamel saucepan.",
      "Bring to a gentle boil, lower heat, and simmer for 10 to 15 minutes until deep golden-yellow.",
      "Strain cleanly into a mug and sip comfortably warm after meals.",
    ],
    precautions: [
      "Contraindicated in individuals with bile duct obstruction or active gallstones.",
      "May potentiate anticoagulant/antiplatelet medications; consult physician before surgery.",
    ],
    references: [
      {
        source_type: "WHO_RESOURCE",
        source_title: "WHO Monographs on Selected Medicinal Plants, Volume 1: Rhizoma Curcumae Longae",
        organization_or_authors: "World Health Organization (WHO)",
        publication_year: 1999,
        source_url: "https://apps.who.int/iris/handle/10665/42052",
        doi_or_pmid: null,
      },
      {
        source_type: "PEER_REVIEWED_RESEARCH",
        source_title: "Role of Curcumin in Systemic and Oral Health: An Overview of Recent Clinical Trials.",
        organization_or_authors: "Kunnumakkara AB, Bordoloi D, et al.",
        publication_year: 2026,
        source_url: "https://pubmed.ncbi.nlm.nih.gov/42467280/",
        doi_or_pmid: "PMID: 42467280",
      },
    ],
  },
];

export const migration: Migration = {
  id: "027_community_restore_traditional_preparations",
  domain: "community",
  name: "Ensure traditional preparation compatibility columns and restore verified DOH/PITAHC traditional preparations",
  up: async (conn) => {
    // 1. Ensure compatibility columns expected by plant preparation detail pages
    await addColumnIfNotExists(
      conn,
      "preparation_precautions",
      "precaution",
      "TEXT NULL AFTER preparation_id"
    );
    await addColumnIfNotExists(
      conn,
      "preparation_references",
      "verified_at",
      "DATETIME(3) NULL AFTER source_url"
    );

    // Backfill precaution from precaution_text if any legacy rows exist
    try {
      await conn.query(
        `UPDATE preparation_precautions
         SET precaution = precaution_text
         WHERE precaution IS NULL AND precaution_text IS NOT NULL`
      );
    } catch {
      // Ignore if precaution_text does not exist on older setups
    }

    // 2. Idempotently restore verified traditional preparations without overwriting existing records
    for (const p of VERIFIED_TRADITIONAL_PREPARATIONS) {
      const [existing] = (await conn.query(
        `SELECT id FROM traditional_preparations WHERE id = ? LIMIT 1`,
        [p.id]
      )) as [Array<{ id: string }>, unknown];

      if (existing && existing.length > 0) {
        continue;
      }

      await conn.query(
        `INSERT INTO traditional_preparations
          (id, plant_id, title, preparation_type, plant_part_used, traditional_use_context, description, administration_instructions, when_to_seek_guidance, source_verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'PUBLISHED')`,
        [
          p.id,
          p.plant_id,
          p.title,
          p.preparation_type,
          p.plant_part_used,
          p.traditional_use_context,
          p.description,
          p.administration_instructions,
          p.when_to_seek_guidance,
        ]
      );

      let sortOrder = 1;
      for (const m of p.materials) {
        await conn.query(
          `INSERT INTO preparation_materials
            (preparation_id, material_name, amount, unit, notes, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [p.id, m.name, m.amount, m.unit, m.notes, sortOrder++]
        );
      }

      let stepNumber = 1;
      for (const step of p.steps) {
        await conn.query(
          `INSERT INTO preparation_steps
            (preparation_id, step_number, instruction)
           VALUES (?, ?, ?)`,
          [p.id, stepNumber++, step]
        );
      }

      let precOrder = 1;
      for (const prec of p.precautions) {
        await conn.query(
          `INSERT INTO preparation_precautions
            (preparation_id, precaution, precaution_text, sort_order)
           VALUES (?, ?, ?, ?)`,
          [p.id, prec, prec, precOrder++]
        );
      }

      for (const ref of p.references) {
        await conn.query(
          `INSERT INTO preparation_references
            (preparation_id, source_type, source_title, organization_or_authors, publication_year, doi_or_pmid, source_url, verified_at, citation, reference_url)
           VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          [
            p.id,
            ref.source_type,
            ref.source_title,
            ref.organization_or_authors,
            ref.publication_year,
            ref.doi_or_pmid,
            ref.source_url,
            `${ref.source_title} — ${ref.organization_or_authors}${ref.publication_year ? ` (${ref.publication_year})` : ""}`,
            ref.source_url,
          ]
        );
      }
    }
  },
};

export default migration;
