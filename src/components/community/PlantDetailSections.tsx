"use client";

import React, { useState } from "react";
import RecordImage from "@/components/community/RecordImage";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FlaskConical,
  Leaf,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import RelatedProductsSection, { RelatedProductItem } from "@/components/community/RelatedProductsSection";
import { toastSuccess } from "@/lib/toast";
import { Bookmark2DIcon } from "./CommunityIcons2D";

export interface PlantDetailSectionsProps {
  plant: {
    id: string;
    slug: string;
    commonName: string;
    scientificName: string;
    category: string;
    simpleUse: string;
    badge?: string;
    imageUrl?: string;
    imageAttribution?: string | null;
    preparation?: string;
    safetyNote?: string;
    botanical_synonyms?: string | null;
    local_names?: string | null;
    plant_parts_used?: string | null;
    source_organization?: string | null;
    source_url?: string | null;
    source_verified?: number | boolean | null;
    source_verified_at?: string | null;
    is_pitahc?: number | boolean | null;
    isSaved: boolean;
  };
  guide: {
    about?: string;
    traditionalUses?: string;
    whatResearchSays?: string;
    commonPreparation?: string;
    safetyInformation?: string;
    whoShouldBeCareful?: string;
    medicineInteractions?: string;
    whenToConsultDoctor?: string;
    verifiedBy?: string;
    preclinical_evidence?: string | null;
    clinical_evidence?: string | null;
    contraindications?: string | null;
    documented_uses?: string | null;
  } | null;
  references?: Array<{
    id: string | number;
    title: string;
    authors?: string;
    year?: number;
    journalSource?: string;
    doiOrUrl?: string;
    studyType?: string;
    plantOrCompound?: string;
    keyFindings?: string;
    pubmedId?: string;
    doi?: string;
    source_verified?: number | boolean;
    evidence_scope?: string;
    botanical_identity_verified?: number | boolean;
  }>;
  products?: RelatedProductItem[];
  preparations?: Array<{
    id: string;
    title: string;
    preparation_type: string;
    plant_part_used: string;
    referenceCount: number;
    traditional_use_context?: string;
    description?: string;
  }>;
  preparationReferences?: Array<{
    id: string | number;
    preparation_id: string;
    scientific_reference_id?: string | null;
    source_type?: string;
    source_title: string;
    organization_or_authors?: string;
    publication_year?: number;
    doi_or_pmid?: string;
    source_url?: string;
  }>;
}

interface UnifiedCitation {
  id: string;
  title: string;
  authorsOrOrg?: string;
  year?: number;
  journalOrSource?: string;
  badge: string;
  url?: string;
}

