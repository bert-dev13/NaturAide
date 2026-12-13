"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";

interface HeroSectionProps {
  firstName: string;
}

const POPULAR_SEARCHES = [
  { label: "Lagundi", href: "/community/herbal-guide?q=lagundi" },
  { label: "Sambong", href: "/community/herbal-guide?q=sambong" },
  { label: "Ampalaya", href: "/community/herbal-guide?q=ampalaya" },
  { label: "Cough", href: "/community/herbal-guide?q=cough" },
  { label: "Skin Care", href: "/community/herbal-guide?q=skin" },
];

export default function HeroSection({ firstName }: HeroSectionProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isHoveringMascot, setIsHoveringMascot] = useState(false);

  const formattedName = firstName
    ? firstName.charAt(0).toUpperCase() + firstName.slice(1)
    : "Friend";

  return (
    <section className="relative w-full rounded-[28px] bg-gradient-to-br from-[#0c261c] via-[#123829] to-[#194b38] border border-emerald-900/60 ring-1 ring-inset ring-white/10 shadow-[0_16px_40px_-14px_rgba(12,38,28,0.42)] px-5 py-5 sm:px-7 sm:py-6 overflow-hidden">
      {/* Subtle ambient botanical glow */}
      <div className="absolute -top-16 right-10 w-64 h-64 bg-emerald-400/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-10 w-56 h-56 bg-teal-300/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* LEFT CONTENT */}
        <div className="md:col-span-8 lg:col-span-8 space-y-3.5">
          {/* Minimal Trust Pill */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-emerald-100 text-[11px] font-semibold tracking-wide select-none">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>DOH · PITAHC Reference</span>
          </div>

          {/* Crisp Greeting & Single-Line Subtitle */}
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white leading-tight">
              Kumusta, <span className="text-emerald-200">{formattedName}</span>
            </h1>
            <p className="text-xs sm:text-[13px] text-emerald-100/75 font-medium">
              Philippine medicinal plants &amp; verified herbal products.
            </p>
          </div>

          {/* Elevated Search Bar */}
          <form
            action="/community/herbal-guide"
            method="GET"
            className="relative flex items-center group max-w-xl"
          >
            <Search className="absolute left-3.5 w-4 h-4 text-[#52796f] group-focus-within:text-emerald-700 transition-colors pointer-events-none" />
            <input
              type="text"
              name="q"
              placeholder="Search plants, products, or uses..."
              className="w-full bg-white text-[#0f2c20] placeholder-[#718a80] text-base sm:text-sm min-h-11 pl-10 pr-24 py-2.5 sm:py-3 rounded-2xl shadow-[0_6px_20px_-6px_rgba(0,0,0,0.28)] border border-white/80 focus:outline-none focus:ring-2 focus:ring-emerald-300/60 transition-all font-medium"
            />
            <motion.button
              whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.96 }}
              type="submit"
              className="absolute right-1.5 inline-flex items-center gap-1 px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#0f2c20] hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <span>Search</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </form>

          {/* Single-Row Minimal Popular Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap scrollbar-none pt-0.5">
            {POPULAR_SEARCHES.map((tag) => (
              <Link
                key={tag.label}
                href={tag.href}
                className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-emerald-50/90 hover:text-white border border-white/12 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {tag.label}
              </Link>
            ))}
          </div>
        </div>

        {/* RIGHT MASCOT */}
        <div className="hidden md:flex md:col-span-4 items-center justify-center relative">
          <div className="absolute w-36 h-36 rounded-full bg-emerald-300/20 blur-2xl pointer-events-none" />
          <motion.div
            onMouseEnter={() => setIsHoveringMascot(true)}
            onMouseLeave={() => setIsHoveringMascot(false)}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={
              shouldReduceMotion
                ? { opacity: 1, y: 0 }
                : {
                    opacity: 1,
                    y: isHoveringMascot ? -4 : [0, -3, 0],
                    scale: isHoveringMascot ? 1.04 : 1,
                  }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0.3 }
                : {
                    opacity: { duration: 0.35 },
                    y: {
                      duration: isHoveringMascot ? 0.2 : 3.6,
                      repeat: isHoveringMascot ? 0 : Infinity,
                      ease: "easeInOut",
                    },
                  }
            }
            className="relative w-40 lg:w-44 aspect-[987/1024] flex items-center justify-center shrink-0 cursor-pointer select-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.28)]"
          >
            <Image
              src="/images/mascot-home.png"
              alt="NaturAide Mascot"
              width={987}
              height={1024}
              priority
              className="object-contain w-full h-full select-none pointer-events-none"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
