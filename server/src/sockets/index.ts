import type { Server, Socket } from "socket.io";
import { verifyToken, type TokenPayload } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import { ADMIN_ROOM, rideRoom, setIo, userRoom } from "./io.js";

interface AuthedSocket extends Socket {
  auth?: TokenPayload;
}

export function initSockets(io: Server) {
  setIo(io);

  io.use((socket: AuthedSocket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error("Missing auth token"));
    try {
      socket.auth = verifyToken(token);
      next();
    } catch {
      next(new Error("Invalid auth token"));
    }
  });

  io.on("connection", (socket: AuthedSocket) => {
    const auth = socket.auth!;
    socket.join(userRoom(auth.userId));

    socket.on("ride:subscribe", async (rideId: string) => {
      if (typeof rideId !== "string") return;
      const ride = await prisma.ride.findUnique({
        where: { id: rideId },
        include: { driver: true },
      });
      if (!ride) return;
      const isRider = ride.riderId === auth.userId;
      const isDriver = ride.driver?.userId === auth.userId;
      if (isRider || isDriver || auth.role === "ADMIN") {
        socket.join(rideRoom(rideId));
      }
    });

    socket.on("ride:unsubscribe", (rideId: string) => {
      if (typeof rideId === "string") socket.leave(rideRoom(rideId));
    });

    socket.on("admin:subscribe", () => {
      if (auth.role === "ADMIN") socket.join(ADMIN_ROOM);
    });
  });
}
