"use client";

import React, { useState, useMemo } from "react";
import SavedHero from "./SavedHero";
import SavedFilters, { SavedFilterCategory } from "./SavedFilters";
import SavedPlantCard from "./SavedPlantCard";
import SavedProductCard from "./SavedProductCard";
import SavedGuideCard from "./SavedGuideCard";
import SavedEmptyState from "./SavedEmptyState";
import SavedDiscoveryBanner from "./SavedDiscoveryBanner";
import SavedCardSkeleton from "./SavedCardSkeleton";
import { SavedPlantItem, SavedProductItem, SavedGuideItem } from "./types";
import { showToast } from "@/lib/toast";

interface SavedDirectoryViewProps {
  initialPlants?: SavedPlantItem[];
  initialProducts?: SavedProductItem[];
  initialGuides?: SavedGuideItem[];
  loading?: boolean;
}

export default function SavedDirectoryView({
  initialPlants = [],
  initialProducts = [],
  initialGuides = [],
  loading = false,
}: SavedDirectoryViewProps) {

  const [savedPlants, setSavedPlants] = useState<SavedPlantItem[]>(initialPlants);
  const [savedProducts, setSavedProducts] = useState<SavedProductItem[]>(initialProducts);
  const [savedGuides, setSavedGuides] = useState<SavedGuideItem[]>(initialGuides);

  const [selectedCategory, setSelectedCategory] = useState<SavedFilterCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const plantCount = savedPlants.length;
  const productCount = savedProducts.length;
  const guideCount = savedGuides.length;
  const totalSaved = plantCount + productCount + guideCount;

  // Handle unbookmark / remove item
  const handleRemove = async (type: "plant" | "product" | "guide", id: string | number) => {
    try {
      const res = await fetch("/api/community/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      const data = await res.json();
      if (data.success) {
        if (type === "plant") {
          setSavedPlants((prev) => prev.filter((p) => String(p.id) !== String(id)));
        } else if (type === "product") {
          setSavedProducts((prev) => prev.filter((p) => String(p.id) !== String(id)));
        } else if (type === "guide") {
          setSavedGuides((prev) => prev.filter((g) => String(g.id) !== String(id)));
        }
        showToast("Removed from saved items", "success");
      }
    } catch (err) {
      console.error("Failed to remove item:", err);
    }
  };

  const cleanQuery = searchQuery.toLowerCase().trim();

  // Filtered lists
  const filteredPlants = useMemo(() => {
    if (!cleanQuery) return savedPlants;
    return savedPlants.filter(
      (p) =>
        (p.commonName || "").toLowerCase().includes(cleanQuery) ||
        (p.scientificName || "").toLowerCase().includes(cleanQuery) ||
        (p.category || "").toLowerCase().includes(cleanQuery) ||
        (p.simpleUse || "").toLowerCase().includes(cleanQuery)
    );
  }, [savedPlants, cleanQuery]);

  const filteredProducts = useMemo(() => {
    if (!cleanQuery) return savedProducts;
    return savedProducts.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(cleanQuery) ||
        (p.brandName || "").toLowerCase().includes(cleanQuery) ||
        (p.manufacturer || "").toLowerCase().includes(cleanQuery) ||
        (p.plantName || "").toLowerCase().includes(cleanQuery) ||
        (p.dosageForm || "").toLowerCase().includes(cleanQuery)
    );
  }, [savedProducts, cleanQuery]);

  const filteredGuides = useMemo(() => {
    if (!cleanQuery) return savedGuides;
    return savedGuides.filter(
      (g) =>
        (g.title || "").toLowerCase().includes(cleanQuery) ||
        (g.category || "").toLowerCase().includes(cleanQuery) ||
        (g.plantName || "").toLowerCase().includes(cleanQuery) ||
        (g.description || "").toLowerCase().includes(cleanQuery)
    );
  }, [savedGuides, cleanQuery]);

  const hasSearch = cleanQuery.length > 0;

  // Active items calculation based on the 4 categories
  const showPlants = selectedCategory === "all" || selectedCategory === "plants";
  const showProducts = selectedCategory === "all" || selectedCategory === "products";
  const showGuides = selectedCategory === "all" || selectedCategory === "guides";

  const totalVisibleCount =
    (showPlants ? filteredPlants.length : 0) +
    (showProducts ? filteredProducts.length : 0) +
    (showGuides ? filteredGuides.length : 0);

  // If loading skeleton state
  if (loading) {
    return (
      <div className="space-y-4 sm:space-y-5">
        <div className="w-full h-44 rounded-[26px] bg-[#0f2c20]/10 border border-[#e1eae4] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SavedCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  // If completely empty (no saved items at all)
  if (totalSaved === 0) {
    return (
      <div className="space-y-4 sm:space-y-5">
        <SavedHero plantCount={0} productCount={0} guideCount={0} />
        <SavedEmptyState type="all" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. SAVED HERO */}
      <SavedHero
        plantCount={plantCount}
        productCount={productCount}
        guideCount={guideCount}
      />

      {/* 2. FILTER TABS & SEARCH */}
      <SavedFilters
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        plantCount={plantCount}
        productCount={productCount}
        guideCount={guideCount}
      />

      {/* 3. SAVED ITEMS CONTAINER */}
      {totalVisibleCount > 0 ? (
        <section className="w-full rounded-2xl bg-white border border-[#e1eae4] p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {showPlants &&
              filteredPlants.map((plant) => (
                <SavedPlantCard
                  key={`plant-${plant.id}`}
                  plant={plant}
                  onRemove={(id) => handleRemove("plant", id)}
                />
              ))}

            {showProducts &&
              filteredProducts.map((product) => (
                <SavedProductCard
                  key={`product-${product.id}`}
                  product={product}
                  onRemove={(id) => handleRemove("product", id)}
                />
              ))}

            {showGuides &&
              filteredGuides.map((guide) => (
                <SavedGuideCard
                  key={`guide-${guide.id}`}
                  guide={guide}
                  onRemove={(id) => handleRemove("guide", id)}
                />
              ))}
          </div>
        </section>
      ) : hasSearch ? (
        <SavedEmptyState
          type="search"
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery("")}
        />
      ) : (
        <SavedEmptyState
          type="filter"
          category={selectedCategory}
          onResetFilter={() => setSelectedCategory("all")}
        />
      )}

      {/* 4. DISCOVERY BANNER */}
      <SavedDiscoveryBanner />
    </div>
  );
}
