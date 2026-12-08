"use client";

import React from "react";
import Image from "next/image";
import { Bookmark, BookOpen, Leaf, Package } from "lucide-react";

interface SavedHeroProps {
  plantCount: number;
  productCount: number;
  guideCount: number;
}

export default function SavedHero({
  plantCount,
  productCount,
  guideCount,
}: SavedHeroProps) {
  const totalSaved = plantCount + productCount + guideCount;

  return (
    <section className="relative w-full rounded-[26px] bg-gradient-to-br from-[#0a2319] via-[#103426] to-[#184a37] border border-emerald-900/70 ring-1 ring-inset ring-white/10 shadow-[0_18px_42px_-16px_rgba(10,35,25,0.48)] px-5 py-5 sm:px-6 sm:py-6 overflow-hidden">
      {/* Subtle architectural dot pattern + ambient botanical light */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.9) 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-20 right-12 w-64 h-64 rounded-full bg-emerald-400/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-10 w-56 h-56 rounded-full bg-amber-300/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-between gap-5">
        {/* Left: Structured Library Header */}
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-emerald-100 text-[11px] font-semibold tracking-wide select-none">
              <Bookmark className="w-3 h-3 text-amber-300 shrink-0" />
              <span>My Library</span>
            </span>

            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-400/12 border border-emerald-300/20 text-[11px] font-bold text-emerald-200 tabular-nums select-none">
              {totalSaved} {totalSaved === 1 ? "Item" : "Items"}
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="font-heading font-black text-2xl sm:text-[26px] text-white tracking-tight leading-none">
              Saved Guides
            </h1>
            <p className="text-xs sm:text-[13px] text-emerald-100/75 font-medium">
              Bookmarked plants, herbal products, and preparation guides.
            </p>
          </div>

          {/* Bottom Breakdown Bar */}
          <div className="pt-3.5 border-t border-white/10 flex items-center gap-4 sm:gap-6 flex-wrap text-[11px] font-semibold text-emerald-100/80 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>{plantCount} Plants</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span>{productCount} Products</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{guideCount} Guides</span>
            </span>
          </div>
        </div>

        {/* Right: Framed Mascot */}
        <div className="hidden sm:flex items-center justify-center relative shrink-0 pr-1">
          <div
            className="pointer-events-none absolute w-28 h-28 rounded-full bg-emerald-300/20 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative w-28 h-24 md:w-32 md:h-28 flex items-center justify-center">
            <Image
              src="/images/mascot-saved.png"
              alt="NaturAide Herbal Library Mascot"
              width={1431}
              height={1099}
              priority
              className="relative z-10 w-auto h-full object-contain select-none pointer-events-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.32)]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

