/**
 * Verified Botanical Registry for NatureAide V2
 * Authoritative taxonomy, botanical families, ethnomedicinal profiles,
 * safety considerations, and traceable scientific literature for 23 medicinal plants
 * (10 DOH/PITAHC priority Philippine herbs + 13 documented medicinal species including Calabash).
 */

import {
  VERIFIED_BOTANICAL_REFERENCES,
  type BotanicalReference,
  type BotanicalEvidenceType,
} from "./botanical-references-data";
import botanicalImageManifest from "./botanical-images-manifest.json";

export type { BotanicalReference, BotanicalEvidenceType };
export { VERIFIED_BOTANICAL_REFERENCES };

export interface BotanicalImageMetadata {
  localImagePath: string;
  originalImageUrl: string | null;
  sourcePageUrl: string | null;
  imageSource: string;
  imageAuthor: string | null;
  imageLicense: string | null;
  imageAttribution: string | null;
  imageVerified: boolean;
}

const IMAGE_MANIFEST = botanicalImageManifest as Record<string, BotanicalImageMetadata>;

export function getBotanicalImageMetadata(plantId: string): BotanicalImageMetadata | null {
  return IMAGE_MANIFEST[plantId] || null;
}

export interface BotanicalPlantRecord {
  id: string;
  slug: string;
  commonName: string;
  scientificName: string;
  family: string;
  localNames: string;
  botanicalSynonyms: string;
  botanicalDescription: string;
  taxonomicNote?: string;
  category: string;
  documentedParts: string[];
  traditionalUses: string;
  traditionalPreparations: string;
  safetyNotes: string;
  isPitahc: boolean;
  verificationStatus: "VERIFIED" | "PENDING_VERIFICATION";
  pharmacopeiaStatus: string;
  sourceOrganization: string;
  sourceUrl: string;
  imageUrl: string;
  imageSource?: string;
  imageSourceUrl?: string | null;
  imageAuthor?: string | null;
  imageLicense?: string | null;
  imageAttribution?: string | null;
  imageVerified?: boolean;
  suggestedAuthenticationMethod: string;
  references: BotanicalReference[];
}

