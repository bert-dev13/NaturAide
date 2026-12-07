"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  PLANT_PLACEHOLDER,
  PRODUCT_PLACEHOLDER,
  isRecordPlaceholder,
  resolvePlantImage,
  resolveProductImage,
} from "@/lib/record-images";

type RecordImageProps = {
  kind: "plant" | "product";
  src?: string | null;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  isVerified?: boolean | number | null;
  imageType?: string | null;
};

export default function RecordImage({
  kind,
  src,
  alt,
  sizes,
  className,
  priority = false,
  isVerified,
  imageType,
}: RecordImageProps) {
  const resolved =
    kind === "plant"
      ? resolvePlantImage(src)
      : resolveProductImage(src, isVerified, imageType);

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const fallbackPlaceholder = kind === "product" ? PRODUCT_PLACEHOLDER : PLANT_PLACEHOLDER;
  const showPlaceholder = isRecordPlaceholder(resolved) || failedSrc === resolved;

  if (showPlaceholder) {
    return (
      // The placeholder is an original SVG, which the image optimizer does not accept.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fallbackPlaceholder}
        alt={alt}
        className="absolute inset-0 h-full w-full object-contain p-2"
      />
    );
  }

  const baseClass = className || (kind === "product" ? "object-contain p-1" : "object-cover");
  const isLoaded = loadedSrc === resolved;

  return (
    <Image
      src={resolved}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onLoad={() => setLoadedSrc(resolved)}
      onError={() => setFailedSrc(resolved)}
      className={`${baseClass} transition-opacity duration-200 ${isLoaded ? "opacity-100" : "opacity-95"}`}
    />
  );
}
