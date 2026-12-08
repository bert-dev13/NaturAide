"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookmarkCheck, Leaf, Loader2 } from "lucide-react";
import RecordImage from "@/components/community/RecordImage";
import { SavedProductItem } from "./types";

interface SavedProductCardProps {
  product: SavedProductItem;
  onRemove: (id: string | number) => Promise<void>;
}

export default function SavedProductCard({ product, onRemove }: SavedProductCardProps) {
  const [removing, setRemoving] = useState(false);

  const handleRemove = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (removing) return;

    setRemoving(true);
    try {
      await onRemove(product.id);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Link
      href={`/community/products/${product.slug || product.id}`}
      className="group flex flex-col rounded-xl bg-[#fafcf9] hover:bg-white border border-[#e6eee8] hover:border-teal-300 transition-colors duration-150 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
    >
      {/* Product Image */}
      <div className="relative h-36 w-full bg-white border-b border-[#edf2ee] overflow-hidden flex items-center justify-center p-3">
        <RecordImage
          kind="product"
          src={product.image_path || product.imageUrl}
          isVerified={product.image_verified}
          imageType={product.image_type}
          alt={product.name}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
          className="object-contain w-full h-full group-hover:scale-105 transition-transform duration-300"
        />

        {product.dosageForm && (
          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-[#f4f8f5] border border-[#e1eae4] text-[10px] font-bold text-[#2c4e3f]">
            {product.dosageForm}
          </span>
        )}

        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          aria-label={`Remove ${product.name} from saved items`}
          title={`Remove ${product.name}`}
          className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full flex items-center justify-center bg-amber-400 hover:bg-amber-500 text-amber-950 transition-colors cursor-pointer"
        >
          {removing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <BookmarkCheck className="w-3.5 h-3.5 fill-amber-950" />
          )}
        </button>
      </div>

      {/* Minimal Body */}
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
  );
}