export const VERIFIED_BOTANICAL_REGISTRY: Record<string, BotanicalPlantRecord> = {
  // =========================================================================
  // 10 DOH / PITAHC PRIORITY PHILIPPINE MEDICINAL PLANTS
  // =========================================================================
  akapulko: {
    id: "akapulko",
    slug: "akapulko",
    commonName: "Akapulko",
    scientificName: "Senna alata (L.) Roxb.",
    family: "Fabaceae",
    localNames: "Katanda (Tagalog), Palochina (Visayas), Andadasi (Ilocano), Ringworm Bush, Candle Bush",
    botanicalSynonyms: "Cassia alata L., Herpetica alata (L.) Raf.",
    botanicalDescription:
      "Erect tropical shrub growing 1.5–3 m tall with large pinnate leaves, bright yellow candle-like flower spikes, and winged seed pods.",
    category: "Skin Health & Antifungal",
    documentedParts: ["Leaves"],
    traditionalUses:
      "Documented in Philippine medicinal-plant references for traditional topical antifungal use against ringworm (buni), tinea versicolor (an-an), scabies, and superficial skin mycoses. In vitro studies demonstrate antifungal activity of leaf anthraquinones (rhein, chrysophanol, emodin).",
    traditionalPreparations:
      "Crush fresh leaves and express sap/juice directly onto affected skin twice daily for 3 weeks; or boil 1 glass of crushed leaves in 2 glasses of water for 15 minutes as an external antifungal wash.",
    safetyNotes:
      "Primary route is external topical application. Discontinue if allergic erythema occurs from raw sap. Avoid ocular mucous membrane contact and avoid unmonitored oral ingestion due to anthraquinone laxative effects.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/akapulko.jpg",
    suggestedAuthenticationMethod: "Morphological identification & stereomicroscopic examination of foliar venation",
    references: VERIFIED_BOTANICAL_REFERENCES.akapulko,
  },

  ampalaya: {
    id: "ampalaya",
    slug: "ampalaya",
    commonName: "Ampalaya",
    scientificName: "Momordica charantia L.",
    family: "Cucurbitaceae",
    localNames: "Bitter Melon, Bitter Gourd, Paria (Ilocano), Palia (Visayas)",
    botanicalSynonyms: "Momordica muricata Willd.",
    botanicalDescription:
      "Herbaceous tendril-bearing climbing vine with deeply lobed leaves, solitary yellow flowers, and characteristic warty oblong green fruits.",
    category: "Metabolic Health & Glycemic Control",
    documentedParts: ["Leaves", "Young tender shoots", "Fruits"],
    traditionalUses:
      "Traditional adjunctive therapy in the Philippines for mild non-insulin-dependent diabetes mellitus (Type 2 diabetes) and digestive support. Preclinical and clinical studies investigate fruit and leaf extracts for glycemic modulation, though efficacy varies by preparation.",
    traditionalPreparations:
      "Decoction of fresh chopped leaves (1 cup in 2 glasses of water for 15 minutes), taken 1/3 cup three times daily 30 minutes before meals; or freshly steamed tender tops and fruit as dietary adjunct.",
    safetyNotes:
      "Not recommended during pregnancy due to potential uterotonic/abortifacient effects reported in preclinical studies. Monitor blood glucose closely when co-administered with prescription hypoglycemic medications.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/ampalaya.jpg",
    suggestedAuthenticationMethod: "Morphological key identification & TLC fingerprinting of charantin marker",
    references: VERIFIED_BOTANICAL_REFERENCES.ampalaya,
  },

  bawang: {
    id: "bawang",
    slug: "bawang",
    commonName: "Bawang (Garlic)",
    scientificName: "Allium sativum L.",
    family: "Amaryllidaceae",
    localNames: "Garlic, Ajos (Spanish/Visayan)",
    botanicalSynonyms: "Porrum sativum (L.) Rchb.",
    botanicalDescription:
      "Perennial bulbous herb producing a compound bulb composed of multiple papery-sheathed cloves rich in organosulfur compounds.",
    category: "Cardiovascular Health & Antimicrobial",
    documentedParts: ["Bulbs"],
    traditionalUses:
      "DOH-PITAHC endorsed supportive herbal adjunct for mild hyperlipidemia and borderline hypertension, as well as traditional antimicrobial use. Clinical and preclinical literature evaluates allicin and S-allylcysteine for modest lipid and blood-pressure benefits.",
    traditionalPreparations:
      "Consume 2 to 3 cloves of lightly sautéed, roasted, or raw garlic daily with meals. Avoid scorching to preserve volatile organosulfur precursors.",
    safetyNotes:
      "Avoid excessive raw intake on an empty stomach to prevent gastric irritation. Exercise caution prior to elective surgery or alongside anticoagulants due to antiplatelet activity.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/bawang.jpg",
    suggestedAuthenticationMethod: "Organoleptic verification, allicin GC-MS/HPLC assay & bulb morphology",
    references: VERIFIED_BOTANICAL_REFERENCES.bawang,
  },

  bayabas: {
    id: "bayabas",
    slug: "bayabas",
    commonName: "Bayabas (Guava)",
    scientificName: "Psidium guajava L.",
    family: "Myrtaceae",
    localNames: "Guava, Kalimbahin, Tayabas (Tagalog), Biabas (Sulu)",
    botanicalSynonyms: "Psidium pyriferum L., Psidium pomiferum L.",
    botanicalDescription:
      "Small evergreen tropical tree with smooth peeling bark, opposite aromatic elliptic leaves with prominent veins, white flowers, and edible berry fruits.",
    category: "Antiseptic & Wound Care",
    documentedParts: ["Leaves", "Tender leafy tops"],
    traditionalUses:
      "Traditional antiseptic astringent wash for minor wounds and postpartum hygiene; oral gargle for gingivitis and toothache; antidiarrheal leaf decoction. In vitro studies confirm antibacterial activity of leaf flavonoids and tannins.",
    traditionalPreparations:
      "Boil 1 to 2 handfuls of freshly gathered leafy tops in 2 glasses of water for 10 to 15 minutes. Cool and strain for topical antiseptic wash or oral mouthwash.",
    safetyNotes:
      "Prolonged oral ingestion of concentrated leaf decoction may cause constipation due to high tannin content.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/bayabas.jpg",
    suggestedAuthenticationMethod: "Morphological leaf venation inspection & total tannin spectrophotometric assay",
    references: VERIFIED_BOTANICAL_REFERENCES.bayabas,
  },

  lagundi: {
    id: "lagundi",
    slug: "lagundi",
    commonName: "Lagundi",
    scientificName: "Vitex negundo L.",
    family: "Lamiaceae",
    localNames: "Dangla (Ilocano), Five-leaved Chaste Tree, Dab-daban, Limo-limo",
    botanicalSynonyms: "Vitex incisa Thunb.",
    botanicalDescription:
      "Aromatic branching shrub or small tree with palmately compound 3-to-5-foliolate leaves, whitish-pubescent undersides, and terminal panicles of pale violet flowers.",
    category: "Respiratory Health & Bronchodilator",
    documentedParts: ["Leaves", "Stems"],
    traditionalUses:
      "Clinically researched Philippine herbal medicine endorsed by DOH-PITAHC for relief of acute cough, mild bronchial asthma, and colds, supported by preclinical bronchodilatory, anti-inflammatory, and analgesic studies of leaf flavonoids (casticin, vitexin).",
    traditionalPreparations:
      "Boil 1/2 to 1 cup of chopped fresh leaves in 2 glasses of water for 15 minutes; filter and administer 1/3 cup three times daily after meals.",
    safetyNotes:
      "Clinical safety evaluations demonstrate a wide therapeutic index in standardized formulations. Mild gastrointestinal discomfort or dry mouth may occur rarely.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/lagundi.jpg",
    suggestedAuthenticationMethod: "Herbarium morphological key, ITS rDNA barcoding, & HPLC assay of casticin marker",
    references: VERIFIED_BOTANICAL_REFERENCES.lagundi,
  },

  "niyog-niyogan": {
    id: "niyog-niyogan",
    slug: "niyog-niyogan",
    commonName: "Niyog-niyogan",
    scientificName: "Combretum indicum (L.) De Filipps",
    family: "Combretaceae",
    localNames: "Chinese Honeysuckle, Rangoon Creeper, Tartaraok (Ilocano), Balitadham (Visayas), Bawe-bawe (Pampanga)",
    botanicalSynonyms: "Quisqualis indica L.",
    botanicalDescription:
      "Woody climbing vine bearing opposite elliptic leaves, fragrant tubular flowers shifting from white to pink and crimson, and 5-angled dry fruits containing a single seed.",
    taxonomicNote:
      "Accepted taxonomic name is Combretum indicum (L.) De Filipps; Philippine DOH/PITAHC literature widely cites its synonym Quisqualis indica L.",
    category: "Anthelmintic & Parasitic Defense",
    documentedParts: ["Seeds", "Flowers"],
    traditionalUses:
      "Traditional DOH-PITAHC herbal anthelmintic using mature dried seeds for intestinal ascariasis (Ascaris lumbricoides). Laboratory phytochemical studies also investigate quisqualic acid, trigonelline, and floral alkaloids.",
    traditionalPreparations:
      "Chew mature dried seeds thoroughly 2 hours after supper: 4–5 seeds for children 4–7 yrs; 6–7 seeds for 8–9 yrs; 8–10 seeds for adults. Repeat after 1 week if needed.",
    safetyNotes:
      "Strict dosage adherence is essential; excessive seed consumption can trigger hiccoughs, nausea, vomiting, or abdominal colic. Not recommended for children under 4 years.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/niyog-niyogan.jpg",
    suggestedAuthenticationMethod: "Fruit and seed pentagonal morphology identification & quisqualic acid characterization",
    references: VERIFIED_BOTANICAL_REFERENCES["niyog-niyogan"],
  },

  sambong: {
    id: "sambong",
    slug: "sambong",
    commonName: "Sambong",
    scientificName: "Blumea balsamifera (L.) DC.",
    family: "Asteraceae",
    localNames: "Subusub (Ilocano), Alimon (Visayas), Kaliban, Camphor Blumea, Ayoban",
    botanicalSynonyms: "Conyza balsamifera L.",
    botanicalDescription:
      "Coarse, strongly camphor-scented half-woody shrub up to 3 m tall with woolly lanceolate leaves and yellow capitula in terminal panicles.",
    category: "Renal Health & Diuretic",
    documentedParts: ["Leaves"],
    traditionalUses:
      "DOH-PITAHC endorsed diuretic and anti-urolithiasis herbal medicine studied in the Philippines for calcium oxalate kidney stone management, supported by phytochemical research on L-borneol, camphor, and flavonoids.",
    traditionalPreparations:
      "Decoction of mature leaves: boil 1 cup of fresh minced leaves in 2 glasses of water for 15 minutes; drink 1/3 glass three times daily with adequate hydration.",
    safetyNotes:
      "Avoid in obstructive uropathy or severe renal insufficiency without medical supervision. Maintain sufficient fluid intake during use.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/sambong.jpg",
    suggestedAuthenticationMethod: "Foliar glandular trichome stereomicroscopy & GC-MS camphor / borneol profiling",
    references: VERIFIED_BOTANICAL_REFERENCES.sambong,
  },

  "tsaang-gubat": {
    id: "tsaang-gubat",
    slug: "tsaang-gubat",
    commonName: "Tsaang Gubat",
    scientificName: "Ehretia microphylla Lam.",
    family: "Boraginaceae",
    localNames: "Wild Tea, Forest Tea, Putputay (Bicol), Alangitngit (Tagalog), Kalimunug, Fukien Tea",
    botanicalSynonyms: "Carmona retusa (Vahl) Masam., Cordia retusa Vahl, Carmona microphylla (Lam.) G.Don",
    botanicalDescription:
      "Dense branching tropical shrub with small glossy dark-green clustered leaves featuring 3–5 coarse apical teeth, tiny white flowers, and small red drupes.",
    taxonomicNote:
      "Internationally accepted name is Ehretia microphylla Lam. (Boraginaceae / Ehretiaceae). Philippine DOH/PITAHC monographs and historical project records widely cite the synonym Carmona retusa (Vahl) Masam.; existing plantId 'tsaang-gubat' is preserved.",
    category: "Gastrointestinal Health & Antispasmodic",
    documentedParts: ["Leaves"],
    traditionalUses:
      "DOH-PITAHC endorsed antispasmodic herbal medicine for abdominal colic, stomach cramps, and mild diarrhea, as well as a traditional oral rinse. Laboratory studies have isolated antimutagenic and anti-inflammatory leaf constituents.",
    traditionalPreparations:
      "Boil 1 cup of chopped fresh leaves in 2 glasses of water for 15 minutes; drink 1/3 cup warm every 4 hours for colic, or use cooled decoction as a mouthwash.",
    safetyNotes:
      "Seek immediate medical care for acute bloody diarrhea, severe dehydration, or persistent high fever. Generally well tolerated in standard oral preparations.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/tsaang-gubat.jpg",
    suggestedAuthenticationMethod: "Leaf margin dentation analysis & microphyllone / rosmarinic acid TLC fingerprint",
    references: VERIFIED_BOTANICAL_REFERENCES["tsaang-gubat"],
  },

  "ulasimang-bato": {
    id: "ulasimang-bato",
    slug: "ulasimang-bato",
    commonName: "Ulasimang Bato / Pansit-pansitan",
    scientificName: "Peperomia pellucida (L.) Kunth",
    family: "Piperaceae",
    localNames: "Pansit-pansitan, Shiny Bush, Olasiman-ilahas, Sinaw-sinaw, Tangon-tangon",
    botanicalSynonyms: "Piper pellucidum L.",
    botanicalDescription:
      "Small annual succulent herb (15–40 cm) with translucent fleshy stems, shiny heart-shaped leaves, and slender green flower spikes.",
    category: "Hyperuricemia & Anti-arthritic",
    documentedParts: ["Aerial parts", "Leaves", "Stems"],
    traditionalUses:
      "DOH-PITAHC endorsed Philippine ethnobotanical herb used traditionally to support uric acid reduction and ease gouty arthritis discomfort. Preclinical animal studies demonstrate anti-inflammatory and analgesic effects of aerial extracts.",
    traditionalPreparations:
      "Wash thoroughly and consume 1 cup of fresh leafy tops as salad twice daily; or boil 1.5 cups of chopped fresh plant in 2 glasses of water for 15 minutes and drink 1/3 glass three times daily.",
    safetyNotes:
      "Do not harvest from contaminated urban drainage or roadside gutters due to succulent heavy-metal uptake. Wash thoroughly prior to preparation.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/ulasimang-bato.jpg",
    suggestedAuthenticationMethod: "Translucent fleshy stem morphology, cordate leaf examination, & pellucidatin assay",
    references: VERIFIED_BOTANICAL_REFERENCES["ulasimang-bato"],
  },

  "yerba-buena": {
    id: "yerba-buena",
    slug: "yerba-buena",
    commonName: "Yerba Buena",
    scientificName: "Mentha × villosa Huds.",
    family: "Lamiaceae",
    localNames: "Hierba Buena, Philippine Mint, Marsh Mint, Polinyo",
    botanicalSynonyms: "Mentha cordifolia Opiz ex Fresen., Mentha × cordifolia (Note: distinct from North American Clinopodium douglasii)",
    botanicalDescription:
      "Aromatic creeping perennial mint herb with square stems, opposite wrinkled ovate serrated leaves, and cooling menthol-rich essential oil.",
    taxonomicNote:
      "Philippine DOH/PITAHC and UP Manila NIRPROMP Yerba Buena is Mentha × villosa Huds. (widely published locally as Mentha cordifolia Opiz). Earlier records occasionally referenced Clinopodium douglasii, which is a distinct North American species ('Oregon tea') and not the Philippine DOH medicinal mint; existing plantId 'yerba-buena' is preserved.",
    category: "Analgesic & Antispasmodic",
    documentedParts: ["Leaves", "Stems"],
    traditionalUses:
      "DOH-PITAHC clinically researched Philippine herbal analgesic for mild-to-moderate headache, toothache, dysmenorrhea, and musculoskeletal pain. Preclinical and phytochemical research identified analgesic constituents such as menthalactone.",
    traditionalPreparations:
      "Boil 1 cup of chopped fresh leaves in 2 glasses of water for 15 minutes; drink 1/3 glass every 3–4 hours for pain; or apply crushed fresh leaves as a warm topical poultice.",
    safetyNotes:
      "Generally well tolerated in adults. Avoid applying concentrated mint essential oil directly to the face or nostrils of infants and young children.",
    isPitahc: true,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Official Philippine Herbal Pharmacopeia (PHP) & PITAHC Priority Medicinal Flora",
    sourceOrganization: "Philippine Institute of Traditional and Alternative Health Care (PITAHC)",
    sourceUrl: "https://pitahc.gov.ph/herbs-directory/",
    imageUrl: "/images/plants/yerba-buena.jpg",
    suggestedAuthenticationMethod: "Aromatic foliar organoleptic inspection & GC-MS quantification of menthol and rotundifolone",
    references: VERIFIED_BOTANICAL_REFERENCES["yerba-buena"],
  },

  // =========================================================================
  // 13 DOCUMENTED MEDICINAL SPECIES (INCLUDING CALABASH)
  // =========================================================================
  ginger: {
    id: "ginger",
    slug: "ginger",
    commonName: "Ginger (Luya)",
    scientificName: "Zingiber officinale Roscoe",
    family: "Zingiberaceae",
    localNames: "Luya (Tagalog/Visayan), Laya (Ilocano), Baseng (Ilocano), Ginger",
    botanicalSynonyms: "Amomum zingiber L.",
    botanicalDescription:
      "Perennial reed-like herb with aromatic branched subterranean rhizomes, narrow lanceolate leaves, and pale yellow-green floral spikes.",
    category: "Digestive & Anti-inflammatory",
    documentedParts: ["Rhizomes"],
    traditionalUses:
      "Widely used in Philippine traditional medicine (Salabat) as a warming carminative for nausea, motion sickness, flatulence, sore throat, and joint discomfort. Clinical and laboratory studies document antiemetic and anti-inflammatory properties of gingerols and shogaols.",
    traditionalPreparations:
      "Crush 1 thumb-sized fresh rhizome, boil in 2 cups of water for 10 to 15 minutes as Salabat decoction; or apply crushed rhizome externally as a warm joint compress.",
    safetyNotes:
      "High doses may aggravate gastric hyperacidity or reflux. Use cautiously with anticoagulants or in patients with gallstones.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Herbal Pharmacopeia & WHO Monographs on Selected Medicinal Plants",
    sourceOrganization: "WHO Monographs / NIRPROMP",
    sourceUrl: "https://www.gbif.org/species/2757280",
    imageUrl: "/images/plants/ginger.jpg",
    suggestedAuthenticationMethod: "Rhizome anatomy inspection & HPLC quantification of 6-gingerol and 6-shogaol",
    references: VERIFIED_BOTANICAL_REFERENCES.ginger,
  },

  turmeric: {
    id: "turmeric",
    slug: "turmeric",
    commonName: "Turmeric",
    scientificName: "Curcuma longa L.",
    family: "Zingiberaceae",
    localNames: "Dilaw (Tagalog), Luyang Dilaw, Kalawag (Visayan), Kunig (Ilocano)",
    botanicalSynonyms: "Curcuma domestica Valeton",
    botanicalDescription:
      "Perennial herbaceous plant with vivid orange-yellow aromatic rhizomes, broad oblong leaves, and pale yellow flower spikes.",
    category: "Anti-inflammatory & Antioxidant",
    documentedParts: ["Rhizomes"],
    traditionalUses:
      "Traditional anti-inflammatory, digestive, and wound-care rhizome across the Philippines and Asia. Meta-analyses of randomized clinical trials support standardized curcuminoid extracts for osteoarthritis symptom relief.",
    traditionalPreparations:
      "Decoction of sliced fresh rhizome (10–15 g boiled in 2 cups of water for 10 minutes); or topical paste of crushed rhizome.",
    safetyNotes:
      "Contraindicated in biliary duct obstruction. High-dose standardized extracts may interact with anticoagulants and antiplatelet agents.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Herbal Pharmacopeia & WHO Monographs on Selected Medicinal Plants",
    sourceOrganization: "WHO Monographs / NIRPROMP",
    sourceUrl: "https://www.gbif.org/species/2757624",
    imageUrl: "/images/plants/turmeric.jpg",
    suggestedAuthenticationMethod: "Rhizome internal pigmentation check & HPLC curcuminoid triad profiling",
    references: VERIFIED_BOTANICAL_REFERENCES.turmeric,
  },

  malunggay: {
    id: "malunggay",
    slug: "malunggay",
    commonName: "Malunggay",
    scientificName: "Moringa oleifera Lam.",
    family: "Moringaceae",
    localNames: "Malunggay (Tagalog/Visayan), Marunggay (Ilocano), Horseradish Tree, Drumstick Tree, Moringa",
    botanicalSynonyms: "Guilandina moringa L., Moringa pterygosperma Gaertn.",
    botanicalDescription:
      "Fast-growing deciduous tropical tree with tripinnate feathery leaves, fragrant cream-white flowers, and elongated triangular seed pods.",
    category: "Nutritional, Antioxidant & Metabolic Support",
    documentedParts: ["Leaves", "Fruits", "Seeds", "Flowers"],
    traditionalUses:
      "Widely used in Philippine households as a galactagogue (breastmilk support), nutritional tonic, and wound poultice. Preclinical and preliminary human studies investigate leaf polyphenols and isothiocyanates for antioxidant and glycemic support; clinical efficacy for most indications requires larger controlled trials.",
    traditionalPreparations:
      "Steamed or boiled fresh leaves in soups/decoctions; dried leaf powder infusions; crushed fresh leaves applied topically to minor abrasions.",
    safetyNotes:
      "Leaves are widely consumed as food with a strong safety profile. Avoid root bark and high-dose bark extracts during pregnancy due to reported uterotonic alkaloids.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Medicinal Plant Literature & International Pharmacognosy Reviews",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/3054181",
    imageUrl: "/images/plants/malunggay.jpg",
    suggestedAuthenticationMethod: "Tripinnate leaflet morphology & HPLC profiling of quercetin-3-glucoside and chlorogenic acid",
    references: VERIFIED_BOTANICAL_REFERENCES.malunggay,
  },

  oregano: {
    id: "oregano",
    slug: "oregano",
    commonName: "Oregano (Philippine Oregano)",
    scientificName: "Coleus amboinicus Lour.",
    family: "Lamiaceae",
    localNames: "Suganda (Tagalog), Kalabo (Visayan), Clabo, Indian Borage, Mexican Mint, Cuban Oregano",
    botanicalSynonyms: "Plectranthus amboinicus (Lour.) Spreng., Coleus aromaticus Benth.",
    botanicalDescription:
      "Succulent, strongly aromatic perennial herb with fleshy, pubescent, scalloped ovate leaves rich in volatile phenolic monoterpenes.",
    category: "Respiratory & Antimicrobial",
    documentedParts: ["Leaves"],
    traditionalUses:
      "Extensively used in Philippine folk medicine for cough, sore throat, mild asthma, insect bites, and minor skin burns. In vitro and preclinical studies document antimicrobial and anti-inflammatory effects of carvacrol- and thymol-rich leaf extracts.",
    traditionalPreparations:
      "Lightly steam or crush fresh leaves to express juice (1 teaspoon for cough), or steep 5–8 clean leaves in hot water as an aromatic infusion; crushed leaves applied externally to insect bites.",
    safetyNotes:
      "Generally safe in culinary and traditional infusion quantities. Concentrated essential oil may irritate skin or mucous membranes if undiluted.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Ethnobotanical Literature & Peer-Reviewed Pharmacognosy",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/5341313",
    imageUrl: "/images/plants/oregano.jpg",
    suggestedAuthenticationMethod: "Succulent trichome leaf microscopy & GC-MS profiling of carvacrol and thymol",
    references: VERIFIED_BOTANICAL_REFERENCES.oregano,
  },

  banaba: {
    id: "banaba",
    slug: "banaba",
    commonName: "Banaba",
    scientificName: "Lagerstroemia speciosa (L.) Pers.",
    family: "Lythraceae",
    localNames: "Banaba (Tagalog/Ilocano), Bugarom (Visayan), Queen's Crape Myrtle, Giant Crape-Myrtle",
    botanicalSynonyms: "Munchausia speciosa L., Lagerstroemia flos-reginae Retz.",
    botanicalDescription:
      "Medium-to-large tropical deciduous tree with leathery oblong-elliptic leaves that turn reddish before shedding, showy lilac-purple flower panicles, and woody globose capsules.",
    category: "Metabolic Health & Glycemic Control",
    documentedParts: ["Leaves", "Bark"],
    traditionalUses:
      "Prominent Philippine traditional herbal decoction for diabetes management and diuresis. Preclinical studies and small clinical trials evaluate corosolic acid and ellagitannins (lagerstroemin) in leaves for insulin sensitivity and postprandial glucose modulation.",
    traditionalPreparations:
      "Boil 50 g of mature dried or fresh leaves in 1 liter of water for 15–30 minutes; strain and drink as a tea infusion.",
    safetyNotes:
      "May potentiate blood-glucose-lowering effects of antidiabetic drugs; monitor glycemia closely. Limited safety data in pregnancy and lactation.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Herbal Medicine Literature & Clinical Pharmacognosy",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/3188724",
    imageUrl: "/images/plants/banaba.jpg",
    suggestedAuthenticationMethod: "Foliar venation authentication & HPLC quantification of corosolic acid",
    references: VERIFIED_BOTANICAL_REFERENCES.banaba,
  },

  "gotu-kola": {
    id: "gotu-kola",
    slug: "gotu-kola",
    commonName: "Gotu Kola",
    scientificName: "Centella asiatica (L.) Urb.",
    family: "Apiaceae",
    localNames: "Takip-kohol (Tagalog), Yahong-yahong (Visayan), Panggaga, Indian Pennywort",
    botanicalSynonyms: "Hydrocotyle asiatica L.",
    botanicalDescription:
      "Low-growing creeping perennial herb rooting at nodes, with fan- or kidney-shaped crenate leaves on slender petioles.",
    category: "Wound Healing & Dermatological Care",
    documentedParts: ["Aerial parts", "Leaves"],
    traditionalUses:
      "Traditional Southeast Asian and Philippine herb for wound healing, skin repair, and venous comfort. Clinical and preclinical studies support standardized triterpene fractions (asiaticoside, madecassoside, asiatic acid) in topical wound healing and collagen synthesis.",
    traditionalPreparations:
      "Fresh leaf poultice for minor superficial wounds, or gentle aqueous infusion of clean aerial parts.",
    safetyNotes:
      "Rare cases of contact dermatitis with topical use and hepatotoxicity with prolonged high-dose oral supplements have been reported; discontinue if jaundice or liver symptoms arise.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "WHO Monographs on Selected Medicinal Plants & Clinical Dermatology Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/3034128",
    imageUrl: "/images/plants/gotu-kola.jpg",
    suggestedAuthenticationMethod: "Reniform leaf morphology & HPLC quantification of asiaticoside and madecassoside",
    references: VERIFIED_BOTANICAL_REFERENCES["gotu-kola"],
  },

  "aloe-vera": {
    id: "aloe-vera",
    slug: "aloe-vera",
    commonName: "Aloe Vera",
    scientificName: "Aloe vera (L.) Burm.f.",
    family: "Asphodelaceae",
    localNames: "Sabila (Tagalog/Visayan), Aloe, Burn Plant",
    botanicalSynonyms: "Aloe barbadensis Mill., Aloe vulgaris Lam.",
    botanicalDescription:
      "Stemless or short-stemmed succulent perennial forming dense rosettes of thick, fleshy, lance-shaped leaves with marginal teeth containing clear inner mucilage gel and yellow outer-rind latex.",
    category: "Dermatological & Soothing Gel",
    documentedParts: ["Leaves"],
    traditionalUses:
      "Widely used topically across the Philippines and globally for minor burns, sunburn, skin hydration, and superficial wound soothing. Clinical and laboratory evidence applies specifically to inner leaf mucilage gel (acemannan), NOT yellow rind latex.",
    traditionalPreparations:
      "Split fresh mature leaf lengthwise, rinse away yellow latex thoroughly, and apply clear inner mucilage gel directly to intact or mildly sunburned skin.",
    safetyNotes:
      "Distinct plant parts carry different risks: decolorized inner gel is generally well tolerated topically, whereas yellow whole-leaf latex (aloin/anthraquinones) is a strong stimulant laxative associated with abdominal cramping, electrolyte loss, and preclinical carcinogenicity concerns—avoid oral latex use.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "WHO Monographs on Selected Medicinal Plants & Dermatological Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/2777724",
    imageUrl: "/images/plants/aloe-vera.jpg",
    suggestedAuthenticationMethod: "Leaf cross-section mucilage separation & HPLC aloin limit verification",
    references: VERIFIED_BOTANICAL_REFERENCES["aloe-vera"],
  },

  calamansi: {
    id: "calamansi",
    slug: "calamansi",
    commonName: "Calamansi",
    scientificName: "Citrus × microcarpa Bunge",
    family: "Rutaceae",
    localNames: "Kalamansi (Tagalog), Limonsito (Visayan), Calamondin, Philippine Lime",
    botanicalSynonyms: "Citrofortunella microcarpa (Bunge) Wijnands, × Citrofortunella mitis",
    botanicalDescription:
      "Small evergreen citrus tree/shrub bearing aromatic dark-green elliptic leaves, fragrant white blossoms, and small round thin-skinned green-to-orange acidic fruits.",
    category: "Antioxidant & Respiratory Support",
    documentedParts: ["Fruits", "Leaves"],
    traditionalUses:
      "Staple Philippine household remedy for sore throat, cough soothing (warm juice with honey), and skin cleansing. Laboratory studies characterize vitamin C, hesperidin, and D-limonene-rich peel and leaf essential oils with antioxidant and in vitro antimicrobial activity.",
    traditionalPreparations:
      "Warm diluted juice from 3–5 fresh fruits taken orally; cold-pressed or hydrodistilled peel oil used in aromatic formulations.",
    safetyNotes:
      "Undiluted acidic juice may irritate oral mucosa or tooth enamel. Citrus peel essential oils may cause mild phototoxicity on sun-exposed skin.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Medicinal & Food Plant Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/3831218",
    imageUrl: "/images/plants/calamansi.jpg",
    suggestedAuthenticationMethod: "Fruit pericarp morphology & GC-MS volatile profiling (D-limonene)",
    references: VERIFIED_BOTANICAL_REFERENCES.calamansi,
  },

  papaya: {
    id: "papaya",
    slug: "papaya",
    commonName: "Papaya",
    scientificName: "Carica papaya L.",
    family: "Caricaceae",
    localNames: "Papaya (Tagalog), Kapayas (Visayan), Pawpaw",
    botanicalSynonyms: "Papaya carica Gaertn.",
    botanicalDescription:
      "Soft-wooded, usually unbranched tropical tree with a crown of large palmately lobed leaves on long hollow petioles, milky latex, and large fleshy melon-like fruits.",
    category: "Digestive Enzymes & Immunological Research",
    documentedParts: ["Leaves", "Fruits", "Seeds"],
    traditionalUses:
      "Ripe fruit is traditionally used for digestive regularity (papain protease); leaf juice is widely used in Philippine and Southeast Asian folk practice during dengue fever. Clinical meta-analyses note modest platelet-count signals in dengue trials but conclude that leaf extract is NOT a substitute for hospital supportive care.",
    traditionalPreparations:
      "Fresh mature leaf extract/decoction (researched under standardized protocols); ripe fruit consumed fresh for digestive support.",
    safetyNotes:
      "Unripe fruit latex and seeds contain carpaine and papain with potential uterotonic effects—avoid unripe papaya latex, seeds, and concentrated leaf extracts during pregnancy. Never delay medical care for dengue.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Peer-Reviewed Clinical & Ethnobotanical Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/2874484",
    imageUrl: "/images/plants/papaya.jpg",
    suggestedAuthenticationMethod: "Palmate leaf morphology & LC-MS characterization of carpaine and flavonoids",
    references: VERIFIED_BOTANICAL_REFERENCES.papaya,
  },

  lemongrass: {
    id: "lemongrass",
    slug: "lemongrass",
    commonName: "Lemongrass",
    scientificName: "Cymbopogon citratus (DC.) Stapf",
    family: "Poaceae",
    localNames: "Tanglad (Tagalog/Visayan), Salay (Ilocano), West Indian Lemongrass",
    botanicalSynonyms: "Andropogon citratus DC.",
    botanicalDescription:
      "Tufted perennial aromatic grass forming dense clumps of long linear lemon-scented leaf blades emerging from bulbous basal sheaths.",
    category: "Aromatic, Antimicrobial & Digestive",
    documentedParts: ["Leaves", "Stems"],
    traditionalUses:
      "Widely prepared in the Philippines as Tanglad tea for digestive comfort, mild fever, and relaxation. Laboratory research demonstrates antibacterial, antifungal, anti-biofilm, and antioxidant properties of its citral-rich (geranial/neral) essential oil.",
    traditionalPreparations:
      "Boil 2–3 bruised fresh stalks/leaves in 2 cups of water for 10 minutes as an aromatic herbal tea; steam-distilled essential oil used in diluted topical formulations.",
    safetyNotes:
      "Culinarly and tea infusions are generally safe. Undiluted essential oil can cause dermal sensitization; avoid high-dose essential oil ingestion during pregnancy.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Philippine Ethnobotanical & Essential Oil Pharmacognosy Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/2705275",
    imageUrl: "/images/plants/lemongrass.jpg",
    suggestedAuthenticationMethod: "Foliar anatomical check & GC-MS citral (geranial/neral) quantification",
    references: VERIFIED_BOTANICAL_REFERENCES.lemongrass,
  },

  onion: {
    id: "onion",
    slug: "onion",
    commonName: "Onion",
    scientificName: "Allium cepa L.",
    family: "Amaryllidaceae",
    localNames: "Sibuyas (Tagalog/Visayan), Lasona (Ilocano), Common Onion",
    botanicalSynonyms: "Cepa vulgaris Garsault",
    botanicalDescription:
      "Biennial herbaceous plant cultivated as an annual for its concentric fleshy edible bulb encased in papery anthocyanin- or quercetin-rich outer skins.",
    category: "Cardiometabolic & Antioxidant",
    documentedParts: ["Bulbs"],
    traditionalUses:
      "Traditional culinary and folk remedy for coughs, mild respiratory congestion, and topical scar/skin care. Laboratory and preclinical animal studies highlight bulb and peel quercetin glycosides for antioxidant, antimicrobial, and antiplatelet effects.",
    traditionalPreparations:
      "Dietary bulb consumption, warm bulb infusion/syrup in folk practice, or standardized quercetin-rich peel extract in laboratory studies.",
    safetyNotes:
      "Generally recognized as safe as food. Concentrated extracts may interact with anticoagulants/antiplatelet drugs and cause mild gastrointestinal upset in sensitive individuals.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "WHO Monographs on Selected Medicinal Plants & Nutraceutical Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/2857697",
    imageUrl: "/images/plants/onion.jpg",
    suggestedAuthenticationMethod: "Bulb tunic morphology & HPLC quantification of quercetin and quercetin-4'-glucoside",
    references: VERIFIED_BOTANICAL_REFERENCES.onion,
  },

  neem: {
    id: "neem",
    slug: "neem",
    commonName: "Neem",
    scientificName: "Azadirachta indica A.Juss.",
    family: "Meliaceae",
    localNames: "Neem Tree, Nim, Margosa",
    botanicalSynonyms: "Melia azadirachta L., Antelaea azadirachta (L.) Adelb.",
    botanicalDescription:
      "Fast-growing evergreen tropical tree with pinnate serrated leaflets, fragrant white axillary panicles, and olive-like yellow-green drupes containing oil-rich seeds.",
    category: "Antimicrobial & Dermatological Research",
    documentedParts: ["Leaves", "Bark", "Seeds"],
    traditionalUses:
      "Traditionally used across South and Southeast Asia for skin washes, oral hygiene twigs, and insect deterrence. In vitro and preclinical studies report antimicrobial, alpha-glucosidase inhibitory, and anti-inflammatory activities in leaf extracts; human clinical evidence remains limited.",
    traditionalPreparations:
      "Boiled leaf decoction for external dermatological wash; diluted cold-pressed seed oil strictly for external topical or agricultural use.",
    safetyNotes:
      "Neem seed oil is toxic if ingested—especially in infants and children (risk of Reye-like encephalopathy and hepatotoxicity). Avoid internal use during pregnancy or when attempting to conceive.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "WHO Monographs & International Pharmacognosy Literature",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/3190474",
    imageUrl: "/images/plants/neem.jpg",
    suggestedAuthenticationMethod: "Pinnate asymmetric leaflet inspection & HPLC quantification of azadirachtin/nimbin",
    references: VERIFIED_BOTANICAL_REFERENCES.neem,
  },

  calabash: {
    id: "calabash",
    slug: "calabash",
    commonName: "Calabash",
    scientificName: "Crescentia cujete L.",
    family: "Bignoniaceae",
    localNames: "Calabash Tree, Miracle Fruit (Philippines), Miracle Tree, Tree Gourd, Jícaro / Totumo / Güira (Latin America & Caribbean)",
    botanicalSynonyms: "Crescentia acuminata Kunth, Crescentia fasciculata Miers",
    botanicalDescription:
      "Small-to-medium evergreen tropical tree (6–10 m) of the family Bignoniaceae with wide-spreading branches, fascicled obovate-spatulate glossy leaves, cauliflorous greenish-white bell-shaped flowers borne directly on the trunk/branches, and large globose hard-shelled gourd-like fruits (15–25 cm diameter) filled with white pulp that darkens on air exposure.",
    taxonomicNote:
      "In the Philippines, Crescentia cujete L. is locally called 'Miracle Fruit' or 'Calabash'; it is botanically unrelated to West African miracle berry (Synsepalum dulcificum) or bottle gourd (Lagenaria siceraria).",
    category: "Ethnomedicinal, Antioxidant & Preclinical Research",
    documentedParts: ["Fruits", "Leaves", "Flowers", "Bark", "Seeds"],
    traditionalUses:
      "Ethnobotanical surveys document distinct plant-part uses across regions: in the Caribbean, Mexico, and Brazil, boiled fruit pulp syrups are used traditionally for respiratory complaints (asthma, bronchitis, cough); in the Philippines and Trinidad & Tobago, leaf and fruit decoctions are used in folk practice for hypertension and general wellness; leaves are applied externally for wounds. Traditional use does NOT establish clinical efficacy; current scientific evidence consists primarily of phytochemical isolations (furanonaphthoquinones from wood/bark, flavonoids and phenolic acids from fruit/leaves), in silico modeling, in vitro antimicrobial/cytotoxicity assays, and preclinical rodent studies of fermented fruit pulp.",
    traditionalPreparations:
      "Traditional preparations vary by region and plant part: boiled/fermented fruit pulp decoctions or syrups (never raw unrefined pulp), leaf decoctions, or external leaf poultices. Standardized clinical dosing protocols are not established.",
    safetyNotes:
      "Caution required: fruit and seed extracts have documented traditional uterotonic/abortifacient use and must be strictly avoided during pregnancy. Raw unrefined fruit pulp can cause purgative gastrointestinal irritation (nausea, vomiting, diarrhea), and high-dose crude extracts have shown cytotoxicity in laboratory assays. Do not substitute traditional concoctions for clinical care.",
    isPitahc: false,
    verificationStatus: "VERIFIED",
    pharmacopeiaStatus: "Verified Botanical Taxonomy & Preclinical/Ethnobotanical Literature (Not Yet Clinically Validated)",
    sourceOrganization: "GBIF Backbone Taxonomy & PubMed Indexed Literature",
    sourceUrl: "https://www.gbif.org/species/5415081",
    imageUrl: "/images/plants/calabash.jpg",
    suggestedAuthenticationMethod: "Fascicled obovate leaf & cauliflorous fruit morphology verification + LC-MS phenolic/iridoid profiling",
    references: VERIFIED_BOTANICAL_REFERENCES.calabash,
  },
};

