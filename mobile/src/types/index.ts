export type Role = "RIDER" | "DRIVER" | "ADMIN";

export type RideStatus = "REQUESTED" | "ACCEPTED" | "ARRIVED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type DriverStatus = "OFFLINE" | "AVAILABLE" | "ON_TRIP";

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
}

export interface DriverProfile {
  id: string;
  userId: string;
  vehicleMake: string;
  vehicleModel: string;
  plate: string;
  rating: number;
  currentLat: number;
  currentLng: number;
  status: DriverStatus;
  isSimulated: boolean;
  user?: { id: string; name: string; phone: string | null };
}

export interface Ride {
  id: string;
  riderId: string;
  driverProfileId: string | null;
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;
  dropoffLat: number;
  dropoffLng: number;
  dropoffAddress: string;
  status: RideStatus;
  distanceKm: number;
  durationMin: number;
  fareEstimate: number;
  fareFinal: number | null;
  requestedAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  rider?: { id: string; name: string; phone: string | null };
  driver?: DriverProfile | null;
  payment?: { status: "PENDING" | "PAID" | "FAILED"; amount: number } | null;
  searching?: boolean;
}

export interface RideOffer {
  rideId: string;
  pickupAddress: string;
  dropoffAddress: string;
  fareEstimate: number;
  distanceKm: number;
  expiresInMs: number;
}
