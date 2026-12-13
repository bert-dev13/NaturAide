"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  HealthSafetyHeader,
  HealthSafetyCard,
  HealthSafetyFooter,
} from "@/components/community/HealthSafetyLayout";
import {
  buildGoogleMapsDirectionsUrl,
  getCurrentGpsCoordinates,
  type DirectionsTarget,
} from "@/lib/facility-directions";
import {
  MapPin,
  Building2,
  Navigation,
  PhoneCall,
  Search,
  RefreshCw,
  AlertTriangle,
  Compass,
  Clock,
  ArrowLeft,
  Map as MapIcon,
  Stethoscope,
  HeartPulse,
  Loader2,
  ExternalLink,
  X,
  LocateFixed,
} from "lucide-react";
import type { FacilityMarkerData } from "@/components/community/FacilityMap";

// Dynamic import of Leaflet map for 100% SSR compatibility
const FacilityMap = dynamic(() => import("@/components/community/FacilityMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full rounded-2xl bg-[#f2f6f3] border border-[#dce6df] flex flex-col items-center justify-center space-y-2 animate-pulse">
      <Compass className="w-7 h-7 text-emerald-700 animate-spin" />
      <span className="text-xs font-bold text-[#52796f]">Loading interactive map...</span>
    </div>
  ),
});

type PermissionState = "idle" | "requesting" | "granted" | "denied" | "timeout" | "unavailable";
type FacilityFilterId = "ALL" | "HOSPITAL" | "HEALTH_CENTER" | "CLINIC";

const VERIFIED_HOTLINES = [
  {
    name: "National Emergency Hotline",
    number: "911",
    available: "24/7 Nationwide",
  },
  {
    name: "DOH Health Information",
    number: "(02) 8651-7800",
    available: "Office Hours",
  },
  {
    name: "UP-PGH Poison Center",
    number: "(02) 8524-1078",
    available: "24/7 Emergency",
  },
  {
    name: "Philippine Red Cross",
    number: "143",
    available: "24/7 Nationwide",
  },
];

function isHospitalType(type: string): boolean {
  return type === "Hospital" || type === "Medical Center";
}

function isHealthCenterType(type: string): boolean {
  return type === "Rural Health Unit / Health Center";
}

function isClinicType(type: string): boolean {
  return type === "Clinic";
}

