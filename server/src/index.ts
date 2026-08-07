import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { env } from "./lib/env.js";
import { authRouter } from "./routes/auth.js";
import { ridesRouter } from "./routes/rides.js";
import { driversRouter } from "./routes/drivers.js";
import { paymentsRouter, stripeWebhookHandler } from "./routes/payments.js";
import { adminRouter } from "./routes/admin.js";
import { initSockets } from "./sockets/index.js";
import { resumeActiveSimulatedTrips, startTripSimulatorLoop } from "./services/tripSimulator.js";

const app = express();

app.use(cors());

// Stripe webhook needs the raw body for signature verification, so it's
// registered directly here, ahead of the global JSON body parser, rather
// than living inside paymentsRouter.
app.post("/payments/webhook", express.raw({ type: "application/json" }), stripeWebhookHandler);
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter);
app.use("/rides", ridesRouter);
app.use("/drivers", driversRouter);
app.use("/payments", paymentsRouter);
app.use("/admin", adminRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });
initSockets(io);
startTripSimulatorLoop();
void resumeActiveSimulatedTrips();

httpServer.listen(env.port, () => {
  console.log(`Server listening on http://localhost:${env.port}`);
});
