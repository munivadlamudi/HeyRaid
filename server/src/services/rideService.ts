import { prisma } from "../lib/prisma.js";
import { calculateFare, estimateDurationMin, haversineKm } from "../lib/geo.js";
import { findNearestAvailableDriver } from "./matching.js";
import { broadcastRideUpdated, sendRideOffer } from "../sockets/broadcasts.js";
import { startSimulatedTrip } from "./tripSimulator.js";
import type { Ride } from "@prisma/client";

const OFFER_TIMEOUT_MS = 15_000;
const SIMULATED_ACCEPT_DELAY_MS = [1500, 3500] as const;

type RideWithDriver = Ride & { driver: { userId: string; isSimulated: boolean } | null };

async function loadRide(rideId: string): Promise<RideWithDriver | null> {
  return prisma.ride.findUnique({
    where: { id: rideId },
    include: { driver: { select: { userId: true, isSimulated: true } } },
  });
}

function publicRide(ride: RideWithDriver) {
  return ride;
}

// Full shape used for anything sent to clients (matches GET /rides/:id) so
// the app never receives a partial driver object over the socket — a
// previous version of this file broadcast the minimal `{ userId,
// isSimulated }` driver projection used for internal checks, which crashed
// the mobile ride-tracking screen when it read driver.rating/.vehicleMake.
const FULL_RIDE_INCLUDE = {
  rider: { select: { id: true, name: true, phone: true } },
  driver: { include: { user: { select: { id: true, name: true, phone: true } } } },
  payment: true,
  ratings: true,
} as const;

async function loadFullRide(rideId: string) {
  return prisma.ride.findUnique({ where: { id: rideId }, include: FULL_RIDE_INCLUDE });
}

export async function requestRide(
  riderId: string,
  pickup: { lat: number; lng: number; address: string },
  dropoff: { lat: number; lng: number; address: string },
) {
  const distanceKm = haversineKm(pickup, dropoff);
  const durationMin = estimateDurationMin(distanceKm);
  const fareEstimate = calculateFare(distanceKm, durationMin);

  const ride = await prisma.ride.create({
    data: {
      riderId,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      pickupAddress: pickup.address,
      dropoffLat: dropoff.lat,
      dropoffLng: dropoff.lng,
      dropoffAddress: dropoff.address,
      distanceKm,
      durationMin,
      fareEstimate,
    },
    include: { driver: { select: { userId: true, isSimulated: true } } },
  });

  void attemptMatch(ride.id, []);
  return ride;
}

export async function attemptMatch(rideId: string, excludeDriverIds: string[]): Promise<void> {
  const ride = await loadRide(rideId);
  if (!ride || ride.status !== "REQUESTED") return;

  const match = await findNearestAvailableDriver({ lat: ride.pickupLat, lng: ride.pickupLng }, excludeDriverIds);
  if (!match) {
    broadcastRideUpdated(ride, { ...publicRide(ride), searching: true });
    return;
  }

  const { driver } = match;

  if (driver.isSimulated) {
    const delay =
      SIMULATED_ACCEPT_DELAY_MS[0] +
      Math.random() * (SIMULATED_ACCEPT_DELAY_MS[1] - SIMULATED_ACCEPT_DELAY_MS[0]);
    setTimeout(() => {
      void acceptRide(rideId, driver.id).catch(() => {
        void attemptMatch(rideId, [...excludeDriverIds, driver.id]);
      });
    }, delay);
    return;
  }

  const driverUser = await prisma.driverProfile.findUnique({ where: { id: driver.id }, select: { userId: true } });
  if (!driverUser) return;

  sendRideOffer(driverUser.userId, {
    rideId: ride.id,
    pickupAddress: ride.pickupAddress,
    dropoffAddress: ride.dropoffAddress,
    fareEstimate: ride.fareEstimate,
    distanceKm: ride.distanceKm,
    expiresInMs: OFFER_TIMEOUT_MS,
  });

  setTimeout(() => {
    void (async () => {
      const current = await loadRide(rideId);
      if (current && current.status === "REQUESTED") {
        void attemptMatch(rideId, [...excludeDriverIds, driver.id]);
      }
    })();
  }, OFFER_TIMEOUT_MS);
}

export async function acceptRide(rideId: string, driverProfileId: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const ride = await tx.ride.findUnique({ where: { id: rideId } });
    if (!ride || ride.status !== "REQUESTED") {
      throw new Error("Ride is no longer available");
    }
    const driver = await tx.driverProfile.findUnique({ where: { id: driverProfileId } });
    if (!driver || driver.status !== "AVAILABLE") {
      throw new Error("Driver is no longer available");
    }

    await tx.driverProfile.update({ where: { id: driverProfileId }, data: { status: "ON_TRIP" } });
    return tx.ride.update({
      where: { id: rideId },
      data: { status: "ACCEPTED", driverProfileId, acceptedAt: new Date() },
      include: { driver: { select: { userId: true, isSimulated: true } } },
    });
  });

  const full = await loadFullRide(rideId);
  broadcastRideUpdated(updated, full);

  if (updated.driver?.isSimulated) {
    await startSimulatedTrip(updated.id, driverProfileId);
  }

  return updated;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  ACCEPTED: ["ARRIVED"],
  ARRIVED: ["IN_PROGRESS"],
  IN_PROGRESS: ["COMPLETED"],
};

export async function transitionRideStatus(rideId: string, nextStatus: "ARRIVED" | "IN_PROGRESS" | "COMPLETED") {
  const ride = await loadRide(rideId);
  if (!ride) throw new Error("Ride not found");
  const allowed = VALID_TRANSITIONS[ride.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Cannot move ride from ${ride.status} to ${nextStatus}`);
  }

  const timestampField =
    nextStatus === "ARRIVED" ? "arrivedAt" : nextStatus === "IN_PROGRESS" ? "startedAt" : "completedAt";

  const data: Record<string, unknown> = { status: nextStatus, [timestampField]: new Date() };
  if (nextStatus === "COMPLETED") {
    data.fareFinal = ride.fareEstimate;
  }

  const updated = await prisma.ride.update({
    where: { id: rideId },
    data,
    include: { driver: { select: { userId: true, isSimulated: true } } },
  });

  if (nextStatus === "COMPLETED" && updated.driverProfileId) {
    await prisma.driverProfile.update({ where: { id: updated.driverProfileId }, data: { status: "AVAILABLE" } });
  }

  const full = await loadFullRide(rideId);
  broadcastRideUpdated(updated, full);
  return updated;
}

export async function cancelRide(rideId: string, requesterId: string) {
  const ride = await loadRide(rideId);
  if (!ride) throw new Error("Ride not found");
  if (ride.riderId !== requesterId) throw new Error("Only the rider can cancel this ride");
  if (ride.status === "COMPLETED" || ride.status === "CANCELLED") {
    throw new Error("Ride cannot be cancelled anymore");
  }

  const updated = await prisma.ride.update({
    where: { id: rideId },
    data: { status: "CANCELLED", cancelledAt: new Date() },
    include: { driver: { select: { userId: true, isSimulated: true } } },
  });

  if (updated.driverProfileId) {
    await prisma.driverProfile.update({ where: { id: updated.driverProfileId }, data: { status: "AVAILABLE" } });
  }

  const full = await loadFullRide(rideId);
  broadcastRideUpdated(updated, full);
  return updated;
}
