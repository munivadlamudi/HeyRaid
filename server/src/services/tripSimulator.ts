import { prisma } from "../lib/prisma.js";
import { env } from "../lib/env.js";
import { haversineKm, interpolate, type LatLng } from "../lib/geo.js";
import { broadcastDriverLocation } from "../sockets/broadcasts.js";
import { transitionRideStatus } from "./rideService.js";

const TICK_MS = 2000;
// Demo-speed movement: real distance is compressed into a short, bounded
// travel time so a reviewer isn't waiting minutes for a bot to arrive.
const MIN_LEG_MS = 8_000;
const MAX_LEG_MS = 45_000;
const IDLE_WANDER_RADIUS_KM = 6;
const ARRIVED_PAUSE_MS = 3_000;

type Phase = "toPickup" | "toDropoff";

interface TripState {
  rideId: string;
  phase: Phase;
  from: LatLng;
  to: LatLng;
  startedAt: number;
  durationMs: number;
  pickup: LatLng;
  dropoff: LatLng;
  paused?: boolean;
}

const activeTrips = new Map<string, TripState>();
let loopHandle: ReturnType<typeof setInterval> | null = null;

function legDurationMs(distanceKm: number): number {
  const estimatedMs = (distanceKm / 30) * 60 * 60 * 1000;
  return Math.min(MAX_LEG_MS, Math.max(MIN_LEG_MS, estimatedMs));
}

export async function startSimulatedTrip(rideId: string, driverProfileId: string) {
  const [ride, driver] = await Promise.all([
    prisma.ride.findUnique({ where: { id: rideId } }),
    prisma.driverProfile.findUnique({ where: { id: driverProfileId } }),
  ]);
  if (!ride || !driver) return;

  const from = { lat: driver.currentLat, lng: driver.currentLng };
  const pickup = { lat: ride.pickupLat, lng: ride.pickupLng };
  const dropoff = { lat: ride.dropoffLat, lng: ride.dropoffLng };

  activeTrips.set(driverProfileId, {
    rideId,
    phase: "toPickup",
    from,
    to: pickup,
    startedAt: Date.now(),
    durationMs: legDurationMs(haversineKm(from, pickup)),
    pickup,
    dropoff,
  });
}

// Active-trip progress lives only in the `activeTrips` map above, so a
// server restart (deploy, crash, or — as happened during development — a
// tsx watch reload) mid-trip would otherwise leave the ride's DB status
// stuck forever with no driver ever resuming it. Call this once at startup
// to pick every simulated ride already in flight back up from the driver's
// last persisted position.
export async function resumeActiveSimulatedTrips() {
  const rides = await prisma.ride.findMany({
    where: { status: { in: ["ACCEPTED", "ARRIVED", "IN_PROGRESS"] }, driver: { isSimulated: true } },
    include: { driver: true },
  });

  for (const ride of rides) {
    const driver = ride.driver;
    if (!driver) continue;

    const from = { lat: driver.currentLat, lng: driver.currentLng };
    const pickup = { lat: ride.pickupLat, lng: ride.pickupLng };
    const dropoff = { lat: ride.dropoffLat, lng: ride.dropoffLng };

    if (ride.status === "ACCEPTED") {
      activeTrips.set(driver.id, {
        rideId: ride.id,
        phase: "toPickup",
        from,
        to: pickup,
        startedAt: Date.now(),
        durationMs: legDurationMs(haversineKm(from, pickup)),
        pickup,
        dropoff,
      });
      continue;
    }

    // ARRIVED or IN_PROGRESS: exactly how much of the pickup pause or the
    // dropoff leg had already elapsed lived only in memory and is gone, so
    // the safest recovery is to resume a fresh leg to dropoff from the
    // driver's last known position rather than leave the ride stranded.
    if (ride.status === "ARRIVED") {
      try {
        await transitionRideStatus(ride.id, "IN_PROGRESS");
      } catch {
        continue;
      }
    }
    activeTrips.set(driver.id, {
      rideId: ride.id,
      phase: "toDropoff",
      from,
      to: dropoff,
      startedAt: Date.now(),
      durationMs: legDurationMs(haversineKm(from, dropoff)),
      pickup,
      dropoff,
    });
  }
}

export function startTripSimulatorLoop() {
  if (loopHandle) return;
  loopHandle = setInterval(() => {
    void tick();
  }, TICK_MS);
}

export function stopTripSimulatorLoop() {
  if (loopHandle) clearInterval(loopHandle);
  loopHandle = null;
}

async function tick() {
  await Promise.all([tickIdleDrivers(), tickActiveTrips()]);
}

async function tickIdleDrivers() {
  const idleDrivers = await prisma.driverProfile.findMany({
    where: { isSimulated: true, status: "AVAILABLE" },
  });

  for (const driver of idleDrivers) {
    if (activeTrips.has(driver.id)) continue;

    const center = { lat: env.demoCityLat, lng: env.demoCityLng };
    const distFromCenter = haversineKm(center, { lat: driver.currentLat, lng: driver.currentLng });

    // small random step; pull back toward center if drifting too far out
    const bias = distFromCenter > IDLE_WANDER_RADIUS_KM ? 0.6 : 0;
    const target = bias > 0 ? center : {
      lat: driver.currentLat + (Math.random() - 0.5) * 0.01,
      lng: driver.currentLng + (Math.random() - 0.5) * 0.01,
    };
    const next = interpolate({ lat: driver.currentLat, lng: driver.currentLng }, target, bias || 0.3);

    await prisma.driverProfile.update({
      where: { id: driver.id },
      data: { currentLat: next.lat, currentLng: next.lng },
    });
    broadcastDriverLocation(driver.id, next.lat, next.lng, null);
  }
}

async function tickActiveTrips() {
  for (const [driverProfileId, state] of activeTrips.entries()) {
    if (state.paused) continue;

    const frac = (Date.now() - state.startedAt) / state.durationMs;
    const pos = interpolate(state.from, state.to, frac);

    await prisma.driverProfile.update({
      where: { id: driverProfileId },
      data: { currentLat: pos.lat, currentLng: pos.lng },
    });
    broadcastDriverLocation(driverProfileId, pos.lat, pos.lng, state.rideId);

    if (frac >= 1) {
      await advancePhase(driverProfileId, state);
    }
  }
}

async function advancePhase(driverProfileId: string, state: TripState) {
  if (state.phase === "toPickup") {
    state.paused = true;
    try {
      await transitionRideStatus(state.rideId, "ARRIVED");
    } catch {
      activeTrips.delete(driverProfileId);
      return;
    }
    setTimeout(() => {
      void (async () => {
        try {
          await transitionRideStatus(state.rideId, "IN_PROGRESS");
        } catch {
          activeTrips.delete(driverProfileId);
          return;
        }
        activeTrips.set(driverProfileId, {
          ...state,
          phase: "toDropoff",
          from: state.pickup,
          to: state.dropoff,
          startedAt: Date.now(),
          durationMs: legDurationMs(haversineKm(state.pickup, state.dropoff)),
          paused: false,
        });
      })();
    }, ARRIVED_PAUSE_MS);
    return;
  }

  // toDropoff finished
  activeTrips.delete(driverProfileId);
  try {
    await transitionRideStatus(state.rideId, "COMPLETED");
  } catch {
    /* ride may have been cancelled mid-trip; nothing more to do */
  }
}
