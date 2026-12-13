"use client";

import React, { useState } from "react";
import { Lock2DIcon } from "./ProfileIcons2D";
import LogoutButton from "@/components/LogoutButton";
import { Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { showToast } from "@/lib/toast";

interface AccountSecurityProps {
  onChangePassword: (data: { currentPassword: string; newPassword: string }) => Promise<void>;
  changing: boolean;
}

export default function AccountSecurityCard({
  onChangePassword,
  changing,
}: AccountSecurityProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      showToast("New password and confirmation do not match.", "error");
      return;
    }

    if (newPassword.length < 6) {
      showToast("New password must be at least 6 characters.", "error");
      return;
    }

    try {
      await onChangePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      // Handled in parent
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-[#e1eae4] overflow-hidden divide-y divide-[#edf2ee]">
      {/* Password Row */}
      <div>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#f8faf8] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-800 shrink-0">
              <Lock2DIcon size={17} />
            </div>
            <h3 className="font-heading font-black text-sm sm:text-[15px] text-[#0f2c20] tracking-tight truncate">
              Account Security
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1 rounded-xl bg-[#f3f6f4] text-[#2c4e3f] text-[11px] font-bold">
              {isOpen ? "Close" : "Password"}
            </span>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-[#78997f]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#78997f]" />
            )}
          </div>
        </button>

        {/* Expanded Form */}
        {isOpen && (
          <div className="px-4 sm:px-5 py-4 border-t border-[#eef3ef] bg-[#f8faf8]">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#dde6df] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#dde6df] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52796f] mb-1">
                    Confirm
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full px-3 py-2.5 sm:py-2 min-h-11 sm:min-h-0 rounded-xl border border-[#dde6df] bg-white text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-400/50 font-medium text-[#0f2c20]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={changing}
                  className="py-2 px-4 rounded-xl bg-[#0f2c20] hover:bg-[#1e5c44] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-98 transition-all"
                >
                  {changing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Sign Out Row */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#faf9f7] flex items-center justify-between gap-3">
        <span className="font-heading font-extrabold text-sm text-[#0f2c20]">
          Session
        </span>

        <LogoutButton className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 transition-colors cursor-pointer shadow-2xs active:scale-95" />
      </div>
    </section>
  );
}

