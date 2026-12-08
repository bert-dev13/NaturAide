"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  LeafActionIcon,
  ShieldSafetyActionIcon,
  AskAiActionIcon,
} from "./HomeIcons2D";

interface ActionItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  kicker: string;
  icon: React.ReactNode;
  iconBg: string;
  kickerColor: string;
  hoverBg: string;
}

const ACTION_CARDS: ActionItem[] = [
  {
    id: "plants",
    title: "Find a Plant",
    subtitle: "Documented medicinal plants",
    href: "/community/herbal-guide?tab=plants",
    kicker: "10 DOH Plants",
    icon: <LeafActionIcon className="w-5 h-5" />,
    iconBg: "bg-emerald-50",
    kickerColor: "text-emerald-700",
    hoverBg: "hover:bg-emerald-50/40",
  },
  {
    id: "safety",
    title: "Check Safety",
    subtitle: "Precautions & safe-use guide",
    href: "/community/guidance",
    kicker: "Safe Use",
    icon: <ShieldSafetyActionIcon className="w-5 h-5" />,
    iconBg: "bg-amber-50",
    kickerColor: "text-amber-700",
    hoverBg: "hover:bg-amber-50/40",
  },
  {
    id: "ask",
    title: "Ask NaturAide",
    subtitle: "Instant herbal Q&A",
    href: "/community/ask",
    kicker: "AI Assistant",
    icon: <AskAiActionIcon className="w-5 h-5" />,
    iconBg: "bg-teal-50",
    kickerColor: "text-teal-700",
    hoverBg: "hover:bg-teal-50/40",
  },
];

export default function QuickActions() {
  return (
    <section className="w-full rounded-2xl bg-white border border-[#e1eae4] overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#edf2ee]">
        {ACTION_CARDS.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            className={`group flex items-start justify-between gap-3 p-4 sm:p-5 transition-colors duration-150 focus:outline-none focus-visible:bg-[#f4f8f5] ${card.hoverBg}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                {card.icon}
              </div>

              <div className="min-w-0">
                <span
                  className={`block text-[10px] font-bold uppercase tracking-wider ${card.kickerColor}`}
                >
                  {card.kicker}
                </span>
                <h3 className="font-heading font-extrabold text-[15px] text-[#0f2c20] tracking-tight leading-snug mt-0.5">
                  {card.title}
                </h3>
                <p className="text-xs text-[#647d72] font-medium truncate mt-0.5">
                  {card.subtitle}
                </p>
              </div>
            </div>

            <ArrowUpRight className="w-4 h-4 text-[#8aa397] group-hover:text-[#0f2c20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-0.5" />
          </Link>
        ))}
      </div>
    </section>
  );
}

