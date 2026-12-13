import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

interface FacilityItem {
  id: string;
  name: string;
  type: "Hospital" | "Medical Center" | "Rural Health Unit / Health Center" | "Clinic" | "Healthcare Facility";
  distanceKm: number | null;
  distanceText: string | null;
  latitude: number;
  longitude: number;
  address: string;
  phone: string | null;
  openingHours: string | null;
  directionsUrl: string;
  osmId?: number;
}

interface PhotonFeature {
  properties?: {
    osm_id?: number;
    osm_value?: string;
    name?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    state?: string;
    phone?: string;
    "contact:phone"?: string;
    opening_hours?: string;
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface NominatimPlace {
  place_id?: number;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  type?: string;
  class?: string;
  address?: {
    road?: string;
    suburb?: string;
    village?: string;
    town?: string;
    city?: string;
    municipality?: string;
    county?: string;
    state?: string;
  };
  extratags?: {
    phone?: string;
    "contact:phone"?: string;
    opening_hours?: string;
  };
}

const DEFAULT_DIRECTORY_CENTER = {
  latitude: 14.5995,
  longitude: 120.9842,
  areaName: "Metro Manila, Philippines",
};

const EMERGENCY_CONTACTS = [
  { name: "Philippine National Emergency Hotline", number: "911", available: "24/7 Nationwide" },
  { name: "DOH Health Information Hotline", number: "(02) 8651-7800", available: "Office Hours" },
  { name: "UP-PGH National Poison Management and Control Center", number: "(02) 8524-1078", available: "24/7 Emergency" },
  { name: "Philippine Red Cross Emergency", number: "143", available: "24/7 Nationwide" },
];

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistanceText(distKm: number): string {
  return distKm < 1 ? `${Math.round(distKm * 1000)} m away` : `${distKm.toFixed(1)} km away`;
}

function normalizeTextForDedup(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function facilityCompletenessScore(item: FacilityItem): number {
  let score = 0;
  if (item.address && item.address !== "Address verified via OpenStreetMap registry") {
    score += 2 + Math.min(item.address.length / 40, 2);
  }
  if (item.phone) score += 2;
  if (item.openingHours) score += 1;
  if (item.type !== "Healthcare Facility") score += 1;
  return score;
}

/**
 * Deduplicates OpenStreetMap POI node + building polygon duplicates for the same facility
 * using normalized name, normalized address, and coordinate proximity. Distinct branches remain separate.
 */
function deduplicateFacilities(items: FacilityItem[]): FacilityItem[] {
  const unique: FacilityItem[] = [];

  for (const candidate of items) {
    const normName = normalizeTextForDedup(candidate.name);
    const normAddr = normalizeTextForDedup(candidate.address);
    const hasRealAddr =
      Boolean(normAddr) &&
      candidate.address !== "Address verified via OpenStreetMap registry";

    const dupIndex = unique.findIndex((existing) => {
      const existingName = normalizeTextForDedup(existing.name);
      const distKm = haversineDistanceKm(
        existing.latitude,
        existing.longitude,
        candidate.latitude,
        candidate.longitude
      );

      if (existingName === normName && distKm <= 0.25) {
        return true;
      }

      if (hasRealAddr && existingName === normName) {
        const existingAddr = normalizeTextForDedup(existing.address);
        if (existingAddr === normAddr && distKm <= 0.5) {
          return true;
        }
      }

      if (
        distKm <= 0.04 &&
        (existingName.includes(normName) || normName.includes(existingName))
      ) {
        return true;
      }

      return false;
    });

    if (dupIndex === -1) {
      unique.push(candidate);
    } else if (
      facilityCompletenessScore(candidate) > facilityCompletenessScore(unique[dupIndex])
    ) {
      unique[dupIndex] = candidate;
    }
  }

  return unique;
}

function determineFacilityType(
  osmVal: string | undefined,
  name: string
): "Hospital" | "Medical Center" | "Rural Health Unit / Health Center" | "Clinic" | "Healthcare Facility" {
  const lowerName = name.toLowerCase();
  const lowerVal = (osmVal || "").toLowerCase();

  if (lowerName.includes("medical center") || lowerName.includes("medical centre")) {
    return "Medical Center";
  }
  if (
    lowerVal === "hospital" ||
    lowerName.includes("hospital") ||
    lowerName.includes("ospital") ||
    lowerName.includes("sanitarium")
  ) {
    return "Hospital";
  }
  if (
    lowerName.includes("rural health") ||
    lowerName.includes("rhu") ||
    lowerName.includes("barangay health") ||
    lowerName.includes("health center") ||
    lowerName.includes("lying-in")
  ) {
    return "Rural Health Unit / Health Center";
  }
  if (lowerVal === "clinic" || lowerName.includes("clinic") || lowerName.includes("polyclinic")) {
    return "Clinic";
  }
  return "Healthcare Facility";
}

async function queryPhotonFacilities(
  centerLat: number,
  centerLng: number,
  includeDistance: boolean
): Promise<{ ok: boolean; items: FacilityItem[] }> {
  const keywords = ["hospital", "medical center", "clinic", "health center"];
  const seenOsmIds = new Set<number>();
  const rawFeatures: PhotonFeature[] = [];
  let succeededCount = 0;

  await Promise.all(
    keywords.map(async (kw) => {
      try {
        const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          kw
        )}&lat=${centerLat}&lon=${centerLng}&limit=20`;

        const pRes = await fetch(photonUrl, {
          headers: { "User-Agent": "NatureAideHealthcareFinder/1.0" },
          signal: AbortSignal.timeout(7000),
        });

        if (pRes.ok) {
          succeededCount += 1;
          const data = (await pRes.json()) as { features?: PhotonFeature[] };
          for (const feat of data.features || []) {
            const id = feat.properties?.osm_id;
            if (id && !seenOsmIds.has(id)) {
              seenOsmIds.add(id);
              rawFeatures.push(feat);
            }
          }
        }
      } catch {
        // Tracked via succeededCount
      }
    })
  );

  if (succeededCount === 0) {
    return { ok: false, items: [] };
  }

  const items: FacilityItem[] = [];
  for (const feat of rawFeatures) {
    const p = feat.properties;
    const coords = feat.geometry?.coordinates;
    if (!coords || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1]) || !p?.name) {
      continue;
    }

    const fLng = coords[0];
    const fLat = coords[1];
    const distKm = haversineDistanceKm(centerLat, centerLng, fLat, fLng);
    if (distKm > 25) continue;

    const facilityType = determineFacilityType(p.osm_value, p.name);
    const addrParts = [p.street, p.locality, p.district, p.city, p.state].filter(Boolean);
    const address =
      addrParts.length > 0 ? addrParts.join(", ") : "Address verified via OpenStreetMap registry";

    items.push({
      id: String(p.osm_id),
      osmId: p.osm_id,
      name: p.name,
      type: facilityType,
      distanceKm: includeDistance ? distKm : null,
      distanceText: includeDistance ? formatDistanceText(distKm) : null,
      latitude: fLat,
      longitude: fLng,
      address,
      phone: p.phone || p["contact:phone"] || null,
      openingHours: p.opening_hours || null,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${fLat},${fLng}&travelmode=driving`,
    });
  }

  return { ok: true, items };
}

async function queryOverpassFacilities(
  centerLat: number,
  centerLng: number,
  includeDistance: boolean
): Promise<{ ok: boolean; items: FacilityItem[] }> {
  const query = `[out:json][timeout:8];(node["amenity"~"hospital|clinic|doctors"]["name"](around:15000,${centerLat},${centerLng});way["amenity"~"hospital|clinic|doctors"]["name"](around:15000,${centerLat},${centerLng}););out center 40;`;
  const endpoints = [
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass-api.de/api/interpreter",
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "NatureAideHealthcareFinder/1.0",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) {
        console.warn("[facilities] Overpass mirror returned non-JSON response", {
          endpoint,
          status: res.status,
          contentType,
        });
        continue;
      }

      const data = (await res.json()) as { elements?: OverpassElement[] };
      const items: FacilityItem[] = [];

      for (const el of data.elements || []) {
        const tags = el.tags || {};
        const name = tags.name?.trim();
        const fLat = el.lat ?? el.center?.lat;
        const fLng = el.lon ?? el.center?.lon;
        if (!name || typeof fLat !== "number" || typeof fLng !== "number") continue;

        const distKm = haversineDistanceKm(centerLat, centerLng, fLat, fLng);
        if (distKm > 25) continue;

        const addrParts = [
          tags["addr:street"],
          tags["addr:suburb"] || tags["addr:village"],
          tags["addr:city"] || tags["addr:municipality"],
          tags["addr:province"] || tags["addr:state"],
        ].filter(Boolean);

        items.push({
          id: String(el.id),
          osmId: el.id,
          name,
          type: determineFacilityType(tags.amenity, name),
          distanceKm: includeDistance ? distKm : null,
          distanceText: includeDistance ? formatDistanceText(distKm) : null,
          latitude: fLat,
          longitude: fLng,
          address:
            addrParts.length > 0
              ? addrParts.join(", ")
              : "Address verified via OpenStreetMap registry",
          phone: tags.phone || tags["contact:phone"] || null,
          openingHours: tags.opening_hours || null,
          directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${fLat},${fLng}&travelmode=driving`,
        });
      }

      return { ok: true, items };
    } catch {
      // Try next Overpass mirror
    }
  }

  return { ok: false, items: [] };
}

/**
 * Queries OpenStreetMap Nominatim for real healthcare POIs inside a bounding box
 * around centerLat/centerLng. Used as a fast, reliable OpenStreetMap provider when
 * Photon or Overpass mirrors time out.
 */
async function queryNominatimFacilities(
  centerLat: number,
  centerLng: number,
  includeDistance: boolean
): Promise<{ ok: boolean; items: FacilityItem[] }> {
  // ~18km bounding box around center
  const latDelta = 0.16;
  const lngDelta = 0.16 / Math.max(Math.cos((centerLat * Math.PI) / 180), 0.2);
  const left = (centerLng - lngDelta).toFixed(5);
  const right = (centerLng + lngDelta).toFixed(5);
  const top = (centerLat + latDelta).toFixed(5);
  const bottom = (centerLat - latDelta).toFixed(5);
  const viewbox = `${left},${top},${right},${bottom}`;

  const queries = ["hospital", "health center", "clinic"];
  const items: FacilityItem[] = [];
  const seenIds = new Set<string>();
  let succeededCount = 0;

  for (const q of queries) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        q
      )}&countrycodes=ph&viewbox=${encodeURIComponent(viewbox)}&bounded=1&limit=15&addressdetails=1&extratags=1`;

      const res = await fetch(url, {
        headers: {
          "User-Agent": "NatureAideHealthcareFinder/1.0 (https://naturaide.app)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(7000),
      });

      if (!res.ok) {
        console.warn("[facilities] Nominatim POI query non-OK", {
          query: q,
          status: res.status,
        });
        continue;
      }

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("json")) continue;

      succeededCount += 1;
      const rows = (await res.json()) as NominatimPlace[];
      if (!Array.isArray(rows)) continue;

      for (const row of rows) {
        const fLat = row.lat ? parseFloat(row.lat) : NaN;
        const fLng = row.lon ? parseFloat(row.lon) : NaN;
        const name = (row.name || row.display_name?.split(",")[0] || "").trim();
        if (!name || !Number.isFinite(fLat) || !Number.isFinite(fLng)) continue;

        const id = String(row.osm_id || row.place_id || `${fLat},${fLng}`);
        if (seenIds.has(id)) continue;
        seenIds.add(id);

        const distKm = haversineDistanceKm(centerLat, centerLng, fLat, fLng);
        if (distKm > 25) continue;

        const addr = row.address || {};
        const addrParts = [
          addr.road,
          addr.suburb || addr.village,
          addr.city || addr.town || addr.municipality,
          addr.state || addr.county,
        ].filter(Boolean);

        const address =
          addrParts.length > 0
            ? addrParts.join(", ")
            : row.display_name || "Address verified via OpenStreetMap registry";

        const phone = row.extratags?.phone || row.extratags?.["contact:phone"] || null;
        const openingHours = row.extratags?.opening_hours || null;

        items.push({
          id,
          osmId: row.osm_id,
          name,
          type: determineFacilityType(row.type, name),
          distanceKm: includeDistance ? distKm : null,
          distanceText: includeDistance ? formatDistanceText(distKm) : null,
          latitude: fLat,
          longitude: fLng,
          address,
          phone,
          openingHours,
          directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${fLat},${fLng}&travelmode=driving`,
        });
      }
    } catch (err) {
      console.warn("[facilities] Nominatim POI query failed", {
        query: q,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  if (succeededCount === 0) {
    return { ok: false, items: [] };
  }

  return { ok: true, items };
}

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");
    const qParam = searchParams.get("q");

    const parsedLat = latParam ? parseFloat(latParam) : NaN;
    const parsedLng = lngParam ? parseFloat(lngParam) : NaN;
    const hasGpsCoordinates = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

    let centerLat: number | null = hasGpsCoordinates ? parsedLat : null;
    let centerLng: number | null = hasGpsCoordinates ? parsedLng : null;
    let areaDisplayName: string | null = null;
    let usingDefaultDirectory = false;

    // Handle manual text search (City / Municipality / Barangay)
    if (qParam && qParam.trim()) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          qParam.trim()
        )}&countrycodes=ph&limit=1&addressdetails=1`;

        const nomRes = await fetch(nomUrl, {
          headers: { "User-Agent": "NatureAideHealthcareFinder/1.0" },
          signal: AbortSignal.timeout(7500),
        });

        if (nomRes.ok) {
          const nomData = (await nomRes.json()) as Array<{
            lat?: string;
            lon?: string;
            display_name?: string;
          }>;
          if (Array.isArray(nomData) && nomData.length > 0 && nomData[0].lat && nomData[0].lon) {
            centerLat = parseFloat(nomData[0].lat);
            centerLng = parseFloat(nomData[0].lon);
            areaDisplayName = nomData[0].display_name || qParam.trim();
          } else {
            return NextResponse.json({
              success: true,
              locationDetected: false,
              usingDefaultDirectory: false,
              center: null,
              count: 0,
              facilities: [],
              emergencyContacts: EMERGENCY_CONTACTS,
              message: "No matching Philippine city, municipality, or barangay was found.",
            });
          }
        } else {
          return NextResponse.json(
            {
              success: false,
              error: "We couldn't reach the location search service. Please try again.",
              emergencyContacts: EMERGENCY_CONTACTS,
            },
            { status: 503 }
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Unknown geocoding error";
        console.warn("Manual geocoding error:", msg);
        return NextResponse.json(
          {
            success: false,
            error: "We couldn't search that location right now. Please try again.",
            emergencyContacts: EMERGENCY_CONTACTS,
          },
          { status: 503 }
        );
      }
    }

    // Decouple facility directory loading from GPS:
    // If neither GPS nor manual search was supplied, load real facilities for the default
    // Philippine directory center without fabricating user-to-facility distances.
    if (centerLat === null || centerLng === null || !Number.isFinite(centerLat) || !Number.isFinite(centerLng)) {
      centerLat = DEFAULT_DIRECTORY_CENTER.latitude;
      centerLng = DEFAULT_DIRECTORY_CENTER.longitude;
      areaDisplayName = DEFAULT_DIRECTORY_CENTER.areaName;
      usingDefaultDirectory = true;
    }

    const includeDistance = !usingDefaultDirectory;

    // Query OpenStreetMap Nominatim first (fast, reliable bounded POI search),
    // falling back to Photon and Overpass mirrors only if Nominatim fails or returns < 3 results.
    let providerSucceeded = false;
    const rawFacilities: FacilityItem[] = [];

    const nominatimResult = await queryNominatimFacilities(centerLat, centerLng, includeDistance);
    if (nominatimResult.ok) {
      providerSucceeded = true;
      rawFacilities.push(...nominatimResult.items);
    }

    if (!providerSucceeded || rawFacilities.length < 3) {
      const photonResult = await queryPhotonFacilities(centerLat, centerLng, includeDistance);
      if (photonResult.ok) {
        providerSucceeded = true;
        rawFacilities.push(...photonResult.items);
      }
    }

    if (!providerSucceeded || rawFacilities.length === 0) {
      const overpassResult = await queryOverpassFacilities(centerLat, centerLng, includeDistance);
      if (overpassResult.ok) {
        providerSucceeded = true;
        rawFacilities.push(...overpassResult.items);
      }
    }

    // Distinguish upstream provider outages from genuine 0-result searches
    if (!providerSucceeded) {
      console.error("[facilities] All OpenStreetMap providers failed", {
        centerLat,
        centerLng,
        hasGpsCoordinates,
        usingDefaultDirectory,
        query: qParam ? qParam.trim() : undefined,
      });
      return NextResponse.json(
        {
          success: false,
          error: "We couldn't load healthcare facilities. Please try again.",
          emergencyContacts: EMERGENCY_CONTACTS,
        },
        { status: 503 }
      );
    }

    // Sort nearest first when distances are available, or alphabetically in default directory mode
    rawFacilities.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return a.name.localeCompare(b.name);
    });

    const deduplicatedFacilities = deduplicateFacilities(rawFacilities);

    return NextResponse.json({
      success: true,
      locationDetected: hasGpsCoordinates,
      usingDefaultDirectory,
      center: {
        latitude: centerLat,
        longitude: centerLng,
        areaName: areaDisplayName,
      },
      count: deduplicatedFacilities.length,
      facilities: deduplicatedFacilities,
      emergencyContacts: EMERGENCY_CONTACTS,
    });
  } catch (error) {
    console.error("Facilities API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "We couldn't load healthcare facilities. Please try again.",
        emergencyContacts: EMERGENCY_CONTACTS,
      },
      { status: 500 }
    );
  }
}
