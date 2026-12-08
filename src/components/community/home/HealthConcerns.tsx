"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import {
  CoughColdsIcon,
  SkinConcernsIcon,
  DigestiveIcon,
  UrinaryHealthIcon,
  ImmuneIcon,
  HeartHealthIcon,
  JointMuscleIcon,
  AllTopicsIcon,
} from "./HomeIcons2D";

interface ConcernItem {
  id: string;
  name: string;
  href: string;
  icon: React.ReactNode;
  iconBg: string;
  hoverBg: string;
}

const HEALTH_CONCERNS: ConcernItem[] = [
  {
    id: "cough",
    name: "Cough & Colds",
    href: "/community/herbal-guide?q=cough",
    icon: <CoughColdsIcon className="w-5 h-5" />,
    iconBg: "bg-sky-50",
    hoverBg: "hover:bg-sky-50/40",
  },
  {
    id: "skin",
    name: "Skin Care",
    href: "/community/herbal-guide?q=skin",
    icon: <SkinConcernsIcon className="w-5 h-5" />,
    iconBg: "bg-amber-50",
    hoverBg: "hover:bg-amber-50/40",
  },
  {
    id: "digestive",
    name: "Digestive",
    href: "/community/herbal-guide?q=digestive",
    icon: <DigestiveIcon className="w-5 h-5" />,
    iconBg: "bg-emerald-50",
    hoverBg: "hover:bg-emerald-50/40",
  },
  {
    id: "urinary",
    name: "Urinary",
    href: "/community/herbal-guide?q=kidney",
    icon: <UrinaryHealthIcon className="w-5 h-5" />,
    iconBg: "bg-teal-50",
    hoverBg: "hover:bg-teal-50/40",
  },
  {
    id: "immune",
    name: "Immunity",
    href: "/community/herbal-guide?q=immune",
    icon: <ImmuneIcon className="w-5 h-5" />,
    iconBg: "bg-lime-50",
    hoverBg: "hover:bg-lime-50/40",
  },
  {
    id: "heart",
    name: "Heart",
    href: "/community/herbal-guide?q=heart",
    icon: <HeartHealthIcon className="w-5 h-5" />,
    iconBg: "bg-rose-50",
    hoverBg: "hover:bg-rose-50/40",
  },
  {
    id: "joint",
    name: "Joint & Pain",
    href: "/community/herbal-guide?q=pain",
    icon: <JointMuscleIcon className="w-5 h-5" />,
    iconBg: "bg-orange-50",
    hoverBg: "hover:bg-orange-50/40",
  },
  {
    id: "all",
    name: "All Topics",
    href: "/community/herbal-guide",
    icon: <AllTopicsIcon className="w-5 h-5" />,
    iconBg: "bg-slate-100",
    hoverBg: "hover:bg-slate-50/80",
  },
];

export default function HealthConcerns() {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#edf2ee] flex items-center justify-between gap-3">
        <h2 className="font-heading font-black text-sm sm:text-base text-[#0f2c20] tracking-tight">
          What do you need help with?
        </h2>
        <Link
          href="/community/herbal-guide"
          className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:text-[#0f2c20] transition-colors shrink-0"
        >
          <span>View all</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Crisp 1px Hairline Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#edf2ee]">
        {HEALTH_CONCERNS.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={`group bg-white ${item.hoverBg} px-3.5 py-3.5 sm:px-4 sm:py-4 flex items-center justify-between gap-2 transition-colors duration-150 focus:outline-none focus-visible:bg-[#f4f8f5]`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}
              >
                {item.icon}
              </div>
              <span className="text-xs sm:text-[13px] font-bold text-[#0f2c20] group-hover:text-emerald-800 transition-colors leading-tight">
                {item.name}
              </span>
            </div>

            <ChevronRight className="w-3.5 h-3.5 text-[#a4b8ae] group-hover:text-[#0f2c20] group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block" />
          </Link>
        ))}
      </div>
    </section>
  );
}

