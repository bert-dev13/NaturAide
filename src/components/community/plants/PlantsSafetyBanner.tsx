"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

export default function PlantsSafetyBanner() {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4.5 h-4.5" />
        </div>

        <div className="min-w-0">
          <h3 className="font-heading font-extrabold text-xs sm:text-sm text-[#0f2c20] tracking-tight">
            Safe Herbal Use
          </h3>
          <p className="text-xs text-[#52796f] font-medium truncate">
            Review precautions, interactions, and when to seek clinical care.
          </p>
        </div>
      </div>

      <Link
        href="/community/guidance"
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f2c20] hover:bg-emerald-900 text-white text-xs font-extrabold transition-colors shrink-0"
      >
        <span>Safety Guide</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </section>
  );
}

