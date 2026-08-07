import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Tooltip } from "react-leaflet";
import { divIcon } from "leaflet";
import { api } from "../api/client";
import { getSocket } from "../api/sockets";
import type { DriverProfile, Stats } from "../types";

const CENTER: [number, number] = [37.7749, -122.4194];

function carIcon(status: DriverProfile["status"]) {
  const color = status === "ON_TRIP" ? "#111" : status === "AVAILABLE" ? "#1a7f37" : "#999";
  const symbol = status === "OFFLINE" ? "⬤" : "🚗";
  return divIcon({
    html: `<div style="font-size:20px;filter:drop-shadow(0 1px 2px ${color}99)">${symbol}</div>`,
    className: "",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);

  useEffect(() => {
    api.get("/admin/stats").then(({ data }) => setStats(data));
    api.get("/admin/drivers").then(({ data }) => setDrivers(data.drivers));

    const interval = setInterval(() => {
      api.get("/admin/stats").then(({ data }) => setStats(data));
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onLocation = (payload: { driverProfileId: string; lat: number; lng: number }) => {
      setDrivers((prev) =>
        prev.map((d) => (d.id === payload.driverProfileId ? { ...d, currentLat: payload.lat, currentLng: payload.lng } : d)),
      );
    };
    const onRideUpdated = () => {
      api.get("/admin/stats").then(({ data }) => setStats(data));
      api.get("/admin/drivers").then(({ data }) => setDrivers(data.drivers));
    };
    socket.on("driver:location", onLocation);
    socket.on("ride:updated", onRideUpdated);
    return () => {
      socket.off("driver:location", onLocation);
      socket.off("ride:updated", onRideUpdated);
    };
  }, []);

  const tiles = useMemo(
    () => [
      { label: "Rides today", value: stats?.ridesToday ?? "…" },
      { label: "Active rides", value: stats?.activeRides ?? "…" },
      { label: "Online drivers", value: stats?.onlineDrivers ?? "…" },
      { label: "Revenue today", value: stats ? `$${stats.revenueToday.toFixed(2)}` : "…" },
    ],
    [stats],
  );

  return (
    <div>
      <h1>Dashboard</h1>

      <div className="stat-row">
        {tiles.map((t) => (
          <div className="stat-tile" key={t.label}>
            <div className="stat-value">{t.value}</div>
            <div className="stat-label">{t.label}</div>
          </div>
        ))}
      </div>

      <div className="map-card">
        <MapContainer center={CENTER} zoom={12} style={{ height: "520px", width: "100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
          {drivers.map((d) => (
            <Marker key={d.id} position={[d.currentLat, d.currentLng]} icon={carIcon(d.status)}>
              <Tooltip>
                {d.user?.name ?? "Driver"} · {d.status}
                {d.isSimulated ? " (bot)" : ""}
              </Tooltip>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
