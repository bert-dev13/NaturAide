"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import MobileAppHeader from "@/components/community/MobileAppHeader";
import {
  HealthSafetyHeader,
  HealthSafetyCard,
  HealthSafetyFooter,
} from "@/components/community/HealthSafetyLayout";
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Pill,
  Baby,
  Heart,
  UserCheck,
  Stethoscope,
  MapPin,
  ShieldAlert,
  FileWarning,
} from "lucide-react";
import {
  getScreeningSeverity,
  ScreeningSeverity,
} from "@/lib/safety-rules";

interface ScreeningRecord {
  evaluationResult?: string;
  severity?: string;
  reasonSummary?: string;
  [key: string]: unknown;
}

const PRECAUTIONS = [
  {
    title: "Prescription Interactions",
    status: "Precaution",
    tone: "amber" as const,
    icon: Pill,
    body: "Herbs like Sambong and Ampalaya can alter prescription drug levels. Space doses by 2+ hours and tell your doctor.",
  },
  {
    title: "Pregnancy & Breastfeeding",
    status: "Precaution",
    tone: "amber" as const,
    icon: Heart,
    body: "Active botanicals can cross the placenta or enter breast milk. Avoid concentrated extracts without obstetric clearance.",
  },
  {
    title: "Infants & Young Children",
    status: "Seek Care",
    tone: "rose" as const,
    icon: Baby,
    body: "Under age 2, liver and kidney enzymes are immature. Never give herbal decoctions without pediatric direction.",
  },
  {
    title: "Older Adults (65+)",
    status: "Precaution",
    tone: "amber" as const,
    icon: UserCheck,
    body: "Maintenance medicines increase sensitivity. Start with lower strengths and monitor blood pressure and sugar.",
  },
  {
    title: "Kidney & Liver Conditions",
    status: "Seek Care",
    tone: "rose" as const,
    icon: Stethoscope,
    body: "Impaired organs can accumulate botanical compounds. Specialist medical clearance is strictly required.",
  },
  {
    title: "Preparation & Storage",
    status: "General Info",
    tone: "emerald" as const,
    icon: CheckCircle2,
    body: "Boil in enamel or glass pots (not aluminum) and consume fresh or discard after 24 hours.",
  },
];

const EMERGENCY_SIGNS = [
  "Sudden difficulty breathing or throat swelling",
  "Severe chest tightness, dizziness or fainting",
  "Coughing up blood or dark vomiting",
  "High fever persisting longer than 3 days",
];

interface RationaleFactor {
  label: string;
  tone: "rose" | "amber";
  icon: typeof AlertTriangle;
  text: string;
}

/** Parses screening.reasonSummary into grouped, scannable clinical factor items without altering text. */
function parseRationaleFactors(summary: string): {
  factors: RationaleFactor[];
  closingNote: string | null;
} {
  const sentences = summary
    .split(/(?<=\.)\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const factors: RationaleFactor[] = [];
  let closingNote: string | null = null;

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();

    if (/^professional medical advice is required\.?$/i.test(sentence)) {
      closingNote = sentence;
      continue;
    }

    let label = "Safety Factor";
    let tone: "rose" | "amber" = "rose";
    let icon: typeof AlertTriangle = AlertCircle;

    if (lower.includes("acute") || lower.includes("severe symptoms") || lower.includes("breathing") || lower.includes("chest")) {
      label = "Acute Symptoms";
      tone = "rose";
      icon = AlertTriangle;
    } else if (lower.includes("pregnancy") || lower.includes("breastfeeding") || lower.includes("uterine") || lower.includes("breastmilk")) {
      label = "Pregnancy & Nursing";
      tone = "amber";
      icon = Heart;
    } else if (lower.includes("kidney") || lower.includes("liver") || lower.includes("organ")) {
      label = "Kidney & Liver";
      tone = "rose";
      icon = Stethoscope;
    } else if (lower.includes("blood thinner") || lower.includes("anticoagulant") || lower.includes("platelet") || lower.includes("medication")) {
      label = "Drug Interaction";
      tone = "rose";
      icon = Pill;
    } else if (lower.includes("infant") || lower.includes("pediatric") || lower.includes("under 2")) {
      label = "Infant Safety";
      tone = "amber";
      icon = Baby;
    } else if (lower.includes("senior") || lower.includes("65") || lower.includes("older adult")) {
      label = "Senior Safety";
      tone = "amber";
      icon = UserCheck;
    } else if (lower.includes("allerg")) {
      label = "Plant Allergy";
      tone = "amber";
      icon = ShieldAlert;
    }

    // Merge consecutive sentences belonging to the same clinical factor
    const prev = factors[factors.length - 1];
    if (prev && prev.label === label) {
      prev.text = `${prev.text} ${sentence}`;
    } else {
      factors.push({ label, tone, icon, text: sentence });
    }
  }

  return { factors, closingNote };
}

