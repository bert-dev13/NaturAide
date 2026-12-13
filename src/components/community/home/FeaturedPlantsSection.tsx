"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Leaf,
} from "lucide-react";
import RecordImage from "@/components/community/RecordImage";

interface PlantItem {
  id: number | string;
  slug: string;
  commonName: string;
  scientificName?: string;
  category?: string;
  simpleUse?: string;
  badge?: string;
  imageUrl?: string;
  safetyNote?: string;
}

interface FeaturedPlantsSectionProps {
  plants: PlantItem[];
}

const PAGE_SIZE = 3;

export default function FeaturedPlantsSection({ plants }: FeaturedPlantsSectionProps) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(plants.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visiblePlants = plants.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );

  const handlePrev = () => {
    setPage((prev) => (prev <= 0 ? totalPages - 1 : prev - 1));
  };

  const handleNext = () => {
    setPage((prev) => (prev >= totalPages - 1 ? 0 : prev + 1));
  };

  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#edf2ee] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight truncate">
            Featured Medicinal Plants
          </h2>
          {plants.length > 0 && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold tabular-nums shrink-0">
              {plants.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/community/herbal-guide?tab=plants"
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:text-[#0f2c20] transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {totalPages > 1 && (
            <div className="flex items-center gap-1 pl-1.5 border-l border-[#edf2ee]">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous plants"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-[#e1eae4] bg-white hover:bg-[#f4f8f5] text-[#0f2c20] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next plants"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-[#e1eae4] bg-white hover:bg-[#f4f8f5] text-[#0f2c20] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Exact-Width 3-Column Grid (No Overflow / No Clipped Cards) */}
      <div className="p-4 sm:p-5">
        {visiblePlants.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visiblePlants.map((plant) => (
              <Link
                key={plant.id}
                href={`/community/plants/${plant.slug || plant.id}`}
                className="group flex flex-col rounded-xl bg-[#fafcf9] hover:bg-white border border-[#e6eee8] hover:border-emerald-300 transition-colors duration-150 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {/* Plant Photo */}
                <div className="relative h-36 w-full bg-[#eef4f0] overflow-hidden">
                  <RecordImage
                    kind="plant"
                    src={plant.imageUrl}
                    alt={plant.commonName}
                    sizes="(max-width: 640px) 100vw, 280px"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent pointer-events-none" />

                  <div className="absolute top-2.5 left-2.5 z-10">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0c261c]/85 backdrop-blur-sm text-emerald-100 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                      <span>PITAHC</span>
                    </span>
                  </div>

                  <div className="absolute bottom-2.5 left-3 right-3 z-10 text-white">
                    <h3 className="font-heading font-black text-base tracking-tight leading-tight truncate">
                      {plant.commonName}
                    </h3>
                    {plant.scientificName && (
                      <p className="text-[11px] text-emerald-100/90 italic truncate">
                        {plant.scientificName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Minimal Card Body */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 truncate">
                      {plant.category || "Medicinal Herb"}
                    </span>
                    <p className="text-xs text-[#4f675d] line-clamp-2 leading-relaxed font-medium">
                      {plant.simpleUse ||
                        "Documented Philippine medicinal plant reference."}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#edf2ee] flex items-center justify-between text-xs font-bold text-[#0f2c20] group-hover:text-emerald-800 transition-colors">
                    <span>Explore</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#7c978b] group-hover:text-emerald-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <Leaf className="w-5 h-5" />
            </div>
            <p className="font-heading font-bold text-sm text-[#0f2c20]">
              No medicinal plants available yet
            </p>
          </div>
        )}

        {/* Minimal Page Indicator */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-3.5">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPage(idx)}
                aria-label={`Show page ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safePage
                    ? "w-5 bg-[#0f2c20]"
                    : "w-1.5 bg-[#d3e0d7] hover:bg-[#9fb8a8]"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
