"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { COMMUNITY_NAV_ITEMS, isNavActive } from "./navConfig";
import NavItem from "./NavItem";
import AskNatureAideButton from "./AskNatureAideButton";

export default function CommunityNavbar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Community Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-full sm:max-w-xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl sm:px-4 sm:pb-3 pointer-events-auto">
        {/* Floating deep-emerald glass dock */}
        <div className="relative bg-gradient-to-r from-[#0a2319]/95 via-[#103426]/95 to-[#154232]/95 backdrop-blur-xl border-t sm:border border-emerald-800/70 ring-1 ring-inset ring-white/10 shadow-[0_-8px_32px_-8px_rgba(10,35,25,0.45),0_14px_32px_-6px_rgba(10,35,25,0.35)] rounded-t-3xl sm:rounded-3xl px-1.5 sm:px-4 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] sm:py-2 min-h-[68px] sm:min-h-[72px] flex items-center">
          {/* Subtle emerald top highlight line */}
          <div className="absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent pointer-events-none" />

          {/* 5 Navigation Items */}
          <div className="grid grid-cols-5 items-end justify-items-center w-full">
            {COMMUNITY_NAV_ITEMS.map((item) => {
              const active = isNavActive(item, pathname);

              if (item.isCenterpiece) {
                return (
                  <AskNatureAideButton
                    key={item.id}
                    item={item}
                    isActive={active}
                  />
                );
              }

              return (
                <NavItem
                  key={item.id}
                  item={item}
                  isActive={active}
                />
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}

