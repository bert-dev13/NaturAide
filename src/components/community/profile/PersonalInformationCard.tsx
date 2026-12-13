"use client";

import React, { useState } from "react";
import {
  UserCard2DIcon,
  EditPencil2DIcon,
} from "./ProfileIcons2D";
import { Loader2, Lock, X } from "lucide-react";

interface PersonalInfoProps {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  onUpdate: (data: { firstName: string; lastName: string; phone: string }) => Promise<void>;
  saving: boolean;
}

export default function PersonalInformationCard({
  firstName,
  lastName,
  phone,
  email,
  onUpdate,
  saving,
}: PersonalInfoProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formFirstName, setFormFirstName] = useState(firstName);
  const [formLastName, setFormLastName] = useState(lastName);
  const [formPhone, setFormPhone] = useState(phone);

  const handleStartEdit = () => {
    setFormFirstName(firstName);
    setFormLastName(lastName);
    setFormPhone(phone);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormFirstName(firstName);
    setFormLastName(lastName);
    setFormPhone(phone);
    setIsEditing(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdate({
      firstName: formFirstName,
      lastName: formLastName,
      phone: formPhone,
    });
    setIsEditing(false);
  };

  return (
    <section className="bg-white rounded-2xl border border-[#e1eae4] overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[#edf2ee]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-800 shrink-0">
            <UserCard2DIcon size={17} />
          </div>
          <h3 className="font-heading font-black text-sm sm:text-[15px] text-[#0f2c20] tracking-tight truncate">
            Personal Info
          </h3>
        </div>

        {!isEditing ? (
          <button
            type="button"
            onClick={handleStartEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold border border-emerald-200/80 transition-colors cursor-pointer shrink-0"
          >
            <EditPencil2DIcon size={13} />
            <span>Edit</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#f3f6f4] hover:bg-[#e7eee9] text-[#52796f] text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5">
        {!isEditing ? (
          /* View Mode */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#f8faf8] border border-[#edf2ee]">
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82]">
                First Name
              </span>
              <p className="font-heading font-bold text-sm text-[#0f2c20] truncate mt-0.5">
                {firstName || <span className="text-[#9eb3a8] font-normal">—</span>}
              </p>
            </div>

            <div className="px-3.5 py-2.5 rounded-2xl bg-[#f8faf8] border border-[#edf2ee]">
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82]">
                Last Name
              </span>
              <p className="font-heading font-bold text-sm text-[#0f2c20] truncate mt-0.5">
                {lastName || <span className="text-[#9eb3a8] font-normal">—</span>}
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 px-3.5 py-2.5 rounded-2xl bg-[#f8faf8] border border-[#edf2ee]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82]">
                  Email
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-[#e3ece6] text-[9px] font-bold text-[#6f8f82]">
                  <Lock className="w-2.5 h-2.5" />
                  Primary
                </span>
              </div>
              <p className="font-semibold text-xs sm:text-sm text-[#0f2c20] truncate mt-0.5">
                {email || "—"}
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 px-3.5 py-2.5 rounded-2xl bg-[#f8faf8] border border-[#edf2ee]">
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6f8f82]">
                Phone
              </span>
              <p className="font-semibold text-xs sm:text-sm text-[#0f2c20] truncate mt-0.5">
                {phone || <span className="text-[#9eb3a8] font-normal">Not set</span>}
              </p>
            </div>
          </div>
        ) : (
          /* Edit Mode */
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                  First Name <span className="text-emerald-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formFirstName}
                  onChange={(e) => setFormFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#cde0d4] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                  Last Name <span className="text-emerald-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formLastName}
                  onChange={(e) => setFormLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#cde0d4] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                Phone
              </label>
              <input
                type="text"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="0917-123-4567"
                className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#cde0d4] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleCancel}
                className="py-2 px-4 rounded-xl bg-[#f0f4f1] hover:bg-[#e4ece6] text-[#2c4e3f] text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="py-2 px-5 rounded-xl bg-[#0f2c20] hover:bg-[#1e5c44] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-98 transition-all"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
