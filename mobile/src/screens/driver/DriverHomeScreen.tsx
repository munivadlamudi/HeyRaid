import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import * as Location from "expo-location";
import { useFocusEffect } from "@react-navigation/native";
import { RideMapView, type MapMarker } from "../../components/MapView";
import { api, apiErrorMessage } from "../../api/client";
import { getSocket } from "../../api/sockets";
import { useAuthStore } from "../../store/authStore";
import type { DriverTabScreenProps } from "../../navigation/types";
import type { DriverProfile, RideOffer } from "../../types";

type Props = DriverTabScreenProps<"DriverHome">;

export default function DriverHomeScreen({ navigation }: Props) {
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [toggling, setToggling] = useState(false);
  const [offer, setOffer] = useState<RideOffer | null>(null);
  const [accepting, setAccepting] = useState(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const setDriverProfile = useAuthStore((s) => s.setDriverProfile);

  const loadProfile = useCallback(async () => {
    const { data } = await api.get("/drivers/me");
    setProfile(data.driverProfile);
    setDriverProfile(data.driverProfile);

    if (data.driverProfile.status === "ON_TRIP") {
      const rides = await api.get("/rides");
      const active = rides.data.rides.find((r: { status: string }) =>
        ["ACCEPTED", "ARRIVED", "IN_PROGRESS"].includes(r.status),
      );
      if (active) navigation.navigate("ActiveTrip", { rideId: active.id });
    }
  }, [navigation, setDriverProfile]);

  useFocusEffect(
    useCallback(() => {
      loadProfile().catch((err) => Alert.alert("Error", apiErrorMessage(err)));
    }, [loadProfile]),
  );

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onOffer = (payload: RideOffer) => setOffer(payload);
    socket.on("ride:offer", onOffer);
    return () => {
      socket.off("ride:offer", onOffer);
    };
  }, []);

  useEffect(() => {
    return () => {
      watchRef.current?.remove();
    };
  }, []);

  async function startLocationWatch() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return;
    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 20 },
      (pos) => {
        api.post("/drivers/me/location", { lat: pos.coords.latitude, lng: pos.coords.longitude }).catch(() => {});
      },
    );
  }

  async function handleToggle(value: boolean) {
    setToggling(true);
    try {
      const { data } = await api.post("/drivers/me/status", { status: value ? "AVAILABLE" : "OFFLINE" });
      setProfile(data.driverProfile);
      setDriverProfile(data.driverProfile);
      if (value) {
        await startLocationWatch();
      } else {
        watchRef.current?.remove();
        watchRef.current = null;
      }
    } catch (err) {
      Alert.alert("Could not update status", apiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  async function handleAccept() {
    if (!offer) return;
    setAccepting(true);
    try {
      await api.post(`/rides/${offer.rideId}/accept`);
      const rideId = offer.rideId;
      setOffer(null);
      navigation.navigate("ActiveTrip", { rideId });
    } catch (err) {
      Alert.alert("Could not accept", apiErrorMessage(err));
      setOffer(null);
    } finally {
      setAccepting(false);
    }
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const markers: MapMarker[] = [{ id: "me", lat: profile.currentLat, lng: profile.currentLng, kind: "car" }];
  const isOnline = profile.status !== "OFFLINE";

  return (
    <View style={styles.container}>
      <RideMapView centerLat={profile.currentLat} centerLng={profile.currentLng} markers={markers} style={styles.map} />

      <View style={styles.panel}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>{isOnline ? "You're online" : "You're offline"}</Text>
          <Switch value={isOnline} onValueChange={handleToggle} disabled={toggling} />
        </View>
        <Text style={styles.hint}>
          {isOnline ? "Waiting for ride requests nearby…" : "Go online to start receiving ride requests."}
        </Text>
      </View>

      {offer && (
        <View style={styles.offerOverlay}>
          <Text style={styles.offerTitle}>New ride request</Text>
          <Text style={styles.offerLine}>Pickup: {offer.pickupAddress}</Text>
          <Text style={styles.offerLine}>Dropoff: {offer.dropoffAddress}</Text>
          <Text style={styles.offerFare}>${offer.fareEstimate.toFixed(2)} · {offer.distanceKm.toFixed(1)} km</Text>
          <View style={styles.offerButtons}>
            <TouchableOpacity style={styles.declineButton} onPress={() => setOffer(null)}>
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.acceptButton} onPress={handleAccept} disabled={accepting}>
              {accepting ? <ActivityIndicator color="#fff" /> : <Text style={styles.acceptText}>Accept</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  map: { flex: 1 },
  panel: {
    padding: 20,
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statusLabel: { fontSize: 18, fontWeight: "700" },
  hint: { color: "#777", marginTop: 8, fontSize: 13 },
  offerOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 24,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 12,
  },
  offerTitle: { fontSize: 16, fontWeight: "700", marginBottom: 8 },
  offerLine: { fontSize: 13, color: "#444", marginBottom: 2 },
  offerFare: { fontSize: 18, fontWeight: "700", marginTop: 8, marginBottom: 12 },
  offerButtons: { flexDirection: "row", gap: 10 },
  declineButton: { flex: 1, borderWidth: 1, borderColor: "#ddd", borderRadius: 10, padding: 14, alignItems: "center" },
  declineText: { color: "#555", fontWeight: "600" },
  acceptButton: { flex: 1, backgroundColor: "#111", borderRadius: 10, padding: 14, alignItems: "center" },
  acceptText: { color: "#fff", fontWeight: "700" },
});
