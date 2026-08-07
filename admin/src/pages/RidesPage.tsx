import { useEffect, useState } from "react";
import { api } from "../api/client";
import { getSocket } from "../api/sockets";
import type { Ride } from "../types";

function statusClass(status: Ride["status"]) {
  if (status === "COMPLETED") return "badge status-completed";
  if (status === "CANCELLED") return "badge status-cancelled";
  if (status === "REQUESTED") return "badge status-requested";
  return "badge status-active";
}

export default function RidesPage() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  function load() {
    api.get("/admin/rides").then(({ data }) => {
      setRides(data.rides);
      setLoading(false);
    });
  }

  useEffect(() => {
    load();
    const socket = getSocket();
    if (!socket) return;
    socket.on("ride:updated", load);
    return () => {
      socket.off("ride:updated", load);
    };
  }, []);

  if (loading) return <p>Loading…</p>;

  return (
    <div>
      <h1>Rides ({rides.length})</h1>
      <table className="data-table">
        <thead>
          <tr>
            <th>Rider</th>
            <th>Driver</th>
            <th>Route</th>
            <th>Status</th>
            <th>Fare</th>
            <th>Payment</th>
            <th>Requested</th>
          </tr>
        </thead>
        <tbody>
          {rides.map((r) => (
            <tr key={r.id}>
              <td>{r.rider?.name ?? "—"}</td>
              <td>{r.driver?.user?.name ?? "—"}</td>
              <td className="route-cell">
                {r.pickupAddress} → {r.dropoffAddress}
              </td>
              <td>
                <span className={statusClass(r.status)}>{r.status.replace("_", " ")}</span>
              </td>
              <td>${(r.fareFinal ?? r.fareEstimate).toFixed(2)}</td>
              <td>{r.payment?.status ?? "—"}</td>
              <td>{new Date(r.requestedAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
