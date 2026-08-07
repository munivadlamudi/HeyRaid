# RideApp — Uber-style ride-hailing prototype

A working, end-to-end ride-hailing app: rider + driver mobile app, real-time
matching and live tracking, a real Stripe test-mode payment flow, and an
admin fleet dashboard.

**Honest framing:** this is a genuinely functional prototype of the full
Uber core loop, built and tested in one session — not a "production ready"
system in the full sense. There's no horizontal scaling, CI/CD, app-store
review, driver background checks, surge pricing, or production monitoring
here. Treat it as a strong, working foundation, not a finished commercial
product.

## Architecture

```
/server   Node.js + TypeScript + Express + Socket.IO + Prisma (SQLite)
/mobile   Expo (React Native) — rider + driver flows in one app
/admin    React + Vite — fleet operations web dashboard
```

All three talk to the same backend. See `plans/` conversation history or
the code itself for details; the short version:

- **Auth**: JWT + bcrypt, role-gated (`RIDER` / `DRIVER` / `ADMIN`).
- **Matching**: haversine-based nearest-available-driver search on ride request.
- **Driver simulation**: ~6 bot drivers move automatically (idle wander, then
  drive to pickup → dropoff) so you can see the whole flow without needing a
  second real device. Movement is straight-line and time-compressed (8–45s
  per leg) for demo purposes, not real road routing.
- **Real-time**: Socket.IO pushes ride status + driver location to riders,
  drivers, and the admin dashboard.
- **Maps**: OpenStreetMap/Leaflet (no API key needed) — rendered via WebView
  in the mobile app, natively in the admin dashboard.
- **Payments**: real Stripe Checkout (test mode) — a hosted payment page
  opened via the in-app browser, since Stripe's embedded card SDK requires a
  custom native build that plain Expo Go doesn't support.

## One-time setup

```bash
# Backend
cd server
cp .env.example .env   # then edit JWT_SECRET (a random string) and, optionally, Stripe keys
npm install
npm run prisma:migrate
npm run seed
```

The seed script creates:
| Email | Password | Role |
|---|---|---|
| `admin@demo.app` | `password123` | ADMIN |
| `rider@demo.app` | `password123` | RIDER |
| `driver@demo.app` | `password123` | DRIVER (starts offline — toggle online in-app) |
| `bot-driver-1..6@demo.app` | `password123` | DRIVER (simulated, already online) |

```bash
# Mobile app
cd mobile
npm install

# Admin dashboard
cd admin
npm install
```

## Running it

Start the backend first (everything else depends on it):

```bash
cd server
npm run dev        # http://localhost:4000
```

Then, in separate terminals:

```bash
cd admin
npm run dev         # http://localhost:5173 — log in as admin@demo.app
```

```bash
cd mobile
npm start            # scan the QR code with Expo Go on your phone
```

**Phone and computer must be on the same Wi-Fi.** The app auto-detects the
API server's address from Expo's dev server host; if it can't reach it,
set `EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-IP>:4000` before
`npm start`.

### Enabling real payments (optional)

By default `/payments/create-checkout-session` returns a clear "Stripe is
not configured" error instead of charging anything. To enable it:
1. Create a free Stripe account, grab a **test-mode** secret key from
   https://dashboard.stripe.com/test/apikeys.
2. Put it in `server/.env` as `STRIPE_SECRET_KEY`.
3. Restart the server. Completed rides in the app will now open a real
   Stripe test Checkout page (use card `4242 4242 4242 4242`, any future
   expiry/CVC).
4. Webhook confirmation (`STRIPE_WEBHOOK_SECRET`) is only needed if you run
   `stripe listen --forward-to localhost:4000/payments/webhook`; without it,
   the payment session still opens and charges in test mode, it just won't
   flip the in-app "Paid" badge automatically.

## What's been verified, and how

- **Backend**: full automated + manual pass — unit tests for fare/haversine/
  matching math, and a live curl/socket run-through of signup → request →
  auto-match → accept → arrive → in-progress → complete → rate → admin
  stats, including simulated server-restart recovery of an in-flight trip.
- **Admin dashboard**: driven live in a real browser — login, dashboard
  stats + live map, rides table, users table, and confirmed a ride request
  updates the dashboard in real time with no page reload.
- **Mobile app**: type-checked clean, and driven live via `expo start --web`
  (a bonus sanity pass, since there's no phone/emulator available in this
  environment) — login, ride request with address search and fare preview,
  live ride tracking through a full simulated trip, and ride history all
  confirmed working end-to-end as the rider. The map component itself
  (`react-native-webview`) has no web implementation, so it correctly shows
  a plain fallback message in that web preview and needs a real device/Expo
  Go to see the actual Leaflet map render.
- **Driver-side mobile screens** (online toggle, incoming ride offers,
  active-trip status buttons) are type-checked and call the same backend
  endpoints already exercised by the simulated-driver flow above, but
  haven't been click-tested interactively (that needs either a phone or two
  simultaneous logged-in sessions). **Recommend a live pass**: open the app
  as `rider@demo.app` on one device/session and `driver@demo.app` on
  another, go online as the driver, and confirm you get and can accept a
  real ride offer.

## Known simplifications

- One role per account (rider or driver, chosen at signup) rather than a
  single account with a driver-mode toggle — the schema and demo accounts
  are structured this way for simplicity.
- Routing is straight-line distance, not real road paths (no routing API
  key configured).
- A real driver declining a ride offer just dismisses it client-side; the
  server still waits out its normal ~15s offer timeout before retrying the
  next-nearest driver.
- No push notifications — the app relies on being open and connected via
  Socket.IO for ride offers/updates.
