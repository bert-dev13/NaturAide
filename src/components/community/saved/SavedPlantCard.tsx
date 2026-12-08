"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookmarkCheck, CheckCircle2, Loader2 } from "lucide-react";
import RecordImage from "@/components/community/RecordImage";
import { SavedPlantItem } from "./types";

interface SavedPlantCardProps {
  plant: SavedPlantItem;
  onRemove: (id: string | number) => Promise<void>;
}

export default function SavedPlantCard({ plant, onRemove }: SavedPlantCardProps) {
  const [removing, setRemoving] = useState(false);

  const handleRemove = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (removing) return;

    setRemoving(true);
    try {
      await onRemove(plant.id);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Link
      href={`/community/plants/${plant.slug || plant.id}`}
      className="group flex flex-col rounded-xl bg-[#fafcf9] hover:bg-white border border-[#e6eee8] hover:border-emerald-300 transition-colors duration-150 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
    >
      {/* Plant Photo */}
      <div className="relative h-36 w-full bg-[#eef4f0] overflow-hidden">
        <RecordImage
          kind="plant"
          src={plant.imageUrl}
          alt={plant.commonName}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
          className="object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent pointer-events-none" />

        <div className="absolute top-2.5 left-2.5 z-10">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0c261c]/85 backdrop-blur-sm text-emerald-100 text-[10px] font-bold">
            <CheckCircle2 className="w-3 h-3 text-emerald-300" />
            <span>PITAHC</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          aria-label={`Remove ${plant.commonName} from saved items`}
          title={`Remove ${plant.commonName}`}
          className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full flex items-center justify-center bg-amber-400 hover:bg-amber-500 text-amber-950 transition-colors cursor-pointer"
        >
          {removing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <BookmarkCheck className="w-3.5 h-3.5 fill-amber-950" />
          )}
        </button>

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

      {/* Minimal Body */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 truncate">
            {plant.category || "Medicinal Herb"}
          </span>
          <p className="text-xs text-[#4f675d] line-clamp-2 leading-relaxed font-medium">
            {plant.simpleUse || "Documented Philippine medicinal plant reference."}
          </p>
        </div>

        <div className="pt-2 border-t border-[#edf2ee] flex items-center justify-between text-xs font-bold text-[#0f2c20] group-hover:text-emerald-800 transition-colors">
          <span>Explore</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#7c978b] group-hover:text-emerald-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>
      </div>
    </Link>
  );
}
