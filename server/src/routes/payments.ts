import express, { Router } from "express";
import Stripe from "stripe";
import { prisma } from "../lib/prisma.js";
import { env } from "../lib/env.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const paymentsRouter = Router();

const stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;

paymentsRouter.post("/create-checkout-session", requireAuth, requireRole("RIDER"), async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Stripe is not configured. Set STRIPE_SECRET_KEY in server/.env" });
  }

  const rideId = req.body?.rideId as string | undefined;
  if (!rideId) return res.status(400).json({ error: "rideId is required" });

  const ride = await prisma.ride.findUnique({ where: { id: rideId }, include: { payment: true } });
  if (!ride || ride.riderId !== req.auth!.userId) return res.status(403).json({ error: "Not your ride" });
  if (ride.status !== "COMPLETED" || ride.fareFinal == null) {
    return res.status(400).json({ error: "Ride is not completed yet" });
  }
  if (ride.payment?.status === "PAID") {
    return res.status(400).json({ error: "Ride already paid" });
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          unit_amount: Math.round(ride.fareFinal * 100),
          product_data: {
            name: `Ride from ${ride.pickupAddress} to ${ride.dropoffAddress}`,
          },
        },
        quantity: 1,
      },
    ],
    success_url: env.clientSuccessUrl,
    cancel_url: env.clientCancelUrl,
    metadata: { rideId: ride.id },
  });

  await prisma.payment.upsert({
    where: { rideId: ride.id },
    create: { rideId: ride.id, amount: ride.fareFinal, stripeSessionId: session.id, status: "PENDING" },
    update: { stripeSessionId: session.id, status: "PENDING" },
  });

  res.json({ checkoutUrl: session.url });
});

// Stripe requires the raw request body for signature verification, which is
// incompatible with the global express.json() parser. This handler is
// therefore registered directly on the app in index.ts, ahead of
// express.json(), rather than living on paymentsRouter.
export async function stripeWebhookHandler(req: express.Request, res: express.Response) {
  if (!stripe) return res.status(503).end();

  const signature = req.headers["stripe-signature"];
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature as string, env.stripeWebhookSecret);
  } catch (err) {
    return res.status(400).send(`Webhook signature verification failed: ${(err as Error).message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const rideId = session.metadata?.rideId;
    if (rideId) {
      await prisma.payment.updateMany({ where: { rideId }, data: { status: "PAID" } });
    }
  }

  res.json({ received: true });
}
