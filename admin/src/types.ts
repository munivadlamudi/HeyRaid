export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: "RIDER" | "DRIVER" | "ADMIN";
  createdAt: string;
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
  status: "OFFLINE" | "AVAILABLE" | "ON_TRIP";
  isSimulated: boolean;
  user?: { id: string; name: string };
}

export type RideStatus = "REQUESTED" | "ACCEPTED" | "ARRIVED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export interface Ride {
  id: string;
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  status: RideStatus;
  fareEstimate: number;
  fareFinal: number | null;
  distanceKm: number;
  requestedAt: string;
  rider?: { id: string; name: string };
  driver?: (DriverProfile & { user?: { id: string; name: string } }) | null;
  payment?: { status: "PENDING" | "PAID" | "FAILED"; amount: number } | null;
}

export interface Stats {
  ridesToday: number;
  activeRides: number;
  onlineDrivers: number;
  revenueToday: number;
}