export default function FacilitiesMapPage() {
  const [permissionState, setPermissionState] = useState<PermissionState>("idle");
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [centerCoordinates, setCenterCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 14.5995,
    lng: 120.9842,
  });
  const [facilities, setFacilities] = useState<FacilityMarkerData[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [isLoadingFacilities, setIsLoadingFacilities] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usingDefaultDirectory, setUsingDefaultDirectory] = useState<boolean>(false);
  const [areaDisplayName, setAreaDisplayName] = useState<string | null>(null);
  const [manualQuery, setManualQuery] = useState<string>("");
  const [activeSearchQuery, setActiveSearchQuery] = useState<string | null>(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<FacilityFilterId>("ALL");
  const [hasQueried, setHasQueried] = useState<boolean>(false);

  // Shared GPS Directions state
  const [loadingDirectionsId, setLoadingDirectionsId] = useState<string | null>(null);
  const [directionsFeedback, setDirectionsFeedback] = useState<{
    facility: DirectionsTarget;
    message: string;
    fallbackUrl: string;
  } | null>(null);

  const cardListRef = useRef<HTMLDivElement>(null);
  const mapWrapperRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Fetch real facilities from the backend API (works with or without GPS)
  const fetchNearbyFacilities = useCallback(
    async (lat?: number, lng?: number, queryText?: string) => {
      setIsLoadingFacilities(true);
      setLoadError(null);
      setHasQueried(true);

      try {
        const params = new URLSearchParams();
        if (lat !== undefined && lng !== undefined) {
          params.append("lat", String(lat));
          params.append("lng", String(lng));
        }
        if (queryText && queryText.trim()) {
          params.append("q", queryText.trim());
        }

        const queryStr = params.toString();
        const res = await fetch(
          queryStr ? `/api/community/facilities?${queryStr}` : "/api/community/facilities"
        );
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(
            data.error || "We couldn't load healthcare facilities. Please try again."
          );
        }

        setFacilities(data.facilities || []);
        setSelectedFacilityId(null);
        setUsingDefaultDirectory(Boolean(data.usingDefaultDirectory));
        if (data.center) {
          setCenterCoordinates({
            lat: data.center.latitude,
            lng: data.center.longitude,
          });
          setAreaDisplayName(data.center.areaName || (queryText ? queryText.trim() : null));
        }
      } catch (err) {
        console.error("Facility fetch error:", err);
        setLoadError(
          err instanceof Error
            ? err.message
            : "We couldn't load healthcare facilities. Please try again."
        );
      } finally {
        setIsLoadingFacilities(false);
      }
    },
    []
  );

  // Load healthcare facilities on initial page load independently of GPS permission
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void fetchNearbyFacilities();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [fetchNearbyFacilities]);

  // Manually initiated GPS location detection (never runs automatically on page load)
  const requestDeviceLocation = useCallback(async () => {
    setPermissionState("requesting");
    setActiveSearchQuery(null);
    setDirectionsFeedback(null);

    const gps = await getCurrentGpsCoordinates(10000);
    if (gps.ok) {
      setUserLocation({ lat: gps.latitude, lng: gps.longitude });
      setCenterCoordinates({ lat: gps.latitude, lng: gps.longitude });
      setPermissionState("granted");
      fetchNearbyFacilities(gps.latitude, gps.longitude);
      return;
    }

    if (gps.reason === "denied") {
      setPermissionState("denied");
    } else if (gps.reason === "timeout") {
      setPermissionState("timeout");
    } else {
      setPermissionState("unavailable");
    }
  }, [fetchNearbyFacilities]);

  // Handle manual area search
  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualQuery.trim();
    if (!trimmed) return;
    setActiveSearchQuery(trimmed);
    fetchNearbyFacilities(undefined, undefined, trimmed);
  };

  // Refresh using the active search mode (GPS, manual query, or default directory)
  const handleRefresh = () => {
    if (activeSearchQuery) {
      fetchNearbyFacilities(undefined, undefined, activeSearchQuery);
    } else if (userLocation) {
      fetchNearbyFacilities(userLocation.lat, userLocation.lng);
    } else {
      fetchNearbyFacilities();
    }
  };

  // Shared GPS-based Google Maps Directions handler (used by both facility cards and map popups)
  const handleGetDirections = useCallback(
    async (facility: DirectionsTarget) => {
      if (loadingDirectionsId) return;

      setDirectionsFeedback(null);

      // Use latest detected device GPS coordinates immediately if already acquired
      if (userLocation) {
        const directionsUrl = buildGoogleMapsDirectionsUrl({
          originLat: userLocation.lat,
          originLng: userLocation.lng,
          destinationLat: facility.latitude,
          destinationLng: facility.longitude,
          travelMode: "driving",
        });
        window.open(directionsUrl, "_blank", "noopener,noreferrer");
        return;
      }

      setLoadingDirectionsId(facility.id);

      // Open a blank tab synchronously within the click gesture to avoid popup blockers
      const pendingTab = window.open("", "_blank");
      if (pendingTab) {
        pendingTab.opener = null;
      }

      const gps = await getCurrentGpsCoordinates(10000);

      setLoadingDirectionsId(null);

      if (gps.ok) {
        setUserLocation({ lat: gps.latitude, lng: gps.longitude });
        setPermissionState("granted");

        const directionsUrl = buildGoogleMapsDirectionsUrl({
          originLat: gps.latitude,
          originLng: gps.longitude,
          destinationLat: facility.latitude,
          destinationLng: facility.longitude,
          travelMode: "driving",
        });

        if (pendingTab && !pendingTab.closed) {
          pendingTab.location.href = directionsUrl;
        } else {
          window.open(directionsUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }

      // Close unused blank tab when GPS was denied/unavailable
      if (pendingTab && !pendingTab.closed) {
        pendingTab.close();
      }

      if (gps.reason === "denied") {
        setPermissionState("denied");
      } else if (gps.reason === "timeout") {
        setPermissionState("timeout");
      } else {
        setPermissionState("unavailable");
      }

      const fallbackUrl = buildGoogleMapsDirectionsUrl({
        destinationLat: facility.latitude,
        destinationLng: facility.longitude,
        travelMode: "driving",
      });

      setDirectionsFeedback({
        facility,
        message: gps.message,
        fallbackUrl,
      });
    },
    [loadingDirectionsId, userLocation]
  );

  // Select facility from map marker or card
  const handleSelectFacility = useCallback((facility: FacilityMarkerData) => {
    setSelectedFacilityId(facility.id);
    const cardEl = document.getElementById(`facility-card-${facility.id}`);
    if (cardEl && cardListRef.current) {
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, []);

  // View on Map from facility card: select marker and scroll map into view
  const handleViewOnMap = useCallback((facility: FacilityMarkerData) => {
    setSelectedFacilityId(facility.id);
    if (mapWrapperRef.current) {
      mapWrapperRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  // Dynamic category counts from deduplicated dataset
  const categoryCounts = useMemo(() => {
    let hospitals = 0;
    let healthCenters = 0;
    let clinics = 0;
    for (const f of facilities) {
      if (isHospitalType(f.type)) hospitals += 1;
      else if (isHealthCenterType(f.type)) healthCenters += 1;
      else if (isClinicType(f.type)) clinics += 1;
    }
    return {
      all: facilities.length,
      hospitals,
      healthCenters,
      clinics,
    };
  }, [facilities]);

  // Filter facilities by category
  const filteredFacilities = useMemo(() => {
    return facilities.filter((f) => {
      if (selectedTypeFilter === "ALL") return true;
      if (selectedTypeFilter === "HOSPITAL") return isHospitalType(f.type);
      if (selectedTypeFilter === "HEALTH_CENTER") return isHealthCenterType(f.type);
      if (selectedTypeFilter === "CLINIC") return isClinicType(f.type);
      return true;
    });
  }, [facilities, selectedTypeFilter]);

  const filterTabs: Array<{ id: FacilityFilterId; label: string; count: number; activeClass: string }> = [
    { id: "ALL", label: "All Nearby", count: categoryCounts.all, activeClass: "bg-[#0f3828] text-white border-[#0f3828]" },
    { id: "HOSPITAL", label: "Hospitals", count: categoryCounts.hospitals, activeClass: "bg-teal-700 text-white border-teal-700" },
    { id: "HEALTH_CENTER", label: "Health Centers", count: categoryCounts.healthCenters, activeClass: "bg-emerald-700 text-white border-emerald-700" },
    { id: "CLINIC", label: "Clinics", count: categoryCounts.clinics, activeClass: "bg-sky-700 text-white border-sky-700" },
  ];

  const isLocationError =
    permissionState === "denied" ||
    permissionState === "timeout" ||
    permissionState === "unavailable";

  return (
    <div className="flex flex-col min-h-dvh">
      {/* Shared Standalone Health Safety Header */}
      <HealthSafetyHeader
        subtitle="Healthcare Facilities"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] sm:text-xs font-bold shadow-sm shadow-emerald-600/20">
            <MapPin className="w-3 h-3 text-emerald-100 shrink-0" />
            <span>Care Locator</span>
          </span>
        }
      />

      <div className="flex-1 px-3.5 sm:px-6 py-3.5 sm:py-5 pb-6 flex flex-col justify-between gap-4">
        <HealthSafetyCard tone="botanical" className="divide-y divide-[#eaf0ec]">
          {/* 1. COMPACT HEADER BAND */}
          <div className="relative px-4 py-4 sm:px-6 bg-gradient-to-r from-[#0e3424] via-[#134a34] to-[#0f5c4a] text-white overflow-hidden">
            <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-emerald-400/20 blur-2xl" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h1 className="font-heading font-extrabold text-[clamp(1.1rem,3vw,1.35rem)] text-white tracking-tight leading-snug">
                  Nearby Healthcare Facilities
                </h1>
                <p className="text-[11.5px] sm:text-xs text-emerald-100/90 leading-snug mt-0.5">
                  Find hospitals, health centers, and clinics near your current location.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-[10.5px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-white">
                  {isLoadingFacilities
                    ? "Loading..."
                    : loadError
                    ? "Unavailable"
                    : `${filteredFacilities.length} ${
                        filteredFacilities.length === 1 ? "result" : "results"
                      }`}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-100">
                  {usingDefaultDirectory ? "Directory View" : "Nearest First"}
                </span>
              </div>
            </div>
          </div>

          {/* 2. SEARCH CONTROLS, MANUAL DEVICE LOCATION BUTTON & CATEGORY FILTERS */}
          <div className="px-4 py-4 sm:px-6 space-y-3 bg-white">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <form onSubmit={handleManualSearch} className="flex items-center gap-2 flex-1 min-w-0">
                <div className="relative flex-1 flex items-center min-w-0">
                  <Search className="w-4 h-4 text-emerald-700 absolute left-3 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={manualQuery}
                    onChange={(e) => setManualQuery(e.target.value)}
                    placeholder="Search City, Municipality, or Barangay..."
                    aria-label="Search City, Municipality, or Barangay"
                    className="w-full min-h-10 pl-9 pr-3 py-2 rounded-xl bg-[#fafcf9] focus:bg-white border border-[#d6e3da] text-sm text-[#0f2c20] placeholder-[#78997f] focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoadingFacilities}
                  className="min-h-10 px-4 py-2 rounded-xl bg-[#0f3828] hover:bg-[#17523a] text-white text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {isLoadingFacilities ? "Searching..." : "Search Area"}
                </button>
              </form>

              {/* Prominent Compact Manual Device Location Button */}
              <button
                type="button"
                onClick={requestDeviceLocation}
                disabled={permissionState === "requesting"}
                className={`min-h-10 w-full sm:w-auto px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  permissionState === "granted" && userLocation
                    ? "bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100"
                    : isLocationError
                    ? "bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100"
                    : "bg-[#f2f9f5] border-emerald-300 text-[#0f3828] hover:bg-emerald-100/80 shadow-2xs"
                }`}
              >
                {permissionState === "requesting" ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700 shrink-0" />
                    <span>Locating your device...</span>
                  </>
                ) : permissionState === "granted" && userLocation ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse shrink-0" />
                    <span>Current Location Detected</span>
                  </>
                ) : isLocationError ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>Unable to detect your location — Try Again</span>
                  </>
                ) : (
                  <>
                    <LocateFixed className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Locate My Current Location</span>
                  </>
                )}
              </button>
            </div>

            {/* Geolocation Error Guidance */}
            {permissionState === "denied" && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-extrabold">Location permission was denied.</p>
                  <p className="text-amber-900">
                    To enable GPS, open your browser&apos;s site settings (click the lock or tune icon in the address bar), set <strong>Location</strong> to <strong>Allow</strong>, then click <strong>Try Again</strong>. You can also search your city, municipality, or barangay above.
                  </p>
                </div>
              </div>
            )}

            {permissionState === "timeout" && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-950"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Location detection timed out. Please ensure device GPS is enabled and click <strong>Try Again</strong>, or search an area manually.
                </p>
              </div>
            )}

            {permissionState === "unavailable" && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2 text-xs text-slate-800"
              >
                <AlertTriangle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Device GPS is unavailable or unsupported by this browser. Search your city, municipality, or barangay manually above.
                </p>
              </div>
            )}

            {/* Accurate Location / Search Area Indicator + Refresh */}
            {((permissionState === "granted" && userLocation) || activeSearchQuery || areaDisplayName) && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      permissionState === "granted" && userLocation
                        ? "bg-emerald-600 animate-pulse"
                        : "bg-emerald-500"
                    }`}
                  />
                  <span className="font-bold">
                    {permissionState === "granted" && userLocation && !activeSearchQuery
                      ? "Current Location Detected"
                      : activeSearchQuery
                      ? `Area: ${activeSearchQuery}`
                      : `Showing: ${areaDisplayName}`}
                  </span>
                  {areaDisplayName && permissionState === "granted" && userLocation && !activeSearchQuery && (
                    <span className="text-emerald-700 text-[11px] truncate max-w-[160px] sm:max-w-xs">
                      ({areaDisplayName})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isLoadingFacilities}
                  className="text-emerald-800 hover:text-emerald-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingFacilities ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
              </div>
            )}

            {/* GPS Directions Permission / Fallback Feedback */}
            {directionsFeedback && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-amber-950">
                        GPS Location Needed for {directionsFeedback.facility.name}
                      </p>
                      <p className="text-amber-900 leading-snug">{directionsFeedback.message}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDirectionsFeedback(null)}
                    aria-label="Dismiss directions notice"
                    className="p-1 rounded-lg hover:bg-amber-100 text-amber-800 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGetDirections(directionsFeedback.facility)}
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry Location Access</span>
                  </button>
                  <a
                    href={directionsFeedback.fallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-9 px-3.5 py-1.5 rounded-full bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-950 font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <span>Open Destination Only in Google Maps</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>
            )}

            {/* Category Filter Chips with Dynamic Counts */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-xs">
              {filterTabs.map((tab) => {
                const isActive = selectedTypeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedTypeFilter(tab.id)}
                    className={`min-h-9 px-3.5 py-1.5 rounded-full font-bold border whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      isActive
                        ? `${tab.activeClass} shadow-2xs`
                        : "bg-[#fafcf9] text-[#456356] border-[#d6e3da] hover:border-emerald-400 hover:bg-white"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. SINGLE-COLUMN MAP + FACILITY LIST */}
          <div className="p-4 sm:p-6 bg-white space-y-5">
            {/* Full-Width Interactive Leaflet / OpenStreetMap */}
            <div
              ref={mapWrapperRef}
              className="h-64 sm:h-80 w-full relative z-0"
            >
              <FacilityMap
                userLocation={userLocation}
                facilities={filteredFacilities}
                selectedFacilityId={selectedFacilityId}
                onSelectFacility={handleSelectFacility}
                onGetDirections={handleGetDirections}
                centerCoordinates={centerCoordinates}
              />
            </div>

            {/* Facility Directory List (Full-Width Single Column) */}
            <div className="space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading font-extrabold text-sm text-[#0f3828] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Healthcare Facilities</span>
                </h2>
                {!isLoadingFacilities && !loadError && (
                  <span className="text-[11px] font-bold text-[#52796f]">
                    {filteredFacilities.length} healthcare{" "}
                    {filteredFacilities.length === 1 ? "facility" : "facilities"} found
                  </span>
                )}
              </div>

              {isLoadingFacilities ? (
                <div className="p-8 rounded-2xl bg-[#fafcf9] border border-[#e3ece5] text-center space-y-2">
                  <Compass className="w-6 h-6 text-emerald-700 animate-spin mx-auto" />
                  <p className="text-xs text-[#52796f] font-semibold">
                    Finding healthcare facilities...
                  </p>
                </div>
              ) : loadError && filteredFacilities.length === 0 ? (
                <div
                  role="alert"
                  className="p-6 rounded-2xl bg-rose-50/70 border border-rose-200 text-center space-y-2.5"
                >
                  <AlertTriangle className="w-7 h-7 text-rose-600 mx-auto" />
                  <h3 className="font-heading font-bold text-sm text-rose-950">
                    {loadError}
                  </h3>
                  <div>
                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="min-h-10 px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                </div>
              ) : filteredFacilities.length > 0 ? (
                <div
                  ref={cardListRef}
                  className="space-y-2.5 max-h-[460px] overflow-y-auto pr-0.5"
                >
                  {filteredFacilities.map((facility) => {
                    const isSelected = selectedFacilityId === facility.id;
                    const isHospital = isHospitalType(facility.type);
                    const isHealthCenter = isHealthCenterType(facility.type);
                    const isAcquiringGps = loadingDirectionsId === facility.id;
                    const CategoryIcon = isHospital
                      ? Building2
                      : isHealthCenter
                      ? HeartPulse
                      : Stethoscope;

                    return (
                      <article
                        key={facility.id}
                        id={`facility-card-${facility.id}`}
                        onClick={() => handleSelectFacility(facility)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                          isSelected
                            ? "border-amber-400 ring-2 ring-amber-200/80 bg-amber-50/25 shadow-xs"
                            : "border-[#e1ece5] bg-white hover:border-emerald-300 shadow-2xs"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                              isHospital
                                ? "bg-teal-50 text-teal-900 border-teal-200"
                                : isHealthCenter
                                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                                : "bg-sky-50 text-sky-900 border-sky-200"
                            }`}
                          >
                            <CategoryIcon className="w-3 h-3 shrink-0" />
                            <span>{facility.type}</span>
                          </span>

                          {facility.distanceText ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f2f8f4] text-emerald-800 border border-[#d6e6dc] text-[11px] font-extrabold shrink-0">
                              <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{facility.distanceText}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200 text-[10.5px] font-medium shrink-0">
                              <LocateFixed className="w-3 h-3 shrink-0" />
                              <span>Locate device for distance</span>
                            </span>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-heading font-extrabold text-sm text-[#0f2c20] leading-snug break-words">
                            {facility.name}
                          </h3>
                          <p className="text-xs text-[#4f695e] leading-relaxed break-words">
                            {facility.address}
                          </p>
                          {facility.openingHours && (
                            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 pt-0.5">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{facility.openingHours}</span>
                            </p>
                          )}
                        </div>

                        {/* Actions: View on Map + GPS Get Directions (+ Call if available) */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2.5 border-t border-[#eef3ef]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleViewOnMap(facility);
                            }}
                            className="min-h-10 flex-1 px-3.5 py-2 rounded-full bg-[#f6faf7] hover:bg-emerald-50 border border-[#d6e3da] text-[#0f3828] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <MapIcon className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>View on Map</span>
                          </button>

                          <button
                            type="button"
                            disabled={Boolean(loadingDirectionsId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleGetDirections(facility);
                            }}
                            className="min-h-10 flex-1 px-3.5 py-2 rounded-full bg-[#0f3828] hover:bg-[#17523a] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-65"
                          >
                            {isAcquiringGps ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-200 shrink-0" />
                                <span>Getting GPS...</span>
                              </>
                            ) : (
                              <>
                                <Navigation className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                <span>Get Directions</span>
                              </>
                            )}
                          </button>

                          {facility.phone && (
                            <a
                              href={`tel:${facility.phone.replace(/[^0-9+]/g, "")}`}
                              onClick={(e) => e.stopPropagation()}
                              className="min-h-10 px-3.5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                            >
                              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                              <span>Call</span>
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : hasQueried ? (
                <div className="p-6 rounded-2xl bg-[#fafcf9] border border-[#e3ece5] text-center space-y-1.5">
                  <Building2 className="w-7 h-7 text-slate-400 mx-auto" />
                  <h3 className="font-heading font-bold text-sm text-[#0f2c20]">
                    No healthcare facilities found in this search area
                  </h3>
                  <p className="text-xs text-[#52796f] max-w-sm mx-auto leading-relaxed">
                    Try another municipality or search area, switch to &ldquo;All Nearby&rdquo;, or refer to the emergency hotlines below.
                  </p>
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-[#fafcf9] border border-[#e3ece5] text-center space-y-1.5">
                  <LocateFixed className="w-7 h-7 text-emerald-700 mx-auto" />
                  <h3 className="font-heading font-bold text-sm text-[#0f2c20]">
                    Locate your device or search an area
                  </h3>
                  <p className="text-xs text-[#52796f] max-w-xs mx-auto leading-relaxed">
                    Click &ldquo;Locate My Current Location&rdquo; above or enter your city, municipality, or barangay to display nearby facilities.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4. VERIFIED PHILIPPINE EMERGENCY HOTLINES */}
          <section className="px-4 py-4 sm:px-6 space-y-3 bg-[#fafcf9]">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0f3828] uppercase tracking-wider">
              <PhoneCall className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Verified Philippine Emergency Hotlines</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {VERIFIED_HOTLINES.map((contact) => (
                <div
                  key={contact.name}
                  className="p-3 rounded-xl bg-white border border-[#dce6df] flex items-center justify-between gap-2 hover:border-emerald-300 transition-colors"
                >
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-[#0f2c20] leading-snug">
                      {contact.name}
                    </h3>
                    <p className="text-[10.5px] text-[#52796f]">{contact.available}</p>
                  </div>
                  <a
                    href={`tel:${contact.number.replace(/[^0-9]/g, "")}`}
                    className="min-h-9 px-3 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <PhoneCall className="w-3 h-3 text-emerald-200 shrink-0" />
                    <span>{contact.number}</span>
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* 5. BACK NAVIGATION BAR */}
          <div className="px-4 py-3.5 sm:px-6 bg-gradient-to-r from-[#f5faf7] via-[#fafcf9] to-[#f2f9f5] flex justify-center sm:justify-start">
            <Link
              href="/community/guidance"
              className="min-h-10 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border border-emerald-200 bg-white hover:bg-emerald-50 text-xs sm:text-sm font-bold text-[#0f3828] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <ArrowLeft className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Back to Professional Guidance</span>
            </Link>
          </div>
        </HealthSafetyCard>

        <HealthSafetyFooter />
      </div>
    </div>
  );
}
