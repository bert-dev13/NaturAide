"use client";

import React, { useState, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpDown } from "lucide-react";
import { HerbalPlantItem } from "@/components/community/HerbalGuideClient";
import { plantMatchesSearchQuery, plantMatchesUseCategory } from "@/lib/plant-use-categories";
import PlantsHero from "./PlantsHero";
import PlantsCategoryFilters from "./PlantsCategoryFilters";
import PlantsFeaturedCard from "./PlantsFeaturedCard";
import PlantsDirectoryCard from "./PlantsDirectoryCard";
import PlantsSafetyBanner from "./PlantsSafetyBanner";
import PlantsEmptyState from "./PlantsEmptyState";

interface PlantsDirectoryViewProps {
  plants: HerbalPlantItem[];
  initialQuery?: string;
  initialCategory?: string;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  showHero?: boolean;
}

export default function PlantsDirectoryView({
  plants,
  initialQuery = "",
  initialCategory = "all",
  searchQuery: controlledSearchQuery,
  onSearchChange,
  showHero = true,
}: PlantsDirectoryViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [internalQuery, setInternalQuery] = useState(initialQuery);
  const activeSearchQuery = controlledSearchQuery !== undefined ? controlledSearchQuery : internalQuery;
  const handleSearchChange = onSearchChange || setInternalQuery;
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortOrder, setSortOrder] = useState<"A-Z" | "Z-A">("A-Z");

  // Filter and sort plants
  const filteredPlants = useMemo(() => {
    let list = plants.filter((plant) => {
      // 1. Search Query (matches names, scientific name, local names, documented uses, and use categories)
      if (activeSearchQuery.trim() && !plantMatchesSearchQuery(plant, activeSearchQuery)) {
        return false;
      }

      // 2. Explore by Use Category Filter (evidence-grounded therapeutic use matching)
      if (selectedCategory !== "all" && !plantMatchesUseCategory(plant, selectedCategory)) {
        return false;
      }

      return true;
    });

    // 3. Sort Order
    list = [...list].sort((a, b) => {
      return sortOrder === "A-Z"
        ? a.commonName.localeCompare(b.commonName)
        : b.commonName.localeCompare(a.commonName);
    });

    return list;
  }, [plants, activeSearchQuery, selectedCategory, sortOrder]);

  const featuredPlant = useMemo(() => {
    // Pick the first PITAHC plant, or Lagundi if available
    return (
      plants.find((p) => p.commonName.toLowerCase().includes("lagundi")) ||
      plants[0]
    );
  }, [plants]);

  const isFiltering = selectedCategory !== "all";
  const hasSearch = activeSearchQuery.trim().length > 0;

  const resetAllFilters = () => {
    setSelectedCategory("all");
    handleSearchChange("");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. PLANTS HERO SECTION (Only rendered if showHero is true) */}
      {showHero && (
        <PlantsHero
          searchQuery={activeSearchQuery}
          onSearchChange={handleSearchChange}
          plants={plants}
          onSelectSuggestion={(p) => handleSearchChange(p.commonName)}
        />
      )}

      {/* 2. EXPLORE BY USE CATEGORY FILTERS */}
      <PlantsCategoryFilters
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* 3. OPTIONAL FEATURED PLANT (When not actively searching/filtering) */}
      {!hasSearch && !isFiltering && featuredPlant && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <PlantsFeaturedCard plant={featuredPlant} />
        </motion.div>
      )}

      {/* 4. MEDICINAL PLANT DIRECTORY CONTAINER */}
      <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#edf2ee] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight truncate">
              Medicinal Plant Directory
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold tabular-nums shrink-0">
              {filteredPlants.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSortOrder(sortOrder === "A-Z" ? "Z-A" : "A-Z")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#f8faf8] hover:bg-[#eff5f1] border border-[#e1eae4] text-xs font-bold text-[#3a5449] hover:text-[#0f2c20] transition-colors cursor-pointer select-none shrink-0"
            aria-label="Toggle Sort Order"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-emerald-700" />
            <span>{sortOrder === "A-Z" ? "A–Z" : "Z–A"}</span>
          </button>
        </div>

        {/* 3-Column Plants Grid */}
        <div className="p-4 sm:p-5">
          {filteredPlants.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredPlants.map((plant) => (
                <PlantsDirectoryCard key={plant.id} plant={plant} />
              ))}
            </div>
          ) : hasSearch ? (
            <PlantsEmptyState
              type="search"
              searchQuery={activeSearchQuery}
              onClearSearch={() => handleSearchChange("")}
              onResetFilters={resetAllFilters}
            />
          ) : (
            <PlantsEmptyState
              type="filter"
              onResetFilters={resetAllFilters}
            />
          )}
        </div>
      </section>

      {/* 5. COMPACT SAFETY REMINDER BANNER */}
      <PlantsSafetyBanner />
    </div>
  );
}

