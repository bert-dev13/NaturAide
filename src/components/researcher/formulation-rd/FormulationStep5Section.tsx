"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FlaskConical,
  Check,
  ChevronDown,
  AlertTriangle,
  RotateCcw,
  Trash2,
  Edit2,
  Info,
  Package,
  Layers,
  Sparkles,
  Scale,
  X,
  Send,
  Loader2,
  Bot,
  User,
  Sliders,
  CheckCircle2,
  Calculator,
  CheckSquare,
  Square,
  Wand2,
  ArrowDown,
  FileCheck2,
  ChevronUp,
  RefreshCw,
  Leaf,
  ChevronRight,
  Beaker,
} from "lucide-react";
import {
  matchFormulationTemplate,
  generateFormulationCode,
} from "@/lib/formulation-templates";
import { MaterialItem } from "./MaterialsStep4Section";
import { LiteratureItem } from "./BotanicalStep1Section";
import {
  FormulationProposal,
  FormulationRecommendedIngredient,
  findInventoryMatch,
  normalizeMaterialName,
} from "@/lib/formulation-ai-service";
import {
  isFormulationEligibleMaterial,
  mapMaterialToComponentType,
  resolveSimpleIngredientRole,
} from "@/lib/materials-catalog";

export interface FormulationComponentItem {
  id: string | number;
  componentType: "ACTIVE_EXTRACT" | "EXCIPIENT" | "VEHICLE" | "PRESERVATIVE" | string;
  ingredientName: string;
  concentrationValue: number;
  concentrationUnit?: string;
  minConcentration?: number;
  maxConcentration?: number;
  roleOrFunction?: string;
  notes?: string;
  gradeOrPurity?: string;
  supplierOrSource?: string;
  lotOrBatchNumber?: string;
  isVehicle?: boolean;
  isPhAdjuster?: boolean;
  materialId?: number;
  inventoryStatus?: string;
  isConcentrationSupported?: boolean;
  sourceReference?: string;
  isAiSuggested?: boolean;
}

export interface FormulationState {
  formulationName: string;
  formulationCode: string;
  dosageFormType: string;
  totalTargetMassVolume: string;
  targetBatchSize: string;
  formulationReferences: string;
  notes: string;
  versionNumber: string;
  components: FormulationComponentItem[];
}

interface Props {
  project: {
    id: number;
    title: string;
    plantName: string;
    plantScientificName?: string;
  };
  productSelection?: {
    productType?: string;
    deliveryFormat?: string;
    targetIndications?: string;
    intendedPopulation?: string;
  };
  extraction?: {
    extractFractionName?: string;
    extractionMethod?: string;
    extractionSolvent?: string;
    solventConcentration?: string;
  };
  materials?: MaterialItem[];
  scientificLiterature?: LiteratureItem[];
  linkedLiterature?: any[];
  formulation: FormulationState;
  onChange: (updated: FormulationState) => void;
  onSave: () => Promise<boolean | void>;
  onRefreshMaterials?: () => Promise<void>;
  isSaving: boolean;
  /** Reviewer / read-only mode: hide AI assist, matrix editors, add/remove */
  readOnly?: boolean;
}

