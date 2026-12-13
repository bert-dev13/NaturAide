export type TravelMode = "driving" | "walking" | "transit" | "bicycling";

export interface DirectionsTarget {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface GpsPositionResult {
  ok: true;
  latitude: number;
  longitude: number;
}

export interface GpsPositionError {
  ok: false;
  reason: "denied" | "timeout" | "unavailable";
  message: string;
}

/**
 * Builds a Google Maps Directions URL.
 * When originLat & originLng are provided (from actual browser GPS), includes explicit origin.
 * Never substitutes a hardcoded or IP-based origin.
 */
export function buildGoogleMapsDirectionsUrl(params: {
  destinationLat: number;
  destinationLng: number;
  originLat?: number;
  originLng?: number;
  travelMode?: TravelMode;
}): string {
  const {
    destinationLat,
    destinationLng,
    originLat,
    originLng,
    travelMode = "driving",
  } = params;

  const query = new URLSearchParams({ api: "1" });
  if (
    typeof originLat === "number" &&
    Number.isFinite(originLat) &&
    typeof originLng === "number" &&
    Number.isFinite(originLng)
  ) {
    query.set("origin", `${originLat},${originLng}`);
  }
  query.set("destination", `${destinationLat},${destinationLng}`);
  query.set("travelmode", travelMode);

  return `https://www.google.com/maps/dir/?${query.toString()}`;
}

/**
 * Acquires the user's actual current GPS coordinates via the Browser Geolocation API.
 */
export function getCurrentGpsCoordinates(
  timeoutMs = 10000
): Promise<GpsPositionResult | GpsPositionError> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      resolve({
        ok: false,
        reason: "unavailable",
        message:
          "GPS location is not supported on this device or browser. You can still open destination-only directions in Google Maps.",
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          resolve({
            ok: false,
            reason: "denied",
            message:
              "Location access was denied. Current GPS location is needed for precise door-to-door directions.",
          });
        } else if (error.code === error.TIMEOUT) {
          resolve({
            ok: false,
            reason: "timeout",
            message:
              "Location detection timed out. Please retry GPS access or open destination-only directions in Google Maps.",
          });
        } else {
          resolve({
            ok: false,
            reason: "unavailable",
            message:
              "Your current GPS location is temporarily unavailable. Please retry or open destination-only directions in Google Maps.",
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15000,
      }
    );
  });
}

