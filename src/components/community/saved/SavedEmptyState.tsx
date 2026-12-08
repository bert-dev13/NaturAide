"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Search } from "lucide-react";

interface SavedEmptyStateProps {
  type?: "all" | "filter" | "search";
  category?: string;
  searchQuery?: string;
  onClearSearch?: () => void;
  onResetFilter?: () => void;
}

export default function SavedEmptyState({
  type = "all",
  category = "plants",
  searchQuery = "",
  onClearSearch,
  onResetFilter,
}: SavedEmptyStateProps) {
  // 1. Search Query Empty State
  if (type === "search" && searchQuery) {
    return (
      <div className="w-full rounded-2xl bg-white border border-[#e1eae4] px-6 py-10 text-center space-y-3.5">
        <div className="w-11 h-11 mx-auto rounded-xl bg-amber-50 flex items-center justify-center text-amber-700">
          <Search className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-sm mx-auto">
          <h3 className="font-heading font-black text-base text-[#0f2c20]">
            No matches for &ldquo;{searchQuery}&rdquo;
          </h3>
          <p className="text-xs text-[#647d72] font-medium">
            Try another keyword or clear your search.
          </p>
        </div>
        {onClearSearch && (
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2c20] hover:bg-emerald-900 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            Clear Search
          </button>
        )}
      </div>
    );
  }

  // 2. Specific Category Empty State
  if (type === "filter") {
    let title = "No saved items here";
    let ctaHref = "/community/herbal-guide";
    let ctaLabel = "Explore Directory";

    if (category === "plants") {
      title = "No saved plants yet";
      ctaHref = "/community/herbal-guide?tab=plants";
      ctaLabel = "Explore Plants";
    } else if (category === "products") {
      title = "No saved products yet";
      ctaHref = "/community/herbal-guide?tab=products";
      ctaLabel = "Explore Products";
    } else if (category === "guides") {
      title = "No saved guides yet";
      ctaHref = "/community/herbal-guide?tab=plants";
      ctaLabel = "Browse Guides";
    }

    return (
      <div className="w-full rounded-2xl bg-white border border-[#e1eae4] px-6 py-10 text-center space-y-3.5">
        <div className="w-11 h-11 mx-auto rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
          <Bookmark className="w-5 h-5" />
        </div>
        <div className="space-y-1 max-w-xs mx-auto">
          <h3 className="font-heading font-black text-base text-[#0f2c20]">
            {title}
          </h3>
          <p className="text-xs text-[#647d72] font-medium">
            Bookmarked items in this category will appear here.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          <Link
            href={ctaHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2c20] hover:bg-emerald-900 text-white text-xs font-extrabold transition-colors"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {onResetFilter && (
            <button
              type="button"
              onClick={onResetFilter}
              className="px-3.5 py-2 rounded-xl bg-[#f4f8f5] hover:bg-[#e8f0ea] text-[#0f2c20] text-xs font-bold transition-colors cursor-pointer"
            >
              View All
            </button>
          )}
        </div>
      </div>
    );
  }

  // 3. Overall Empty State
  return (
    <div className="w-full rounded-2xl bg-white border border-[#e1eae4] px-6 py-10 sm:py-12 text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-700">
        <Bookmark className="w-5 h-5" />
      </div>

      <div className="space-y-1 max-w-sm mx-auto">
        <h3 className="font-heading font-black text-base sm:text-lg text-[#0f2c20] tracking-tight">
          No saved items yet
        </h3>
        <p className="text-xs text-[#647d72] font-medium leading-relaxed">
          Bookmark plants, herbal products, and preparation guides for quick access anytime.
        </p>
      </div>

      <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
        <Link
          href="/community/herbal-guide"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f2c20] hover:bg-emerald-900 text-white text-xs font-extrabold transition-colors"
        >
          <span>Explore Plants</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href="/community/ask"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f4f8f5] hover:bg-[#e8f0ea] text-[#0f2c20] border border-[#e1eae4] text-xs font-bold transition-colors"
        >
          <span>Ask NaturAide</span>
        </Link>
      </div>
    </div>
  );
}