export default function FormulationStep5Section({
  project,
  productSelection,
  extraction,
  materials = [],
  scientificLiterature = [],
  linkedLiterature = [],
  formulation,
  onChange,
  onSave,
  isSaving,
  readOnly = false,
}: Props) {
  // Per-Ingredient Details Modal State
  const [selectedComponentModalIdx, setSelectedComponentModalIdx] = useState<number | null>(null);

  // Add-from-My-Ingredients control (eligible formulation materials only)
  const inventorySelectRef = useRef<HTMLSelectElement>(null);

  // AI Formulation Proposal Panel State
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiProposal, setAiProposal] = useState<FormulationProposal | null>(null);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<Set<string>>(new Set());
  const [isConfirmingReplace, setIsConfirmingReplace] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildFeedback, setBuildFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const [highlightedRowNames, setHighlightedRowNames] = useState<Set<string>>(new Set());
  const [aiError, setAiError] = useState<string | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [customBatchOpen, setCustomBatchOpen] = useState(false);
  const [expandedIngredientIdx, setExpandedIngredientIdx] = useState<number | null>(null);
  const [pendingBalance, setPendingBalance] = useState<{
    vehicleIdx: number | null;
    vehicleName: string;
    currentConc: number;
    proposedConc: number;
    nonVehicleSum: number;
  } | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [pendingRemoveIdx, setPendingRemoveIdx] = useState<number | null>(null);
  const didSyncDefaults = useRef(false);

  const BATCH_PRESETS = ["100 g", "250 g", "500 g", "1,000 g"] as const;

  // Lock dosage format to Product Selection (Step 2) — never editable on this step.
  useEffect(() => {
    const format =
      productSelection?.deliveryFormat || formulation.dosageFormType || "Topical Hydrogel";
    const next: FormulationState = { ...formulation };
    let changed = false;

    if (
      productSelection?.deliveryFormat &&
      formulation.dosageFormType !== productSelection.deliveryFormat
    ) {
      next.dosageFormType = productSelection.deliveryFormat;
      changed = true;
    }

    if (!didSyncDefaults.current) {
      didSyncDefaults.current = true;
      const suggestedName = `${project.plantName} ${format}`.trim();
      if (
        !formulation.formulationName ||
        /5%\s+Topical Comfort Gel/i.test(formulation.formulationName)
      ) {
        next.formulationName = suggestedName;
        changed = true;
      }
      if (!formulation.formulationCode || formulation.formulationCode === "FRM-TOP-001") {
        const generated = generateFormulationCode(format, formulation.formulationCode);
        if (generated !== formulation.formulationCode) {
          next.formulationCode = generated;
          changed = true;
        }
      }
    }

    if (changed) onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productSelection?.deliveryFormat]);

  const batchSelectValue = useMemo(() => {
    const raw = (formulation.targetBatchSize || "").trim();
    if ((BATCH_PRESETS as readonly string[]).includes(raw)) return raw;
    if (raw === "1000 g" || raw === "1000g") return "1,000 g";
    return "custom";
  }, [formulation.targetBatchSize]);

  useEffect(() => {
    setCustomBatchOpen(batchSelectValue === "custom");
  }, [batchSelectValue]);

  function simplifyPurpose(role?: string | null, componentType?: string): string {
    const r = (role || "").toLowerCase();
    if (
      componentType === "ANALYTICAL_STANDARD" ||
      r.includes("analytical") ||
      r.includes("testing reference") ||
      r.includes("reference standard")
    ) {
      return "Testing Reference";
    }
    if (componentType === "ACTIVE_EXTRACT" || componentType === "ACTIVE_BOTANICAL") {
      return "Main Ingredient";
    }
    if (r.includes("vehicle") || componentType === "VEHICLE") return "Base Ingredient";
    if (r.includes("gelling") || r.includes("matrix")) return "Gelling Agent";
    if (r.includes("preserv")) return "Preservative";
    if (r.includes("humectant") || r.includes("emollient") || r.includes("moistur")) {
      return "Moisturizer";
    }
    if (r.includes("ph") || r.includes("neutral")) return "pH Adjuster";
    if (r.includes("solvent") || r.includes("cosolvent")) return "Solvent";
    if (r.includes("emulsif")) return "Emulsifier";
    return role || "Ingredient";
  }

  // Locked to Product Selection delivery format
  const lockedFormat =
    productSelection?.deliveryFormat || formulation.dosageFormType || "Topical Hydrogel";
  const currentTemplate = useMemo(
    () => matchFormulationTemplate(lockedFormat),
    [lockedFormat]
  );

  // Numeric Target Batch Size in grams
  const numericBatchSizeGrams = useMemo(() => {
    const raw = formulation.targetBatchSize || "500";
    const match = raw.match(/(\d+(\.\d+)?)/);
    const num = match ? parseFloat(match[1]) : 500;
    const isKg = raw.toLowerCase().includes("kg");
    return isKg ? num * 1000 : num;
  }, [formulation.targetBatchSize]);

  // Total Concentration Sum
  const totalConcentrationSum = useMemo(() => {
    return formulation.components.reduce(
      (acc, c) => acc + (parseFloat(String(c.concentrationValue)) || 0),
      0
    );
  }, [formulation.components]);

  const isBalanced = useMemo(() => {
    return Math.abs(totalConcentrationSum - 100.0) < 0.05;
  }, [totalConcentrationSum]);

  const isOver100 = totalConcentrationSum > 100.05;
  const isUnder100 = totalConcentrationSum < 99.95;
  const hasInvalidConcentrations = formulation.components.some((c) => {
    const v = parseFloat(String(c.concentrationValue));
    return Number.isNaN(v) || v < 0;
  });

  const totalCalculatedWeightGrams = useMemo(() => {
    return formulation.components.reduce((acc, c) => {
      const conc = parseFloat(String(c.concentrationValue)) || 0;
      if (conc <= 0) return acc;
      return acc + (numericBatchSizeGrams * conc) / 100;
    }, 0);
  }, [formulation.components, numericBatchSizeGrams]);

  const compositionStatusLabel = hasInvalidConcentrations
    ? "Invalid values"
    : isBalanced
      ? "Balanced"
      : isOver100
        ? "Above 100%"
        : "Below 100%";

  // Active Botanical in matrix with 0 concentration
  const unassignedBotanicalWarning = useMemo(() => {
    return formulation.components.find(
      (c) =>
        (c.componentType === "ACTIVE_EXTRACT" || c.componentType === "ACTIVE_BOTANICAL") &&
        (parseFloat(String(c.concentrationValue)) || 0) <= 0
    );
  }, [formulation.components]);

  function findVehicleIndex(components: FormulationComponentItem[]) {
    return components.findIndex(
      (c) =>
        c.isVehicle ||
        c.componentType === "VEHICLE" ||
        (c.ingredientName || "").toLowerCase().includes("water") ||
        (c.roleOrFunction || "").toLowerCase().includes("vehicle") ||
        (c.roleOrFunction || "").toLowerCase().includes("q.s")
    );
  }

  // Handle generic header field changes
  const handleFieldChange = (field: keyof FormulationState, value: any) => {
    if (readOnly) return;
    setIsDirty(true);
    onChange({
      ...formulation,
      [field]: value,
    });
  };

  // Component Matrix updates
  const handleUpdateComponent = (index: number, field: keyof FormulationComponentItem, value: any) => {
    if (readOnly) return;
    setIsDirty(true);
    const updated = [...formulation.components];
    updated[index] = { ...updated[index], [field]: value };
    onChange({
      ...formulation,
      components: updated,
    });
  };

  const handleRemoveComponent = (index: number) => {
    if (readOnly) return;
    setPendingRemoveIdx(index);
  };

  const confirmRemoveComponent = () => {
    if (pendingRemoveIdx === null || readOnly) return;
    const index = pendingRemoveIdx;
    setPendingRemoveIdx(null);
    setIsDirty(true);
    const updated = formulation.components.filter((_, idx) => idx !== index);
    onChange({
      ...formulation,
      components: updated,
    });
    if (expandedIngredientIdx === index) setExpandedIngredientIdx(null);
  };

  const availableInventoryIngredients = useMemo(() => {
    return materials.filter((mat) => {
      if (!isFormulationEligibleMaterial(mat)) return false;
      const nameNorm = (mat.materialName || "").trim().toLowerCase();
      return !formulation.components.some((c) => {
        if (c.materialId != null && Number(c.materialId) === Number(mat.id)) return true;
        return (c.ingredientName || "").trim().toLowerCase() === nameNorm;
      });
    });
  }, [materials, formulation.components]);

  const buildComponentFromMaterial = (mat: MaterialItem): FormulationComponentItem => {
    const role = resolveSimpleIngredientRole(mat.materialType, mat.functionDescription);
    const componentType = mapMaterialToComponentType(mat.materialType, mat.functionDescription);
    const roleLabel =
      role.key === "OTHER" && role.customLabel
        ? role.customLabel
        : mat.functionDescription || role.key;
    return {
      id: `comp-${Date.now()}-${mat.id}-${Math.random().toString(36).substr(2, 4)}`,
      ingredientName: mat.materialName,
      componentType,
      concentrationValue: 0,
      concentrationUnit: "% w/w",
      minConcentration: 0.1,
      maxConcentration: 100,
      roleOrFunction: roleLabel,
      gradeOrPurity: mat.gradeOrPurity || "",
      supplierOrSource: mat.supplierOrSource || "",
      lotOrBatchNumber: mat.lotOrBatchNumber || "",
      notes: "",
      isVehicle: role.key === "BASE" || componentType === "VEHICLE",
      isPhAdjuster: role.key === "PH_ADJUSTER",
      materialId: mat.id,
      inventoryStatus: mat.inventoryStatus,
    };
  };

  const isMaterialInComposition = (
    mat: MaterialItem,
    list: FormulationComponentItem[]
  ) => {
    const nameNorm = (mat.materialName || "").trim().toLowerCase();
    return list.some((c) => {
      if (c.materialId != null && Number(c.materialId) === Number(mat.id)) return true;
      return (c.ingredientName || "").trim().toLowerCase() === nameNorm;
    });
  };

  /** Add a composition row from My Ingredients — keeps inventory intact; concentration starts at 0. */
  const handleSelectInventoryIngredient = (materialId: number) => {
    if (readOnly) return;
    const mat = materials.find((m) => Number(m.id) === Number(materialId));
    if (!mat || !isFormulationEligibleMaterial(mat)) return;

    if (isMaterialInComposition(mat, formulation.components)) {
      setBuildFeedback({
        type: "info",
        message: `“${mat.materialName}” is already in the composition. Edit its percentage instead.`,
      });
      if (inventorySelectRef.current) inventorySelectRef.current.value = "";
      return;
    }

    setIsDirty(true);
    onChange({
      ...formulation,
      components: [...formulation.components, buildComponentFromMaterial(mat)],
    });
    if (inventorySelectRef.current) inventorySelectRef.current.value = "";
  };

  // On Step 5: mirror all My Ingredients into the composition (1:1 with Step 4 inventory).
  // Sync display names; never drop researcher proportions for rows already present.
  const materialsSyncKey = useMemo(
    () =>
      materials
        .map((m) => `${m.id}:${m.materialName}:${m.materialType}`)
        .join("|"),
    [materials]
  );
  useEffect(() => {
    if (readOnly || !materials.length) return;
    const eligible = materials.filter((m) => isFormulationEligibleMaterial(m));
    if (eligible.length === 0) return;

    let changed = false;
    const next = formulation.components.map((c) => {
      const byId =
        c.materialId != null
          ? eligible.find((m) => Number(m.id) === Number(c.materialId))
          : null;
      const match =
        byId ||
        findInventoryMatch(
          c.ingredientName,
          c.componentType,
          eligible,
          project.plantName
        );
      if (!match) return c;
      const nextName = match.materialName || c.ingredientName;
      const nextId = match.id ?? c.materialId;
      if (
        nextName === c.ingredientName &&
        Number(nextId || 0) === Number(c.materialId || 0)
      ) {
        return c;
      }
      changed = true;
      return {
        ...c,
        ingredientName: nextName,
        materialId: nextId,
      };
    });

    const missing = eligible.filter((mat) => !isMaterialInComposition(mat, next));
    if (missing.length > 0) {
      changed = true;
      for (const mat of missing) {
        next.push(buildComponentFromMaterial(mat));
      }
    }

    if (changed) {
      onChange({ ...formulation, components: next });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inventory identity only
  }, [materialsSyncKey]);

  /** Preview q.s. balance — never apply until researcher confirms. */
  const handleRequestBalanceTo100 = () => {
    if (readOnly) return;
    setBalanceError(null);

    const vehicleIdx = findVehicleIndex(formulation.components);
    if (vehicleIdx === -1) {
      const nonVehicleSum = formulation.components.reduce(
        (acc, c) => acc + (parseFloat(String(c.concentrationValue)) || 0),
        0
      );
      if (nonVehicleSum >= 100.05) {
        setBalanceError(
          "Composition already meets or exceeds 100% and no q.s. base/vehicle ingredient is designated. Adjust percentages manually."
        );
        return;
      }
      if (formulation.components.length === 0) {
        setBalanceError("Add ingredients before balancing the composition.");
        return;
      }
      const proposed = Number(Math.max(0, 100.0 - nonVehicleSum).toFixed(2));
      setPendingBalance({
        vehicleIdx: null,
        vehicleName: "Purified Water (USP)",
        currentConc: 0,
        proposedConc: proposed,
        nonVehicleSum,
      });
      return;
    }

    const nonVehicleSum = formulation.components.reduce((acc, c, idx) => {
      if (idx === vehicleIdx) return acc;
      return acc + (parseFloat(String(c.concentrationValue)) || 0);
    }, 0);

    if (nonVehicleSum > 100.05) {
      setBalanceError(
        `Other ingredients already total ${nonVehicleSum.toFixed(2)}%. Reduce those percentages before balancing the vehicle.`
      );
      return;
    }

    const proposed = Number(Math.max(0, 100.0 - nonVehicleSum).toFixed(2));
    const current = parseFloat(String(formulation.components[vehicleIdx].concentrationValue)) || 0;
    setPendingBalance({
      vehicleIdx,
      vehicleName: formulation.components[vehicleIdx].ingredientName || "Vehicle",
      currentConc: current,
      proposedConc: proposed,
      nonVehicleSum,
    });
  };

  const handleConfirmBalance = () => {
    if (readOnly || !pendingBalance) return;
    const { vehicleIdx, proposedConc } = pendingBalance;

    if (vehicleIdx === -1 || vehicleIdx === null) {
      const vehicleItem: FormulationComponentItem = {
        id: `vehicle-${Date.now()}`,
        ingredientName: "Purified Water (USP)",
        componentType: "VEHICLE",
        concentrationValue: proposedConc,
        concentrationUnit: "% w/w",
        roleOrFunction: "Aqueous Vehicle (q.s. to 100%)",
        isVehicle: true,
      };
      setIsDirty(true);
      onChange({
        ...formulation,
        components: [...formulation.components, vehicleItem],
      });
    } else {
      const updated = [...formulation.components];
      updated[vehicleIdx] = {
        ...updated[vehicleIdx],
        concentrationValue: proposedConc,
        isVehicle: true,
        roleOrFunction: `${(updated[vehicleIdx].roleOrFunction || "Aqueous Vehicle")
          .replace(/\(q\.s\..*?\)/i, "")
          .trim()} (q.s. to 100%)`,
      };
      setIsDirty(true);
      onChange({
        ...formulation,
        components: updated,
      });
    }
    setPendingBalance(null);
  };

  // ---------------------------------------------------------------------------
  // AI FORMULATION PROPOSAL HANDLERS
  // ---------------------------------------------------------------------------
  const handleToggleAiPanel = () => {
    if (readOnly) return;
    const nextState = !isAiPanelOpen;
    setIsAiPanelOpen(nextState);
    if (nextState && !aiProposal) {
      handleFetchAiProposal();
    }
  };

  const handleFetchAiProposal = async () => {
    if (readOnly) return;
    setIsAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch(`/api/researcher/projects/${project.id}/formulation/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dosageFormType: formulation.dosageFormType || productSelection?.deliveryFormat || "Topical Hydrogel",
          targetIndications: productSelection?.targetIndications,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate AI formulation proposal");

      if (data.proposal && Array.isArray(data.proposal.components)) {
        setAiProposal(data.proposal);
        // Default: select all candidate ingredients
        const allIds = new Set<string>(data.proposal.components.map((c: any) => c.id));
        setSelectedIngredientIds(allIds);
      }
    } catch (err: any) {
      setAiError(err.message || "Could not retrieve formulation proposal.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleToggleIngredientSelect = (id: string) => {
    setSelectedIngredientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (!aiProposal) return;
    const all = new Set<string>(aiProposal.components.map((c) => c.id));
    setSelectedIngredientIds(all);
  };

  const handleDeselectAll = () => {
    setSelectedIngredientIds(new Set());
  };

  // Match a recommendation to an existing component in the matrix
  const findExistingComponentIndex = (
    ing: FormulationRecommendedIngredient,
    existingList: FormulationComponentItem[]
  ): number => {
    const ingNorm = normalizeMaterialName(ing.ingredientName || ing.componentName);
    const plantNorm = normalizeMaterialName(project.plantName);

    return existingList.findIndex((c) => {
      const cNorm = normalizeMaterialName(c.ingredientName);
      if (cNorm && ingNorm && cNorm === ingNorm) return true;

      // Active extract / botanical match
      if (
        (ing.componentType === "ACTIVE_EXTRACT" || ing.componentType === "ACTIVE_BOTANICAL") &&
        (c.componentType === "ACTIVE_EXTRACT" || c.componentType === "ACTIVE_BOTANICAL")
      ) {
        if (plantNorm && (cNorm.includes(plantNorm) || ingNorm.includes(plantNorm))) return true;
        if (cNorm.includes("extract") || ingNorm.includes("extract")) return true;
      }

      // Synonym match
      if ((cNorm.includes("carbomer") || cNorm.includes("carbopol")) && (ingNorm.includes("carbomer") || ingNorm.includes("carbopol"))) return true;
      if ((cNorm.includes("triethanolamine") || cNorm === "tea") && (ingNorm.includes("triethanolamine") || ingNorm === "tea")) return true;
      if ((cNorm.includes("water") || cNorm.includes("aqua")) && (ingNorm.includes("water") || ingNorm.includes("aqua"))) return true;
      if ((cNorm.includes("glycerin") || cNorm.includes("glycerol")) && (ingNorm.includes("glycerin") || ingNorm.includes("glycerol"))) return true;
      if (cNorm.includes("phenoxyethanol") && ingNorm.includes("phenoxyethanol")) return true;

      return false;
    });
  };

  // Rebalance Vehicle (Purified Water) within a component list
  const rebalanceVehicleInList = (list: FormulationComponentItem[]): FormulationComponentItem[] => {
    const vehicleIdx = list.findIndex(
      (c) =>
        c.isVehicle ||
        c.componentType === "VEHICLE" ||
        (c.ingredientName || "").toLowerCase().includes("water")
    );
    if (vehicleIdx === -1) return list;

    const nonVehicleSum = list.reduce(
      (acc, c, idx) => (idx === vehicleIdx ? acc : acc + (parseFloat(String(c.concentrationValue)) || 0)),
      0
    );
    const vehicleConc = Number(Math.max(0, 100.0 - nonVehicleSum).toFixed(2));
    const nextList = [...list];
    nextList[vehicleIdx] = {
      ...nextList[vehicleIdx],
      concentrationValue: vehicleConc,
      isVehicle: true,
    };
    return nextList;
  };

  // Primary Action: Build / Merge Selected Formulation into Matrix (Non-destructive)
  const handleBuildSelectedFormulation = () => {
    if (readOnly) return;
    if (!aiProposal) return;
    if (selectedIngredientIds.size === 0) {
      setBuildFeedback({
        type: "error",
        message: "Please select at least one ingredient using checkboxes to build into the formulation matrix.",
      });
      return;
    }

    setIsBuilding(true);
    setBuildFeedback(null);

    try {
      const selectedComponents = aiProposal.components.filter((c) => selectedIngredientIds.has(c.id));
      const currentList = [...formulation.components];
      let addedCount = 0;
      let updatedCount = 0;
      const touchedNames = new Set<string>();

      for (let i = 0; i < selectedComponents.length; i++) {
        const ing = selectedComponents[i];
        const ingName = ing.ingredientName || ing.componentName || "Component";
        touchedNames.add(ingName);

        const liveMatch = findInventoryMatch(ingName, ing.componentType, materials, project.plantName);
        const hasStock = Boolean(liveMatch && liveMatch.quantityAvailable != null && Number(liveMatch.quantityAvailable) > 0);
        const invStatus = hasStock ? "AVAILABLE" : liveMatch ? "PLANNED" : "NOT_IN_INVENTORY";

        const existingIdx = findExistingComponentIndex(ing, currentList);

        if (existingIdx >= 0) {
          // Update existing component metadata & recommended range while preserving researcher edits
          const prev = currentList[existingIdx];
          currentList[existingIdx] = {
            ...prev,
            ingredientName: prev.ingredientName || ingName,
            roleOrFunction: ing.functionalRole || prev.roleOrFunction,
            concentrationUnit: prev.concentrationUnit || ing.concentrationUnit || "% w/w",
            minConcentration:
              prev.minConcentration !== undefined && prev.minConcentration !== null
                ? prev.minConcentration
                : (ing.minConcentration ?? undefined),
            maxConcentration:
              prev.maxConcentration !== undefined && prev.maxConcentration !== null
                ? prev.maxConcentration
                : (ing.maxConcentration ?? undefined),
            materialId: liveMatch?.id || prev.materialId,
            inventoryStatus: invStatus || prev.inventoryStatus,
            isVehicle: ing.isVehicle || prev.isVehicle,
            isPhAdjuster: ing.isPhAdjuster || prev.isPhAdjuster,
            notes: prev.notes || ing.scientificRationale || "",
            sourceReference: ing.sourceReference || prev.sourceReference,
            isConcentrationSupported: ing.isConcentrationSupported ?? prev.isConcentrationSupported,
            isAiSuggested: true,
          };
          updatedCount++;
        } else {
          // Append new component with AI-recommended concentration RANGE (never a single final exact value)
          const newComp: FormulationComponentItem = {
            id: `build-${Date.now()}-${i}`,
            ingredientName: ingName,
            componentType: ing.componentType,
            concentrationValue: 0,
            concentrationUnit: ing.concentrationUnit || (ing.isVehicle || ing.isPhAdjuster ? "q.s." : "% w/w"),
            minConcentration: ing.minConcentration ?? undefined,
            maxConcentration: ing.maxConcentration ?? undefined,
            roleOrFunction: ing.functionalRole,
            notes: ing.scientificRationale,
            sourceReference: ing.sourceReference,
            isVehicle: ing.isVehicle,
            isPhAdjuster: ing.isPhAdjuster,
            materialId: liveMatch?.id,
            inventoryStatus: invStatus,
            isConcentrationSupported: ing.isConcentrationSupported,
            isAiSuggested: true,
          };
          currentList.push(newComp);
          addedCount++;
        }
      }

      setIsDirty(true);
      onChange({
        ...formulation,
        formulationName: aiProposal.formulationName || formulation.formulationName,
        // Keep Product Selection format locked — AI must not change template/type
        dosageFormType: lockedFormat,
        formulationCode: generateFormulationCode(lockedFormat, formulation.formulationCode),
        formulationReferences: Array.isArray(aiProposal.supportingReferences)
          ? aiProposal.supportingReferences.join("; ")
          : (formulation.formulationReferences || ""),
        notes: formulation.notes
          ? `${formulation.notes}\n\n[AI Compatibility]: ${aiProposal.compatibilityConsiderations}`
          : aiProposal.compatibilityConsiderations,
        components: currentList,
      });

      // Highlight imported rows and trigger feedback
      setHighlightedRowNames(touchedNames);
      setTimeout(() => setHighlightedRowNames(new Set()), 4000);

      let msg = "";
      if (addedCount > 0 && updatedCount > 0) {
        msg = `${addedCount} ingredient${addedCount > 1 ? "s" : ""} added and ${updatedCount} updated with recommended concentration ranges.`;
      } else if (addedCount > 0) {
        msg = `${addedCount} ingredient${addedCount > 1 ? "s" : ""} added with recommended concentration ranges. Enter exact batch quantities in Step 6 (Batch Analysis).`;
      } else {
        msg = `All ${updatedCount} selected ingredient${updatedCount > 1 ? "s" : ""} updated with recommended ranges.`;
      }

      setBuildFeedback({
        type: "success",
        message: msg,
      });

      // Smooth scroll to composition matrix
      setTimeout(() => {
        const el = document.getElementById("composition-matrix");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    } catch (err: any) {
      setBuildFeedback({
        type: "error",
        message: `Failed to build formulation: ${err.message}`,
      });
    } finally {
      setIsBuilding(false);
    }
  };

  // Secondary Action: Replace existing matrix with selected AI proposal (Destructive with confirmation)
  const executeReplaceMatrix = () => {
    if (readOnly) return;
    if (!aiProposal) return;
    setIsConfirmingReplace(false);
    setIsBuilding(true);

    try {
      const selectedComponents = aiProposal.components.filter((c) => selectedIngredientIds.has(c.id));
      const touchedNames = new Set<string>();

      const replacedList: FormulationComponentItem[] = selectedComponents.map((ing, idx) => {
        const ingName = ing.ingredientName || ing.componentName || "Component";
        touchedNames.add(ingName);
        const liveMatch = findInventoryMatch(ingName, ing.componentType, materials, project.plantName);
        const hasStock = Boolean(liveMatch && liveMatch.quantityAvailable != null && Number(liveMatch.quantityAvailable) > 0);
        const invStatus = hasStock ? "AVAILABLE" : liveMatch ? "PLANNED" : "NOT_IN_INVENTORY";

        return {
          id: `build-${Date.now()}-${idx}`,
          ingredientName: ingName,
          componentType: ing.componentType,
          concentrationValue: 0,
          concentrationUnit: ing.concentrationUnit || (ing.isVehicle || ing.isPhAdjuster ? "q.s." : "% w/w"),
          minConcentration: ing.minConcentration ?? undefined,
          maxConcentration: ing.maxConcentration ?? undefined,
          roleOrFunction: ing.functionalRole,
          notes: ing.scientificRationale,
          sourceReference: ing.sourceReference,
          isVehicle: ing.isVehicle,
          isPhAdjuster: ing.isPhAdjuster,
          materialId: liveMatch?.id,
          inventoryStatus: invStatus,
          isConcentrationSupported: ing.isConcentrationSupported,
          isAiSuggested: true,
        };
      });

      const balanced = rebalanceVehicleInList(replacedList);

      setIsDirty(true);
      onChange({
        ...formulation,
        formulationName: aiProposal.formulationName || formulation.formulationName,
        dosageFormType: lockedFormat,
        formulationCode: generateFormulationCode(lockedFormat, formulation.formulationCode),
        formulationReferences: Array.isArray(aiProposal.supportingReferences)
          ? aiProposal.supportingReferences.join("; ")
          : (formulation.formulationReferences || ""),
        notes: formulation.notes
          ? `${formulation.notes}\n\n[AI Compatibility]: ${aiProposal.compatibilityConsiderations}`
          : aiProposal.compatibilityConsiderations,
        components: balanced,
      });

      setHighlightedRowNames(touchedNames);
      setTimeout(() => setHighlightedRowNames(new Set()), 4000);

      setBuildFeedback({
        type: "success",
        message: `Composition matrix replaced with ${balanced.length} selected ingredients. Please enter active botanical concentration.`,
      });

      setTimeout(() => {
        const el = document.getElementById("composition-matrix");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    } catch (err: any) {
      setBuildFeedback({
        type: "error",
        message: `Failed to replace matrix: ${err.message}`,
      });
    } finally {
      setIsBuilding(false);
    }
  };

  const easeOut = [0.22, 1, 0.36, 1] as const;

  const fieldClass =
    "h-9 w-full rounded-lg border border-[#d5e3da] bg-[#fbfdfb] px-3 text-xs font-medium text-[#0f2c20] outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15";

  const readOnlyFieldClass = readOnly
    ? `${fieldClass} cursor-default bg-[#f8fbf9]`
    : fieldClass;

  const inheritedFormat = lockedFormat;

  return (
    <div className="space-y-4">
      {/* A. Formulation Details */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: easeOut }}
        className="rounded-2xl border border-[#d7e4dc]/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,44,32,0.04)]"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-[#0f2c20]">
            <FlaskConical className="h-4 w-4 text-emerald-700" />
            Formulation Details
          </h3>
          {!readOnly && (
            <button
              type="button"
              onClick={handleToggleAiPanel}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isAiPanelOpen
                  ? "border-emerald-600 bg-emerald-700 text-white"
                  : "border-[#d7e4dc] bg-[#f7faf8] text-[#52645d] hover:border-emerald-400"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              AI Assist
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#52645d]">
              Formulation Name
            </label>
            <input
              type="text"
              value={formulation.formulationName}
              onChange={(e) => handleFieldChange("formulationName", e.target.value)}
              readOnly={readOnly}
              placeholder={`${project.plantName} ${inheritedFormat}`}
              className={readOnlyFieldClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#52645d]">
              Formulation Template
            </label>
            <div
              className={`${fieldClass} flex cursor-default items-center justify-between gap-2 bg-[#f8fbf9] text-[#0f2c20]`}
              title="Locked to Product Format from Product Selection (Step 2)"
            >
              <span className="truncate font-semibold">{currentTemplate.name}</span>
              <span className="shrink-0 rounded-md border border-[#d7e4dc] bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8aa094]">
                Locked
              </span>
            </div>
            <p className="mt-1 truncate text-[10px] text-[#8aa094]">
              From Product Selection: {inheritedFormat}. Change it in Step 2 (Product Format) only.
            </p>
          </div>
        </div>
      </motion.section>

      {/* 2. AI Formulation Assist panel */}
      <AnimatePresence>
      {!readOnly && isAiPanelOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: easeOut }}
          className="space-y-3.5 rounded-2xl border border-emerald-200/80 bg-[linear-gradient(180deg,#f0faf5_0%,#ffffff_40%)] p-4 shadow-[0_1px_2px_rgba(15,44,32,0.04)] sm:p-5"
        >
          <div className="flex flex-col gap-3 border-b border-emerald-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="inline-flex items-center gap-1.5 text-sm font-bold tracking-tight text-[#0f2c20]">
                    {aiProposal ? aiProposal.formulationName : "AI Assist Suggestions"}
                  </h3>
                  {aiProposal && (
                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      {selectedIngredientIds.size} of {aiProposal.components.length} selected
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#8aa094]">
                  Select recommended ingredients, then build them into the composition matrix below.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={handleFetchAiProposal}
                disabled={isAiLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-50 disabled:opacity-50"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${isAiLoading ? "animate-spin" : ""}`} />
                Regenerate
              </button>
              <button
                type="button"
                onClick={() => setIsAiPanelOpen(false)}
                className="rounded-xl p-1.5 text-[#8aa094] transition hover:bg-emerald-50 hover:text-[#52645d]"
                title="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Loading Skeleton */}
          {isAiLoading && (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
              <p className="text-xs font-semibold text-slate-700">
                Grounding compendial formulation matrix with Stage 1–4 project parameters...
              </p>
              <span className="text-[11px] text-slate-400">
                Cross-referencing plant identity, extraction solvent, dosage form, and current inventory stock.
              </span>
            </div>
          )}

          {/* Error Message */}
          {aiError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <span className="font-bold">Recommendation Generation Error:</span> {aiError}
              </div>
            </div>
          )}

          {/* Proposal Content Deck */}
          {!isAiLoading && aiProposal && (
            <div className="space-y-3">
              {/* Selection Controls Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer shadow-2xs"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Select All</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer shadow-2xs"
                  >
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                    <span>Deselect All</span>
                  </button>
                </div>

                <span className="text-[11px] font-medium text-slate-500">
                  {selectedIngredientIds.size} of {aiProposal.components.length} selected
                </span>
              </div>

              {/* Recommended Ingredients Table — Select | Name & Role | Concentration */}
              <div className="overflow-x-auto border border-[#d7e4dc] rounded-xl bg-white shadow-2xs">
                <table className="w-full min-w-[320px] text-left text-xs">
                  <thead className="bg-[#f3f8f5] text-[#3d5248] border-b border-[#e0ebe4] font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2 px-2 sm:px-3 w-10 text-center">Select</th>
                      <th className="py-2 px-2 sm:px-3">Ingredient Name &amp; Role</th>
                      <th className="py-2 px-2 sm:px-3 whitespace-nowrap">Recommended Concentration Range</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef4f0]">
                    {aiProposal.components.map((ing, idx) => {
                      const isSelected = selectedIngredientIds.has(ing.id);
                      const hasNumericRange =
                        ing.minConcentration !== null &&
                        ing.minConcentration !== undefined &&
                        ing.maxConcentration !== null &&
                        ing.maxConcentration !== undefined;

                      return (
                        <tr
                          key={`rec-${ing.id || ing.ingredientName || "ing"}-${idx}`}
                          onClick={() => handleToggleIngredientSelect(ing.id)}
                          className={`hover:bg-[#f3f8f5]/80 transition-colors cursor-pointer ${
                            isSelected ? "bg-[#eef6f1]" : ""
                          }`}
                        >
                          <td className="py-2 px-2 sm:px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleIngredientSelect(ing.id)}
                              className="rounded border-slate-300 text-[#1a5c3a] focus:ring-[#1a5c3a] cursor-pointer w-4 h-4"
                              aria-label={`Select ${ing.ingredientName}`}
                            />
                          </td>

                          <td className="py-2 px-2 sm:px-3">
                            <div className="min-w-0 max-w-[18rem] sm:max-w-none">
                              <p className="font-semibold text-[#0f2c20] text-xs sm:text-sm leading-snug truncate sm:whitespace-normal">
                                {ing.ingredientName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#6b7f74] leading-snug">
                                {ing.functionalRole}
                              </p>
                              {ing.scientificRationale ? (
                                <p className="mt-1 text-[10px] text-[#52645d] leading-relaxed">
                                  {ing.scientificRationale}
                                </p>
                              ) : null}
                              {ing.sourceReference ? (
                                <p className="mt-0.5 text-[10px] font-medium text-emerald-800/80">
                                  Ref: {ing.sourceReference}
                                </p>
                              ) : null}
                            </div>
                          </td>

                          <td className="py-2 px-2 sm:px-3 whitespace-nowrap align-top">
                            {ing.isVehicle ? (
                              <div className="space-y-0.5">
                                <span className="font-mono font-semibold text-[#0f2c20] text-xs">
                                  q.s. to 100% w/w
                                </span>
                                <span className="text-[10px] text-[#6b7f74] block">
                                  Balances batch in Step 6
                                </span>
                              </div>
                            ) : ing.isPhAdjuster ? (
                              <div className="space-y-0.5">
                                <span className="font-mono font-semibold text-[#0f2c20] text-xs">
                                  {ing.suggestedConcentrationRange || "q.s. to target pH"}
                                </span>
                                <span className="text-[10px] text-amber-700 block">
                                  Bench titration required
                                </span>
                              </div>
                            ) : hasNumericRange ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-950">
                                  {ing.minConcentration}–{ing.maxConcentration} {ing.concentrationUnit || "% w/w"}
                                </span>
                                <span className="text-[10px] text-[#6b7f74] block">
                                  {ing.isConcentrationSupported
                                    ? "Compendial range · exact value set in Batch Analysis"
                                    : "Preliminary range · requires validation"}
                                </span>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                  <span>Requires researcher-defined range</span>
                                </span>
                                <span className="text-[10px] text-[#6b7f74] block">
                                  No validated literature concentration range
                                </span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Panel Footer / Build Formulation Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-[#e0ebe4]">
                <p className="text-[10px] text-[#6b7f74]">
                  Selected ingredients merge into the recipe; continuous vehicle balances to 100% (q.s.).
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBuildSelectedFormulation}
                    disabled={selectedIngredientIds.size === 0 || isBuilding}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1a5c3a] hover:bg-[#154a2f] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {isBuilding ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Building formulation...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Build Selected Formulation ({selectedIngredientIds.size})</span>
                      </>
                    )}
                  </button>

                  {formulation.components.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsConfirmingReplace(true)}
                      disabled={selectedIngredientIds.size === 0 || isBuilding}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold shadow-2xs cursor-pointer transition-colors disabled:opacity-50"
                      title="Replace entire existing matrix with the selected AI ingredients (requires confirmation)"
                    >
                      <RefreshCw className="w-3 h-3 text-slate-500" />
                      <span>Replace Matrix</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      {/* B. Ingredients & Composition — recipe builder */}
      <motion.section
        id="composition-matrix"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.08, ease: easeOut }}
        className="scroll-mt-6 space-y-3 rounded-2xl border border-[#d7e4dc]/90 bg-white p-3 shadow-[0_1px_2px_rgba(15,44,32,0.04)] sm:p-4"
      >
        <AnimatePresence>
          {buildFeedback && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 text-xs ${
                buildFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : buildFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-900"
                    : "border-sky-200 bg-sky-50 text-sky-900"
              }`}
            >
              <span className="font-semibold">{buildFeedback.message}</span>
              <button
                type="button"
                onClick={() => setBuildFeedback(null)}
                className="rounded p-0.5 text-[#8aa094] hover:text-[#52645d]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {balanceError && (
          <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{balanceError}</span>
            </div>
            <button type="button" onClick={() => setBalanceError(null)} className="text-amber-700">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight text-[#0f2c20]">
              Ingredients &amp; Recommended Concentration Ranges
            </h3>
            <p className="mt-0.5 text-[11px] text-[#6d7f76]">
              Define acceptable min–max concentration ranges and units here. Exact batch concentrations &amp; quantities are entered in Step 6 (Batch Analysis).
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[8.5rem]">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#8aa094]">
                Target batch size
              </label>
              <select
                value={batchSelectValue}
                disabled={readOnly}
                onChange={(e) => {
                  if (readOnly) return;
                  const v = e.target.value;
                  if (v === "custom") {
                    setCustomBatchOpen(true);
                    if ((BATCH_PRESETS as readonly string[]).includes(formulation.targetBatchSize)) {
                      handleFieldChange("targetBatchSize", "750 g");
                    }
                  } else {
                    setCustomBatchOpen(false);
                    handleFieldChange("targetBatchSize", v);
                  }
                }}
                className="h-9 w-full rounded-lg border border-[#d5e3da] bg-[#fbfdfb] px-2.5 text-xs font-semibold text-[#0f2c20] outline-none focus:border-emerald-600"
              >
                {BATCH_PRESETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
                <option value="custom">Custom</option>
              </select>
              {customBatchOpen && (
                <input
                  type="text"
                  inputMode="decimal"
                  value={formulation.targetBatchSize}
                  onChange={(e) => handleFieldChange("targetBatchSize", e.target.value)}
                  placeholder="e.g. 750 g"
                  className="mt-1 h-8 w-full rounded-lg border border-[#d5e3da] bg-white px-2.5 font-mono text-xs outline-none focus:border-emerald-600"
                />
              )}
            </div>

            {!readOnly && (
              <>
                <div className="min-w-[12rem]">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#8aa094]">
                    Add from My Ingredients
                  </label>
                  <select
                    ref={inventorySelectRef}
                    defaultValue=""
                    disabled={availableInventoryIngredients.length === 0}
                    onChange={(e) => {
                      const id = parseInt(e.target.value, 10);
                      if (!Number.isNaN(id)) handleSelectInventoryIngredient(id);
                    }}
                    className="h-9 w-full max-w-[16rem] rounded-lg border border-[#d5e3da] bg-[#fbfdfb] px-2.5 text-xs font-semibold text-[#0f2c20] outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                    title={
                      materials.length === 0
                        ? "Register ingredients in Ingredients & Materials first"
                        : availableInventoryIngredients.length === 0
                          ? "All My Ingredients are already in this composition"
                          : "Add an ingredient from My Ingredients"
                    }
                  >
                    <option value="" disabled>
                      {materials.length === 0
                        ? "No inventory yet"
                        : availableInventoryIngredients.length === 0
                          ? "All selected"
                          : "Select ingredient…"}
                    </option>
                    {availableInventoryIngredients.map((mat) => (
                      <option key={mat.id} value={mat.id}>
                        {mat.materialName}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </div>

        {unassignedBotanicalWarning && (
          <p className="text-[11px] font-medium text-amber-800">
            Enter a concentration for {unassignedBotanicalWarning.ingredientName}.
          </p>
        )}

        {formulation.components.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-[#f7faf8] py-10 text-center">
            <Layers className="h-7 w-7 text-[#c5d4cb]" />
            <p className="text-xs font-bold text-[#52645d]">No ingredients in this formulation</p>
            <p className="max-w-sm text-[11px] text-[#8aa094]">
              {materials.length === 0
                ? "Register ingredients in Ingredients & Materials (Step 4), then return here — they will appear automatically."
                : "All My Ingredients from Step 4 appear here automatically."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e8f0eb]">
            <table className="w-full min-w-[36rem] table-fixed border-collapse text-left">
              <colgroup>
                <col className="w-auto" />
                <col className="w-[12.5rem]" />
                <col className="w-[6.25rem]" />
                <col className="w-[4.75rem]" />
              </colgroup>
              <thead>
                <tr className="border-b border-[#e8f0eb] bg-[#f7faf8] text-[10px] font-bold uppercase tracking-wider text-[#8aa094]">
                  <th className="px-3 py-2 font-bold">Ingredient &amp; Rationale</th>
                  <th className="px-2 py-2 text-right font-bold">Recommended Range (Min – Max)</th>
                  <th className="px-2 py-2 text-left font-bold">Unit</th>
                  <th className="px-2 py-2 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                  {formulation.components.map((comp, idx) => {
                    const isVehicleRow = Boolean(
                      comp.isVehicle ||
                        comp.componentType === "VEHICLE" ||
                        (comp.roleOrFunction || "").toLowerCase().includes("q.s")
                    );
                    const minVal =
                      comp.minConcentration !== undefined &&
                      comp.minConcentration !== null &&
                      Number.isFinite(Number(comp.minConcentration))
                        ? Number(comp.minConcentration)
                        : null;
                    const maxVal =
                      comp.maxConcentration !== undefined &&
                      comp.maxConcentration !== null &&
                      Number.isFinite(Number(comp.maxConcentration))
                        ? Number(comp.maxConcentration)
                        : null;
                    const rangeInverted = minVal !== null && maxVal !== null && maxVal < minVal;
                    const unitValue = comp.concentrationUnit || (isVehicleRow ? "q.s." : "% w/w");
                    const isHighlighted = highlightedRowNames.has(comp.ingredientName || "");
                    const isExpanded = expandedIngredientIdx === idx;

                    return (
                      <tr
                        key={`comp-${comp.id ?? "row"}-${idx}`}
                        className={`border-b border-[#eef3ef] last:border-0 ${
                          isHighlighted ? "bg-emerald-50/70" : "bg-white hover:bg-[#fbfdfb]"
                        }`}
                      >
                        <td className="max-w-0 px-3 py-2 align-top">
                          <div className="flex min-w-0 items-start gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIngredientIdx((cur) => (cur === idx ? null : idx))
                              }
                              className="mt-0.5 shrink-0 rounded p-0.5 text-[#c5d4cb] transition hover:bg-[#eef4f0] hover:text-emerald-700"
                              aria-expanded={isExpanded}
                              aria-label={isExpanded ? "Hide details" : "View details"}
                            >
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${
                                  isExpanded ? "rotate-180 text-emerald-700" : ""
                                }`}
                              />
                            </button>
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <p className="truncate text-[13px] font-semibold leading-snug text-[#0f2c20]">
                                {comp.ingredientName || "Untitled ingredient"}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#8aa094]">
                                {simplifyPurpose(comp.roleOrFunction, comp.componentType)}
                              </p>
                              {comp.sourceReference ? (
                                <p className="mt-0.5 truncate text-[10px] text-emerald-800/75">
                                  Ref: {comp.sourceReference}
                                </p>
                              ) : null}
                              {isExpanded && (
                                <div className="mt-2 space-y-1 break-words rounded-lg bg-[#f7faf8] px-2.5 py-2 text-[11px] leading-relaxed text-[#52645d]">
                                  <p className="whitespace-normal">
                                    <span className="font-semibold text-[#8aa094]">Role: </span>
                                    {comp.roleOrFunction || "—"}
                                  </p>
                                  {comp.sourceReference ? (
                                    <p className="whitespace-normal">
                                      <span className="font-semibold text-[#8aa094]">Reference: </span>
                                      {comp.sourceReference}
                                    </p>
                                  ) : null}
                                  {comp.gradeOrPurity ? (
                                    <p className="whitespace-normal">
                                      <span className="font-semibold text-[#8aa094]">Grade: </span>
                                      {comp.gradeOrPurity}
                                    </p>
                                  ) : null}
                                  {comp.notes ? (
                                    <p className="whitespace-normal">
                                      <span className="font-semibold text-[#8aa094]">Rationale: </span>
                                      {comp.notes}
                                    </p>
                                  ) : null}
                                  {!readOnly && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedComponentModalIdx(idx)}
                                      className="mt-1 font-semibold text-emerald-800 hover:underline"
                                    >
                                      Edit details
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 align-middle text-right">
                          {isVehicleRow ? (
                            <span className="inline-flex items-center rounded-md border border-[#d7e4dc] bg-[#f7faf8] px-2 py-1 font-mono text-[11px] font-semibold text-[#0f2c20]">
                              q.s. to 100%
                            </span>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  readOnly={readOnly}
                                  placeholder="Min"
                                  aria-label={`${comp.ingredientName} minimum recommended concentration`}
                                  value={minVal !== null ? minVal : ""}
                                  onChange={(e) => {
                                    if (readOnly) return;
                                    const raw = e.target.value;
                                    if (raw === "") {
                                      handleUpdateComponent(idx, "minConcentration", undefined);
                                      return;
                                    }
                                    const val = parseFloat(raw);
                                    if (!Number.isFinite(val)) return;
                                    handleUpdateComponent(idx, "minConcentration", Math.max(0, val));
                                  }}
                                  className={`w-[4.75rem] rounded-md border px-2 py-1.5 text-right font-mono text-[12px] font-semibold outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 ${
                                    rangeInverted
                                      ? "border-amber-400 bg-amber-50 text-amber-950"
                                      : readOnly
                                        ? "cursor-default border-[#e8f0eb] bg-[#f8fbf9]"
                                        : "border-[#d5e3da] bg-[#fbfdfb] text-[#0f2c20]"
                                  }`}
                                />
                                <span className="text-xs font-semibold text-[#8aa094]">–</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  readOnly={readOnly}
                                  placeholder="Max"
                                  aria-label={`${comp.ingredientName} maximum recommended concentration`}
                                  value={maxVal !== null ? maxVal : ""}
                                  onChange={(e) => {
                                    if (readOnly) return;
                                    const raw = e.target.value;
                                    if (raw === "") {
                                      handleUpdateComponent(idx, "maxConcentration", undefined);
                                      return;
                                    }
                                    const val = parseFloat(raw);
                                    if (!Number.isFinite(val)) return;
                                    handleUpdateComponent(idx, "maxConcentration", Math.max(0, val));
                                  }}
                                  className={`w-[4.75rem] rounded-md border px-2 py-1.5 text-right font-mono text-[12px] font-semibold outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 ${
                                    rangeInverted
                                      ? "border-amber-400 bg-amber-50 text-amber-950"
                                      : readOnly
                                        ? "cursor-default border-[#e8f0eb] bg-[#f8fbf9]"
                                        : "border-[#d5e3da] bg-[#fbfdfb] text-[#0f2c20]"
                                  }`}
                                />
                              </div>
                              {rangeInverted ? (
                                <p className="text-[10px] font-medium text-amber-800">
                                  Max must be ≥ Min
                                </p>
                              ) : null}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <select
                            disabled={readOnly}
                            value={unitValue}
                            onChange={(e) => handleUpdateComponent(idx, "concentrationUnit", e.target.value)}
                            aria-label={`${comp.ingredientName} unit`}
                            className="h-8 w-full rounded-md border border-[#d5e3da] bg-[#fbfdfb] px-1.5 font-mono text-[11px] font-semibold text-[#0f2c20] outline-none focus:border-emerald-600 disabled:bg-[#f8fbf9]"
                          >
                            <option value="% w/w">% w/w</option>
                            <option value="% v/v">% v/v</option>
                            <option value="g">g</option>
                            <option value="mL">mL</option>
                            <option value="mg">mg</option>
                            <option value="q.s.">q.s.</option>
                          </select>
                        </td>
                        <td className="px-2 py-2 align-middle text-right">
                          {!readOnly && (
                            <div className="inline-flex items-center justify-end gap-0.5">
                              <button
                                type="button"
                                onClick={() => setSelectedComponentModalIdx(idx)}
                                className="rounded p-1.5 text-[#8aa094] transition hover:bg-emerald-50 hover:text-emerald-800"
                                title="Edit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveComponent(idx)}
                                className="rounded p-1.5 text-[#8aa094] transition hover:bg-rose-50 hover:text-rose-600"
                                title="Remove"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#d7e4dc] bg-[#f7faf8]">
                  <td colSpan={4} className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52645d]">
                      <p className="font-medium">
                        {formulation.components.length} ingredient{formulation.components.length === 1 ? "" : "s"} configured · Target batch size:{" "}
                        <span className="font-mono font-bold text-[#0f2c20]">{formulation.targetBatchSize || "500 g"}</span>
                      </p>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Exact batch quantities are entered &amp; validated in Step 6 (Batch Analysis)
                      </span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </motion.section>



      {/* ===================================================================== */}
      {/* 6. PER-INGREDIENT DETAILS MODAL                                       */}
      {/* ===================================================================== */}
      {selectedComponentModalIdx !== null && formulation.components[selectedComponentModalIdx] && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Ingredient Advanced Specification
                </span>
                <h3 className="text-sm sm:base font-bold text-slate-900 mt-0.5">
                  {formulation.components[selectedComponentModalIdx].ingredientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComponentModalIdx(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Classification</label>
                  <select
                    value={formulation.components[selectedComponentModalIdx].componentType}
                    onChange={(e) =>
                      handleUpdateComponent(selectedComponentModalIdx, "componentType", e.target.value)
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="ACTIVE_EXTRACT">ACTIVE_EXTRACT (Botanical Active)</option>
                    <option value="EXCIPIENT">EXCIPIENT (Matrix Builder)</option>
                    <option value="VEHICLE">VEHICLE (Continuous Phase)</option>
                    <option value="PRESERVATIVE">PRESERVATIVE (Antimicrobial)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Grade / Compendial Purity</label>
                  <input
                    type="text"
                    value={formulation.components[selectedComponentModalIdx].gradeOrPurity || ""}
                    onChange={(e) =>
                      handleUpdateComponent(selectedComponentModalIdx, "gradeOrPurity", e.target.value)
                    }
                    placeholder="e.g. USP / NF, Analytical Grade"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pharmaceutical Function &amp; Mechanism</label>
                <input
                  type="text"
                  value={formulation.components[selectedComponentModalIdx].roleOrFunction || ""}
                  onChange={(e) =>
                    handleUpdateComponent(selectedComponentModalIdx, "roleOrFunction", e.target.value)
                  }
                  placeholder="e.g. Viscosity builder, neutralizing agent, barrier protectant"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Linked Supplier / Source</label>
                  <input
                    type="text"
                    value={formulation.components[selectedComponentModalIdx].supplierOrSource || ""}
                    onChange={(e) =>
                      handleUpdateComponent(selectedComponentModalIdx, "supplierOrSource", e.target.value)
                    }
                    placeholder="e.g. Lubrizol, Sigma-Aldrich"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Linked Lot / Accession</label>
                  <input
                    type="text"
                    value={formulation.components[selectedComponentModalIdx].lotOrBatchNumber || ""}
                    onChange={(e) =>
                      handleUpdateComponent(selectedComponentModalIdx, "lotOrBatchNumber", e.target.value)
                    }
                    placeholder="e.g. LOT-2026-X1"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scientific Compatibility &amp; Bench Notes</label>
                <textarea
                  rows={2}
                  value={formulation.components[selectedComponentModalIdx].notes || ""}
                  onChange={(e) =>
                    handleUpdateComponent(selectedComponentModalIdx, "notes", e.target.value)
                  }
                  placeholder="Compounding order, shear sensitivity, compatibility observations..."
                  className="w-full p-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedComponentModalIdx(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Balance to 100% confirmation */}
      {pendingBalance && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div>
              <h3 className="text-sm font-bold text-[#0f2c20]">Confirm Balance to 100%</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-[#52645d]">
                Other ingredients total{" "}
                <strong className="font-mono">{pendingBalance.nonVehicleSum.toFixed(2)}%</strong>.
                The q.s. vehicle will be set so the composition reaches 100%. Other ingredient
                percentages will not change.
              </p>
            </div>
            <div className="rounded-xl border border-[#e8f0eb] bg-[#f7faf8] px-3 py-2.5 text-xs text-[#0f2c20]">
              <p className="font-semibold">{pendingBalance.vehicleName}</p>
              <p className="mt-1 font-mono text-[12px]">
                {pendingBalance.vehicleIdx == null ? (
                  <>
                    Add at <strong>{pendingBalance.proposedConc.toFixed(2)}%</strong>
                  </>
                ) : (
                  <>
                    {pendingBalance.currentConc.toFixed(2)}% →{" "}
                    <strong>{pendingBalance.proposedConc.toFixed(2)}%</strong>
                  </>
                )}
              </p>
              <p className="mt-1 text-[11px] text-[#8aa094]">
                ≈{" "}
                {(
                  (numericBatchSizeGrams * pendingBalance.proposedConc) /
                  100
                ).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                g at current batch size
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingBalance(null)}
                className="rounded-lg border border-[#d7e4dc] bg-white px-3 py-1.5 text-xs font-semibold text-[#52645d]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBalance}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Apply balance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove composition ingredient confirmation */}
      {pendingRemoveIdx !== null && formulation.components[pendingRemoveIdx] && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">Remove from composition?</h3>
                <p className="text-xs leading-relaxed text-slate-500">
                  Remove{" "}
                  <span className="font-semibold text-slate-800">
                    {formulation.components[pendingRemoveIdx].ingredientName || "this ingredient"}
                  </span>{" "}
                  from the formulation matrix?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingRemoveIdx(null)}
                className="cursor-pointer rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRemoveComponent}
                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 8. AI FORMULATION REPLACE CONFIRMATION MODAL                          */}
      {/* ===================================================================== */}
      {isConfirmingReplace && !readOnly && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Replace Entire Formulation Matrix?
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Your composition matrix currently contains {formulation.components.length} ingredients. Replacing with the AI selection will clear existing ingredients and load only the {selectedIngredientIds.size} chosen formulation ingredients.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmingReplace(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeReplaceMatrix}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                Yes, Replace Matrix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
