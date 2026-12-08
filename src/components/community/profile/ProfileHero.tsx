"use client";

import React from "react";
import Image from "next/image";
import { Calendar, Lock, Mail, ShieldCheck } from "lucide-react";

interface ProfileHeroProps {
  displayName: string;
  firstName?: string;
  email?: string;
  role?: string;
  createdAt?: string | Date;
}

function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function ProfileHero({
  displayName,
  firstName,
  email,
  role = "Community Member",
  createdAt,
}: ProfileHeroProps) {
  const formattedName = toTitleCase(displayName || firstName || "Community Member");
  const initial = (firstName || displayName || "N").charAt(0).toUpperCase();

  const memberYear = React.useMemo(() => {
    if (!createdAt) return null;
    try {
      const d = new Date(createdAt);
      if (isNaN(d.getTime())) return null;
      return d.getFullYear();
    } catch {
      return null;
    }
  }, [createdAt]);

  return (
    <section className="relative w-full rounded-[26px] bg-gradient-to-br from-[#0a2319] via-[#103426] to-[#184a37] border border-emerald-900/70 ring-1 ring-inset ring-white/10 shadow-[0_18px_42px_-16px_rgba(10,35,25,0.48)] px-5 py-5 sm:px-6 sm:py-6 overflow-hidden">
      {/* Subtle architectural dot pattern + ambient botanical light */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.9) 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-20 right-12 w-64 h-64 rounded-full bg-emerald-400/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-10 w-56 h-56 rounded-full bg-amber-300/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-between gap-5">
        {/* Left: Structured Membership Card Content */}
        <div className="min-w-0 flex-1 space-y-4">
          {/* Top Kicker Row */}
          <div className="flex items-center justify-between sm:justify-start gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-emerald-100 text-[11px] font-semibold tracking-wide select-none">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>My NaturAide</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/12 border border-emerald-300/20 text-[11px] font-semibold text-emerald-200 select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{role === "admin" ? "Administrator" : "Community Member"}</span>
            </span>
          </div>

          {/* Identity Block */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-emerald-400/25 via-teal-400/15 to-white/5 border border-emerald-200/30 ring-4 ring-white/[0.04] flex items-center justify-center text-white font-heading font-black text-xl sm:text-2xl shadow-sm">
                {initial}
              </div>
              <span
                title="Active"
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#0e2d21]"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <h1 className="font-heading font-black text-2xl sm:text-[26px] text-white tracking-tight leading-none truncate">
                {formattedName}
              </h1>

              {email && (
                <p className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] text-emerald-100/80 font-medium truncate max-w-full">
                  <Mail className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" />
                  <span className="truncate">{email}</span>
                </p>
              )}
            </div>
          </div>

          {/* Bottom Metadata Bar */}
          <div className="pt-3.5 border-t border-white/10 flex items-center gap-4 sm:gap-6 flex-wrap text-[11px] font-semibold text-emerald-100/75">
            {memberYear && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" />
                <span>Since {memberYear}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" />
              <span>Private Profile</span>
            </span>
          </div>
        </div>

        {/* Right: Framed Mascot */}
        <div className="hidden sm:flex items-center justify-center relative shrink-0 pr-1">
          <div
            className="pointer-events-none absolute w-28 h-28 rounded-full bg-emerald-300/20 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative w-28 h-28 md:w-32 md:h-32 flex items-center justify-center">
            <Image
              src="/images/mascot-profile.png"
              alt="NaturAide Profile Mascot"
              width={160}
              height={160}
              unoptimized
              priority
              className="relative z-10 w-auto h-full object-contain select-none pointer-events-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.32)]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
