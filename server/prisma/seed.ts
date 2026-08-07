import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_CITY_LAT = Number(process.env.DEMO_CITY_LAT ?? 37.7749);
const DEMO_CITY_LNG = Number(process.env.DEMO_CITY_LNG ?? -122.4194);
const SIMULATED_DRIVER_COUNT = 6;
const DEMO_PASSWORD = "password123";

const BOT_NAMES = ["Alex Rivera", "Jordan Lee", "Sam Chen", "Taylor Brooks", "Morgan Diaz", "Casey Kim"];
const BOT_VEHICLES = [
  { make: "Toyota", model: "Camry", plate: "7RID-001" },
  { make: "Honda", model: "Accord", plate: "7RID-002" },
  { make: "Tesla", model: "Model 3", plate: "7RID-003" },
  { make: "Hyundai", model: "Elantra", plate: "7RID-004" },
  { make: "Kia", model: "K5", plate: "7RID-005" },
  { make: "Ford", model: "Fusion", plate: "7RID-006" },
];

function jitter(deg = 0.03) {
  return (Math.random() - 0.5) * 2 * deg;
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email: "admin@demo.app" },
    update: {},
    create: { email: "admin@demo.app", passwordHash, name: "Demo Admin", role: "ADMIN" },
  });

  await prisma.user.upsert({
    where: { email: "rider@demo.app" },
    update: {},
    create: { email: "rider@demo.app", passwordHash, name: "Demo Rider", phone: "555-0100", role: "RIDER" },
  });

  await prisma.user.upsert({
    where: { email: "driver@demo.app" },
    update: {},
    create: {
      email: "driver@demo.app",
      passwordHash,
      name: "Demo Driver",
      phone: "555-0200",
      role: "DRIVER",
      driverProfile: {
        create: {
          vehicleMake: "Subaru",
          vehicleModel: "Outback",
          plate: "DEMO-999",
          currentLat: DEMO_CITY_LAT + jitter(),
          currentLng: DEMO_CITY_LNG + jitter(),
          status: "OFFLINE",
        },
      },
    },
  });

  for (let i = 0; i < SIMULATED_DRIVER_COUNT; i++) {
    const email = `bot-driver-${i + 1}@demo.app`;
    const vehicle = BOT_VEHICLES[i];
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash,
        name: BOT_NAMES[i],
        role: "DRIVER",
        driverProfile: {
          create: {
            vehicleMake: vehicle.make,
            vehicleModel: vehicle.model,
            plate: vehicle.plate,
            currentLat: DEMO_CITY_LAT + jitter(),
            currentLng: DEMO_CITY_LNG + jitter(),
            status: "AVAILABLE",
            isSimulated: true,
          },
        },
      },
    });
  }

  console.log("Seed complete. Demo accounts (all use password: %s):", DEMO_PASSWORD);
  console.log("  admin@demo.app  (ADMIN)");
  console.log("  rider@demo.app  (RIDER)");
  console.log("  driver@demo.app (DRIVER, starts OFFLINE — toggle online in-app)");
  console.log(`  + ${SIMULATED_DRIVER_COUNT} simulated bot drivers, already AVAILABLE`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
