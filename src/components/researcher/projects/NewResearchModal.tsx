"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  FlaskConical,
  X,
  Search,
  Check,
  ChevronDown,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { getAllBotanicalPlants } from "@/lib/botanical-registry";

export interface CatalogPlant {
  id: string;
  slug?: string;
  commonName: string;
  scientificName: string;
  family?: string;
  localNames?: string;
  botanicalSynonyms?: string;
  category?: string;
  is_pitahc?: number;
  isPitahc?: boolean;
  verificationStatus?: string;
  referencesCount?: number;
  imageUrl?: string | null;
  imageAuthor?: string | null;
  imageLicense?: string | null;
  imageSourceUrl?: string | null;
  imageVerified?: boolean;
  plant_parts_used?: string | null;
}

// Single-source fallback derived from Verified Botanical Registry (no duplicate hardcoded list)
const DEFAULT_PLANTS_CATALOG: CatalogPlant[] = getAllBotanicalPlants().map((p) => ({
  id: p.id,
  slug: p.slug,
  commonName: p.commonName,
  scientificName: p.scientificName,
  family: p.family,
  localNames: p.localNames,
  botanicalSynonyms: p.botanicalSynonyms,
  category: p.category,
  is_pitahc: p.isPitahc ? 1 : 0,
  isPitahc: p.isPitahc,
  verificationStatus: p.verificationStatus,
  referencesCount: p.references.length,
  imageUrl: p.imageUrl,
  imageAuthor: p.imageAuthor,
  imageLicense: p.imageLicense,
  imageSourceUrl: p.imageSourceUrl,
  imageVerified: p.imageVerified,
}));

interface NewResearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  plantsCatalog?: CatalogPlant[];
  loadingPlants?: boolean;
}

