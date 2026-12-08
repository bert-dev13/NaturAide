"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  Bookmark2DIcon,
  BotChat2DIcon,
  PlantBook2DIcon,
} from "./ProfileIcons2D";

interface ActivityTilesProps {
  savedCount?: number | null;
}

export default function ProfileActivityTiles({ savedCount }: ActivityTilesProps) {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#edf2ee]">
        {/* Saved Library */}
        <Link
          href="/community/my-guide"
          className="group flex items-center justify-between gap-3 p-4 hover:bg-amber-50/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-800 shrink-0">
              <Bookmark2DIcon size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
                  Saved Guides
                </h3>
                {savedCount !== null && savedCount !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold tabular-nums shrink-0">
                    {savedCount}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#647d72] font-medium truncate">
                Plants &amp; remedies
              </p>
            </div>
          </div>

          <ArrowUpRight className="w-4 h-4 text-[#8aa397] group-hover:text-[#0f2c20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </Link>

        {/* Ask NaturAide */}
        <Link
          href="/community/ask"
          className="group flex items-center justify-between gap-3 p-4 hover:bg-teal-50/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center text-teal-800 shrink-0">
              <BotChat2DIcon size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
                Ask NaturAide
              </h3>
              <p className="text-xs text-[#647d72] font-medium truncate">
                AI herbal assistant
              </p>
            </div>
          </div>

          <ArrowUpRight className="w-4 h-4 text-[#8aa397] group-hover:text-[#0f2c20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </Link>

        {/* Plant Directory */}
        <Link
          href="/community/herbal-guide"
          className="group flex items-center justify-between gap-3 p-4 hover:bg-emerald-50/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-800 shrink-0">
              <PlantBook2DIcon size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
                Herbal Directory
              </h3>
              <p className="text-xs text-[#647d72] font-medium truncate">
                Plants &amp; products
              </p>
            </div>
          </div>

          <ArrowUpRight className="w-4 h-4 text-[#8aa397] group-hover:text-[#0f2c20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        </Link>
      </div>
    </section>
  );
}

