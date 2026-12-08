"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Info,
  Package,
} from "lucide-react";
import RecordImage from "@/components/community/RecordImage";

export interface RelatedProductItem {
  id: string;
  slug: string;
  name: string;
  brandName: string;
  manufacturer: string;
  productType: string;
  productClassification?: string | null;
  dosageForm: string;
  dosageStrength?: string | null;
  isMultiIngredient?: number | boolean | null;
  imageUrl?: string | null;
  image_path?: string | null;
  image_type?: string | null;
  image_verified?: number | boolean | null;
  image_source?: string | null;
  registrationNumber?: string | null;
  registrationStatus?: string | null;
  regulatoryAgency?: string | null;
  issuanceDate?: string | null;
  expiryDate?: string | null;
  ingredientsList?: string | null;
}

interface RelatedProductsSectionProps {
  plantName: string;
  products: RelatedProductItem[];
}

export default function RelatedProductsSection({
  plantName,
  products = [],
}: RelatedProductsSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showAll, setShowAll] = useState(false);

  if (products.length === 0) {
    return null;
  }

  const displayedProducts = products.length <= 6 || showAll ? products : products.slice(0, 4);

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="w-full rounded-2xl bg-white border border-[#dce7e0] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-teal-100/90 bg-gradient-to-r from-teal-50/80 via-emerald-50/25 to-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
            <Package className="w-4 h-4" />
          </div>
          <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight truncate">
            Commercial Products
          </h2>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-teal-100/90 text-teal-900 text-[10px] font-extrabold tabular-nums shrink-0">
            {products.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowDisclaimer((prev) => !prev)}
          aria-expanded={showDisclaimer}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-teal-200/80 text-[11px] font-bold text-teal-900 hover:bg-teal-50 cursor-pointer transition-colors shrink-0"
        >
          <Info className="w-3 h-3 text-teal-700" />
          <span>About</span>
          <ChevronDown
            className={`w-3 h-3 transition-transform duration-200 ${
              showDisclaimer ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Smooth Animated Disclaimer */}
      <AnimatePresence initial={false}>
        {showDisclaimer && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden border-b border-amber-200/60 bg-amber-50/75"
          >
            <div className="px-4 sm:px-5 py-3 text-xs text-amber-950/90 leading-relaxed flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Products containing {plantName} are shown for educational and regulatory reference only. NaturAide does not endorse or prescribe commercial products.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Responsive Grid */}
      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {displayedProducts.map((prod) => {
            const rawStatus = (prod.registrationStatus || "").trim();
            const isActive = rawStatus.toUpperCase().startsWith("ACTIVE");

            return (
              <motion.div
                key={prod.id}
                whileHover={shouldReduceMotion ? {} : { y: -3 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <Link
                  href={`/community/products/${prod.slug}`}
                  className="group h-full flex flex-col rounded-xl bg-gradient-to-b from-white to-teal-50/25 hover:to-teal-50/50 border border-[#e1ebe5] hover:border-teal-300 hover:shadow-[0_10px_24px_-12px_rgba(13,148,136,0.22)] transition-all duration-200 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  {/* Product Image */}
                  <div className="relative h-36 w-full bg-white border-b border-[#edf2ee] overflow-hidden flex items-center justify-center p-3">
                    <RecordImage
                      kind="product"
                      src={prod.image_path || prod.imageUrl}
                      isVerified={Boolean(prod.image_verified)}
                      imageType={prod.image_type}
                      alt={prod.name}
                      sizes="(max-width: 640px) 100vw, 260px"
                      className="object-contain w-full h-full group-hover:scale-106 transition-transform duration-300"
                    />

                    {prod.dosageForm && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[10px] font-bold text-teal-900">
                        {prod.dosageForm}
                      </span>
                    )}

                    <span
                      className={`absolute top-2.5 right-2.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                        isActive
                          ? "bg-emerald-50 border-emerald-200/80 text-emerald-800"
                          : "bg-amber-50 border-amber-200/80 text-amber-800"
                      }`}
                    >
                      {isActive && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />}
                      <span>{isActive ? "Active" : "Pending"}</span>
                    </span>
                  </div>

                  {/* Minimal Product Details */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1">
                      <h3 className="font-heading font-extrabold text-[13px] text-[#0f2c20] group-hover:text-teal-900 transition-colors line-clamp-2 leading-snug">
                        {prod.name}
                      </h3>
                      {(prod.brandName || prod.manufacturer) && (
                        <p className="text-[11px] text-[#5e7a6f] truncate font-medium">
                          {prod.brandName || prod.manufacturer}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#e6f0ea] flex items-center justify-between text-xs font-extrabold text-teal-900">
                      <span>View</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-teal-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>

        {products.length > 6 && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200/80 text-xs font-extrabold text-teal-900 transition-colors cursor-pointer"
            >
              <span>{showAll ? "Show fewer" : `View all ${products.length}`}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-teal-700 transition-transform duration-200 ${
                  showAll ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        )}
      </div>
    </motion.section>
  );
}