export default function ProfessionalGuidancePage() {
  const shouldReduceMotion = useReducedMotion();
  const [screening, setScreening] = useState<ScreeningRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch("/api/community/screening");
        const data = await res.json();
        if (data.success && data.screening) {
          setScreening(data.screening);
        }
      } catch (err) {
        console.error("Failed to fetch screening guidance status:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStatus();
  }, []);

  const severity: ScreeningSeverity = getScreeningSeverity(screening);
  const isEligibleDashboardUser = screening?.evaluationResult === "ELIGIBLE_TO_CONTINUE";

  if (loading) {
    return (
      <div className="flex flex-col min-h-dvh items-center justify-center space-y-3 px-4">
        <Loader2 className="w-7 h-7 text-emerald-700 animate-spin" />
        <p className="text-xs text-[#52796f] font-semibold">Loading your health safety result...</p>
      </div>
    );
  }

  const cardTone =
    severity === "severe"
      ? "danger"
      : severity === "moderate"
      ? "caution"
      : "botanical";

  const { factors: rationaleFactors, closingNote: rationaleClosing } = screening?.reasonSummary
    ? parseRationaleFactors(screening.reasonSummary)
    : { factors: [], closingNote: null };

  return (
    <div className={`flex flex-col ${isEligibleDashboardUser ? "min-h-screen bg-[#faf9f5]" : "min-h-dvh"}`}>
      {isEligibleDashboardUser ? (
        <MobileAppHeader
          showBack={true}
          backHref="/community/profile"
          title="Safety Guidance"
          subtitle="Important herbal consultation notice"
        />
      ) : (
        <HealthSafetyHeader
          subtitle="Health Safety Result"
          badge={
            severity === "severe" ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-red-600 text-white text-[11px] sm:text-xs font-bold shadow-sm shadow-rose-600/25">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-200 animate-pulse shrink-0" />
                <span>High Risk</span>
              </span>
            ) : severity === "moderate" ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] sm:text-xs font-bold shadow-sm shadow-amber-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-100 shrink-0" />
                <span>Caution</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] sm:text-xs font-bold shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 shrink-0" />
                <span>Low Risk</span>
              </span>
            )
          }
        />
      )}

      <div
        className={`flex-1 px-3.5 sm:px-6 ${
          isEligibleDashboardUser
            ? "py-4 pb-28 max-w-4xl mx-auto w-full"
            : "py-3.5 sm:py-5 pb-6"
        } flex flex-col justify-between gap-4`}
      >
        <HealthSafetyCard tone={cardTone} className="divide-y divide-emerald-100/80">
          {/* 1. COMPACT GRADIENT MAIN RESULT & PRIMARY ACTION */}
          {severity === "severe" && (
            <div className="relative px-4 py-4 sm:px-6 sm:py-4 bg-gradient-to-r from-[#881337] via-[#a31542] to-[#be123c] text-white overflow-hidden">
              <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-rose-400/25 blur-2xl" />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/18 border border-white/25 text-white text-[10px] font-extrabold">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-200 animate-ping shrink-0" />
                      <span>High Risk</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-100/90">
                      <ShieldAlert className="w-3 h-3 shrink-0" />
                      <span>Safety Precaution Active</span>
                    </span>
                  </div>
                  <h1 className="font-heading font-extrabold text-[clamp(1.1rem,3vw,1.35rem)] text-white tracking-tight leading-snug">
                    Professional Care Is Recommended
                  </h1>
                  <p className="text-[11.5px] sm:text-xs text-rose-100/90 leading-snug max-w-xl">
                    Your responses require medical attention. Herbal suggestions are restricted.
                  </p>
                </div>

                <motion.div
                  className="shrink-0"
                  whileHover={shouldReduceMotion ? undefined : { y: -1, scale: 1.01 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                >
                  <Link
                    href="/community/facilities"
                    className="min-h-10 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-rose-50 text-rose-900 text-xs font-extrabold shadow-md shadow-black/15 transition-all group whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>Find Nearby Facilities</span>
                    <ArrowRight className="w-3.5 h-3.5 text-rose-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </motion.div>
              </div>
            </div>
          )}

          {severity === "moderate" && (
            <div className="relative px-4 py-5 sm:px-6 sm:py-6 bg-gradient-to-br from-amber-700 via-amber-600 to-orange-600 text-white overflow-hidden space-y-3.5">
              <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-amber-300/20 blur-3xl" />
              <div className="relative z-10 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/18 border border-white/25 text-white text-[11px] font-extrabold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Caution</span>
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
                  Safety Precaution Active
                </span>
              </div>
              <div className="relative z-10 space-y-1.5">
                <h1 className="font-heading font-extrabold text-[clamp(1.25rem,3.6vw,1.6rem)] text-white tracking-tight leading-snug">
                  Caution Recommended
                </h1>
                <p className="text-xs sm:text-sm text-amber-50/95 leading-relaxed bg-black/15 border border-white/15 rounded-2xl p-3.5">
                  Based on your screening responses, NaturAide cannot provide recommendation-oriented herbal guidance at this time. You may still access general educational herbal information.
                </p>
              </div>
            </div>
          )}

          {severity === "low" && (
            <div className="relative px-4 py-5 sm:px-6 sm:py-6 bg-gradient-to-br from-[#0e3424] via-[#134a34] to-[#0f5c4a] text-white overflow-hidden space-y-3">
              <div className="relative z-10 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-100 text-[11px] font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Low Risk</span>
                </span>
              </div>
              <div className="relative z-10 space-y-1.5">
                <h1 className="font-heading font-extrabold text-[clamp(1.25rem,3.6vw,1.6rem)] text-white tracking-tight leading-snug">
                  Safe to Explore Educational Guides
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                  Your profile meets standard safety eligibility for educational and traditional herbal wellness guidance.
                </p>
              </div>
            </div>
          )}

          {/* 2. SCANNABLE SAFETY RATIONALE (COMPACT FACTOR GRID) */}
          {(rationaleFactors.length > 0 || rationaleClosing) && (
            <section className="px-4 py-4 sm:px-6 sm:py-5 bg-gradient-to-br from-rose-50/55 via-white to-amber-50/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                      severity === "severe"
                        ? "bg-rose-100 border-rose-200 text-rose-700"
                        : severity === "moderate"
                        ? "bg-amber-100 border-amber-200 text-amber-700"
                        : "bg-emerald-100 border-emerald-200 text-emerald-700"
                    }`}
                  >
                    <FileWarning className="w-4 h-4" />
                  </span>
                  <h2 className="font-heading font-extrabold text-sm sm:text-[15px] text-[#0f3828]">
                    Why professional care is recommended
                  </h2>
                </div>
                {rationaleFactors.length > 0 && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100/90 text-rose-800 border border-rose-200 shrink-0">
                    {rationaleFactors.length} {rationaleFactors.length === 1 ? "Factor" : "Factors"} Flagged
                  </span>
                )}
              </div>

              {rationaleFactors.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rationaleFactors.map((factor, idx) => {
                    const FactorIcon = factor.icon;
                    const isRose = factor.tone === "rose";
                    return (
                      <motion.div
                        key={`${factor.label}-${idx}`}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: idx * 0.04 }}
                        whileHover={shouldReduceMotion ? undefined : { y: -1.5 }}
                        className={`p-3 rounded-2xl border bg-white/95 shadow-2xs transition-all space-y-1.5 ${
                          isRose
                            ? "border-rose-200/85 hover:border-rose-300"
                            : "border-amber-200/85 hover:border-amber-300"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                              isRose
                                ? "bg-rose-50 border-rose-200 text-rose-600"
                                : "bg-amber-50 border-amber-200 text-amber-700"
                            }`}
                          >
                            <FactorIcon className="w-3.5 h-3.5" />
                          </span>
                          <span
                            className={`text-[11px] font-extrabold uppercase tracking-wide ${
                              isRose ? "text-rose-900" : "text-amber-900"
                            }`}
                          >
                            {factor.label}
                          </span>
                        </div>
                        <p className="text-[11.5px] sm:text-xs text-[#3b5247] leading-relaxed break-words">
                          {factor.text}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {rationaleClosing && (
                <div className="px-3 py-2 rounded-xl bg-rose-100/70 border border-rose-200/90 flex items-center gap-2 text-xs font-bold text-rose-900">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  <span>{rationaleClosing}</span>
                </div>
              )}
            </section>
          )}

          {/* 3. USE HERBAL REMEDIES SAFELY (HIGH-CONTRAST COMPACT CARDS) */}
          <section className="px-4 py-4 sm:px-6 sm:py-5 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading font-extrabold text-sm sm:text-base text-[#0f3828]">
                Use Herbal Remedies Safely
              </h2>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 shrink-0">
                6 Guidelines
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRECAUTIONS.map((item, idx) => {
                const Icon = item.icon;
                const surfaceClass =
                  item.tone === "rose"
                    ? "bg-rose-50/85 border-rose-200 border-l-4 border-l-rose-500 hover:bg-rose-50"
                    : item.tone === "amber"
                    ? "bg-amber-50/80 border-amber-200 border-l-4 border-l-amber-500 hover:bg-amber-50"
                    : "bg-emerald-50/80 border-emerald-200 border-l-4 border-l-emerald-600 hover:bg-emerald-50";
                const iconBoxClass =
                  item.tone === "rose"
                    ? "bg-rose-600 text-white"
                    : item.tone === "amber"
                    ? "bg-amber-600 text-white"
                    : "bg-emerald-600 text-white";
                const badgeClass =
                  item.tone === "rose"
                    ? "bg-rose-600/12 text-rose-900 border-rose-300"
                    : item.tone === "amber"
                    ? "bg-amber-600/12 text-amber-950 border-amber-300"
                    : "bg-emerald-600/12 text-emerald-900 border-emerald-300";

                return (
                  <motion.div
                    key={item.title}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: idx * 0.035 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    className={`p-3 rounded-xl border transition-all duration-200 hover:shadow-sm space-y-1.5 ${surfaceClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${iconBoxClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <h3 className="font-heading font-extrabold text-xs sm:text-[13px] text-[#0f291e]">
                          {item.title}
                        </h3>
                      </div>
                      <span
                        className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${badgeClass}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-[11.5px] sm:text-xs font-medium text-[#243d32] leading-snug">
                      {item.body}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* 4. EMERGENCY GUIDANCE (COMPACT & CENTERED CTA) */}
          <section className="px-4 py-4 sm:px-6 bg-white">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.08 }}
              className="rounded-2xl bg-gradient-to-br from-rose-50/90 via-[#fff7f7] to-rose-50/60 border border-rose-200 border-l-4 border-l-rose-600 p-3.5 sm:p-4 space-y-3 shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-heading font-extrabold text-xs sm:text-sm text-rose-950 leading-snug">
                    When to Seek Emergency or Immediate Care
                  </h2>
                  <p className="text-[11px] sm:text-xs text-rose-900/90 leading-snug">
                    Stop any herbal remedy and seek emergency care immediately if you notice:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {EMERGENCY_SIGNS.map((sign) => (
                  <div
                    key={sign}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 border border-rose-200/80 text-[11.5px] sm:text-xs text-rose-950 font-semibold shadow-2xs"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />
                    <span className="leading-snug">{sign}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-center pt-1">
                <motion.div
                  className="w-full sm:w-auto"
                  whileHover={shouldReduceMotion ? undefined : { y: -1, scale: 1.01 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                >
                  <Link
                    href="/community/facilities"
                    className="min-h-10 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2 rounded-full bg-gradient-to-r from-[#0f3828] via-[#15603e] to-[#0f766e] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-900/20 transition-all group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                    <span>Locate Nearby Healthcare Facilities</span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-200 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          </section>

          {/* 5. INTEGRATED BOTTOM ACTION BAR: RETAKE HEALTH SCREENING */}
          <div className="px-4 py-4 sm:px-6 bg-gradient-to-r from-[#f5faf7] via-[#fafcf9] to-[#f2f9f5] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <div>
              <h3 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f3828]">
                Need to update your health profile?
              </h3>
              <p className="text-[11.5px] sm:text-xs text-[#4f7264]">
                If your medication or health circumstances have changed, you can retake the screening anytime.
              </p>
            </div>

            <motion.div
              className="w-full sm:w-auto shrink-0"
              whileHover={shouldReduceMotion ? undefined : { y: -1 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            >
              <Link
                href="/community/screening?retake=true"
                className="min-h-11 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-emerald-200 bg-white hover:bg-emerald-50 text-xs sm:text-sm font-bold text-[#0f3828] shadow-2xs transition-colors group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-700 transition-transform duration-300 group-hover:rotate-180" />
                <span>Retake Health Screening</span>
              </Link>
            </motion.div>
          </div>
        </HealthSafetyCard>

        {!isEligibleDashboardUser && <HealthSafetyFooter />}
      </div>
    </div>
  );
}