/**
 * Standard plant parts taxonomy for multi-select
 */
export const STANDARD_PLANT_PARTS = [
  "Leaves",
  "Roots",
  "Stems",
  "Bark",
  "Flowers",
  "Fruits",
  "Seeds",
  "Rhizomes",
  "Bulbs",
  "Whole Plant",
  "Other",
] as const;

function attachImageMetadata(plant: BotanicalPlantRecord): BotanicalPlantRecord {
  const img = IMAGE_MANIFEST[plant.id];
  if (!img) return plant;
  return {
    ...plant,
    imageUrl: img.localImagePath || plant.imageUrl,
    imageSource: img.imageSource,
    imageSourceUrl: img.sourcePageUrl,
    imageAuthor: img.imageAuthor,
    imageLicense: img.imageLicense,
    imageAttribution: img.imageAttribution,
    imageVerified: img.imageVerified,
  };
}

/**
 * Resolve botanical record by slug, ID, scientific name, local name, or synonym
 */
export function getBotanicalPlantRecord(idOrName?: string | null): BotanicalPlantRecord | null {
  if (!idOrName) return null;
  const clean = idOrName.trim().toLowerCase();

  // 1. Direct ID match
  if (VERIFIED_BOTANICAL_REGISTRY[clean]) {
    return attachImageMetadata(VERIFIED_BOTANICAL_REGISTRY[clean]);
  }

  // 2. Match against common name, scientific name, local names, or synonyms
  for (const plant of Object.values(VERIFIED_BOTANICAL_REGISTRY)) {
    const sciClean = plant.scientificName.toLowerCase();
    const sciBinomial = sciClean.split(/\s+/).slice(0, 2).join(" ");
    if (
      plant.id === clean ||
      plant.slug === clean ||
      plant.commonName.toLowerCase() === clean ||
      sciClean === clean ||
      sciBinomial === clean ||
      clean.includes(plant.commonName.toLowerCase()) ||
      clean.includes(sciBinomial) ||
      plant.localNames.toLowerCase().includes(clean) ||
      plant.botanicalSynonyms.toLowerCase().includes(clean)
    ) {
      return attachImageMetadata(plant);
    }
  }

  return null;
}

/**
 * Retrieve all registered botanical plants
 */
export function getAllBotanicalPlants(): BotanicalPlantRecord[] {
  return Object.values(VERIFIED_BOTANICAL_REGISTRY).map(attachImageMetadata);
}

/**
 * Search botanical plants across common name, scientific name, local names, synonyms, family, and category
 */
export function searchBotanicalRegistry(query: string): BotanicalPlantRecord[] {
  const q = query.trim().toLowerCase();
  const all = getAllBotanicalPlants();
  if (!q) return all;
  return all.filter(
    (p) =>
      p.commonName.toLowerCase().includes(q) ||
      p.scientificName.toLowerCase().includes(q) ||
      p.localNames.toLowerCase().includes(q) ||
      p.botanicalSynonyms.toLowerCase().includes(q) ||
      p.family.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
  );
}
