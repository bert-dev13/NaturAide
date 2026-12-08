"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles } from "lucide-react";

export default function MascotAssistantBanner() {
  return (
    <section className="relative w-full rounded-2xl bg-gradient-to-r from-[#0d281d] via-[#133829] to-[#194836] border border-emerald-900/50 px-5 py-5 sm:px-6 sm:py-5 overflow-hidden">
      {/* Subtle ambient light */}
      <div className="pointer-events-none absolute -top-12 right-12 w-48 h-48 rounded-full bg-emerald-400/15 blur-3xl" />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Compact Mascot + Minimal Copy */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 p-1.5">
            <Image
              src="/images/mascot-home.png"
              alt="NaturAide Assistant"
              width={987}
              height={1024}
              className="object-contain w-full h-full select-none pointer-events-none"
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>AI Herbal Assistant</span>
            </div>

            <h3 className="font-heading font-black text-base sm:text-lg text-white tracking-tight leading-snug">
              Not sure what to search?
            </h3>

            <p className="text-xs text-emerald-100/75 font-medium truncate">
              Simple &middot; Evidence-based &middot; English &amp; Filipino
            </p>
          </div>
        </div>

        {/* Right: Crisp High-Contrast CTA */}
        <Link
          href="/community/ask"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-[#0f2c20] text-xs font-extrabold transition-colors shrink-0 active:scale-97"
        >
          <span>Ask NaturAide</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}

