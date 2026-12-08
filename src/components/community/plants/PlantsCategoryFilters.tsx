"use client";

import React from "react";
import {
  AllPlants2DIcon,
  Respiratory2DIcon,
  Skin2DIcon,
  Digestion2DIcon,
  Urinary2DIcon,
  BloodSugar2DIcon,
  PainComfort2DIcon,
  JointUric2DIcon,
} from "./PlantsIcons2D";

export interface CategoryFilterItem {
  id: string;
  label: string;
  title: string;
  match: string;
  icon: React.ReactNode;
}

export const PLANT_CATEGORIES: CategoryFilterItem[] = [
  {
    id: "all",
    label: "All",
    title: "All Plants",
    match: "",
    icon: <AllPlants2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "cough",
    label: "Respiratory",
    title: "Cough & Respiratory",
    match: "cough",
    icon: <Respiratory2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "skin",
    label: "Skin",
    title: "Skin Concerns",
    match: "skin",
    icon: <Skin2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "digestion",
    label: "Digestive",
    title: "Digestive Health",
    match: "digestive",
    icon: <Digestion2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "kidney",
    label: "Urinary",
    title: "Urinary & Kidney",
    match: "kidney",
    icon: <Urinary2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "blood-sugar",
    label: "Blood Sugar",
    title: "Blood Sugar",
    match: "blood sugar",
    icon: <BloodSugar2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "pain",
    label: "Pain",
    title: "Pain & Comfort",
    match: "pain",
    icon: <PainComfort2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "joint",
    label: "Joints",
    title: "Joint & Uric Acid",
    match: "joint",
    icon: <JointUric2DIcon className="w-3.5 h-3.5" />,
  },
];

interface PlantsCategoryFiltersProps {
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
}

export default function PlantsCategoryFilters({
  selectedCategory,
  onSelectCategory,
}: PlantsCategoryFiltersProps) {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] px-4 py-3.5 sm:px-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading font-black text-xs sm:text-sm text-[#0f2c20] tracking-tight">
          Explore by Use
        </h2>
        {selectedCategory !== "all" && (
          <button
            type="button"
            onClick={() => onSelectCategory("all")}
            className="text-xs font-bold text-emerald-800 hover:text-[#0f2c20] transition-colors cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap scrollbar-none">
        {PLANT_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory === cat.id;

          return (
            <button
              key={cat.id}
              type="button"
              title={cat.title}
              aria-label={cat.title}
              aria-pressed={isSelected}
              onClick={() => onSelectCategory(cat.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 select-none ${
                isSelected
                  ? "bg-[#0f2c20] border-[#0f2c20] text-white font-bold"
                  : "bg-[#f8faf8] hover:bg-[#eff5f1] border-[#e1eae4] text-[#3a5449] hover:text-[#0f2c20] font-semibold"
              }`}
            >
              <span className="shrink-0">{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
