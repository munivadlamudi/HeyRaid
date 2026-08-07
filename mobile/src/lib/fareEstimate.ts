// Mirrors server/src/lib/geo.ts so the app can show an instant fare preview
// before a ride is requested. The server always computes the authoritative
// fare independently — this is a client-side preview only.

export interface LatLng {
  lat: number;
  lng: number;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateFare(pickup: LatLng, dropoff: LatLng): { distanceKm: number; fare: number } {
  const distanceKm = haversineKm(pickup, dropoff);
  const durationMin = (distanceKm / 30) * 60;
  const fare = Math.max(5, Math.round((2.5 + distanceKm * 1.25 + durationMin * 0.25) * 100) / 100);
  return { distanceKm, fare };
}
