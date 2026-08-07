import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { signToken, type TokenPayload } from "../lib/jwt.js";
import { requireAuth } from "../middleware/auth.js";
import { env } from "../lib/env.js";

export const authRouter = Router();

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  phone: z.string().optional(),
  role: z.enum(["RIDER", "DRIVER"]),
  vehicle: z
    .object({
      make: z.string().min(1),
      model: z.string().min(1),
      plate: z.string().min(1),
    })
    .optional(),
});

authRouter.post("/signup", async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { email, password, name, phone, role, vehicle } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }
  if (role === "DRIVER" && !vehicle) {
    return res.status(400).json({ error: "Vehicle details required for drivers" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      phone,
      role,
      driverProfile:
        role === "DRIVER" && vehicle
          ? {
              create: {
                vehicleMake: vehicle.make,
                vehicleModel: vehicle.model,
                plate: vehicle.plate,
                currentLat: env.demoCityLat,
                currentLng: env.demoCityLng,
              },
            }
          : undefined,
    },
  });

  const token = signToken({ userId: user.id, role: user.role as TokenPayload["role"] });
  res.status(201).json({ token, user: toPublicUser(user) });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const token = signToken({ userId: user.id, role: user.role as TokenPayload["role"] });
  res.json({ token, user: toPublicUser(user) });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    include: { driverProfile: true },
  });
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: toPublicUser(user), driverProfile: user.driverProfile ?? null });
});

function toPublicUser(user: { id: string; email: string; name: string; phone: string | null; role: string }) {
  return { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role };
}