export default function NewResearchModal({
  isOpen,
  onClose,
  plantsCatalog: externalCatalog = [],
  loadingPlants: externalLoading = false,
}: NewResearchModalProps) {
  const router = useRouter();

  // Internal catalog state in case external wasn't passed or is still empty
  const [internalCatalog, setInternalCatalog] = useState<CatalogPlant[]>([]);
  const [internalLoading, setInternalLoading] = useState(false);

  // Form Fields — only plant + title are collected at creation time.
  // researchObjective, areaOfInterest, and researchQuestion remain nullable DB columns
  // and can be filled later via project update / research documentation surfaces.
  const [title, setTitle] = useState("");
  const [selectedPlant, setSelectedPlant] = useState<CatalogPlant | null>(null);
  const [isCustomPlant, setIsCustomPlant] = useState(false);
  const [customPlantName, setCustomPlantName] = useState("");

  // Track if user manually typed or modified the title
  const [isTitleUserEdited, setIsTitleUserEdited] = useState(false);

  // Selector dropdown UI state
  const [isPlantDropdownOpen, setIsPlantDropdownOpen] = useState(false);
  const [plantSearchQuery, setPlantSearchQuery] = useState("");

  // Submission & Validation States
  const [creatingProject, setCreatingProject] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    plant?: string;
    customPlant?: string;
  }>({});

  // Refs for outside click handling & focus
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-fetch plants if external list is empty
  useEffect(() => {
    if (isOpen && externalCatalog.length === 0 && internalCatalog.length === 0) {
      setInternalLoading(true);
      fetch("/api/researcher/plants")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.plants) && data.plants.length > 0) {
            setInternalCatalog(data.plants);
          }
        })
        .catch((err) => {
          console.error("Failed to load plants catalog in NewResearchModal:", err);
        })
        .finally(() => setInternalLoading(false));
    }
  }, [isOpen, externalCatalog.length, internalCatalog.length]);

  const isLoading = externalLoading || internalLoading;

  // Active Catalog: use external catalog if available, or internal catalog, or curated fallback
  const activeCatalog = useMemo(() => {
    if (externalCatalog && externalCatalog.length > 0) {
      return externalCatalog;
    }
    if (internalCatalog && internalCatalog.length > 0) {
      return internalCatalog;
    }
    return DEFAULT_PLANTS_CATALOG;
  }, [externalCatalog, internalCatalog]);

  // Filtered plant list based on search query (common, scientific, local names, synonyms, family, category)
  const filteredPlants = useMemo(() => {
    const q = plantSearchQuery.trim().toLowerCase();
    if (!q) return activeCatalog;
    return activeCatalog.filter((plant) => {
      const matchCommon = plant.commonName?.toLowerCase().includes(q);
      const matchSci = plant.scientificName?.toLowerCase().includes(q);
      const matchLocal = plant.localNames?.toLowerCase().includes(q);
      const matchSyn = plant.botanicalSynonyms?.toLowerCase().includes(q);
      const matchFamily = plant.family?.toLowerCase().includes(q);
      const matchCategory = plant.category?.toLowerCase().includes(q);
      return matchCommon || matchSci || matchLocal || matchSyn || matchFamily || matchCategory;
    });
  }, [activeCatalog, plantSearchQuery]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isPlantDropdownOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isPlantDropdownOpen]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsPlantDropdownOpen(false);
      }
    };

    if (isPlantDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isPlantDropdownOpen]);

  // Handle ESC key to close dropdown or modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !creatingProject) {
        if (isPlantDropdownOpen) {
          setIsPlantDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isPlantDropdownOpen, creatingProject, onClose]);

  // Auto-suggest a sensible starting title when a plant is selected, unless user already edited title
  const handleSelectPlant = (plant: CatalogPlant) => {
    setSelectedPlant(plant);
    setIsPlantDropdownOpen(false);
    setPlantSearchQuery("");

    // Clear plant validation error
    if (fieldErrors.plant) {
      setFieldErrors((prev) => ({ ...prev, plant: undefined }));
    }

    // Generate a clean scientific starting title if user has not manually customized title
    if (!isTitleUserEdited || !title.trim()) {
      if (plant.commonName.toLowerCase() === "sambong") {
        setTitle("Anti-inflammatory potential of Sambong terpenoids");
      } else {
        setTitle(
          `Bioactive profiling and therapeutic evaluation of ${plant.commonName} (${plant.scientificName})`
        );
      }
      // Also clear title validation error if any
      setFieldErrors((prev) => ({ ...prev, title: undefined }));
    }
  };

  // Switch to custom specimen
  const handleToggleCustom = () => {
    const nextCustom = !isCustomPlant;
    setIsCustomPlant(nextCustom);
    setIsPlantDropdownOpen(false);
    if (nextCustom) {
      setSelectedPlant(null);
    } else {
      setCustomPlantName("");
    }
    // Clear relevant errors
    setFieldErrors((prev) => ({ ...prev, plant: undefined, customPlant: undefined }));
  };

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setTitle("");
      setSelectedPlant(null);
      setIsCustomPlant(false);
      setCustomPlantName("");
      setIsTitleUserEdited(false);
      setIsPlantDropdownOpen(false);
      setPlantSearchQuery("");
      setServerError(null);
      setFieldErrors({});
      setCreatingProject(false);
    }
  }, [isOpen]);

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: { title?: string; plant?: string; customPlant?: string } = {};

    if (!title.trim()) {
      errors.title = "Research Project Title is required.";
    }

    if (!isCustomPlant && !selectedPlant) {
      errors.plant = "Please search or select a medicinal plant specimen.";
    }

    if (isCustomPlant && !customPlantName.trim()) {
      errors.customPlant = "Please provide the custom plant specimen name.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    setCreatingProject(true);

    try {
      const payload = {
        title: title.trim(),
        plantId: isCustomPlant ? undefined : selectedPlant?.id || undefined,
        plantCustomName: isCustomPlant ? customPlantName.trim() : undefined,
      };

      const res = await fetch("/api/researcher/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create research project");
      }

      onClose();
      // Redirect to the newly created project workspace
      router.push(`/researcher/projects/${data.projectId}`);
    } catch (err: any) {
      console.error("Create project error:", err);
      setServerError(
        err.message || "An unexpected error occurred while creating project."
      );
      setCreatingProject(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !creatingProject && onClose()}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg sm:max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200/90 overflow-hidden z-10 flex flex-col max-h-[88vh] my-4 sm:my-8"
          >
            {/* 1. HEADER — keep above form/dropdown stacking */}
            <div className="relative z-20 px-6 py-5 sm:px-7 sm:py-5 border-b border-slate-200/80 bg-white flex items-start justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
                  <FlaskConical className="w-5 h-5 text-emerald-700" strokeWidth={2} />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 tracking-tight leading-snug">
                    Start New Research Investigation
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Choose a plant and title to open a research workspace.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={creatingProject}
                aria-label="Close modal"
                className="p-1.5 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2. RESEARCH SETUP FORM BODY (Scrollable) */}
            <form
              id="new-research-form"
              onSubmit={handleSubmit}
              className="px-6 py-5 sm:px-7 space-y-5 overflow-y-auto flex-1 custom-scrollbar text-slate-900"
            >
              {serverError && (
                <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              {/* FIELD 1: MEDICINAL PLANT (Anchored Specimen Selector) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs sm:text-sm font-medium text-slate-800">
                    Medicinal Plant <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleToggleCustom}
                    disabled={creatingProject}
                    className="text-xs text-emerald-700 hover:text-emerald-800 font-medium hover:underline cursor-pointer transition-colors"
                  >
                    {isCustomPlant ? "← Select from plant catalog" : "+ Use custom specimen"}
                  </button>
                </div>

                {!isCustomPlant ? (
                  <div className="space-y-2" ref={dropdownRef}>
                    {/* Collapsed Selected State vs Search Trigger */}
                    {selectedPlant && !isPlantDropdownOpen ? (
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-50/80 border border-slate-200 rounded-lg hover:border-slate-300 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-emerald-50 flex items-center justify-center">
                            {selectedPlant.imageUrl && !selectedPlant.imageUrl.endsWith("/placeholder.svg") ? (
                              <img
                                src={selectedPlant.imageUrl}
                                alt={`${selectedPlant.commonName} (${selectedPlant.scientificName})`}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <FlaskConical className="w-4 h-4 text-emerald-700" />
                            )}
                          </div>
                          <div className="flex flex-wrap sm:flex-nowrap items-baseline sm:items-center gap-x-2 gap-y-0.5 min-w-0">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {selectedPlant.commonName}
                            </span>
                            <span className="text-xs italic text-slate-500 font-normal truncate">
                              {selectedPlant.scientificName}
                            </span>
                            {Boolean(selectedPlant.is_pitahc || selectedPlant.isPitahc) ? (
                              <span className="text-[10px] font-medium tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded px-1.5 py-0.5 shrink-0">
                                PITAHC recognized
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-teal-800 bg-teal-50 border border-teal-200/80 rounded px-1.5 py-0.5 shrink-0">
                                Verified Catalog
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 ml-auto">
                          <button
                            type="button"
                            onClick={() => setIsPlantDropdownOpen(true)}
                            disabled={creatingProject}
                            className="px-2.5 py-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedPlant(null)}
                            disabled={creatingProject}
                            title="Clear plant"
                            className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsPlantDropdownOpen((prev) => !prev)}
                        disabled={creatingProject || isLoading}
                        aria-expanded={isPlantDropdownOpen}
                        className={`w-full h-11 px-3.5 py-2.5 bg-white border text-left rounded-lg text-sm flex items-center justify-between transition-all cursor-pointer ${
                          fieldErrors.plant
                            ? "border-rose-400 focus:ring-2 focus:ring-rose-500/20"
                            : isPlantDropdownOpen
                              ? "border-emerald-600 ring-2 ring-emerald-600/15"
                              : "border-slate-300 hover:border-slate-400 focus:ring-2 focus:ring-emerald-600/15 focus:border-emerald-600"
                        }`}
                      >
                        <span className={`text-sm ${selectedPlant ? "font-medium text-slate-900" : "text-slate-500"}`}>
                          {isLoading
                            ? "Loading botanical catalog..."
                            : selectedPlant
                              ? selectedPlant.commonName
                              : "Search or select a medicinal plant"}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            isPlantDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    )}

                    {/* In-flow plant panel — expands layout instead of covering title/footer */}
                    <AnimatePresence initial={false}>
                      {isPlantDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                            <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                              <div className="relative flex items-center">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                                <input
                                  ref={searchInputRef}
                                  type="text"
                                  value={plantSearchQuery}
                                  onChange={(e) => setPlantSearchQuery(e.target.value)}
                                  placeholder="Search by common, scientific, local name, or synonym..."
                                  className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                                />
                                {plantSearchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => setPlantSearchQuery("")}
                                    className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
                              {filteredPlants.length === 0 ? (
                                <div className="py-5 px-4 text-center">
                                  <p className="text-xs text-slate-500">
                                    No plants match &ldquo;{plantSearchQuery}&rdquo;
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsCustomPlant(true);
                                      setCustomPlantName(plantSearchQuery);
                                      setIsPlantDropdownOpen(false);
                                    }}
                                    className="mt-2 text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                                  >
                                    Use &ldquo;{plantSearchQuery}&rdquo; as a custom specimen
                                  </button>
                                </div>
                              ) : (
                                filteredPlants.map((plant) => {
                                  const isSelected = selectedPlant?.id === plant.id;
                                  return (
                                    <div
                                      key={plant.id}
                                      onClick={() => handleSelectPlant(plant)}
                                      className={`px-3 py-2 flex items-center justify-between gap-2.5 hover:bg-emerald-50/60 cursor-pointer transition-colors ${
                                        isSelected ? "bg-emerald-50/50" : ""
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200/90 bg-emerald-50 flex items-center justify-center">
                                          {plant.imageUrl && !plant.imageUrl.endsWith("/placeholder.svg") ? (
                                            <img
                                              src={plant.imageUrl}
                                              alt={`${plant.commonName} (${plant.scientificName})`}
                                              loading="lazy"
                                              className="h-full w-full object-cover"
                                            />
                                          ) : (
                                            <span className="text-xs font-bold text-emerald-800">
                                              {plant.commonName.charAt(0)}
                                            </span>
                                          )}
                                        </div>
                                        <div className="min-w-0 pr-2">
                                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <span className="text-sm font-medium text-slate-900 truncate">
                                              {plant.commonName}
                                            </span>
                                            <span className="text-xs italic text-slate-500 truncate">
                                              {plant.scientificName}
                                            </span>
                                          </div>
                                          {plant.category && (
                                            <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                              {plant.category}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        {Boolean(plant.is_pitahc || plant.isPitahc) && (
                                          <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded px-1.5 py-0.5 tracking-wide">
                                            PITAHC
                                          </span>
                                        )}
                                        {isSelected && (
                                          <Check className="w-4 h-4 text-emerald-700 ml-1" />
                                        )}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={customPlantName}
                      onChange={(e) => {
                        setCustomPlantName(e.target.value);
                        if (fieldErrors.customPlant) {
                          setFieldErrors((prev) => ({ ...prev, customPlant: undefined }));
                        }
                      }}
                      placeholder="e.g. Piper retrofractum Vahl (Chavica officinarum)"
                      disabled={creatingProject}
                      className={`w-full h-11 px-3.5 py-2.5 bg-white border rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                        fieldErrors.customPlant
                          ? "border-rose-400 focus:ring-2 focus:ring-rose-500/20"
                          : "border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                      }`}
                    />
                  </div>
                )}

                {/* Validation messages */}
                {fieldErrors.plant && !isCustomPlant && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {fieldErrors.plant}
                  </p>
                )}
                {fieldErrors.customPlant && isCustomPlant && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {fieldErrors.customPlant}
                  </p>
                )}
              </div>

              {/* FIELD 2: RESEARCH PROJECT TITLE */}
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-slate-800">
                  Research Project Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setIsTitleUserEdited(true);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder="e.g. Anti-inflammatory potential of Sambong terpenoids"
                  disabled={creatingProject}
                  className={`w-full h-11 px-3.5 py-2.5 bg-white border rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                    fieldErrors.title
                      ? "border-rose-400 focus:ring-2 focus:ring-rose-500/20"
                      : "border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  }`}
                />
                {fieldErrors.title && (
                  <p className="text-xs text-rose-600 font-medium mt-1">
                    {fieldErrors.title}
                  </p>
                )}
              </div>
            </form>

            {/* 3. STICKY FOOTER ACTIONS — stay above plant list stacking */}
            <div className="relative z-20 border-t border-slate-200/90 bg-slate-50/80 px-6 py-4 sm:px-7 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <span className="text-xs text-slate-500 font-normal">
                Required fields are marked with <span className="text-rose-500">*</span>
              </span>

              <div className="flex items-center justify-end gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={creatingProject}
                  className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  form="new-research-form"
                  disabled={creatingProject}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f2c20] hover:bg-[#164533] active:bg-[#091a13] text-white text-sm font-medium shadow-xs disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {creatingProject ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Creating project…</span>
                    </>
                  ) : (
                    <span>Create Research Project</span>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
