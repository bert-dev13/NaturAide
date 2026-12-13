"use client";

import React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

interface HealthSafetyHeaderProps {
  subtitle: string;
  badge: React.ReactNode;
}

export function HealthSafetyHeader({ subtitle, badge }: HealthSafetyHeaderProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <header className="w-full px-3.5 sm:px-6 pt-3.5 sm:pt-5">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="bg-white/90 backdrop-blur-xl rounded-2xl border border-emerald-200/80 shadow-[0_6px_24px_-10px_rgba(16,80,52,0.18)] px-3.5 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden bg-gradient-to-br from-emerald-50 to-teal-50 p-1 border border-emerald-200/80 shadow-xs shrink-0">
            <Image
              src="/images/nature-logo.png"
              alt="NaturAide logo"
              width={40}
              height={40}
              className="object-contain w-full h-full"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-heading font-extrabold text-base sm:text-lg tracking-tight text-[#0f3828] leading-none">
                NaturAide
              </span>
              <span className="w-2 h-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 shrink-0" />
            </div>
            <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-700/80 mt-0.5 truncate">
              {subtitle}
            </span>
          </div>
        </div>

        <div className="shrink-0">{badge}</div>
      </motion.div>
    </header>
  );
}

interface HealthSafetyCardProps {
  children: React.ReactNode;
  tone?: "botanical" | "danger" | "caution";
  className?: string;
}

export function HealthSafetyCard({
  children,
  tone = "botanical",
  className = "",
}: HealthSafetyCardProps) {
  const shouldReduceMotion = useReducedMotion();

  const toneClass =
    tone === "danger"
      ? "border-rose-200/90 shadow-[0_18px_44px_-18px_rgba(159,18,57,0.2)]"
      : tone === "caution"
      ? "border-amber-200/90 shadow-[0_18px_44px_-18px_rgba(180,83,9,0.18)]"
      : "border-emerald-200/80 shadow-[0_18px_44px_-18px_rgba(15,56,40,0.22)]";

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={`bg-white/95 backdrop-blur-md rounded-3xl border overflow-hidden ${toneClass} ${className}`}
    >
      {children}
    </motion.section>
  );
}

export function HealthSafetyFooter() {
  return (
    <footer className="pb-2 text-center flex items-center justify-center gap-2 text-[11px] text-[#6f877b]">
      <div className="w-4 h-4 rounded-md overflow-hidden bg-white p-0.5 border border-[#dce6df] shrink-0">
        <Image
          src="/images/nature-logo.png"
          alt=""
          width={16}
          height={16}
          className="object-contain w-full h-full"
        />
      </div>
      <span>NaturAide — Where Nature Meets Scientific Evidence</span>
    </footer>
  );
}
