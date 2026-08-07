import type { Server } from "socket.io";

let ioInstance: Server | null = null;

export function setIo(io: Server) {
  ioInstance = io;
}

export function getIo(): Server {
  if (!ioInstance) throw new Error("Socket.IO server not initialized yet");
  return ioInstance;
}

export function userRoom(userId: string) {
  return `user:${userId}`;
}

export function rideRoom(rideId: string) {
  return `ride:${rideId}`;
}

export const ADMIN_ROOM = "admin:room";
