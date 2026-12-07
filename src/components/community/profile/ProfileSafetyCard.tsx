"use client";

import React from "react";
import Link from "next/link";
import {
  LeafShield2DIcon,
  ShieldAlert2DIcon,
} from "./ProfileIcons2D";
import { CheckCircle2, AlertTriangle, AlertCircle, ChevronRight, Lock } from "lucide-react";
import { getScreeningSeverity, getSeverityMeta } from "@/lib/safety-rules";

export interface UserScreeningRecord {
  evaluationResult?: string;
  severity?: string;
  [key: string]: unknown;
}

interface ProfileSafetyCardProps {
  screening: UserScreeningRecord | null;
}

export default function ProfileSafetyCard({ screening }: ProfileSafetyCardProps) {
  const severity = screening ? getScreeningSeverity(screening) : null;
  const meta = severity ? getSeverityMeta(severity) : null;

  const targetHref =
    screening?.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED"
      ? "/community/guidance"
      : screening
      ? "/community/screening?retake=true"
      : "/community/screening";

  return (
    <section className="bg-white rounded-3xl border border-[#dde6df] shadow-[0_2px_10px_-4px_rgba(15,44,32,0.06)] overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[#eef3ef] bg-gradient-to-r from-teal-50/40 via-white to-transparent">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/70 flex items-center justify-center text-teal-800 shrink-0">
            <LeafShield2DIcon size={17} />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="font-heading font-black text-sm sm:text-[15px] text-[#0f2c20] tracking-tight truncate">
              Health Screening
            </h3>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f5f8f6] border border-[#e5ede7] text-[10px] font-bold text-[#6f8f82] shrink-0">
              <Lock className="w-2.5 h-2.5" />
              Private
            </span>
          </div>
        </div>

        <Link
          href={targetHref}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-extrabold border border-teal-200/80 transition-colors shrink-0"
        >
          <span>{screening ? "Update" : "Start"}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5">
        {screening ? (
          <div
            className={`px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 ${
              severity === "severe"
                ? "bg-rose-50/70 border-rose-200 text-rose-950"
                : severity === "moderate"
                ? "bg-amber-50/70 border-amber-200 text-amber-950"
                : "bg-emerald-50/60 border-emerald-200/80 text-emerald-950"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="shrink-0">
                {severity === "severe" ? (
                  <AlertTriangle className="w-4.5 h-4.5 text-rose-600 animate-pulse" />
                ) : severity === "moderate" ? (
                  <AlertCircle className="w-4.5 h-4.5 text-amber-700" />
                ) : (
                  <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-heading font-extrabold text-sm text-[#0f2c20]">
                    {meta?.title || "Screening Evaluated"}
                  </h4>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      severity === "severe"
                        ? "bg-rose-200 text-rose-900"
                        : severity === "moderate"
                        ? "bg-amber-200 text-amber-900"
                        : "bg-emerald-200/90 text-emerald-900"
                    }`}
                  >
                    {severity === "severe" ? "High Alert" : severity === "moderate" ? "Caution" : "Cleared"}
                  </span>
                </div>
                <p className="text-xs text-[#52796f] truncate sm:whitespace-normal mt-0.5">
                  {meta?.description || "Active herb-medication interaction check."}
                </p>
              </div>
            </div>

            {screening.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED" && (
              <Link
                href={targetHref}
                className="shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-white hover:bg-[#faf9f5] border border-rose-200 text-rose-900 shadow-2xs transition-colors"
              >
                Guidance
              </Link>
            )}
          </div>
        ) : (
          <div className="px-3.5 py-3 rounded-2xl bg-[#f8faf8] border border-[#e8efe9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert2DIcon size={19} className="shrink-0" />
              <p className="font-heading font-bold text-xs sm:text-sm text-[#0f2c20] truncate">
                Screening not completed
              </p>
            </div>
            <Link
              href="/community/screening"
              className="shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#0f2c20] hover:bg-[#1e5c44] text-white transition-colors"
            >
              Begin
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
