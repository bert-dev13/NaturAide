"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ArrowRight } from "lucide-react";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const navLinks = [
    { name: "Home", href: "#hero" },
    { name: "About", href: "#trust" },
    { name: "Community", href: "#users" },
    { name: "Researchers", href: "#users" },
    { name: "Health Professionals", href: "#users" },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled || mobileMenuOpen
          ? "bg-[#faf8f5]/95 backdrop-blur-md border-b border-[#e2ebe4] py-2.5 sm:py-3 shadow-xs"
          : "bg-transparent py-3 sm:py-4 lg:py-5"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2">
          
          {/* NaturAide Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 min-w-0">
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl overflow-hidden bg-white p-0.5 border border-[#e2ebe4] shadow-xs group-hover:scale-105 transition-transform duration-200 shrink-0">
              <Image
                src="/images/nature-logo.png"
                alt="NaturAide logo"
                width={40}
                height={40}
                className="object-contain w-full h-full"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-heading font-extrabold text-lg sm:text-xl tracking-tight text-[#143d2b] flex items-center gap-1 leading-none">
                NaturAide
                <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] shrink-0" />
              </span>
              <span className="hidden min-[360px]:block text-[9px] sm:text-[10px] font-medium tracking-wider uppercase text-[#78a386] mt-0.5 truncate">
                Herbal Research &amp; Care
              </span>
            </div>
          </Link>

          {/* Desktop Nav Items */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-white/85 backdrop-blur-md px-3 xl:px-4 py-1.5 rounded-full border border-[#e2ebe4] shadow-xs"
          >
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-xs xl:text-sm font-semibold text-[#2d3a33] hover:text-[#143d2b] hover:bg-[#f1f5f2] px-3 xl:px-3.5 py-1.5 rounded-full transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
              >
                {link.name}
              </a>
            ))}
          </nav>

          {/* Right Group: Action Buttons + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/login"
                className="text-xs xl:text-sm font-semibold text-[#143d2b] hover:text-[#16a34a] px-3.5 py-2 rounded-full hover:bg-[#e2ebe4]/60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
              >
                Sign In
              </Link>
              <a
                href="#users"
                className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-semibold text-white bg-[#143d2b] hover:bg-[#1b533a] px-4 xl:px-5 py-2 xl:py-2.5 rounded-full shadow-xs hover:shadow-md transition-all hover:translate-y-[-1px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
              >
                <span>Get Started</span>
                <ArrowRight className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#c5d7cb]" />
              </a>
            </div>

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl text-[#143d2b] hover:bg-[#f1f5f2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="lg:hidden border-b border-[#e2ebe4] bg-[#faf8f5]/98 backdrop-blur-xl px-4 pt-2 pb-5 shadow-lg overflow-y-auto max-h-[calc(100dvh-4rem)]"
          >
            <div className="max-w-7xl mx-auto flex flex-col gap-1 pt-1">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 rounded-xl text-sm font-semibold text-[#143d2b] hover:bg-[#f1f5f2] transition-colors flex items-center justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
                >
                  <span>{link.name}</span>
                  <ArrowRight className="w-4 h-4 text-[#78a386] shrink-0" />
                </a>
              ))}
              <div className="pt-3 mt-1 border-t border-[#e2ebe4] flex flex-col sm:flex-row gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 rounded-full text-center text-sm font-semibold text-[#143d2b] border border-[#d6e3da] bg-white hover:bg-[#f1f5f2] transition-colors inline-block"
                >
                  Sign In
                </Link>
                <a
                  href="#users"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 rounded-full text-center text-sm font-semibold text-white bg-[#143d2b] hover:bg-[#1b533a] shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
