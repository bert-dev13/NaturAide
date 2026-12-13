"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import MobileAppHeader from "@/components/community/MobileAppHeader";
import {
  HealthSafetyHeader,
  HealthSafetyCard,
  HealthSafetyFooter,
} from "@/components/community/HealthSafetyLayout";
import {
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Heart,
  Stethoscope,
  Building2,
  Clock,
  Check,
  Baby,
  User,
  UserCheck,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import {
  getScreeningSeverity,
  getSeverityMeta,
  ScreeningSeverity,
} from "@/lib/safety-rules";
import {
  LeafShield2DIcon,
  ShieldAlert2DIcon,
  Hospital2DIcon,
} from "@/components/community/CommunityIcons2D";

const HEALTH_CONCERNS = [
  { id: "cough", label: "Cough, Colds & Breathing", icon: "🍃", iconBg: "bg-emerald-50 border-emerald-200", activeBg: "bg-gradient-to-r from-emerald-50 to-teal-50/70 border-emerald-500 shadow-emerald-500/15" },
  { id: "digestion", label: "Stomach & Digestive Comfort", icon: "🍵", iconBg: "bg-teal-50 border-teal-200", activeBg: "bg-gradient-to-r from-teal-50 to-emerald-50/70 border-teal-500 shadow-teal-500/15" },
  { id: "wellness", label: "Everyday Wellness & Energy", icon: "✨", iconBg: "bg-amber-50 border-amber-200", activeBg: "bg-gradient-to-r from-amber-50 to-emerald-50/60 border-amber-500 shadow-amber-500/15" },
  { id: "relaxation", label: "Relaxation, Sleep & Stress", icon: "🌙", iconBg: "bg-indigo-50 border-indigo-200", activeBg: "bg-gradient-to-r from-indigo-50 to-teal-50/60 border-indigo-400 shadow-indigo-500/15" },
  { id: "aches", label: "Minor Body Aches & Stiffness", icon: "🌱", iconBg: "bg-lime-50 border-lime-200", activeBg: "bg-gradient-to-r from-lime-50 to-emerald-50/70 border-lime-600 shadow-lime-500/15" },
  { id: "skin", label: "Minor Skin Relief", icon: "🌿", iconBg: "bg-emerald-50 border-emerald-200", activeBg: "bg-gradient-to-r from-emerald-50 to-lime-50/70 border-emerald-500 shadow-emerald-500/15" },
  { id: "other", label: "General Botanical Interest", icon: "📖", iconBg: "bg-sky-50 border-sky-200", activeBg: "bg-gradient-to-r from-sky-50 to-emerald-50/70 border-sky-500 shadow-sky-500/15" },
];

const AGE_GROUPS = [
  { id: "under-2", label: "Infant (Under 2 years old)", icon: Baby },
  { id: "2-17", label: "Child / Youth (2–17 years old)", icon: User },
  { id: "18-64", label: "Adult (18–64 years old)", icon: UserCheck },
  { id: "65-plus", label: "Senior Adult (65 years or older)", icon: HeartHandshake },
];

const SCREENING_STEPS = [
  { number: 1, shortLabel: "Goals & Age" },
  { number: 2, shortLabel: "Meds & Allergies" },
  { number: 3, shortLabel: "Health Safety" },
  { number: 4, shortLabel: "Review" },
];

const MEDICATION_OPTIONS = [
  { id: "blood-thinners", label: "Blood thinners / Anticoagulants (e.g. Warfarin, Aspirin, Clopidogrel)" },
  { id: "bp-cardiac", label: "Blood pressure / Heart medication or Prescription Diuretics" },
  { id: "diabetes", label: "Diabetes / Blood sugar medication" },
  { id: "inhalers", label: "Prescription asthma inhalers" },
  { id: "none", label: "No regular prescription medications" },
];

const ALLERGY_OPTIONS = [
  { id: "asteraceae", label: "Known allergy to daisy/sunflower plant family (Asteraceae - Sambong)" },
  { id: "lamiaceae", label: "Known allergy to mint family plants (Lamiaceae - Lagundi, Yerba Buena)" },
  { id: "none", label: "No known plant or botanical allergies" },
];

export default function HealthScreeningPage() {
  const shouldReduceMotion = useReducedMotion();
  // Wizard Step (1 to 4)
  const [step, setStep] = useState(1);
  const totalSteps = 4;

  // Neutral / Unanswered Form State (No pre-selected answers)
  const [ageGroup, setAgeGroup] = useState("");
  const [healthConcern, setHealthConcern] = useState("");
  const [selectedMeds, setSelectedMeds] = useState<string[]>([]);
  const [medDetails] = useState("");
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [allergyDetails] = useState("");
  const [isPregnantOrLactating, setIsPregnantOrLactating] = useState<boolean | null>(null);
  const [hasSevereSymptoms, setHasSevereSymptoms] = useState<boolean | null>(null);
  const [hasOrganFailure, setHasOrganFailure] = useState<boolean | null>(null);

  // Status State
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [existingScreening, setExistingScreening] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const fetchCurrentStatus = async () => {
      try {
        const res = await fetch("/api/community/screening");
        const data = await res.json();
        if (data.success && data.screening) {
          setExistingScreening(data.screening);

          // Direct route protection: if user already has completed screening and did not request retake, redirect immediately
          const isRetake =
            typeof window !== "undefined" &&
            (new URLSearchParams(window.location.search).get("retake") === "true" ||
             new URLSearchParams(window.location.search).get("force") === "true");
          if (!isRetake) {
            const dest =
              data.screening.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED"
                ? "/community/guidance"
                : "/community";
            window.location.href = dest;
            return;
          }
        }
      } catch (err) {
        console.error("Failed to load initial screening:", err);
      } finally {
        setLoadingInitial(false);
      }
    };
    fetchCurrentStatus();
  }, []);

  if (loadingInitial) {
    return (
      <div className="flex flex-col min-h-dvh items-center justify-center space-y-3 bg-transparent px-4">
        <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
        <p className="text-xs text-[#52796f] font-bold text-center">Verifying health safety records...</p>
      </div>
    );
  }

  const toggleMedication = (id: string) => {
    if (id === "none") {
      setSelectedMeds(["none"]);
      return;
    }
    const filtered = selectedMeds.filter((m) => m !== "none");
    if (filtered.includes(id)) {
      const next = filtered.filter((m) => m !== id);
      setSelectedMeds(next);
    } else {
      setSelectedMeds([...filtered, id]);
    }
  };

  const toggleAllergy = (id: string) => {
    if (id === "none") {
      setSelectedAllergies(["none"]);
      return;
    }
    const filtered = selectedAllergies.filter((a) => a !== "none");
    if (filtered.includes(id)) {
      const next = filtered.filter((a) => a !== id);
      setSelectedAllergies(next);
    } else {
      setSelectedAllergies([...filtered, id]);
    }
  };

  const canContinueStep1 = Boolean(healthConcern && ageGroup);
  const canContinueStep2 = selectedMeds.length > 0 && selectedAllergies.length > 0;
  const canContinueStep3 =
    isPregnantOrLactating !== null && hasSevereSymptoms !== null && hasOrganFailure !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!canContinueStep1 || !canContinueStep2 || !canContinueStep3) {
      setErrorMessage("Please answer all screening questions before submitting.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/community/screening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ageGroup,
          healthConcern,
          currentMedications: selectedMeds,
          medicationDetails: medDetails,
          knownAllergies: selectedAllergies,
          allergyDetails,
          isPregnantOrLactating: Boolean(isPregnantOrLactating),
          hasSevereSymptoms: Boolean(hasSevereSymptoms),
          hasOrganFailure: Boolean(hasOrganFailure),
        }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process health screening.");
      }

      // Immediate redirect using window.location for zero router-cache lag
      const destination =
        data.redirectUrl ||
        (data.evaluationResult === "ELIGIBLE_TO_CONTINUE" ? "/community" : "/community/guidance");

      window.location.href = destination;
    } catch (err: unknown) {
      setIsSubmitting(false);
      const msg = err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
      setErrorMessage(msg);
    }
  };

  const isRetakeMode = Boolean(
    existingScreening && existingScreening.evaluationResult === "ELIGIBLE_TO_CONTINUE"
  );

  return (
    <div className={`flex flex-col ${isRetakeMode ? "min-h-screen" : "min-h-dvh"}`}>
      {/* App Header: Shown only when retaking/editing screening from Profile/Settings.
          Initial onboarding renders a polished, contained standalone header. */}
      {isRetakeMode ? (
        <MobileAppHeader
          showBack={true}
          backHref="/community/profile"
          title="Health Safety Screening"
          subtitle="Update your safety screening"
        />
      ) : (
        <HealthSafetyHeader
          subtitle="Health Safety Onboarding"
          badge={
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] sm:text-xs font-bold shadow-sm shadow-emerald-600/20"
              aria-label={`Step ${step} of ${totalSteps}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-pulse shrink-0" />
              <span>
                Step {step} <span className="text-emerald-100 font-medium">/ {totalSteps}</span>
              </span>
            </div>
          }
        />
      )}

      <div className={`flex-1 px-3.5 sm:px-6 ${isRetakeMode ? "py-3.5" : "py-3.5 sm:py-5 pb-6"} flex flex-col justify-between gap-4`}>
        {/* SINGLE UNIFIED COMPACT ONBOARDING CONTAINER */}
        <HealthSafetyCard tone="botanical">
          {/* Vibrant Deep-Forest & Emerald Gradient Top Band */}
          <div className="relative px-4 py-4 sm:px-6 sm:py-5 bg-gradient-to-r from-[#0e3424] via-[#134a34] to-[#0f5c4a] text-white overflow-hidden space-y-3.5">
            {/* Soft luminous botanical accent glows */}
            <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-emerald-400/20 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-10 left-1/4 w-36 h-36 rounded-full bg-teal-300/15 blur-2xl" />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-emerald-100 shrink-0 shadow-sm">
                  <LeafShield2DIcon size={22} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-heading font-extrabold text-[clamp(1.05rem,3vw,1.35rem)] text-white tracking-tight leading-tight">
                      Let&apos;s Check What&apos;s Safe for You
                    </h1>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/30 backdrop-blur-xs shrink-0">
                      <Clock className="w-2.5 h-2.5 shrink-0" />
                      <span>~1 min</span>
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-emerald-100/85 mt-0.5">
                    Quick safety check before exploring herbal options.
                  </p>
                </div>
              </div>
            </div>

            {/* Animated 4-Step Progress Strip */}
            <div className="relative z-10 space-y-2">
              <div className="hidden sm:grid sm:grid-cols-4 gap-1.5">
                {SCREENING_STEPS.map((s) => {
                  const isDone = s.number < step;
                  const isCurrent = s.number === step;
                  return (
                    <div
                      key={s.number}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] transition-all duration-300 ${
                        isCurrent
                          ? "bg-white text-[#0f3828] border-white font-extrabold shadow-sm"
                          : isDone
                          ? "bg-emerald-400/20 border-emerald-300/35 text-emerald-50 font-semibold"
                          : "bg-white/8 border-white/15 text-emerald-100/70 font-medium"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-extrabold shrink-0 transition-all ${
                          isCurrent
                            ? "bg-gradient-to-br from-emerald-600 to-teal-600 text-white"
                            : isDone
                            ? "bg-emerald-400 text-[#0f3828]"
                            : "bg-white/15 text-emerald-100"
                        }`}
                      >
                        {isDone ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : s.number}
                      </span>
                      <span className="truncate">{s.shortLabel}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex sm:hidden items-center justify-between text-[11px]">
                <span className="font-bold text-white">{SCREENING_STEPS[step - 1]?.shortLabel}</span>
                <span className="font-semibold text-emerald-200">{Math.round((step / totalSteps) * 100)}%</span>
              </div>

              <div
                className="w-full h-2 rounded-full bg-white/15 overflow-hidden p-0.5"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={totalSteps}
                aria-label={`Onboarding progress: Step ${step} of ${totalSteps}`}
              >
                <motion.div
                  className="h-full bg-gradient-to-r from-lime-300 via-emerald-300 to-teal-200 rounded-full shadow-[0_0_10px_rgba(110,231,183,0.7)]"
                  initial={false}
                  animate={{ width: `${(step / totalSteps) * 100}%` }}
                  transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 26 }}
                />
              </div>
            </div>
          </div>

          {/* Warm Botanical Safety Notice Strip */}
          <div className="px-4 py-2.5 sm:px-6 bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-amber-50/50 border-b border-emerald-100 flex items-start sm:items-center gap-2 text-[11px] sm:text-xs text-[#1d4534]">
            <span className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <ShieldCheck className="w-3.5 h-3.5" />
            </span>
            <p className="leading-snug">
              <strong className="font-bold text-[#0f3828]">Why we ask:</strong>{" "}
              Determines whether herbal guidance is safe for you. NaturAide does not diagnose medical conditions.
            </p>
          </div>

          {/* Main Form Body Inside the Single Container */}
          <div className="p-4 sm:p-6 space-y-5">
            {/* Existing screening alert if already screened */}
            {existingScreening && step === 1 && (() => {
              const existingSev = getScreeningSeverity(existingScreening);
              const meta = getSeverityMeta(existingSev);

              return (
                <div
                  className={`p-3.5 rounded-2xl border ${meta.colorScheme.border} ${meta.colorScheme.borderAccent} ${meta.colorScheme.bg} text-xs space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {existingSev === "severe" ? (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : existingSev === "moderate" ? (
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <p className={`font-extrabold ${meta.colorScheme.text} truncate`}>
                        {meta.title}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${meta.colorScheme.badge}`}
                    >
                      {meta.badgeLabel}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Completed on {existingScreening.createdAt ? new Date(String(existingScreening.createdAt)).toLocaleDateString() : "earlier"}
                  </p>
                </div>
              );
            })()}

            <AnimatePresence>
              {errorMessage && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <p className="font-medium flex-1 min-w-0 break-words">{errorMessage}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ANIMATED STEP CONTENT */}
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={shouldReduceMotion ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
            {/* STEP 1: CONCERN & AGE */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading font-extrabold text-sm sm:text-base text-[#0f3828]">
                      What brings you to NaturAide?
                    </h2>
                    <p className="text-[11px] sm:text-xs text-[#4f7264] mt-0.5">
                      Choose your primary wellness interest.
                    </p>
                  </div>
                  <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
                    Select 1
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {HEALTH_CONCERNS.map((item, idx) => {
                    const isSelected = healthConcern === item.label;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: idx * 0.03 }}
                        whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.01 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                        onClick={() => setHealthConcern(item.label)}
                        aria-pressed={isSelected}
                        className={`w-full min-h-[48px] px-3 py-2.5 rounded-xl text-left border-[1.5px] flex items-center gap-2.5 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                          isSelected
                            ? `${item.activeBg} text-[#0f3828] font-bold shadow-sm`
                            : "bg-[#fafcf9] border-[#e1ece5] text-[#283c33] hover:bg-white hover:border-emerald-300/90 hover:shadow-xs"
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 border transition-transform ${
                            isSelected ? `${item.iconBg} scale-105 shadow-2xs` : `${item.iconBg}`
                          }`}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className="text-xs sm:text-[13px] flex-1 leading-snug">{item.label}</span>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border-[1.5px] transition-all ${
                            isSelected
                              ? "bg-gradient-to-br from-emerald-500 to-teal-600 border-emerald-600 text-white shadow-xs"
                              : "border-[#c8dad0] bg-white"
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-emerald-100">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div>
                      <label className="block font-heading font-extrabold text-sm sm:text-base text-[#0f3828]">
                        Age Group of the Intended Person
                      </label>
                      <p className="text-[11px] sm:text-xs text-[#4f7264] mt-0.5">
                        Used for pediatric and senior safety checks.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {AGE_GROUPS.map((ag) => {
                      const isSelected = ageGroup === ag.id;
                      const isCaution = ag.id === "under-2" || ag.id === "65-plus";
                      const AgeIcon = ag.icon;

                      return (
                        <motion.label
                          key={ag.id}
                          whileHover={shouldReduceMotion ? undefined : { y: -1.5 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                          className={`flex items-start gap-2.5 min-h-[48px] px-3 py-2.5 rounded-xl border-[1.5px] cursor-pointer transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-600 ${
                            isSelected
                              ? isCaution
                                ? "bg-gradient-to-r from-amber-50 to-orange-50/60 border-amber-400 text-amber-950 font-bold shadow-sm shadow-amber-500/10"
                                : "bg-gradient-to-r from-emerald-50 to-teal-50/70 border-emerald-500 text-[#0f3828] font-bold shadow-sm shadow-emerald-500/15"
                              : "bg-[#fafcf9] border-[#e1ece5] text-[#283c33] hover:bg-white hover:border-emerald-300/90 hover:shadow-xs"
                          }`}
                        >
                          <input
                            type="radio"
                            name="ageGroup"
                            value={ag.id}
                            checked={isSelected}
                            onChange={(e) => setAgeGroup(e.target.value)}
                            className="sr-only"
                          />
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? isCaution
                                  ? "bg-amber-100 border-amber-300 text-amber-800"
                                  : "bg-gradient-to-br from-emerald-500 to-teal-600 border-emerald-600 text-white shadow-2xs"
                                : "bg-emerald-50/70 border-emerald-200/80 text-emerald-700"
                            }`}
                            aria-hidden="true"
                          >
                            <AgeIcon className="w-4 h-4" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="text-xs sm:text-[13px] leading-snug">{ag.label}</span>
                              {isSelected && (
                                <span
                                  className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border shrink-0 ${
                                    isCaution
                                      ? "bg-amber-100 text-amber-900 border-amber-300"
                                      : "bg-emerald-100 text-emerald-900 border-emerald-300"
                                  }`}
                                >
                                  {isCaution ? "Caution" : "Low Risk"}
                                </span>
                              )}
                            </div>
                            {isSelected && (
                              <motion.p
                                initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`text-[10px] mt-1 flex items-start gap-1 font-medium leading-snug ${
                                  isCaution ? "text-amber-800" : "text-emerald-800"
                                }`}
                              >
                                {isCaution ? (
                                  <>
                                    <AlertCircle className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                                    <span>
                                      {ag.id === "under-2"
                                        ? "Requires direct clinical supervision."
                                        : "Senior sensitivity & drug interactions apply."}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                                    <span>Standard herbal wellness eligibility.</span>
                                  </>
                                )}
                              </motion.p>
                            )}
                          </div>
                        </motion.label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

          {/* STEP 2: MEDICATIONS & ALLERGIES */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-heading font-extrabold text-[clamp(1.1rem,3vw,1.35rem)] text-[#143d2b] tracking-tight">
                  Current Medications & Known Allergies
                </h2>
                <p className="text-xs sm:text-sm text-[#52796f] mt-1 leading-relaxed">
                  Herbal remedies contain pharmacologically active constituents that can interact with medicines.
                </p>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-bold text-[#143d2b] uppercase tracking-wider">
                  Are you currently taking any prescription medications?
                </label>
                <div className="space-y-2.5">
                  {MEDICATION_OPTIONS.map((opt) => {
                    const isSelected = selectedMeds.includes(opt.id);
                    const isSevere = opt.id === "blood-thinners";
                    const isCaution = opt.id === "bp-cardiac" || opt.id === "diabetes" || opt.id === "inhalers";

                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 min-h-[56px] p-3.5 sm:p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                          isSelected
                            ? isSevere
                              ? "bg-rose-50/90 border-rose-400 text-rose-950 font-bold shadow-xs"
                              : isCaution
                              ? "bg-amber-50/85 border-amber-400 text-amber-950 font-bold shadow-xs"
                              : "bg-[#f0faf3] border-[#16a34a] text-[#143d2b] font-bold shadow-xs"
                            : "bg-[#fafaf7] border-[#e3ebe5] text-[#2f4038] hover:bg-white hover:border-[#b9d4c2]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleMedication(opt.id)}
                          className={`w-5 h-5 mt-0.5 shrink-0 rounded ${
                            isSevere
                              ? "accent-rose-600 text-rose-600"
                              : isCaution
                              ? "accent-amber-600 text-amber-600"
                              : "accent-[#16a34a] text-[#16a34a]"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm leading-relaxed">{opt.label}</span>
                            {isSelected && (
                              <span
                                className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                  isSevere
                                    ? "bg-rose-100 text-rose-900 border-rose-300"
                                    : isCaution
                                    ? "bg-amber-100 text-amber-900 border-amber-300"
                                    : "bg-emerald-100 text-emerald-900 border-emerald-300"
                                }`}
                              >
                                {isSevere ? "Severe Risk" : isCaution ? "Caution" : "Low Risk"}
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <p
                              className={`text-[11px] mt-1.5 flex items-start gap-1 font-medium leading-relaxed ${
                                isSevere ? "text-rose-800" : isCaution ? "text-amber-800" : "text-emerald-800"
                              }`}
                            >
                              {isSevere ? (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5 animate-pulse" />
                                  <span>Severe interaction risk: Anticoagulants carry high bleeding risks when combined with active botanicals.</span>
                                </>
                              ) : isCaution ? (
                                <>
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                  <span>Caution recommended: Botanical constituents may alter drug levels or metabolic clearance.</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>No prescription medications reported that conflict with self-care botanicals.</span>
                                </>
                              )}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[#ebf1ec] space-y-3">
                <label className="block text-xs font-bold text-[#143d2b] uppercase tracking-wider">
                  Do you have known allergies to specific plant families?
                </label>
                <div className="space-y-2.5">
                  {ALLERGY_OPTIONS.map((opt) => {
                    const isSelected = selectedAllergies.includes(opt.id);
                    const isCaution = opt.id === "asteraceae" || opt.id === "lamiaceae";

                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 min-h-[56px] p-3.5 sm:p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${
                          isSelected
                            ? isCaution
                              ? "bg-amber-50/85 border-amber-400 text-amber-950 font-bold shadow-xs"
                              : "bg-[#f0faf3] border-[#16a34a] text-[#143d2b] font-bold shadow-xs"
                            : "bg-[#fafaf7] border-[#e3ebe5] text-[#2f4038] hover:bg-white hover:border-[#b9d4c2]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleAllergy(opt.id)}
                          className={`w-5 h-5 mt-0.5 shrink-0 rounded ${
                            isCaution ? "accent-amber-600 text-amber-600" : "accent-[#16a34a] text-[#16a34a]"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm leading-relaxed">{opt.label}</span>
                            {isSelected && (
                              <span
                                className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                  isCaution
                                    ? "bg-amber-100 text-amber-900 border-amber-300"
                                    : "bg-emerald-100 text-emerald-900 border-emerald-300"
                                }`}
                              >
                                {isCaution ? "Caution" : "Low Risk"}
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <p
                              className={`text-[11px] mt-1.5 flex items-start gap-1 font-medium leading-relaxed ${
                                isCaution ? "text-amber-800" : "text-emerald-800"
                              }`}
                            >
                              {isCaution ? (
                                <>
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                  <span>Cross-reactivity warning: Botanical family hypersensitivity documented.</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>No known plant family allergies reported.</span>
                                </>
                              )}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PREGNANCY & SAFETY RED FLAGS */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-heading font-extrabold text-[clamp(1.1rem,3vw,1.35rem)] text-[#143d2b] tracking-tight">
                  Health Safety Assessment
                </h2>
                <p className="text-xs sm:text-sm text-[#52796f] mt-1 leading-relaxed">
                  NaturAide checks these safety factors to determine whether recommendation-oriented guidance is appropriate.
                </p>
              </div>

              {/* Pregnancy / Nursing */}
              <div
                className={`p-4 rounded-2xl border transition-all duration-200 space-y-3 ${
                  isPregnantOrLactating === true
                    ? "bg-amber-50/50 border-amber-300 border-l-4 border-l-amber-500 shadow-xs"
                    : isPregnantOrLactating === false
                    ? "bg-emerald-50/30 border-emerald-300 border-l-4 border-l-emerald-600"
                    : "bg-[#faf9f5] border-[#dde6df]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0f2c20]">
                    <Heart className="w-4 h-4 text-rose-600" />
                    <span>Pregnancy & Nursing Status</span>
                  </div>
                  {isPregnantOrLactating !== null && (
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        isPregnantOrLactating
                          ? "bg-amber-100 text-amber-900 border-amber-300"
                          : "bg-emerald-100 text-emerald-900 border-emerald-300"
                      }`}
                    >
                      {isPregnantOrLactating ? "Caution" : "Low Risk"}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#52796f]">
                  Are you currently pregnant or actively breastfeeding?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsPregnantOrLactating(true)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      isPregnantOrLactating === true
                        ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-amber-300"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPregnantOrLactating(false)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      isPregnantOrLactating === false
                        ? "bg-[#16a34a] text-white border-[#16a34a] shadow-xs"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-[#b9d4c2]"
                    }`}
                  >
                    No / Not Applicable
                  </button>
                </div>

                {isPregnantOrLactating === true && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950 animate-fadeIn">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold text-amber-900">Caution Recommended</p>
                      <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
                        Active herbal phytochemicals can stimulate uterine tone or pass into breastmilk. Professional clinical guidance is recommended.
                      </p>
                    </div>
                  </div>
                )}
                {isPregnantOrLactating === false && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-950 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-emerald-900">Low Risk: Standard physiological safety profile reported.</span>
                  </div>
                )}
              </div>

              {/* Acute / Red Flag Symptoms */}
              <div
                className={`p-4 rounded-2xl border transition-all duration-200 space-y-3 ${
                  hasSevereSymptoms === true
                    ? "bg-rose-50/70 border-rose-300 border-l-4 border-l-rose-600 shadow-xs"
                    : hasSevereSymptoms === false
                    ? "bg-emerald-50/30 border-emerald-300 border-l-4 border-l-emerald-600"
                    : "bg-[#faf9f5] border-[#dde6df]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0f2c20]">
                    <ShieldAlert
                      className={`w-4 h-4 ${hasSevereSymptoms === true ? "text-rose-600" : "text-amber-600"}`}
                    />
                    <span>Severe or Red-Flag Symptoms</span>
                  </div>
                  {hasSevereSymptoms !== null && (
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        hasSevereSymptoms
                          ? "bg-rose-100 text-rose-900 border-rose-300"
                          : "bg-emerald-100 text-emerald-900 border-emerald-300"
                      }`}
                    >
                      {hasSevereSymptoms ? "Severe High Risk" : "Low Risk"}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#52796f] leading-relaxed">
                  Are you experiencing acute symptoms such as shortness of breath, severe chest pain, coughing blood, fever lasting over 3 days, or sudden severe abdominal pain?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHasSevereSymptoms(true)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      hasSevereSymptoms === true
                        ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-xs font-extrabold"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-rose-300"
                    }`}
                  >
                    Yes, I have severe symptoms
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasSevereSymptoms(false)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      hasSevereSymptoms === false
                        ? "bg-[#16a34a] text-white border-[#16a34a] shadow-xs font-bold"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-[#b9d4c2]"
                    }`}
                  >
                    No severe symptoms
                  </button>
                </div>

                {hasSevereSymptoms === true && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-950 animate-fadeIn">
                    <div className="flex items-center gap-2 font-heading font-extrabold text-sm text-rose-950">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 animate-pulse" />
                      <span>Severe Symptoms Identified</span>
                    </div>
                    <p className="text-[11px] text-rose-900 leading-relaxed font-medium">
                      Your responses indicate symptoms that may require professional medical attention. Acute red-flag signs require urgent clinical evaluation.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-rose-950">
                        Recommended Next Action: Seek Professional Care
                      </span>
                      <Link
                        href="/community/facilities"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        <span>Find Nearby Healthcare Facilities →</span>
                      </Link>
                    </div>
                  </div>
                )}
                {hasSevereSymptoms === false && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-950 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-emerald-900">
                      Low-Risk Symptoms: No severe warning signs were identified from your responses.
                    </span>
                  </div>
                )}
              </div>

              {/* Chronic Organ Failure */}
              <div
                className={`p-4 rounded-2xl border transition-all duration-200 space-y-3 ${
                  hasOrganFailure === true
                    ? "bg-rose-50/70 border-rose-300 border-l-4 border-l-rose-600 shadow-xs"
                    : hasOrganFailure === false
                    ? "bg-emerald-50/30 border-emerald-300 border-l-4 border-l-emerald-600"
                    : "bg-[#faf9f5] border-[#dde6df]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0f2c20]">
                    <Stethoscope
                      className={`w-4 h-4 ${hasOrganFailure === true ? "text-rose-600" : "text-teal-600"}`}
                    />
                    <span>Severe Chronic Organ Impairment</span>
                  </div>
                  {hasOrganFailure !== null && (
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        hasOrganFailure
                          ? "bg-rose-100 text-rose-900 border-rose-300"
                          : "bg-emerald-100 text-emerald-900 border-emerald-300"
                      }`}
                    >
                      {hasOrganFailure ? "Severe High Risk" : "Low Risk"}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#52796f]">
                  Have you been diagnosed with severe chronic kidney failure or advanced liver disease?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHasOrganFailure(true)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      hasOrganFailure === true
                        ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-xs font-extrabold"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-rose-300"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasOrganFailure(false)}
                    className={`min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all duration-200 cursor-pointer ${
                      hasOrganFailure === false
                        ? "bg-[#16a34a] text-white border-[#16a34a] shadow-xs font-bold"
                        : "bg-white text-[#2f4038] border-[#dce6df] hover:border-[#b9d4c2]"
                    }`}
                  >
                    No
                  </button>
                </div>

                {hasOrganFailure === true && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-950 animate-fadeIn">
                    <div className="flex items-center gap-2 font-heading font-extrabold text-sm text-rose-950">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 animate-pulse" />
                      <span>Severe Symptoms Identified</span>
                    </div>
                    <p className="text-[11px] text-rose-900 leading-relaxed font-medium">
                      Severe kidney or liver disease impairs metabolic clearance and dramatically increases botanical toxicity risk. Direct medical supervision is required.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-rose-950">
                        Recommended Next Action: Seek Professional Care
                      </span>
                      <Link
                        href="/community/facilities"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                      >
                        <Building2 className="w-3 h-3" />
                        <span>Find Nearby Healthcare Facilities →</span>
                      </Link>
                    </div>
                  </div>
                )}
                {hasOrganFailure === false && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-950 animate-fadeIn">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-emerald-900">
                      Low Risk: Normal metabolic clearance capacity reported.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & CONFIRM */}
          {step === 4 && (() => {
            const currentSeverity: ScreeningSeverity = getScreeningSeverity({
              ageGroup,
              currentMedications: selectedMeds,
              knownAllergies: selectedAllergies,
              isPregnantOrLactating,
              hasSevereSymptoms,
              hasOrganFailure,
            });

            return (
              <div className="space-y-5">
                <div>
                  <h2 className="font-heading font-extrabold text-[clamp(1.1rem,3vw,1.35rem)] text-[#143d2b] tracking-tight">
                    Review Your Screening Responses
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52796f] mt-1 leading-relaxed">
                    Please verify your responses before submitting for safety evaluation.
                  </p>
                </div>

                {/* VISUAL SEVERITY RESULT CARD */}
                {currentSeverity === "severe" && (
                  <div className="p-5 rounded-2xl bg-rose-50/90 border-2 border-rose-300 shadow-2xs space-y-3 transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 shrink-0">
                          <ShieldAlert2DIcon size={22} />
                        </div>
                        <div>
                          <h3 className="text-base font-heading font-black text-rose-950">
                            Professional Care Is Recommended
                          </h3>
                          <p className="text-xs text-rose-900">
                            Acute symptoms or high-risk contraindications require clinical attention.
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 text-[10px] font-extrabold shrink-0">
                        High Risk
                      </span>
                    </div>

                    <p className="text-xs text-rose-900 leading-relaxed font-medium bg-white/70 p-3 rounded-xl border border-rose-200">
                      Your responses indicate symptoms that may require professional medical attention rather than self-treatment with traditional herbal remedies. NaturAide does not diagnose medical conditions.
                    </p>

                    <div className="pt-1">
                      <Link
                        href="/community/facilities"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all"
                      >
                        <Hospital2DIcon size={18} />
                        <span>Find Nearby Healthcare Facilities →</span>
                      </Link>
                    </div>
                  </div>
                )}

                {currentSeverity === "moderate" && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-300 border-l-4 border-l-amber-500 shadow-2xs space-y-2.5 transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                        <h3 className="text-base font-heading font-extrabold text-amber-950">
                          Caution Recommended
                        </h3>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                        Caution
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-amber-900 leading-relaxed font-medium">
                      Some of your responses may require additional attention before continuing.
                    </p>

                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      NaturAide will provide general educational herbal facts, but recommendation-oriented herbal guidance will be restricted for your safety.
                    </p>
                  </div>
                )}

                {currentSeverity === "low" && (
                  <div className="p-5 rounded-2xl bg-emerald-50/90 border-2 border-emerald-300 shadow-2xs space-y-3 transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
                          <LeafShield2DIcon size={22} />
                        </div>
                        <div>
                          <h3 className="text-base font-heading font-black text-emerald-950">
                            You can continue exploring
                          </h3>
                          <p className="text-xs text-emerald-800">
                            No immediate contraindications were flagged in this screening.
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-extrabold shrink-0">
                        Cleared
                      </span>
                    </div>

                    <p className="text-xs text-emerald-900/90 leading-relaxed font-medium bg-white/70 p-3 rounded-xl border border-emerald-200">
                      Please note: A cleared screening result does not mean any specific herbal plant is automatically appropriate or prescribed for your condition. Always check individual plant cautions and dosage guidance.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href="/community/herbal-guide"
                        className="px-4 py-2 rounded-xl bg-[#0f2c20] hover:bg-[#1e5c44] text-white text-xs font-bold shadow-2xs"
                      >
                        Explore Relevant Guides →
                      </Link>
                      <Link
                        href="/community/ask"
                        className="px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-300 text-xs font-bold shadow-2xs"
                      >
                        Ask NaturAide
                      </Link>
                    </div>
                  </div>
                )}

                {/* DETAILED RESPONSES TABLE WITH SEVERITY COLOR BADGES */}
                <div className="divide-y divide-[#ebf1ec] border border-[#dce6df] rounded-2xl overflow-hidden bg-[#fafaf7]">
                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Wellness Concern</span>
                    <span className="font-bold text-[#143d2b] sm:text-right">{healthConcern}</span>
                  </div>

                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Age Group</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#143d2b]">
                        {AGE_GROUPS.find((a) => a.id === ageGroup)?.label}
                      </span>
                      {ageGroup === "under-2" || ageGroup === "65-plus" ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Caution
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Low Risk
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Medications</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#143d2b]">
                        {selectedMeds.includes("none") ? "None" : `${selectedMeds.length} category reported`}
                      </span>
                      {selectedMeds.includes("blood-thinners") ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300">
                          Severe Risk
                        </span>
                      ) : selectedMeds.includes("none") ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Low Risk
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Caution
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Pregnant / Nursing</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#143d2b]">
                        {isPregnantOrLactating ? "Yes" : "No"}
                      </span>
                      {isPregnantOrLactating ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          Caution
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Low Risk
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Severe Symptoms</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-bold ${hasSevereSymptoms ? "text-rose-700" : "text-[#143d2b]"}`}>
                        {hasSevereSymptoms ? "Reported" : "None"}
                      </span>
                      {hasSevereSymptoms ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300">
                          Severe High Risk
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Low Risk
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="text-[#52796f] font-medium">Severe Organ Impairment</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-bold ${hasOrganFailure ? "text-rose-700" : "text-[#143d2b]"}`}>
                        {hasOrganFailure ? "Yes" : "No"}
                      </span>
                      {hasOrganFailure ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300">
                          Severe High Risk
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                          Low Risk
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px] leading-relaxed">
                  <strong>Educational Disclaimer:</strong> NaturAide provides educational and evidence-based information and is not intended to diagnose medical conditions, prescribe treatment, or replace professional medical care.
                </div>
              </div>
            );
          })()}

              </motion.div>
            </AnimatePresence>
          </div>

          {/* INTEGRATED BOTTOM ACTION BAR */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-r from-[#f6faf7] via-[#fafcf9] to-[#f4faf6] border-t border-emerald-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            {step > 1 ? (
              <motion.button
                type="button"
                whileHover={shouldReduceMotion ? undefined : { x: -2 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => {
                  setStep(step - 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={isSubmitting}
                className="min-h-11 w-full sm:w-auto px-5 py-2.5 rounded-full border border-emerald-200 bg-white hover:bg-emerald-50/70 text-xs sm:text-sm font-bold text-[#0f3828] flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </motion.button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {step < totalSteps ? (
              <motion.button
                type="button"
                whileHover={
                  shouldReduceMotion ||
                  (step === 1 && !canContinueStep1) ||
                  (step === 2 && !canContinueStep2) ||
                  (step === 3 && !canContinueStep3)
                    ? undefined
                    : { y: -1, scale: 1.01 }
                }
                whileTap={
                  shouldReduceMotion ||
                  (step === 1 && !canContinueStep1) ||
                  (step === 2 && !canContinueStep2) ||
                  (step === 3 && !canContinueStep3)
                    ? undefined
                    : { scale: 0.98 }
                }
                onClick={() => {
                  const isStepValid =
                    step === 1
                      ? canContinueStep1
                      : step === 2
                      ? canContinueStep2
                      : step === 3
                      ? canContinueStep3
                      : true;
                  if (!isStepValid) {
                    if (step === 1) setErrorMessage("Please select your wellness concern and age group to continue.");
                    else if (step === 2) setErrorMessage("Please select your current medications and plant allergies (or select None).");
                    else if (step === 3) setErrorMessage("Please answer all health safety questions (Yes or No) to continue.");
                    return;
                  }
                  setErrorMessage(null);
                  setStep(step + 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={
                  step === 1
                    ? !canContinueStep1
                    : step === 2
                    ? !canContinueStep2
                    : step === 3
                    ? !canContinueStep3
                    : false
                }
                className={`min-h-11 w-full sm:w-auto px-7 py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all duration-200 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  (step === 1 && canContinueStep1) ||
                  (step === 2 && canContinueStep2) ||
                  (step === 3 && canContinueStep3)
                    ? "bg-gradient-to-r from-[#0f3828] via-[#15603e] to-[#0f766e] hover:brightness-110 text-white shadow-md shadow-emerald-900/20 cursor-pointer"
                    : "bg-[#e5ece7] text-[#8fa398] cursor-not-allowed"
                }`}
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileHover={shouldReduceMotion || isSubmitting ? undefined : { y: -1, scale: 1.01 }}
                whileTap={shouldReduceMotion || isSubmitting ? undefined : { scale: 0.98 }}
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="min-h-11 w-full sm:w-auto px-7 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:brightness-110 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-700/25 transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                    <span>Evaluating Safety...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {getScreeningSeverity({
                        ageGroup,
                        currentMedications: selectedMeds,
                        knownAllergies: selectedAllergies,
                        isPregnantOrLactating,
                        hasSevereSymptoms,
                        hasOrganFailure,
                      }) === "low"
                        ? "Continue →"
                        : "Complete Screening"}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  </>
                )}
              </motion.button>
            )}
          </div>
        </HealthSafetyCard>

        {/* SUBTLE ONBOARDING FOOTER */}
        {!isRetakeMode && <HealthSafetyFooter />}
      </div>
    </div>
  );
}
