"use client";

import React from "react";
import { Bookmark, BookOpen, Leaf, Package, Search, X } from "lucide-react";

export type SavedFilterCategory = "all" | "plants" | "products" | "guides";

interface SavedFiltersProps {
  selectedCategory: SavedFilterCategory;
  onSelectCategory: (cat: SavedFilterCategory) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  plantCount: number;
  productCount: number;
  guideCount: number;
}

export default function SavedFilters({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  plantCount,
  productCount,
  guideCount,
}: SavedFiltersProps) {
  const totalSaved = plantCount + productCount + guideCount;

  const categories: {
    id: SavedFilterCategory;
    label: string;
    count: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: "all",
      label: "All",
      count: totalSaved,
      icon: <Bookmark className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "plants",
      label: "Plants",
      count: plantCount,
      icon: <Leaf className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "products",
      label: "Products",
      count: productCount,
      icon: <Package className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "guides",
      label: "Guides",
      count: guideCount,
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] p-3.5 sm:p-4 space-y-3">
      {/* Compact Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#647d72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search saved plants, products, or guides..."
          className="w-full bg-[#f8faf8] focus:bg-white text-[#0f2c20] placeholder-[#718a80] text-base sm:text-sm min-h-11 pl-10 pr-10 py-2.5 rounded-xl border border-[#e1eae4] focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-500 transition-colors font-medium"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#718a80] hover:text-[#0f2c20] hover:bg-[#edf2ee] transition-colors cursor-pointer"
            aria-label="Clear Search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Responsive Segmented Filter Bar (2x2 on narrow mobile, 4-across on sm+) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#f4f8f5] rounded-xl border border-[#e6eee8]">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-pressed={isSelected}
              className={`min-h-10 py-2 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer select-none ${
                isSelected
                  ? "bg-[#0f2c20] text-white"
                  : "text-[#4f675d] hover:text-[#0f2c20] hover:bg-white/70"
              }`}
            >
              <span className="hidden sm:inline-flex">{cat.icon}</span>
              <span className="truncate">{cat.label}</span>
              <span
                className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full ${
                  isSelected
                    ? "bg-white/15 text-emerald-100"
                    : "bg-[#e6eee8] text-[#4f675d]"
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
