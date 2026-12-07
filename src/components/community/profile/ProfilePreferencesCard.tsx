"use client";

import React, { useState } from "react";
import { Globe2DIcon } from "./ProfileIcons2D";
import { Check, Loader2 } from "lucide-react";
import { showToast } from "@/lib/toast";

const LANGUAGE_OPTIONS = [
  { value: "English", label: "English" },
  { value: "Tagalog / Filipino", label: "Tagalog" },
  { value: "Cebuano", label: "Cebuano" },
  { value: "Ilocano", label: "Ilocano" },
];

const QUICK_TOPICS = [
  { value: "Cough & Cold", label: "Cough & Cold" },
  { value: "Digestive Health", label: "Digestive" },
  { value: "Joint Comfort", label: "Joints" },
  { value: "Sleep & Calm", label: "Sleep" },
  { value: "Skin Healing", label: "Skin" },
];

interface ProfilePreferencesProps {
  preferredLanguage: string;
  healthInterests: string;
  onUpdate: (data: { preferredLanguage: string; healthInterests: string }) => Promise<void>;
  saving: boolean;
}

export default function ProfilePreferencesCard({
  preferredLanguage,
  healthInterests,
  onUpdate,
  saving,
}: ProfilePreferencesProps) {
  return (
    <PreferencesForm
      key={`${preferredLanguage}-${healthInterests}`}
      initialLang={preferredLanguage || "English"}
      initialInterests={healthInterests || ""}
      onUpdate={onUpdate}
      saving={saving}
    />
  );
}

function PreferencesForm({
  initialLang,
  initialInterests,
  onUpdate,
  saving,
}: {
  initialLang: string;
  initialInterests: string;
  onUpdate: (data: { preferredLanguage: string; healthInterests: string }) => Promise<void>;
  saving: boolean;
}) {
  const [lang, setLang] = useState(initialLang);
  const [interests, setInterests] = useState(initialInterests);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onUpdate({
        preferredLanguage: lang,
        healthInterests: interests,
      });
      showToast("Preferences saved successfully.", "success");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update preferences.";
      showToast(message, "error");
    }
  };

  const parsedTopics = interests
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const isTopicSelected = (tag: string) =>
    parsedTopics.some((t) => t.toLowerCase() === tag.toLowerCase());

  const handleToggleTopic = (tag: string) => {
    if (isTopicSelected(tag)) {
      const remaining = parsedTopics.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      setInterests(remaining.join(", "));
    } else {
      const updated = [...parsedTopics, tag];
      setInterests(updated.join(", "));
    }
  };

  const hasChanges = lang !== initialLang || interests.trim() !== initialInterests.trim();

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#dde6df] shadow-[0_2px_10px_-4px_rgba(15,44,32,0.06)] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[#eef3ef] bg-gradient-to-r from-sky-50/40 via-white to-transparent">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200/70 flex items-center justify-center text-sky-800 shrink-0">
            <Globe2DIcon size={17} />
          </div>
          <h3 className="font-heading font-black text-sm sm:text-[15px] text-[#0f2c20] tracking-tight truncate">
            Preferences
          </h3>
        </div>

        <button
          type="submit"
          disabled={saving}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 active:scale-97 ${
            hasChanges
              ? "bg-[#0f2c20] hover:bg-[#1e5c44] text-white shadow-2xs"
              : "bg-[#f3f6f4] hover:bg-[#e7eee9] text-[#2c4e3f] border border-[#dde6df]"
          }`}
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Save</span>
        </button>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Language Segmented Pills */}
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82] mb-2">
            Language
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLang(opt.value)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#0f2c20] text-white border-[#0f2c20] shadow-2xs"
                      : "bg-[#f8faf8] hover:bg-white text-[#2c4e3f] border-[#e5ede7] hover:border-emerald-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Wellness Topics */}
        <div>
          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82] mb-1.5">
            Wellness Topics
          </label>
          <input
            type="text"
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder="Add topics (e.g. Cough relief, sleep)"
            className="w-full px-3 py-2 rounded-xl border border-[#dde6df] bg-[#f8faf8] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20] transition-colors"
          />

          {/* Interactive Toggle Chips */}
          <div className="flex items-center gap-1.5 flex-wrap mt-2">
            {QUICK_TOPICS.map((item) => {
              const selected = isTopicSelected(item.value);
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleToggleTopic(item.value)}
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    selected
                      ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                      : "bg-white hover:bg-[#f3f7f4] border-[#e2ebe5] text-[#52796f]"
                  }`}
                >
                  {selected ? (
                    <Check className="w-3 h-3 text-emerald-700" />
                  ) : (
                    <span>+</span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </form>
  );
}
