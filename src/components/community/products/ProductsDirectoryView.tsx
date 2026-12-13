"use client";

import React, { useState, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Leaf,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import { HerbalProductItem } from "@/components/community/HerbalGuideClient";
import ProductDirectoryCard from "./ProductDirectoryCard";
import {
  AllProducts2DIcon,
  TeaInfusion2DIcon,
  Capsule2DIcon,
  SyrupLiquid2DIcon,
  TopicalBalm2DIcon,
} from "./ProductIcons2D";
import PlantsSafetyBanner from "../plants/PlantsSafetyBanner";

const FORMULATION_FILTERS = [
  {
    id: "all",
    label: "All",
    title: "All Formulations",
    keywords: [] as string[],
    icon: <AllProducts2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "tea",
    label: "Teas",
    title: "Teas & Infusions",
    keywords: ["tea", "infusion", "herbal tea", "instant tea", "coffee", "bag"],
    icon: <TeaInfusion2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "capsule",
    label: "Capsules",
    title: "Capsules & Tablets",
    keywords: ["capsule", "softgel", "tablet", "caplet", "pill"],
    icon: <Capsule2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "syrup",
    label: "Syrups",
    title: "Syrups & Liquids",
    keywords: ["syrup", "liquid", "drops", "oral drops", "suspension", "elixir", "oral solution"],
    icon: <SyrupLiquid2DIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "topical",
    label: "Topicals",
    title: "Balms & Topicals",
    keywords: ["ointment", "balm", "cream", "gel", "lotion", "soap", "topical", "oil", "liniment", "rub"],
    icon: <TopicalBalm2DIcon className="w-3.5 h-3.5" />,
  },
];

interface ProductsDirectoryViewProps {
  products: HerbalProductItem[];
  searchQuery?: string;
  onClearSearch?: () => void;
}

export default function ProductsDirectoryView({
  products,
  searchQuery = "",
  onClearSearch,
}: ProductsDirectoryViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedForm, setSelectedForm] = useState("all");
  const [selectedPlant, setSelectedPlant] = useState("all");
  const [selectedClassification, setSelectedClassification] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [selectedVerification, setSelectedVerification] = useState("all");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortOrder, setSortOrder] = useState<"A-Z" | "Z-A">("A-Z");

  // Dynamic filter options derived from actual catalog data
  const plantOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const prod of products) {
      if (prod.linkedPlants && prod.linkedPlants.length > 0) {
        for (const pl of prod.linkedPlants) {
          map.set(pl.id, pl.commonName);
        }
      } else if (prod.mainPlantName) {
        map.set(prod.mainPlantSlug || prod.mainPlantName, prod.mainPlantName);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    for (const prod of products) {
      if (prod.brandName?.trim()) set.add(prod.brandName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let list = products.filter((prod) => {
      // 1. Search Query (name, brand, manufacturer, dosage form, strength, registration, all linked plants)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const linkedNames = (prod.linkedPlants || []).map((p) => p.commonName.toLowerCase()).join(" ");
        const matches =
          prod.name.toLowerCase().includes(q) ||
          (prod.brandName && prod.brandName.toLowerCase().includes(q)) ||
          (prod.manufacturer && prod.manufacturer.toLowerCase().includes(q)) ||
          (prod.mainPlantName && prod.mainPlantName.toLowerCase().includes(q)) ||
          linkedNames.includes(q) ||
          (prod.dosageForm && prod.dosageForm.toLowerCase().includes(q)) ||
          (prod.dosageStrength && prod.dosageStrength.toLowerCase().includes(q)) ||
          (prod.registrationNumber && prod.registrationNumber.toLowerCase().includes(q));
        if (!matches) return false;
      }

      // 2. Dosage Form Filter
      if (selectedForm !== "all") {
        const item = FORMULATION_FILTERS.find((f) => f.id === selectedForm);
        const keywords = item?.keywords || [selectedForm];
        const formText = `${prod.dosageForm || ""} ${prod.productType || ""} ${prod.name}`.toLowerCase();
        if (!keywords.some((kw) => formText.includes(kw))) {
          return false;
        }
      }

      // 3. Medicinal Plant Filter (supports multi-plant associations)
      if (selectedPlant !== "all") {
        const matchesPlant =
          (prod.linkedPlants && prod.linkedPlants.some((p) => p.id === selectedPlant || p.slug === selectedPlant)) ||
          prod.mainPlantSlug === selectedPlant ||
          prod.mainPlantName === selectedPlant;
        if (!matchesPlant) return false;
      }

      // 4. Product Classification Filter
      if (selectedClassification !== "all") {
        if ((prod.productClassification || "") !== selectedClassification) return false;
      }

      // 5. Brand Filter
      if (selectedBrand !== "all") {
        if ((prod.brandName || "").trim() !== selectedBrand) return false;
      }

      // 6. Verification Status Filter
      if (selectedVerification !== "all") {
        if ((prod.verificationStatus || "UNVERIFIED") !== selectedVerification) return false;
      }

      return true;
    });

    // 7. Sort Order
    list = [...list].sort((a, b) => {
      return sortOrder === "A-Z"
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name);
    });

    return list;
  }, [
    products,
    searchQuery,
    selectedForm,
    selectedPlant,
    selectedClassification,
    selectedBrand,
    selectedVerification,
    sortOrder,
  ]);

  const hasSearch = searchQuery.trim().length > 0;
  const activeAdvancedCount =
    (selectedPlant !== "all" ? 1 : 0) +
    (selectedClassification !== "all" ? 1 : 0) +
    (selectedBrand !== "all" ? 1 : 0) +
    (selectedVerification !== "all" ? 1 : 0);
  const isFiltering = selectedForm !== "all" || activeAdvancedCount > 0;

  const resetAllFilters = () => {
    setSelectedForm("all");
    setSelectedPlant("all");
    setSelectedClassification("all");
    setSelectedBrand("all");
    setSelectedVerification("all");
    if (onClearSearch) onClearSearch();
  };

  const classificationLabelMap: Record<string, string> = {
    HERBAL_MEDICINE: "Herbal Medicine",
    FOOD_SUPPLEMENT: "Food Supplement",
    TRADITIONALLY_USED_HERBAL_PRODUCT: "Traditional Herbal",
    COSMETIC_HERBAL_PRODUCT: "Cosmetic Herbal",
    OTHER_REGULATED_PRODUCT: "OTC Regulated",
  };

  const verificationLabelMap: Record<string, string> = {
    VERIFIED: "FDA Verified",
    NEEDS_REVERIFICATION: "Pending Verification",
    UNVERIFIED: "Unverified",
  };

  const activeFilterChips: Array<{ id: string; label: string; onRemove: () => void }> = [];
  if (selectedPlant !== "all") {
    const plName = plantOptions.find((p) => p.id === selectedPlant)?.name || selectedPlant;
    activeFilterChips.push({
      id: "plant",
      label: `Plant: ${plName}`,
      onRemove: () => setSelectedPlant("all"),
    });
  }
  if (selectedClassification !== "all") {
    activeFilterChips.push({
      id: "classification",
      label: classificationLabelMap[selectedClassification] || selectedClassification,
      onRemove: () => setSelectedClassification("all"),
    });
  }
  if (selectedBrand !== "all") {
    activeFilterChips.push({
      id: "brand",
      label: `Brand: ${selectedBrand}`,
      onRemove: () => setSelectedBrand("all"),
    });
  }
  if (selectedVerification !== "all") {
    activeFilterChips.push({
      id: "verification",
      label: verificationLabelMap[selectedVerification] || selectedVerification,
      onRemove: () => setSelectedVerification("all"),
    });
  }

  return (
    <div className="space-y-5">
      {/* 1. UNIFIED FILTER WORKSPACE ("Explore Formulations") */}
      <section className="rounded-3xl bg-white/95 border border-[#dde6df] p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(15,44,32,0.06)] space-y-4">
        {/* Top Row: Heading + Mobile Filter Toggle & Reset */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight">
              Explore Formulations
            </h2>
            <p className="text-[11px] sm:text-xs text-[#52796f] font-medium">
              Narrow by dosage form, medicinal plant, classification, brand, or FDA status.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              aria-expanded={showAdvancedFilters}
              className={`inline-flex sm:hidden items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                showAdvancedFilters || activeAdvancedCount > 0
                  ? "bg-teal-50 border-teal-400 text-teal-950"
                  : "bg-[#f7faf8] border-[#dde6df] text-[#355247]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700" />
              <span>Filters</span>
              {activeAdvancedCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-black">
                  {activeAdvancedCount}
                </span>
              )}
            </button>

            {isFiltering && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Single-Row Formulation Pill Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap scrollbar-none">
          {FORMULATION_FILTERS.map((cat) => {
            const isSelected = selectedForm === cat.id;

            return (
              <motion.button
                key={cat.id}
                type="button"
                title={cat.title}
                aria-label={cat.title}
                onClick={() => setSelectedForm(cat.id)}
                whileHover={
                  shouldReduceMotion
                    ? {}
                    : {
                        y: -1,
                        transition: { duration: 0.15 },
                      }
                }
                whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
                aria-pressed={isSelected}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap shrink-0 select-none text-xs ${
                  isSelected
                    ? "bg-[#0f2c20] text-white border-[#0f2c20] font-bold shadow-xs"
                    : "bg-[#fafcf9] hover:bg-[#f0f7f2] border-[#dde6df] hover:border-teal-300 text-[#355247] hover:text-[#0f2c20] font-semibold"
                }`}
              >
                <span className="shrink-0">{cat.icon}</span>
                <span>{cat.label}</span>
                {isSelected && (
                  <Check className="w-3 h-3 text-teal-300 stroke-[3] shrink-0" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Refined Secondary Filter Controls (always visible on sm+, toggleable on mobile) */}
        <div
          className={`${
            showAdvancedFilters ? "grid" : "hidden sm:grid"
          } grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-[#edf2ee]`}
        >
          {/* Medicinal Plant */}
          <label className="block space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#52796f] pl-1 flex items-center gap-1">
              <Leaf className="w-3 h-3 text-emerald-700" />
              <span>Medicinal Plant</span>
            </span>
            <div className="relative">
              <select
                aria-label="Filter by medicinal plant"
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                className={`w-full appearance-none rounded-xl border pl-3 pr-8 py-2.5 sm:py-2 text-base sm:text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/25 cursor-pointer ${
                  selectedPlant !== "all"
                    ? "bg-emerald-50/70 border-emerald-400 text-emerald-950"
                    : "bg-[#f8faf8] hover:bg-white border-[#dde6df] text-[#1d3b2e]"
                }`}
              >
                <option value="all">All Medicinal Plants</option>
                {plantOptions.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#52796f] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </label>

          {/* Classification */}
          <label className="block space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#52796f] pl-1 flex items-center gap-1">
              <Layers className="w-3 h-3 text-teal-700" />
              <span>Classification</span>
            </span>
            <div className="relative">
              <select
                aria-label="Filter by product classification"
                value={selectedClassification}
                onChange={(e) => setSelectedClassification(e.target.value)}
                className={`w-full appearance-none rounded-xl border pl-3 pr-8 py-2.5 sm:py-2 text-base sm:text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/25 cursor-pointer ${
                  selectedClassification !== "all"
                    ? "bg-teal-50/70 border-teal-400 text-teal-950"
                    : "bg-[#f8faf8] hover:bg-white border-[#dde6df] text-[#1d3b2e]"
                }`}
              >
                <option value="all">All Classifications</option>
                <option value="HERBAL_MEDICINE">Herbal Medicine</option>
                <option value="FOOD_SUPPLEMENT">Food Supplement</option>
                <option value="TRADITIONALLY_USED_HERBAL_PRODUCT">Traditional Herbal Product</option>
                <option value="COSMETIC_HERBAL_PRODUCT">Cosmetic Herbal Product</option>
                <option value="OTHER_REGULATED_PRODUCT">OTC Regulated Product</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#52796f] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </label>

          {/* Brand */}
          <label className="block space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#52796f] pl-1 flex items-center gap-1">
              <Tag className="w-3 h-3 text-amber-700" />
              <span>Brand</span>
            </span>
            <div className="relative">
              <select
                aria-label="Filter by brand"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className={`w-full appearance-none rounded-xl border pl-3 pr-8 py-2.5 sm:py-2 text-base sm:text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/25 cursor-pointer ${
                  selectedBrand !== "all"
                    ? "bg-amber-50/70 border-amber-400 text-amber-950"
                    : "bg-[#f8faf8] hover:bg-white border-[#dde6df] text-[#1d3b2e]"
                }`}
              >
                <option value="all">All Brands</option>
                {brandOptions.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#52796f] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </label>

          {/* Verification Status */}
          <label className="block space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#52796f] pl-1 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-700" />
              <span>Verification</span>
            </span>
            <div className="relative">
              <select
                aria-label="Filter by verification status"
                value={selectedVerification}
                onChange={(e) => setSelectedVerification(e.target.value)}
                className={`w-full appearance-none rounded-xl border pl-3 pr-8 py-2.5 sm:py-2 text-base sm:text-xs font-bold transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/25 cursor-pointer ${
                  selectedVerification !== "all"
                    ? "bg-emerald-50/70 border-emerald-400 text-emerald-950"
                    : "bg-[#f8faf8] hover:bg-white border-[#dde6df] text-[#1d3b2e]"
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="VERIFIED">FDA Verified</option>
                <option value="NEEDS_REVERIFICATION">Pending Verification</option>
                <option value="UNVERIFIED">Unverified</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#52796f] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </label>
        </div>

        {/* Active Secondary Filter Chips */}
        {activeFilterChips.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-950 border border-teal-200 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3 text-teal-700" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 2. PRODUCTS DIRECTORY HEADER */}
      <div className="pt-1 pb-3.5 border-b border-[#e6eee8]">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="hidden sm:flex w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200/70 items-center justify-center shrink-0 shadow-2xs">
              <AllProducts2DIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-heading font-black text-lg sm:text-xl text-[#0f2c20] tracking-tight leading-tight">
                  Commercial Herbal Products
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[11px] font-extrabold text-teal-900 tabular-nums shrink-0">
                  <span>
                    {isFiltering || hasSearch
                      ? `${filteredProducts.length} / ${products.length}`
                      : filteredProducts.length}
                  </span>
                  <span className="font-semibold text-teal-700">
                    {filteredProducts.length === 1 ? "Product" : "Products"}
                  </span>
                </span>
              </div>
              <p className="text-xs text-[#52796f] font-medium leading-relaxed mt-1 text-pretty max-w-xl">
                Philippine commercial herbal formulations with documented botanical ingredients and regulatory status.
              </p>
            </div>
          </div>

          {/* Quick Sort Control */}
          <button
            type="button"
            onClick={() => setSortOrder(sortOrder === "A-Z" ? "Z-A" : "A-Z")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#dde6df] hover:border-teal-400 hover:bg-teal-50/40 text-xs font-extrabold text-[#355247] hover:text-[#0f2c20] transition-all cursor-pointer shadow-2xs select-none active:scale-95 shrink-0"
            aria-label="Toggle Sort Order"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-teal-700" />
            <span>{sortOrder === "A-Z" ? "A–Z" : "Z–A"}</span>
          </button>
        </div>
      </div>

      {/* 3. PRODUCTS GRID (STRICTLY 3 PER ROW ON DESKTOP) */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-4.5">
          {filteredProducts.map((prod, index) => (
            <motion.div
              key={prod.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.25,
                delay: shouldReduceMotion ? 0 : Math.min(index * 0.04, 0.3),
              }}
            >
              <ProductDirectoryCard product={prod} />
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#dde6df] p-8 sm:p-10 text-center space-y-3 shadow-2xs">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#f0f7f2] border border-[#dce8e0] flex items-center justify-center text-emerald-700">
            <AllProducts2DIcon className="w-6 h-6" />
          </div>
          <h3 className="font-heading font-extrabold text-base sm:text-lg text-[#0f2c20]">
            {products.length === 0
              ? "No products available"
              : hasSearch
                ? `No products match "${searchQuery}"`
                : "No products match these filters"}
          </h3>
          <p className="text-xs sm:text-sm text-[#5f7468] max-w-md mx-auto">
            {products.length === 0
              ? "No verified Philippine FDA-registered herbal products are currently loaded in this catalog."
              : "Try clearing your search or resetting the formulation filter to view all registered herbal products."}
          </p>
          {(hasSearch || isFiltering) && (
            <div className="pt-1">
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2c20] hover:bg-[#164533] text-white px-4 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. COMPACT SAFETY & REGULATORY BANNER */}
      <div className="pt-2">
        <PlantsSafetyBanner />
      </div>
    </div>
  );
}

