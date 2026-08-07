export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  return EARTH_RADIUS_KM * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

// Simplified average city-driving speed, used for straight-line ETA/duration
// estimates since we have no real road-routing API key.
const AVG_SPEED_KMH = 30;

export function estimateDurationMin(distanceKm: number): number {
  return (distanceKm / AVG_SPEED_KMH) * 60;
}

const BASE_FARE = 2.5;
const PER_KM = 1.25;
const PER_MIN = 0.25;
const MIN_FARE = 5;

export function calculateFare(distanceKm: number, durationMin: number): number {
  const fare = BASE_FARE + distanceKm * PER_KM + durationMin * PER_MIN;
  return Math.max(MIN_FARE, Math.round(fare * 100) / 100);
}

/** Move `frac` (0..1) of the way from `from` to `to` in a straight line. */
export function interpolate(from: LatLng, to: LatLng, frac: number): LatLng {
  const clamped = Math.max(0, Math.min(1, frac));
  return {
    lat: from.lat + (to.lat - from.lat) * clamped,
    lng: from.lng + (to.lng - from.lng) * clamped,
  };
}
