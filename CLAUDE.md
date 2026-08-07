# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A ride-hailing (Uber-style) prototype: three independent apps sharing one backend.

```
server/   Node.js + TypeScript + Express + Socket.IO + Prisma (SQLite)
mobile/   Expo (React Native) — rider + driver flows in one app
admin/    React + Vite — fleet operations web dashboard
```

There is no root package.json / workspace tooling — each app has its own `node_modules` and must be installed and run independently.

## Commands

### server/
```bash
npm install
cp .env.example .env        # then set JWT_SECRET to a random string
npm run prisma:migrate      # applies migrations, creates dev.db
npm run seed                # creates demo accounts + 6 simulated bot drivers
npm run dev                 # tsx watch, http://localhost:4000
npm test                    # vitest run (all tests)
npx vitest run src/__tests__/geo.test.ts   # single test file
npm run build && npm start  # compile to dist/ and run compiled output
```
Type-check only: `npx tsc -p tsconfig.json --noEmit`.

### mobile/
```bash
npm install
npm start          # Metro bundler; scan QR with Expo Go
npm run web         # expo start --web — useful for a quick sanity check in a browser without a phone
```
Type-check only: `npx tsc --noEmit` (no test suite in this app).

### admin/
```bash
npm install
npm run dev      # Vite dev server, http://localhost:5173
npm run build    # tsc -b && vite build
npm run lint     # oxlint
```
Type-check only: `npx tsc -b --noEmit` (no test suite in this app).

### Demo accounts (created by `server`'s seed script, password `password123` for all)
`admin@demo.app` (ADMIN), `rider@demo.app` (RIDER), `driver@demo.app` (DRIVER, starts OFFLINE), `bot-driver-1..6@demo.app` (DRIVER, simulated, already online).

## Architecture

### Server: ride lifecycle and real-time contract

The core flow lives in `server/src/services/`:
- `matching.ts` — haversine nearest-available-driver search.
- `rideService.ts` — ride state machine (`REQUESTED → ACCEPTED → ARRIVED → IN_PROGRESS → COMPLETED`, or `CANCELLED`) and all Socket.IO broadcasts.
- `tripSimulator.ts` — moves simulated bot drivers (idle wander, then drive to pickup → dropoff) and drives their side of the same state machine.

**Broadcast shape contract**: every ride mutation must broadcast the *full* ride (rider, full driver profile + its user, payment, ratings) — see `FULL_RIDE_INCLUDE` / `loadFullRide()` in `rideService.ts`. Internal validity checks use a separate, minimal `driver: { userId, isSimulated }` projection (`loadRide()`) purely for logic — never pass that minimal shape into a broadcast. Mixing these up previously shipped a partial driver object to clients and crashed the mobile tracking screen on `driver.rating.toFixed()`.

**In-memory simulation state**: `tripSimulator.ts`'s `activeTrips` map (which simulated driver is mid-leg, and where) exists only in process memory, not the DB. Any server restart must call `resumeActiveSimulatedTrips()` (already wired into `index.ts` on startup) to resume in-flight simulated trips from the driver's last persisted position — otherwise a restart mid-trip strands the ride forever in its current status.

**SQLite has no native Prisma enum support** — `Role`, `DriverStatus`, `RideStatus`, `PaymentStatus` are plain `String` columns in `prisma/schema.prisma`. Valid values are enforced at the application boundary only (zod schemas in `routes/`, transition guards in `rideService.ts`), not by the database.

**Socket room model** (`sockets/io.ts`, `sockets/index.ts`): every connection auto-joins `user:<userId>`. Clients opt into `ride:<rideId>` via a `ride:subscribe` event (server verifies the caller is a participant before allowing the join). Admins opt into `admin:room` via `admin:subscribe`. Broadcasts fan out to the relevant combination of these rooms — see `sockets/broadcasts.ts`.

**Stripe webhook** needs the raw request body for signature verification, which is incompatible with the global `express.json()` parser. Its route is registered directly on `app` in `index.ts` *before* `express.json()` runs, rather than living on `paymentsRouter` — see the comment there before changing routing order.

**Matching timing**: simulated drivers auto-accept a ride offer after a short random delay; real drivers get a `ride:offer` socket event and the server waits ~15s before retrying the next-nearest driver if they don't call `POST /rides/:id/accept`.

### Mobile: map, payments, and session lifecycle

**Maps are not `react-native-maps`** (no Google Maps API key configured). `src/components/MapView.tsx` renders Leaflet + OpenStreetMap inside a `react-native-webview`, with a small JS bridge (`injectJavaScript` / `postMessage`) to push marker/route updates without reloading the page. Changes to map behavior touch both the embedded HTML/JS string and the React wrapper. This component has no web implementation (`react-native-webview` doesn't support web), which is expected when sanity-checking via `npm run web`.

**Payments use Stripe Checkout via `expo-web-browser`** (a hosted page opened in the in-app browser), not `@stripe/stripe-react-native`'s embedded card sheet — that SDK requires a custom native dev client (EAS build) that plain Expo Go can't run.

**Token storage** (`src/store/secureStorage.ts`) uses `expo-secure-store` on native and falls back to `AsyncStorage` on web, since SecureStore has no web implementation — needed for the `npm run web` sanity-check path.

**API base URL** (`src/api/config.ts`) is auto-detected from Expo's dev server host (`Constants.expoConfig.hostUri`) so a phone on the same Wi-Fi can reach the backend without hardcoding an IP. Override with `EXPO_PUBLIC_API_URL` for tunnel mode or other setups.

**Socket lifecycle**: `App.tsx` has a single `useEffect` keyed only on `token` that connects/disconnects the socket. Keep it that way — an earlier version connected from multiple call sites (login handler + a second effect) and raced itself, closing the socket before the handshake finished.

**Role is fixed at signup** (RIDER or DRIVER) and picks between `RiderNavigator` / `DriverNavigator` in `App.tsx` — there is no in-app mode switch between rider and driver on one account.

### Admin

Plain `react-router-dom` routing gated by `AuthContext` (redirects to `LoginPage` if not an ADMIN-role user). The live map (`DashboardPage.tsx`) uses `react-leaflet` directly (a normal web page, unlike mobile's WebView workaround) and listens on the same `driver:location` / `ride:updated` socket events the mobile app uses.
