"use client";

import React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import RecordImage from "@/components/community/RecordImage";
import { HerbalProductItem } from "@/components/community/HerbalGuideClient";
import { RegisteredShield2DIcon } from "./ProductIcons2D";
import { CardArrow2DIcon, AllPlants2DIcon } from "../plants/PlantsIcons2D";

interface ProductDirectoryCardProps {
  product: HerbalProductItem;
}

function formatClassificationLabel(cls?: string | null): string {
  switch (cls) {
    case "HERBAL_MEDICINE":
      return "Herbal Medicine";
    case "FOOD_SUPPLEMENT":
      return "Food Supplement";
    case "TRADITIONALLY_USED_HERBAL_PRODUCT":
      return "Traditional Herbal";
    case "COSMETIC_HERBAL_PRODUCT":
      return "Cosmetic Herbal";
    case "OTHER_REGULATED_PRODUCT":
      return "OTC Regulated";
    default:
      return cls ? cls.replace(/_/g, " ") : "Herbal Preparation";
  }
}

export default function ProductDirectoryCard({ product }: ProductDirectoryCardProps) {
  const shouldReduceMotion = useReducedMotion();

  const verificationBadge =
    product.verificationStatus === "VERIFIED"
      ? {
          label: "FDA Verified",
          title: product.registrationNumber
            ? `Philippine FDA Verified (${product.registrationNumber})`
            : "Philippine FDA Verified",
          className: "bg-emerald-950/85 text-white border-emerald-400/30",
        }
      : product.verificationStatus === "NEEDS_REVERIFICATION"
      ? {
          label: "Pending Verification",
          title: "Requires independent Philippine FDA portal verification",
          className: "bg-amber-900/90 text-amber-50 border-amber-400/40",
        }
      : {
          label: "Unverified",
          title: "No Philippine FDA CPR number on file",
          className: "bg-slate-800/85 text-slate-100 border-slate-400/30",
        };

  const plantsList =
    product.linkedPlants && product.linkedPlants.length > 0
      ? product.linkedPlants
      : product.mainPlantName
      ? [{ id: product.mainPlantSlug || "primary", slug: product.mainPlantSlug || "", commonName: product.mainPlantName }]
      : [];

  return (
    <motion.div
      whileHover={
        shouldReduceMotion
          ? {}
          : {
              y: -4,
              transition: { type: "spring", stiffness: 350, damping: 24 },
            }
      }
      className="group rounded-2xl bg-white border border-[#dde6df] hover:border-teal-400 shadow-[0_2px_10px_-2px_rgba(15,44,32,0.05)] hover:shadow-[0_8px_24px_-4px_rgba(13,148,136,0.16)] transition-all duration-200 overflow-hidden flex flex-col justify-between"
    >
      {/* 1. Compact Product Image Area */}
      <div className="relative h-36 sm:h-40 w-full bg-[#fbfcfb] flex items-center justify-center p-3 border-b border-[#edf2ee] overflow-hidden">
        <RecordImage
          kind="product"
          src={product.image_path || product.imageUrl}
          isVerified={product.image_verified}
          imageType={product.image_type}
          alt={product.name}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
          className="object-contain p-2 group-hover:scale-105 transition-transform duration-400 ease-out"
        />

        {/* Top-Left: Accurate Verification Status Badge */}
        <div className="absolute top-2.5 left-2.5 z-10">
          <span
            title={verificationBadge.title}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full backdrop-blur-md text-[10px] font-black uppercase tracking-wider shadow-2xs border ${verificationBadge.className}`}
          >
            <RegisteredShield2DIcon className="w-3 h-3" />
            <span>{verificationBadge.label}</span>
          </span>
        </div>

        {/* Top-Right: Dosage Form Pill (Compact) */}
        {product.dosageForm && (
          <div className="absolute top-2.5 right-2.5 z-10">
            <span className="px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-md text-[10px] font-bold text-[#0f2c20] shadow-2xs border border-[#dde6df]">
              {product.dosageForm}
            </span>
          </div>
        )}
      </div>

      {/* 2. Compact Body Content */}
      <div className="p-3 sm:p-3.5 space-y-2 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          {/* Product Name */}
          <h3 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] line-clamp-2 group-hover:text-teal-900 transition-colors leading-tight">
            {product.name}
          </h3>

          {/* Brand & Strength */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#52796f] font-medium">
            <span className="truncate">{product.brandName || product.manufacturer}</span>
            {product.dosageStrength && (
              <span className="shrink-0 font-bold text-[#0f2c20] bg-[#f3f7f4] px-1.5 py-0.5 rounded border border-[#dde6df] text-[10px]">
                {product.dosageStrength}
              </span>
            )}
          </div>

          {/* Metadata Row: Multiple Linked Plants + Classification */}
          <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
            {plantsList.slice(0, 3).map((pl) => (
              <span
                key={pl.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200/80 text-[10px] font-bold shadow-2xs"
              >
                <AllPlants2DIcon className="w-3 h-3" />
                <span>{pl.commonName}</span>
              </span>
            ))}
            {plantsList.length > 3 && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-100/70 text-emerald-900 text-[10px] font-bold">
                +{plantsList.length - 3} more
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200/60">
              <span>{formatClassificationLabel(product.productClassification)}</span>
            </span>
          </div>
        </div>

        {/* 3. Streamlined Footer Action Link */}
        <div className="pt-2 border-t border-[#edf2ee]">
          <Link
            href={`/community/products/${product.slug || product.id}`}
            className="flex items-center justify-between text-xs font-black text-[#0f2c20] group-hover:text-teal-900 transition-colors py-0.5 group/btn"
          >
            <span>View Product</span>
            <div className="flex items-center gap-1 transition-transform group-hover/btn:translate-x-1 duration-200">
              <CardArrow2DIcon className="w-3.5 h-3.5" />
            </div>
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

