import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  demoCityLat: Number(process.env.DEMO_CITY_LAT ?? 37.7749),
  demoCityLng: Number(process.env.DEMO_CITY_LNG ?? -122.4194),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  clientSuccessUrl: process.env.CLIENT_SUCCESS_URL ?? "ride-app://payment-success",
  clientCancelUrl: process.env.CLIENT_CANCEL_URL ?? "ride-app://payment-cancelled",
};
