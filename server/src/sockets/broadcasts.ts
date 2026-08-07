import { getIo, ADMIN_ROOM, rideRoom, userRoom } from "./io.js";

export function broadcastRideUpdated(ride: {
  id: string;
  riderId: string;
  driver?: { userId: string } | null;
}, payload: unknown) {
  const io = getIo();
  io.to(rideRoom(ride.id)).to(userRoom(ride.riderId)).emit("ride:updated", payload);
  if (ride.driver) io.to(userRoom(ride.driver.userId)).emit("ride:updated", payload);
  io.to(ADMIN_ROOM).emit("ride:updated", payload);
}

export function broadcastDriverLocation(driverProfileId: string, lat: number, lng: number, activeRideId?: string | null) {
  const io = getIo();
  const payload = { driverProfileId, lat, lng, at: Date.now() };
  if (activeRideId) io.to(rideRoom(activeRideId)).emit("driver:location", payload);
  io.to(ADMIN_ROOM).emit("driver:location", payload);
}

export function sendRideOffer(toUserId: string, payload: unknown) {
  getIo().to(userRoom(toUserId)).emit("ride:offer", payload);
}
