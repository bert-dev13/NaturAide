"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import RecordImage from "@/components/community/RecordImage";
import { HerbalPlantItem } from "@/components/community/HerbalGuideClient";

interface PlantsFeaturedCardProps {
  plant?: HerbalPlantItem;
}

export default function PlantsFeaturedCard({ plant }: PlantsFeaturedCardProps) {
  if (!plant) return null;

  return (
    <section className="w-full">
      <Link
        href={`/community/plants/${plant.slug || plant.id}`}
        className="group flex flex-col sm:flex-row items-stretch rounded-2xl bg-white border border-[#e1eae4] hover:border-emerald-300 transition-colors overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        {/* Clean Thumbnail */}
        <div className="relative w-full sm:w-44 h-36 sm:h-auto bg-[#eef4f0] shrink-0 overflow-hidden">
          <RecordImage
            kind="plant"
            src={plant.imageUrl}
            alt={plant.commonName}
            sizes="(max-width: 640px) 100vw, 176px"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute top-2.5 left-2.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0c261c]/85 backdrop-blur-sm text-emerald-100 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3 text-emerald-300" />
              <span>Featured</span>
            </span>
          </div>
        </div>

        {/* Minimal Editorial Content */}
        <div className="flex-1 p-4 sm:px-5 sm:py-4 flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 space-y-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 truncate">
              {plant.category || "Medicinal Herb"}
            </span>
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="font-heading font-black text-base sm:text-lg text-[#0f2c20] tracking-tight leading-tight group-hover:text-emerald-800 transition-colors">
                {plant.commonName}
              </h3>
              <span className="text-xs text-[#647d72] italic truncate">
                {plant.scientificName}
              </span>
            </div>
            <p className="text-xs text-[#4f675d] line-clamp-1 font-medium">
              {plant.simpleUse ||
                "Documented Philippine medicinal plant reference."}
            </p>
          </div>

          <div className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold text-[#0f2c20] group-hover:text-emerald-800 transition-colors">
            <span className="hidden sm:inline">Explore</span>
            <ArrowUpRight className="w-4 h-4 text-[#7c978b] group-hover:text-emerald-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </div>
        </div>
      </Link>
    </section>
  );
}
