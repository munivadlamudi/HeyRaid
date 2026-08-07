import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("ADMIN"));

adminRouter.get("/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, phone: true, role: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ users });
});

adminRouter.get("/rides", async (_req, res) => {
  const rides = await prisma.ride.findMany({
    include: {
      rider: { select: { id: true, name: true } },
      driver: { include: { user: { select: { id: true, name: true } } } },
      payment: true,
    },
    orderBy: { requestedAt: "desc" },
    take: 200,
  });
  res.json({ rides });
});

adminRouter.get("/drivers", async (_req, res) => {
  const drivers = await prisma.driverProfile.findMany({
    include: { user: { select: { id: true, name: true } } },
  });
  res.json({ drivers });
});

adminRouter.get("/stats", async (_req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [ridesToday, activeRides, onlineDrivers, revenueAgg] = await Promise.all([
    prisma.ride.count({ where: { requestedAt: { gte: startOfDay } } }),
    prisma.ride.count({ where: { status: { in: ["REQUESTED", "ACCEPTED", "ARRIVED", "IN_PROGRESS"] } } }),
    prisma.driverProfile.count({ where: { status: { in: ["AVAILABLE", "ON_TRIP"] } } }),
    prisma.payment.aggregate({
      where: { status: "PAID", createdAt: { gte: startOfDay } },
      _sum: { amount: true },
    }),
  ]);

  res.json({
    ridesToday,
    activeRides,
    onlineDrivers,
    revenueToday: revenueAgg._sum.amount ?? 0,
  });
});
