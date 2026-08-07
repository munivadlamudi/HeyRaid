import { io, type Socket } from "socket.io-client";
import { API_URL } from "./client";

let socket: Socket | null = null;

export function connectAdminSocket(token: string): Socket {
  if (socket) socket.disconnect();
  socket = io(API_URL, { auth: { token } });
  socket.on("connect", () => socket?.emit("admin:subscribe"));
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
