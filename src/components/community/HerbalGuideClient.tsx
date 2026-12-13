"use client";

import React, { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import PlantsDirectoryView from "@/components/community/plants/PlantsDirectoryView";
import PlantsHero from "@/components/community/plants/PlantsHero";
import ProductsDirectoryView from "@/components/community/products/ProductsDirectoryView";
import { Leaf, Package } from "lucide-react";

export interface HerbalPlantItem {
  id: string;
  slug: string;
  commonName: string;
  scientificName: string;
  category: string;
  simpleUse: string;
  local_names?: string;
  is_pitahc?: boolean;
  imageUrl?: string | null;
  documented_uses?: string | null;
  traditionalUses?: string | null;
  prepCount: number;
  refCount: number;
}

export interface HerbalProductLinkedPlant {
  id: string;
  slug: string;
  commonName: string;
}

export interface HerbalProductItem {
  id: string | number;
  slug: string;
  name: string;
  brandName?: string | null;
  manufacturer?: string | null;
  dosageForm?: string | null;
  dosageStrength?: string | null;
  productClassification?: string | null;
  productType?: string | null;
  registrationNumber?: string | null;
  registrationStatus?: string | null;
  verificationStatus?: "VERIFIED" | "NEEDS_REVERIFICATION" | "UNVERIFIED" | null;
  image_path?: string | null;
  imageUrl?: string | null;
  image_type?: "AUTHENTIC_PRODUCT" | "AI_REPRESENTATIVE" | "PLACEHOLDER" | null;
  image_verified?: boolean | number | null;
  mainPlantName?: string | null;
  mainPlantSlug?: string | null;
  linkedPlants?: HerbalProductLinkedPlant[];
}

interface HerbalGuideClientProps {
  plants: HerbalPlantItem[];
  products: HerbalProductItem[];
  initialTab?: "plants" | "products";
  initialQuery?: string;
  initialCategory?: string;
}

export default function HerbalGuideClient({
  plants,
  products,
  initialTab = "plants",
  initialQuery = "",
  initialCategory = "all",
}: HerbalGuideClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab");
  const queryParam = searchParams.get("q");

  const [activeTab, setActiveTab] = useState<"plants" | "products">(
    tabParam === "products" ? "products" : initialTab
  );
  const [searchQuery, setSearchQuery] = useState(queryParam || initialQuery || "");

  // Sync tab with URL parameter
  const handleTabChange = (tab: "plants" | "products") => {
    setActiveTab(tab);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", tab);
    if (!searchQuery) {
      params.delete("q");
    }
    router.replace(`/community/herbal-guide?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO SECTION */}
      <PlantsHero
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        plants={plants}
        onSelectSuggestion={(plant) => setSearchQuery(plant.commonName)}
      />

      {/* 2. FLAT SEGMENTED TABS */}
      <div className="w-full grid grid-cols-2 gap-1 p-1 bg-white rounded-2xl border border-[#e1eae4]">
        <button
          type="button"
          onClick={() => handleTabChange("plants")}
          className={`w-full min-h-11 py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
            activeTab === "plants"
              ? "bg-[#0f2c20] text-white"
              : "text-[#4f675d] hover:text-[#0f2c20] hover:bg-[#f4f8f5]"
          }`}
        >
          <Leaf
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              activeTab === "plants" ? "text-emerald-300" : "text-emerald-700"
            }`}
          />
          <span className="truncate">Medicinal Plants</span>
          <span
            className={`text-[10px] font-bold tabular-nums px-1.5 sm:px-2 py-0.5 rounded-full shrink-0 ${
              activeTab === "plants"
                ? "bg-white/15 text-emerald-100"
                : "bg-[#edf2ee] text-[#4f675d]"
            }`}
          >
            {plants.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("products")}
          className={`w-full min-h-11 py-2.5 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-extrabold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
            activeTab === "products"
              ? "bg-[#0f2c20] text-white"
              : "text-[#4f675d] hover:text-[#0f2c20] hover:bg-[#f4f8f5]"
          }`}
        >
          <Package
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              activeTab === "products" ? "text-teal-300" : "text-teal-700"
            }`}
          />
          <span className="truncate">Herbal Products</span>
          <span
            className={`text-[10px] font-bold tabular-nums px-1.5 sm:px-2 py-0.5 rounded-full shrink-0 ${
              activeTab === "products"
                ? "bg-white/15 text-teal-100"
                : "bg-[#edf2ee] text-[#4f675d]"
            }`}
          >
            {products.length}
          </span>
        </button>
      </div>

      {/* ================================================== */}
      {/* 3. TAB 1: MEDICINAL PLANTS (REDESIGNED VIEW)        */}
      {/* ================================================== */}
      {activeTab === "plants" && (
        <PlantsDirectoryView
          plants={plants}
          initialCategory={initialCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showHero={false}
        />
      )}

      {/* ================================================== */}
      {/* 4. TAB 2: HERBAL PRODUCTS (REDESIGNED VIEW)         */}
      {/* ================================================== */}
      {activeTab === "products" && (
        <ProductsDirectoryView
          products={products}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery("")}
        />
      )}
    </div>
  );
}