export default function PlantDetailSections({
  plant,
  guide,
  references = [],
  products = [],
  preparations = [],
  preparationReferences = [],
}: PlantDetailSectionsProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isSaved, setIsSaved] = useState(plant.isSaved);
  const [saving, setSaving] = useState(false);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [showReferences, setShowReferences] = useState(false);

  const handleToggleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/community/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "plant", id: plant.id }),
      });
      const data = await res.json();
      if (data.success) {
        setIsSaved(data.saved);
        toastSuccess(data.saved ? "Saved to My Guide" : "Removed from Saved");
      }
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setSaving(false);
    }
  };

  // Extract Documented Uses
  const documentedUsesList = React.useMemo(() => {
    const list: Array<{ title: string; desc: string }> = [];
    if (guide?.documented_uses?.trim()) {
      guide.documented_uses.split(/[,;•|]/).forEach((u) => {
        const trimmed = u.trim();
        if (trimmed && trimmed.length > 2) {
          list.push({
            title: trimmed,
            desc: "Documented in Philippine herbal pharmacopeia.",
          });
        }
      });
    }
    if (list.length === 0 && guide?.clinical_evidence?.trim()) {
      guide.clinical_evidence.split(/[,;•|]/).forEach((u) => {
        const trimmed = u.trim().replace(/^Anti[-]?/i, "").replace(/[()]/g, "");
        if (trimmed && trimmed.length > 2) {
          list.push({
            title: trimmed,
            desc: "Supported by clinical observations and research.",
          });
        }
      });
    }
    if (list.length === 0 && guide?.traditionalUses?.trim()) {
      const phrases = guide.traditionalUses
        .split(/[,.]/)
        .map((w) => w.trim())
        .filter((w) => w.length > 3 && w.length < 45);
      phrases.slice(0, 4).forEach((w) => {
        list.push({
          title: w,
          desc: "Documented traditional community application.",
        });
      });
    }
    if (list.length === 0 && plant.category) {
      list.push({
        title: plant.category,
        desc: plant.simpleUse || "Documented traditional medicinal use.",
      });
    }
    return list.slice(0, 5);
  }, [guide, plant.category, plant.simpleUse]);

  // Unified list of ALL verified citations (official monograph + scientific references + preparation references)
  const allVerifiedCitations = React.useMemo<UnifiedCitation[]>(() => {
    const list: UnifiedCitation[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: UnifiedCitation) => {
      const key = item.title.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(item);
    };

    // 1. Official PITAHC / DOH Monograph
    pushUnique({
      id: "official-monograph",
      title: `${
        plant.source_organization ||
        "Philippine Institute of Traditional and Alternative Health Care (PITAHC)"
      } Official Monograph`,
      authorsOrOrg: "Department of Health (DOH) & PITAHC",
      year: 2026,
      badge: "Official Monograph",
      url: plant.source_url || "https://pitahc.gov.ph/herbs-directory/",
    });

    // 2. Verified Scientific References
    references.forEach((r) => {
      pushUnique({
        id: `sci-${r.id}`,
        title: r.title,
        authorsOrOrg: r.authors,
        year: r.year,
        journalOrSource: r.journalSource,
        badge: r.studyType || "Scientific Study",
        url: r.doiOrUrl || (r.doi ? `https://doi.org/${r.doi}` : undefined),
      });
    });

    // 3. Preparation References
    preparationReferences.forEach((pr) => {
      const formattedType = (pr.source_type || "Preparation Reference")
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());

      pushUnique({
        id: `prep-${pr.id}`,
        title: pr.source_title,
        authorsOrOrg: pr.organization_or_authors,
        year: pr.publication_year,
        journalOrSource: pr.doi_or_pmid,
        badge: formattedType,
        url: pr.source_url,
      });
    });

    return list;
  }, [references, preparationReferences, plant.source_organization, plant.source_url]);

  const totalVerifiedSources = allVerifiedCitations.length;

  // Top verified precautions
  const topPrecautions = React.useMemo(() => {
    const items: string[] = [];

    if (guide?.contraindications?.trim()) {
      items.push(`Contraindications: ${guide.contraindications.trim()}`);
    }

    const safetyText = guide?.safetyInformation || plant.safetyNote || "";
    if (safetyText) {
      const sentences = safetyText
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 10);
      for (const s of sentences) {
        if (items.length >= 3) break;
        if (!items.includes(s)) {
          items.push(s);
        }
      }
    }

    if (items.length === 0) {
      items.push(
        "Consult a licensed health professional before use if taking prescription medications, or if pregnant or nursing."
      );
    }

    return items.slice(0, 4);
  }, [guide, plant.safetyNote]);

  const quickOverviewText = React.useMemo(() => {
    if (guide?.about?.trim()) {
      const sentences = guide.about
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      return sentences.slice(0, 3).join(" ");
    }
    return plant.simpleUse || "Documented Philippine medicinal plant validated for community health.";
  }, [guide, plant.simpleUse]);

  const primaryPlantPart = plant.plant_parts_used || preparations[0]?.plant_part_used || "Leaves";
  const hasSynonymsOrLocal = Boolean(plant.botanical_synonyms || plant.local_names);

  return (
    <div className="min-h-screen bg-[#faf9f5] text-[#0f2c20] pb-24">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#0a2319]/95 via-[#103426]/95 to-[#154232]/95 backdrop-blur-md border-b border-emerald-800/60 shadow-[0_6px_20px_-8px_rgba(10,35,25,0.45)] px-4 py-2.5">
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-2">
          <Link
            href="/community/herbal-guide"
            className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-emerald-50 border border-white/15 transition-colors"
            aria-label="Back to Herbal Guide"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-300" />
            <span>Herbal Guide</span>
          </Link>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="font-heading font-black text-sm text-white truncate max-w-[180px] tracking-tight">
              {plant.commonName}
            </span>
          </div>

          <motion.button
            type="button"
            whileHover={shouldReduceMotion ? {} : { scale: 1.05 }}
            whileTap={shouldReduceMotion ? {} : { scale: 0.93 }}
            onClick={handleToggleSave}
            disabled={saving}
            aria-label={isSaved ? "Saved in My Guide" : "Save to My Guide"}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer border ${
              isSaved
                ? "bg-amber-400/20 text-amber-300 border-amber-300/40"
                : "bg-white/10 border-white/15 text-emerald-50 hover:bg-white/18"
            }`}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-300" />
            ) : (
              <Bookmark2DIcon size={17} isSaved={isSaved} />
            )}
          </motion.button>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-4 sm:space-y-5">
        {/* 1. COMPACT PLANT HERO */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-white border border-[#d9e7de] overflow-hidden shadow-[0_8px_28px_-14px_rgba(15,44,32,0.16)]"
        >
          <div className="relative h-44 sm:h-52 w-full bg-[#eef4f0] overflow-hidden group">
            <RecordImage
              kind="plant"
              src={plant.imageUrl}
              alt={plant.commonName}
              priority
              sizes="(max-width: 640px) 100vw, 896px"
              className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071f16]/90 via-[#0c2d20]/30 to-transparent" />

            <div className="absolute top-3 left-3.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/85 backdrop-blur-md text-emerald-100 text-[10px] font-bold border border-emerald-400/30">
                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                <span>PITAHC Reference</span>
              </span>
            </div>

            <div className="absolute bottom-3 left-4 right-4 text-white space-y-0.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-400/20 backdrop-blur-sm border border-emerald-300/25 text-[10px] font-bold uppercase tracking-wider text-emerald-200 mb-0.5">
                {plant.category}
              </span>
              <h1 className="font-heading font-black text-xl sm:text-2xl tracking-tight leading-tight">
                {plant.commonName}
              </h1>
              <p className="text-emerald-100/90 italic text-xs font-medium">
                {plant.scientificName}
              </p>
            </div>
          </div>

          {/* Vibrant Deep-Botanical AI Strip */}
          <div className="px-4 py-2.5 bg-gradient-to-r from-[#0c281d] via-[#134231] to-[#11423e] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <p className="text-xs font-semibold text-emerald-50 truncate">
                Have a question about <span className="font-bold text-white">{plant.commonName}</span>?
              </p>
            </div>

            <motion.div
              whileHover={shouldReduceMotion ? {} : { scale: 1.03 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.96 }}
              className="shrink-0"
            >
              <Link
                href={`/community/ask?plant=${plant.id}`}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-[#0f2c20] text-[11px] font-extrabold transition-colors"
              >
                <span>Ask NaturAide</span>
                <ArrowRight className="w-3 h-3 text-emerald-700" />
              </Link>
            </motion.div>
          </div>
        </motion.section>

        {/* 2. COLOR-CODED 4-CELL ANCHOR STRIP */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06, ease: "easeOut" }}
          className="w-full rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#e8f0ea]">
            <a
              href="#documented-uses"
              className="group relative bg-white hover:bg-emerald-50/70 p-3.5 flex items-center gap-2.5 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Leaf className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Primary Use
                </span>
                <p className="font-heading font-extrabold text-xs text-[#0f2c20] truncate mt-0.5">
                  {plant.category}
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500/70 group-hover:text-emerald-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </a>

            <a
              href="#preparation"
              className="group relative bg-white hover:bg-amber-50/70 p-3.5 flex items-center gap-2.5 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Preparation
                </span>
                <p className="font-heading font-extrabold text-xs text-[#0f2c20] truncate mt-0.5">
                  {preparations.length === 1 ? "1 Method" : `${preparations.length || 1} Methods`}
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-500/70 group-hover:text-amber-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </a>

            <a
              href="#safety"
              className="group relative bg-white hover:bg-rose-50/60 p-3.5 flex items-center gap-2.5 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-rose-100/80 text-rose-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  Precautions
                </span>
                <p className="font-heading font-extrabold text-xs text-[#0f2c20] truncate mt-0.5">
                  Safety Notes
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-500/70 group-hover:text-rose-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </a>

            <a
              href="#evidence"
              onClick={() => setShowReferences(true)}
              className="group relative bg-white hover:bg-teal-50/70 p-3.5 flex items-center gap-2.5 transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-teal-100/80 text-teal-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  Evidence
                </span>
                <p className="font-heading font-extrabold text-xs text-[#0f2c20] truncate mt-0.5 tabular-nums">
                  {totalVerifiedSources} Verified
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-teal-500/70 group-hover:text-teal-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
            </a>
          </div>
        </motion.section>

        {/* 3. ABOUT SECTION */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-emerald-100/90 bg-gradient-to-r from-emerald-50/80 via-emerald-50/25 to-white flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" />
            </div>
            <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight">
              About {plant.commonName}
            </h2>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <p className="text-xs sm:text-sm text-[#355246] leading-relaxed font-medium">
              {quickOverviewText}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="px-3.5 py-3 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                  Plant Part Used
                </span>
                <p className="font-heading font-bold text-[#0f2c20] text-xs sm:text-sm mt-0.5">
                  {primaryPlantPart}
                </p>
              </div>

              <div className="px-3.5 py-3 rounded-xl bg-teal-50/50 border border-teal-200/60">
                <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider block">
                  Monograph Source
                </span>
                <p className="font-heading font-bold text-[#0f2c20] text-xs sm:text-sm mt-0.5 truncate">
                  {plant.source_organization || "PITAHC / DOH"}
                </p>
              </div>
            </div>

            {hasSynonymsOrLocal && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowMoreInfo((prev) => !prev)}
                  aria-expanded={showMoreInfo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/80 text-xs font-bold text-emerald-900 border border-emerald-200/70 cursor-pointer transition-colors"
                >
                  <span>
                    {showMoreInfo ? "Hide synonyms & regional names" : "Synonyms & regional names"}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showMoreInfo ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {showMoreInfo && (
                    <motion.div
                      initial={shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200/60 space-y-2 text-xs">
                        {plant.botanical_synonyms && (
                          <div>
                            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                              Botanical Synonyms
                            </span>
                            <p className="text-[#0f2c20] italic mt-0.5">{plant.botanical_synonyms}</p>
                          </div>
                        )}
                        {plant.local_names && (
                          <div>
                            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                              Local / Regional Names
                            </span>
                            <p className="text-[#0f2c20] mt-0.5">{plant.local_names}</p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.section>

        {/* 4. DOCUMENTED USES */}
        <motion.section
          id="documented-uses"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-emerald-100/90 bg-gradient-to-r from-teal-50/75 via-emerald-50/30 to-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight">
                Documented Uses
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-100/80 text-teal-900 text-[10px] font-extrabold tabular-nums">
              {documentedUsesList.length}
            </span>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {documentedUsesList.map((item, idx) => (
              <motion.div
                key={idx}
                whileHover={shouldReduceMotion ? {} : { y: -2 }}
                transition={{ duration: 0.16 }}
                className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-50/50 to-white border border-emerald-200/60 hover:border-emerald-300 flex items-start gap-3 transition-colors"
              >
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 font-heading font-black text-xs">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#4b6a5e] mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* 5. TRADITIONAL PREPARATION */}
        <motion.section
          id="preparation"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-amber-100/90 bg-gradient-to-r from-amber-50/75 via-emerald-50/20 to-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight truncate">
                Traditional Preparation
              </h2>
            </div>

            <Link
              href={`/community/plants/${plant.slug}/preparation`}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-900 hover:text-[#0f2c20] transition-colors shrink-0"
            >
              <span>Full guide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-px bg-[#edf2ee]">
            <div className="bg-white hover:bg-emerald-50/40 p-4 space-y-1.5 transition-colors">
              <span className="inline-flex px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 text-[10px] font-black">
                01
              </span>
              <h4 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20]">
                Prepare
              </h4>
              <p className="text-xs text-[#52796f] leading-relaxed">
                Wash fresh or dried {primaryPlantPart.toLowerCase()} thoroughly.
              </p>
            </div>

            <div className="bg-white hover:bg-teal-50/40 p-4 space-y-1.5 transition-colors">
              <span className="inline-flex px-2 py-0.5 rounded-md bg-teal-100/80 text-teal-800 text-[10px] font-black">
                02
              </span>
              <h4 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20]">
                Measure
              </h4>
              <p className="text-xs text-[#52796f] leading-relaxed">
                Measure documented quantity as guided.
              </p>
            </div>

            <div className="bg-white hover:bg-amber-50/40 p-4 space-y-1.5 transition-colors">
              <span className="inline-flex px-2 py-0.5 rounded-md bg-amber-100/80 text-amber-800 text-[10px] font-black">
                03
              </span>
              <h4 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20]">
                Boil / Steep
              </h4>
              <p className="text-xs text-[#52796f] leading-relaxed">
                Simmer uncovered for 15 minutes, cool, and strain.
              </p>
            </div>

            <div className="bg-white hover:bg-emerald-50/40 p-4 space-y-1.5 transition-colors">
              <span className="inline-flex px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 text-[10px] font-black">
                04
              </span>
              <h4 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20]">
                Apply / Use
              </h4>
              <p className="text-xs text-[#52796f] leading-relaxed">
                Use within 24 hours per documented guidelines.
              </p>
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3 border-t border-[#edf2ee] bg-[#fafcf9]">
            <Link
              href={`/community/plants/${plant.slug}/preparation`}
              className="group w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0f2c20] via-emerald-900 to-teal-900 hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
            >
              <span>View Full Preparation Guide</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-300 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </motion.section>

        {/* 6. SAFETY & PRECAUTIONS */}
        <motion.section
          id="safety"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50/45 to-amber-50/80 border border-amber-300/80 overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-amber-200/70 bg-amber-100/45 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <h2 className="font-heading font-black text-sm sm:text-base text-amber-950 tracking-tight truncate">
                Before Using This Plant
              </h2>
            </div>

            <Link
              href="/community/screening?retake=true"
              className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-amber-300/70 text-[11px] font-extrabold text-amber-950 transition-colors shrink-0"
            >
              Check Interactions
            </Link>
          </div>

          <div className="p-4 sm:p-5 space-y-2.5">
            {topPrecautions.map((precaution, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 text-xs sm:text-[13px] text-amber-950/90 leading-relaxed"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                <span>{precaution}</span>
              </div>
            ))}
          </div>
        </motion.section>

        {/* 7. EVIDENCE & REFERENCES (WITH SMOOTH HIDE/SHOW ANIMATION) */}
        <motion.section
          id="evidence"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-30px" }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setShowReferences((prev) => !prev)}
            aria-expanded={showReferences}
            className="w-full px-4 sm:px-5 py-3.5 bg-gradient-to-r from-teal-50/80 via-sky-50/35 to-white hover:from-teal-50 hover:via-sky-50/60 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
                <FlaskConical className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight">
                  Evidence &amp; References
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-100/90 text-teal-900 text-[10px] font-extrabold tabular-nums">
                  {totalVerifiedSources} {totalVerifiedSources === 1 ? "Citation" : "Citations"}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-teal-200/80 text-[11px] font-extrabold text-teal-900 shrink-0">
              <span>{showReferences ? "Hide" : "Show"}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-teal-700 transition-transform duration-200 ${
                  showReferences ? "rotate-180" : ""
                }`}
              />
            </div>
          </button>

          <AnimatePresence initial={false}>
            {showReferences && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden border-t border-teal-100/80"
              >
                <div className="divide-y divide-[#edf2ee]">
                  {allVerifiedCitations.map((ref, idx) => (
                    <motion.div
                      key={ref.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.22, delay: shouldReduceMotion ? 0 : idx * 0.05 }}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 hover:bg-teal-50/35 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-5 h-5 rounded-md bg-teal-100/80 text-teal-900 inline-flex items-center justify-center text-[10px] font-black tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-[10px] font-bold text-emerald-900">
                            {ref.badge}
                          </span>
                          {ref.year && (
                            <span className="text-[10px] font-bold text-[#5f7d71] tabular-nums">
                              {ref.year}
                            </span>
                          )}
                        </div>

                        <h3 className="font-heading font-bold text-xs sm:text-[13px] text-[#0f2c20] leading-snug">
                          {ref.title}
                        </h3>

                        {(ref.authorsOrOrg || ref.journalOrSource) && (
                          <p className="text-[11px] text-[#5c786d] truncate">
                            {[ref.authorsOrOrg, ref.journalOrSource].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>

                      {ref.url && (
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 text-[11px] font-extrabold shrink-0 self-start sm:self-center transition-colors"
                        >
                          <span>Source</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        {/* 8. RELATED COMMERCIAL PRODUCTS */}
        {products && products.length > 0 && (
          <RelatedProductsSection products={products} plantName={plant.commonName} />
        )}
      </main>
    </div>
  );
}
