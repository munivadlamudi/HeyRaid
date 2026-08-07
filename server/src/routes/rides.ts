import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { acceptRide, cancelRide, requestRide, transitionRideStatus } from "../services/rideService.js";

export const ridesRouter = Router();
ridesRouter.use(requireAuth);

const pointSchema = z.object({ lat: z.number(), lng: z.number(), address: z.string().min(1) });

ridesRouter.post("/", requireRole("RIDER"), async (req, res) => {
  const schema = z.object({ pickup: pointSchema, dropoff: pointSchema });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const ride = await requestRide(req.auth!.userId, parsed.data.pickup, parsed.data.dropoff);
  res.status(201).json({ ride });
});

ridesRouter.get("/", async (req, res) => {
  const { userId, role } = req.auth!;

  if (role === "DRIVER") {
    const profile = await prisma.driverProfile.findUnique({ where: { userId } });
    if (!profile) return res.json({ rides: [] });
    const rides = await prisma.ride.findMany({
      where: { driverProfileId: profile.id },
      include: { rider: { select: { id: true, name: true, phone: true } } },
      orderBy: { requestedAt: "desc" },
    });
    return res.json({ rides });
  }

  const rides = await prisma.ride.findMany({
    where: { riderId: userId },
    include: { driver: { include: { user: { select: { id: true, name: true, phone: true } } } } },
    orderBy: { requestedAt: "desc" },
  });
  res.json({ rides });
});

ridesRouter.get("/:id", async (req, res) => {
  const ride = await prisma.ride.findUnique({
    where: { id: req.params.id },
    include: {
      rider: { select: { id: true, name: true, phone: true } },
      driver: { include: { user: { select: { id: true, name: true, phone: true } } } },
      payment: true,
      ratings: true,
    },
  });
  if (!ride) return res.status(404).json({ error: "Ride not found" });

  const { userId, role } = req.auth!;
  const isParticipant = ride.riderId === userId || ride.driver?.userId === userId;
  if (!isParticipant && role !== "ADMIN") return res.status(403).json({ error: "Forbidden" });

  res.json({ ride });
});

ridesRouter.post("/:id/accept", requireRole("DRIVER"), async (req, res) => {
  const profile = await prisma.driverProfile.findUnique({ where: { userId: req.auth!.userId } });
  if (!profile) return res.status(400).json({ error: "No driver profile" });

  try {
    const ride = await acceptRide(req.params.id, profile.id);
    res.json({ ride });
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

ridesRouter.post("/:id/status", requireRole("DRIVER"), async (req, res) => {
  const schema = z.object({ status: z.enum(["ARRIVED", "IN_PROGRESS", "COMPLETED"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const ride = await prisma.ride.findUnique({ where: { id: req.params.id }, include: { driver: true } });
  if (!ride || ride.driver?.userId !== req.auth!.userId) {
    return res.status(403).json({ error: "Not your ride" });
  }

  try {
    const updated = await transitionRideStatus(req.params.id, parsed.data.status);
    res.json({ ride: updated });
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

ridesRouter.post("/:id/cancel", async (req, res) => {
  try {
    const ride = await cancelRide(req.params.id, req.auth!.userId);
    res.json({ ride });
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

ridesRouter.post("/:id/rate", requireRole("RIDER"), async (req, res) => {
  const schema = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const ride = await prisma.ride.findUnique({ where: { id: req.params.id }, include: { driver: true } });
  if (!ride || ride.riderId !== req.auth!.userId) return res.status(403).json({ error: "Not your ride" });
  if (ride.status !== "COMPLETED") return res.status(400).json({ error: "Ride not completed yet" });
  if (!ride.driver) return res.status(400).json({ error: "Ride has no driver" });

  const rating = await prisma.rating.create({
    data: {
      rideId: ride.id,
      fromUserId: req.auth!.userId,
      toUserId: ride.driver.userId,
      stars: parsed.data.stars,
      comment: parsed.data.comment,
    },
  });

  const agg = await prisma.rating.aggregate({
    where: { toUserId: ride.driver.userId },
    _avg: { stars: true },
  });
  await prisma.driverProfile.update({
    where: { id: ride.driver.id },
    data: { rating: agg._avg.stars ?? parsed.data.stars },
  });

  res.status(201).json({ rating });
});
