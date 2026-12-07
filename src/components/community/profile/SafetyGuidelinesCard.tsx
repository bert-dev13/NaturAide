"use client";

import React, { useState } from "react";
import { ShieldAlert2DIcon } from "./ProfileIcons2D";
import { ChevronDown, ChevronUp, FileText, Info, ShieldCheck } from "lucide-react";

export default function SafetyGuidelinesCard() {
  const [openSafety, setOpenSafety] = useState(false);
  const [openAbout, setOpenAbout] = useState(false);

  return (
    <section className="bg-white rounded-3xl border border-[#dde6df] shadow-[0_2px_10px_-4px_rgba(15,44,32,0.06)] overflow-hidden divide-y divide-[#eef3ef]">
      {/* 1. Safety Guidelines */}
      <div>
        <button
          type="button"
          onClick={() => setOpenSafety((prev) => !prev)}
          aria-expanded={openSafety}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f8faf8] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-800 shrink-0">
              <ShieldAlert2DIcon size={17} />
            </div>
            <h4 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
              Safety Guidelines
            </h4>
          </div>
          {openSafety ? (
            <ChevronUp className="w-4 h-4 text-[#78997f] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#78997f] shrink-0" />
          )}
        </button>

        {openSafety && (
          <div className="px-4 sm:px-5 py-3.5 bg-amber-50/45 border-t border-amber-100/80 space-y-2 text-xs text-amber-950 leading-relaxed">
            <p>
              NaturAide provides educational summaries of documented Philippine medicinal plants and is not intended to diagnose, treat, cure, or prevent any medical condition.
            </p>
            <p>
              Consult a physician, licensed herbalist, or pharmacist before starting any herbal remedy—especially if you take prescription medications or have chronic conditions.
            </p>
          </div>
        )}
      </div>

      {/* 2. About NaturAide */}
      <div>
        <button
          type="button"
          onClick={() => setOpenAbout((prev) => !prev)}
          aria-expanded={openAbout}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f8faf8] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-800 shrink-0">
              <Info className="w-4 h-4 text-emerald-700" />
            </div>
            <h4 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
              About NaturAide
            </h4>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-900 font-bold text-[10px]">
              v2.0
            </span>
            {openAbout ? (
              <ChevronUp className="w-4 h-4 text-[#78997f]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#78997f]" />
            )}
          </div>
        </button>

        {openAbout && (
          <div className="px-4 sm:px-5 py-3.5 bg-[#f8faf8] border-t border-[#eef3ef] text-xs text-[#3d4a45] leading-relaxed">
            NaturAide bridges Philippine traditional herbal heritage with phytochemical and computational research to offer safe, accessible community guidance.
          </div>
        )}
      </div>

      {/* 3. Data Privacy */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-[#0f2c20]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0">
            <FileText className="w-4 h-4 text-slate-600" />
          </div>
          <h4 className="font-heading font-extrabold text-sm text-[#0f2c20] truncate">
            Data Privacy
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-extrabold shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Protected</span>
        </span>
      </div>
    </section>
  );
}
