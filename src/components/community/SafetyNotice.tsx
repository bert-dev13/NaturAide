import React from "react";
import { ShieldAlert } from "lucide-react";

interface SafetyNoticeProps {
  compact?: boolean;
}

export default function SafetyNotice({ compact = false }: SafetyNoticeProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-amber-50/75 border border-amber-200/80 text-amber-950 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
        <p className="leading-snug">
          <strong className="font-bold">Safety First:</strong> Herbal remedies may not be suitable for everyone. Always review precautions.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-5 py-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl bg-amber-100/90 flex items-center justify-center text-amber-800 shrink-0 mt-0.5">
        <ShieldAlert className="w-4 h-4" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <h4 className="font-heading font-extrabold text-xs sm:text-[13px] text-amber-950">
          Herbal Safety Reminder
        </h4>
        <p className="text-xs text-amber-900/85 leading-relaxed">
          Educational reference only—not intended to diagnose, prescribe, or replace professional medical care.
        </p>
      </div>
    </div>
  );
}
