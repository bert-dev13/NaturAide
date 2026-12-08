"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export default function SavedDiscoveryBanner() {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
          <Compass className="w-4.5 h-4.5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-heading font-extrabold text-sm text-[#0f2c20] tracking-tight">
            Explore more herbal guides
          </h3>
          <p className="text-xs text-[#647d72] font-medium truncate">
            Discover DOH medicinal plants and verified products.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href="/community/herbal-guide"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f2c20] hover:bg-emerald-900 text-white text-xs font-extrabold transition-colors"
        >
          <span>Explore</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href="/community/ask"
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-[#f4f8f5] hover:bg-[#e8f0ea] text-[#0f2c20] border border-[#e1eae4] text-xs font-bold transition-colors"
        >
          Ask NaturAide
        </Link>
      </div>
    </section>
  );
}

