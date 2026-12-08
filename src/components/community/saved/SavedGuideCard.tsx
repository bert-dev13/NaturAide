"use client";

import React, { useState } from "react";
import { ArrowUpRight, BookmarkCheck, BookOpen, Loader2 } from "lucide-react";
import { SavedGuideItem } from "./types";
import SavedGuideModal from "./SavedGuideModal";

interface SavedGuideCardProps {
  guide: SavedGuideItem;
  onRemove: (id: string | number) => Promise<void>;
}

export default function SavedGuideCard({ guide, onRemove }: SavedGuideCardProps) {
  const [removing, setRemoving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const handleRemove = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (removing) return;

    setRemoving(true);
    try {
      await onRemove(guide.id);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <div
        onClick={() => setModalOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setModalOpen(true);
          }
        }}
        className="group flex flex-col rounded-xl bg-[#fafcf9] hover:bg-white border border-[#e6eee8] hover:border-amber-300 transition-colors duration-150 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      >
        {/* Guide Top Header */}
        <div className="relative h-36 w-full bg-amber-50/50 border-b border-[#edf2ee] flex items-center justify-center p-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100/90 text-amber-800 flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>

          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-white border border-amber-200/80 text-amber-900 text-[10px] font-bold">
            {guide.category || "Preparation"}
          </span>

          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            aria-label={`Remove ${guide.title} from saved guides`}
            title={`Remove ${guide.title}`}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center bg-amber-400 hover:bg-amber-500 text-amber-950 transition-colors cursor-pointer"
          >
            {removing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BookmarkCheck className="w-3.5 h-3.5 fill-amber-950" />
            )}
          </button>
        </div>

        {/* Minimal Body */}
        <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            {guide.plantName && (
              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-800 truncate">
                {guide.plantName}
              </span>
            )}

            <h3 className="font-heading font-extrabold text-[13px] text-[#0f2c20] line-clamp-2 leading-snug">
              {guide.title}
            </h3>

            <p className="text-xs text-[#4f675d] line-clamp-1 font-medium">
              {guide.description || "Traditional preparation steps."}
            </p>
          </div>

          <div className="pt-2 border-t border-[#edf2ee] flex items-center justify-between text-xs font-bold text-[#0f2c20] group-hover:text-amber-900 transition-colors">
            <span>View steps</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#7c978b] group-hover:text-amber-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </div>
        </div>
      </div>

      <SavedGuideModal
        guide={guide}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}
