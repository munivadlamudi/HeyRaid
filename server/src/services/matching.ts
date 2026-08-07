import { prisma } from "../lib/prisma.js";
import { haversineKm, type LatLng } from "../lib/geo.js";

const SEARCH_RADIUS_KM = 15;

export async function findNearestAvailableDriver(pickup: LatLng, excludeDriverIds: string[] = []) {
  const candidates = await prisma.driverProfile.findMany({
    where: {
      status: "AVAILABLE",
      id: excludeDriverIds.length ? { notIn: excludeDriverIds } : undefined,
    },
  });

  let nearest: (typeof candidates)[number] | null = null;
  let nearestDist = Infinity;

  for (const driver of candidates) {
    const dist = haversineKm(pickup, { lat: driver.currentLat, lng: driver.currentLng });
    if (dist <= SEARCH_RADIUS_KM && dist < nearestDist) {
      nearest = driver;
      nearestDist = dist;
    }
  }

  return nearest ? { driver: nearest, distanceKm: nearestDist } : null;
}
