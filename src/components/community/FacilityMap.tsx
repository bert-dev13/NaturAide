"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface FacilityMarkerData {
  id: string;
  name: string;
  type: string;
  distanceText: string | null;
  latitude: number;
  longitude: number;
  address: string;
  phone?: string | null;
  openingHours?: string | null;
}

interface FacilityMapProps {
  userLocation: { lat: number; lng: number } | null;
  facilities: FacilityMarkerData[];
  selectedFacilityId: string | null;
  onSelectFacility: (facility: FacilityMarkerData) => void;
  onGetDirections: (facility: FacilityMarkerData) => void;
  centerCoordinates: { lat: number; lng: number };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function FacilityMap({
  userLocation,
  facilities,
  selectedFacilityId,
  onSelectFacility,
  onGetDirections,
  centerCoordinates,
}: FacilityMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [id: string]: L.Marker }>({});
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectFacility);
  const onDirectionsRef = useRef(onGetDirections);
  const initialCenterRef = useRef(centerCoordinates);

  useEffect(() => {
    onSelectRef.current = onSelectFacility;
    onDirectionsRef.current = onGetDirections;
  }, [onSelectFacility, onGetDirections]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialLat = initialCenterRef.current.lat || 14.5995;
    const initialLng = initialCenterRef.current.lng || 120.9842;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update center when centerCoordinates changes
  useEffect(() => {
    if (!mapInstanceRef.current || !centerCoordinates) return;
    mapInstanceRef.current.setView([centerCoordinates.lat, centerCoordinates.lng], 14, {
      animate: true,
    });
  }, [centerCoordinates]);

  // Update User GPS Location Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (userLocation) {
      const userIcon = L.divIcon({
        className: "natureaide-user-marker",
        html: `
          <div style="position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;">
            <div style="position: absolute; width: 32px; height: 32px; border-radius: 50%; background-color: rgba(37, 99, 235, 0.24); animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
            <div style="width: 18px; height: 18px; border-radius: 50%; background-color: #2563eb; border: 3px solid #ffffff; box-shadow: 0 3px 8px rgba(37, 99, 235, 0.45);"></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([userLocation.lat, userLocation.lng], {
        icon: userIcon,
        zIndexOffset: 1000,
      }).addTo(map);

      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; padding: 2px 4px;">
          <strong style="color: #1d4ed8; display: block;">Your Current Location</strong>
          <span style="color: #64748b; font-size: 10px;">Detected via browser GPS</span>
        </div>
      `);

      userMarkerRef.current = marker;
    }
  }, [userLocation]);

  // Update Facility Markers & Interactive Popups
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    facilities.forEach((facility) => {
      const isSelected = selectedFacilityId === facility.id;
      const isHospital =
        facility.type === "Hospital" || facility.type === "Medical Center";
      const isHealthCenter = facility.type === "Rural Health Unit / Health Center";

      const bgColor = isHospital ? "#0f766e" : isHealthCenter ? "#047857" : "#0284c7";
      const glyph = isHospital ? "H" : isHealthCenter ? "+" : "C";
      const scale = isSelected ? "1.18" : "1";
      const border = isSelected ? "2.5px solid #f59e0b" : "2px solid #ffffff";
      const shadow = isSelected
        ? "0 0 0 4px rgba(245, 158, 11, 0.35), 0 8px 14px rgba(0,0,0,0.25)"
        : "0 3px 8px rgba(15, 44, 32, 0.28)";

      const safeName = escapeHtml(facility.name);
      const safeType = escapeHtml(facility.type);
      const safeDistance = facility.distanceText ? escapeHtml(facility.distanceText) : null;
      const safeAddress = escapeHtml(facility.address);

      const markerIcon = L.divIcon({
        className: `facility-pin-${facility.id}`,
        html: `
          <div style="transform: scale(${scale}); transform-origin: bottom center; transition: transform 0.2s ease; cursor: pointer;">
            <div style="background-color: ${bgColor}; border: ${border}; box-shadow: ${shadow}; border-radius: 9999px; padding: 3px 8px 3px 4px; display: inline-flex; align-items: center; gap: 5px; color: white;">
              <span style="width: 18px; height: 18px; border-radius: 9999px; background: rgba(255,255,255,0.22); display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 900;">${glyph}</span>
              <span style="font-size: 10px; font-weight: 800; white-space: nowrap; max-width: 100px; overflow: hidden; text-overflow: ellipsis;">${safeName}</span>
            </div>
            <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid ${isSelected ? "#f59e0b" : bgColor}; margin: -1px auto 0 auto;"></div>
          </div>
        `,
        iconSize: [130, 34],
        iconAnchor: [65, 34],
      });

      const marker = L.marker([facility.latitude, facility.longitude], {
        icon: markerIcon,
        zIndexOffset: isSelected ? 500 : 100,
      }).addTo(map);

      marker.on("click", () => {
        onSelectRef.current(facility);
      });

      const popupBtnId = `facility-popup-dir-${facility.id}`;
      marker.bindPopup(
        `
          <div style="font-family: inherit; font-size: 12px; min-width: 185px; max-width: 230px; padding: 2px;">
            <span style="display: inline-block; background-color: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 1px 7px; border-radius: 9999px; font-size: 9.5px; font-weight: 700; margin-bottom: 5px;">${safeType}</span>
            <strong style="display: block; font-size: 12.5px; color: #0f2c20; line-height: 1.3;">${safeName}</strong>
            ${safeDistance ? `<p style="margin: 4px 0 0 0; color: #047857; font-weight: 800; font-size: 11px;">${safeDistance}</p>` : ""}
            <p style="margin: 3px 0 8px 0; color: #52796f; font-size: 10.5px; line-height: 1.35;">${safeAddress}</p>
            <button
              id="${popupBtnId}"
              type="button"
              style="width: 100%; padding: 6px 10px; border-radius: 9999px; background: #0f3828; color: #ffffff; border: none; font-size: 11px; font-weight: 700; cursor: pointer;"
            >
              Get Directions (GPS)
            </button>
          </div>
        `,
        { closeButton: true }
      );

      marker.on("popupopen", () => {
        const btn = document.getElementById(popupBtnId);
        if (btn) {
          btn.onclick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            onDirectionsRef.current(facility);
          };
        }
      });

      markersRef.current[facility.id] = marker;
    });

    // Fit map smoothly around user GPS position and nearest facilities when none is specifically selected
    if (userLocation && facilities.length > 0 && !selectedFacilityId) {
      const points: L.LatLngExpression[] = [
        [userLocation.lat, userLocation.lng],
        ...facilities.slice(0, 6).map((f): L.LatLngExpression => [f.latitude, f.longitude]),
      ];
      const bounds = L.latLngBounds(points);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
      }
    }
  }, [facilities, selectedFacilityId, userLocation]);

  // Center & open popup when selectedFacilityId changes (e.g., View on Map)
  useEffect(() => {
    if (!selectedFacilityId || !mapInstanceRef.current) return;
    const marker = markersRef.current[selectedFacilityId];
    if (marker) {
      const latLng = marker.getLatLng();
      mapInstanceRef.current.panTo(latLng, { animate: true, duration: 0.55 });
      marker.openPopup();
    }
  }, [selectedFacilityId]);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-[#dce6df]">
      <div ref={mapContainerRef} className="w-full h-full" />
    </div>
  );
}
