import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { broadcastDriverLocation } from "../sockets/broadcasts.js";

export const driversRouter = Router();
driversRouter.use(requireAuth, requireRole("DRIVER"));

async function ownProfile(userId: string) {
  return prisma.driverProfile.findUnique({ where: { userId } });
}

driversRouter.get("/me", async (req, res) => {
  const profile = await ownProfile(req.auth!.userId);
  if (!profile) return res.status(404).json({ error: "No driver profile" });
  res.json({ driverProfile: profile });
});

driversRouter.post("/me/status", async (req, res) => {
  const schema = z.object({ status: z.enum(["AVAILABLE", "OFFLINE"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const profile = await ownProfile(req.auth!.userId);
  if (!profile) return res.status(404).json({ error: "No driver profile" });
  if (profile.status === "ON_TRIP") {
    return res.status(409).json({ error: "Cannot change status while on a trip" });
  }

  const updated = await prisma.driverProfile.update({
    where: { id: profile.id },
    data: { status: parsed.data.status },
  });
  res.json({ driverProfile: updated });
});

driversRouter.post("/me/location", async (req, res) => {
  const schema = z.object({ lat: z.number(), lng: z.number(), activeRideId: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const profile = await ownProfile(req.auth!.userId);
  if (!profile) return res.status(404).json({ error: "No driver profile" });

  await prisma.driverProfile.update({
    where: { id: profile.id },
    data: { currentLat: parsed.data.lat, currentLng: parsed.data.lng },
  });
  broadcastDriverLocation(profile.id, parsed.data.lat, parsed.data.lng, parsed.data.activeRideId ?? null);
  res.status(204).end();
});
