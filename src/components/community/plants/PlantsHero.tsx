"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Search, ShieldCheck, X } from "lucide-react";
import { HerbalPlantItem } from "@/components/community/HerbalGuideClient";

interface PlantsHeroProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  plants: HerbalPlantItem[];
  onSelectSuggestion?: (plant: HerbalPlantItem) => void;
}

export default function PlantsHero({
  searchQuery,
  onSearchChange,
  plants,
  onSelectSuggestion,
}: PlantsHeroProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isFocused, setIsFocused] = useState(false);
  const [isHoveringMascot, setIsHoveringMascot] = useState(false);

  const suggestions =
    searchQuery.trim().length > 1
      ? plants
          .filter(
            (p) =>
              p.commonName.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.scientificName.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .slice(0, 4)
      : [];

  return (
    <section className="relative w-full rounded-[28px] bg-gradient-to-br from-[#0c261c] via-[#123829] to-[#194b38] border border-emerald-900/60 ring-1 ring-inset ring-white/10 shadow-[0_16px_40px_-14px_rgba(12,38,28,0.42)] px-5 py-5 sm:px-7 sm:py-6 overflow-visible">
      {/* Clipped ambient glow layer so autocomplete dropdown can overflow freely */}
      <div className="pointer-events-none absolute inset-0 rounded-[28px] overflow-hidden">
        <div className="absolute -top-16 right-10 w-64 h-64 bg-emerald-400/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-20 -left-10 w-56 h-56 bg-teal-300/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* LEFT CONTENT */}
        <div className="md:col-span-8 space-y-3.5">
          {/* Minimal Trust Pill */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-emerald-100 text-[11px] font-semibold tracking-wide select-none">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>DOH · PITAHC Directory</span>
          </div>

          {/* Crisp Heading & Single-Line Subtitle */}
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white leading-tight">
              Medicinal Plants
            </h1>
            <p className="text-xs sm:text-[13px] text-emerald-100/75 font-medium">
              Documented Philippine herbs, safe uses &amp; references.
            </p>
          </div>

          {/* Elevated Search Bar with Autocomplete */}
          <div className="relative max-w-xl">
            <div className="relative flex items-center group">
              <Search className="absolute left-3.5 w-4 h-4 text-[#52796f] group-focus-within:text-emerald-700 transition-colors pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setTimeout(() => setIsFocused(false), 180)}
                placeholder="Search plant, scientific name, or use..."
                className="w-full bg-white text-[#0f2c20] placeholder-[#718a80] text-base sm:text-sm min-h-11 pl-10 pr-10 py-2.5 sm:py-3 rounded-2xl shadow-[0_6px_20px_-6px_rgba(0,0,0,0.28)] border border-white/80 focus:outline-none focus:ring-2 focus:ring-emerald-300/60 transition-all font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="absolute right-3 p-1 rounded-full text-[#718a80] hover:text-[#0f2c20] hover:bg-[#edf2ee] transition-colors cursor-pointer"
                  aria-label="Clear Search Query"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isFocused && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-[#dce7e0] shadow-lg z-30 overflow-hidden divide-y divide-[#edf2ee]">
                {suggestions.map((plant) => (
                  <button
                    key={plant.id}
                    type="button"
                    onMouseDown={() => {
                      if (onSelectSuggestion) onSelectSuggestion(plant);
                      else onSearchChange(plant.commonName);
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-[#f4f8f5] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-[#0f2c20]">{plant.commonName}</span>
                      <span className="text-[#647d72] italic ml-1.5 text-[11px]">
                        {plant.scientificName}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                      {plant.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT MASCOT */}
        <div className="hidden md:flex md:col-span-4 items-center justify-center relative">
          <div className="absolute w-36 h-36 rounded-full bg-emerald-300/20 blur-2xl pointer-events-none" />
          <motion.div
            onMouseEnter={() => setIsHoveringMascot(true)}
            onMouseLeave={() => setIsHoveringMascot(false)}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={
              shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : {
                    opacity: 1,
                    y: isHoveringMascot ? -4 : [0, -3, 0],
                    scale: isHoveringMascot ? 1.04 : 1,
                  }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0.3 }
                : {
                    opacity: { duration: 0.35 },
                    y: {
                      duration: isHoveringMascot ? 0.2 : 3.6,
                      repeat: isHoveringMascot ? 0 : Infinity,
                      ease: "easeInOut",
                    },
                  }
            }
            className="relative w-40 lg:w-44 aspect-[1367/1151] flex items-center justify-center shrink-0 cursor-pointer select-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.28)]"
          >
            <Image
              src="/images/mascot-plants.png"
              alt="NaturAide Plant Explorer"
              width={1367}
              height={1151}
              priority
              className="object-contain w-full h-full select-none pointer-events-none"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

