"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Package,
} from "lucide-react";
import RecordImage from "@/components/community/RecordImage";

interface ProductItem {
  id: number | string;
  slug: string;
  name: string;
  brandName?: string;
  manufacturer?: string;
  productType?: string;
  dosageForm?: string;
  imageUrl?: string;
  image_path?: string;
  image_type?: string;
  image_verified?: boolean | number;
  plantName?: string;
  registrationNumber?: string;
  regulatoryAgency?: string;
}

interface CommercialProductsSectionProps {
  products: ProductItem[];
}

const PAGE_SIZE = 3;

export default function CommercialProductsSection({
  products,
}: CommercialProductsSectionProps) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleProducts = products.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );

  const handlePrev = () => {
    setPage((prev) => (prev <= 0 ? totalPages - 1 : prev - 1));
  };

  const handleNext = () => {
    setPage((prev) => (prev >= totalPages - 1 ? 0 : prev + 1));
  };

  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#edf2ee] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight truncate">
            Commercial Herbal Products
          </h2>
          {products.length > 0 && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold tabular-nums shrink-0">
              {products.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/community/herbal-guide?tab=products"
            className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 hover:text-[#0f2c20] transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {totalPages > 1 && (
            <div className="flex items-center gap-1 pl-1.5 border-l border-[#edf2ee]">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous products"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-[#e1eae4] bg-white hover:bg-[#f4f8f5] text-[#0f2c20] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next products"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-[#e1eae4] bg-white hover:bg-[#f4f8f5] text-[#0f2c20] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Exact-Width 3-Column Grid */}
      <div className="p-4 sm:p-5">
        {visibleProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleProducts.map((product) => (
              <Link
                key={product.id}
                href={`/community/products/${product.slug || product.id}`}
                className="group flex flex-col rounded-xl bg-[#fafcf9] hover:bg-white border border-[#e6eee8] hover:border-teal-300 transition-colors duration-150 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                {/* Product Image */}
                <div className="relative h-36 w-full bg-white border-b border-[#edf2ee] overflow-hidden flex items-center justify-center p-3">
                  <RecordImage
                    kind="product"
                    src={product.image_path || product.imageUrl}
                    isVerified={Boolean(product.image_verified)}
                    imageType={product.image_type}
                    alt={product.name}
                    sizes="(max-width: 640px) 100vw, 260px"
                    className="object-contain w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />

                  {product.dosageForm && (
                    <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-[#f4f8f5] border border-[#e1eae4] text-[10px] font-bold text-[#2c4e3f]">
                      {product.dosageForm}
                    </span>
                  )}

                  {product.registrationNumber && (
                    <span
                      title={`FDA CPR: ${product.registrationNumber}`}
                      className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-800"
                    >
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                      <span>CPR</span>
                    </span>
                  )}
                </div>

                {/* Minimal Product Details */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    {product.plantName && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 truncate max-w-full">
                        <Leaf className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{product.plantName}</span>
                      </span>
                    )}

                    <h3 className="font-heading font-extrabold text-[13px] text-[#0f2c20] line-clamp-2 leading-snug">
                      {product.name}
                    </h3>

                    {(product.brandName || product.manufacturer) && (
                      <p className="text-[11px] text-[#647d72] truncate font-medium">
                        {product.brandName || product.manufacturer}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#edf2ee] flex items-center justify-between text-xs font-bold text-[#0f2c20] group-hover:text-teal-800 transition-colors">
                    <span>View</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#7c978b] group-hover:text-teal-800 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <Package className="w-5 h-5" />
            </div>
            <p className="font-heading font-bold text-sm text-[#0f2c20]">
              No commercial herbal products available yet
            </p>
          </div>
        )}

        {/* Minimal Page Indicator */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-3.5">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPage(idx)}
                aria-label={`Show page ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safePage
                    ? "w-5 bg-[#0f2c20]"
                    : "w-1.5 bg-[#d3e0d7] hover:bg-[#9fb8a8]"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

