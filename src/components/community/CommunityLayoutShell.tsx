"use client";

import React from "react";
import { usePathname } from "next/navigation";
import BottomNavigation from "@/components/community/BottomNavigation";
import CommunityPageTransition from "@/components/community/CommunityPageTransition";

interface CommunityLayoutShellProps {
  isEligibleForDashboard: boolean;
  children: React.ReactNode;
}

export default function CommunityLayoutShell({
  isEligibleForDashboard,
  children,
}: CommunityLayoutShellProps) {
  const pathname = usePathname();
  const isStandaloneOnboardingOrSafety =
    pathname === "/community/facilities" ||
    (!isEligibleForDashboard &&
      (pathname === "/community/screening" || pathname === "/community/guidance"));

  if (isStandaloneOnboardingOrSafety) {
    return (
      <div className="min-h-dvh overflow-x-clip bg-gradient-to-br from-[#e7f4ec] via-[#f5faf7] to-[#e4f2eb] flex flex-col items-center text-[#131b17] font-sans antialiased selection:bg-emerald-200 selection:text-emerald-950 relative">
        {/* Soft multi-layered botanical ambient glows */}
        <div className="pointer-events-none fixed -top-24 -left-24 w-80 h-80 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none fixed top-1/3 -right-24 w-80 h-80 rounded-full bg-teal-400/18 blur-3xl" />
        <div className="pointer-events-none fixed -bottom-24 left-1/3 w-96 h-72 rounded-full bg-lime-300/15 blur-3xl" />
        <main className="relative z-10 w-full max-w-3xl flex-1 flex flex-col">
          <CommunityPageTransition>{children}</CommunityPageTransition>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#f0f4f1] flex justify-center text-[#131b17] font-sans antialiased selection:bg-emerald-200 selection:text-emerald-950">
      {/* Responsive Community App Shell: full-width on mobile, expanding gracefully on tablet/laptop/desktop */}
      <div className="w-full max-w-full sm:max-w-xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl min-h-dvh bg-[#faf9f5] flex flex-col relative sm:border-x border-[#e2eae4] shadow-sm">
        {/* Main Application Content Area */}
        <div className="flex-1 flex flex-col pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] sm:pb-28">
          <CommunityPageTransition>{children}</CommunityPageTransition>
        </div>

        {/* Fixed Mobile Bottom Navigation */}
        <BottomNavigation />
      </div>
    </div>
  );
}
