import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RideMapView, type MapMarker } from "../../components/MapView";
import { api, apiErrorMessage } from "../../api/client";
import { getSocket } from "../../api/sockets";
import type { DriverStackParamList } from "../../navigation/types";
import type { Ride, RideStatus } from "../../types";

type Props = NativeStackScreenProps<DriverStackParamList, "ActiveTrip">;

const NEXT_STATUS: Partial<Record<RideStatus, { next: RideStatus; label: string }>> = {
  ACCEPTED: { next: "ARRIVED", label: "I've arrived at pickup" },
  ARRIVED: { next: "IN_PROGRESS", label: "Start trip" },
  IN_PROGRESS: { next: "COMPLETED", label: "Complete trip" },
};

export default function ActiveTripScreen({ route, navigation }: Props) {
  const { rideId } = route.params;
  const [ride, setRide] = useState<Ride | null>(null);
  const [advancing, setAdvancing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await api.get(`/rides/${rideId}`);
    setRide(data.ride);
  }, [rideId]);

  useFocusEffect(
    useCallback(() => {
      load().catch((err) => Alert.alert("Error", apiErrorMessage(err)));
    }, [load]),
  );

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit("ride:subscribe", rideId);
    const onUpdated = (payload: Ride) => {
      if (payload.id === rideId) setRide(payload);
    };
    socket.on("ride:updated", onUpdated);
    return () => {
      socket.emit("ride:unsubscribe", rideId);
      socket.off("ride:updated", onUpdated);
    };
  }, [rideId]);

  async function handleAdvance() {
    if (!ride) return;
    const step = NEXT_STATUS[ride.status];
    if (!step) return;
    setAdvancing(true);
    try {
      const { data } = await api.post(`/rides/${rideId}/status`, { status: step.next });
      setRide(data.ride);
      if (step.next === "COMPLETED") {
        navigation.navigate("DriverTabs");
      }
    } catch (err) {
      Alert.alert("Could not update trip", apiErrorMessage(err));
    } finally {
      setAdvancing(false);
    }
  }

  if (!ride) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (ride.status === "CANCELLED") {
    return (
      <View style={styles.center}>
        <Text style={styles.cancelledText}>This ride was cancelled by the rider.</Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate("DriverTabs")}>
          <Text style={styles.primaryButtonText}>Back to dashboard</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const markers: MapMarker[] = [
    { id: "pickup", lat: ride.pickupLat, lng: ride.pickupLng, kind: "user", label: "Pickup" },
    { id: "dropoff", lat: ride.dropoffLat, lng: ride.dropoffLng, kind: "pin", label: "Dropoff" },
  ];
  const step = NEXT_STATUS[ride.status];

  return (
    <View style={styles.container}>
      <RideMapView centerLat={ride.pickupLat} centerLng={ride.pickupLng} markers={markers} style={styles.map} />

      <View style={styles.panel}>
        <Text style={styles.riderName}>{ride.rider?.name}</Text>
        <Text style={styles.address}>Pickup: {ride.pickupAddress}</Text>
        <Text style={styles.address}>Dropoff: {ride.dropoffAddress}</Text>
        <Text style={styles.fare}>${ride.fareEstimate.toFixed(2)}</Text>

        {step && (
          <TouchableOpacity style={styles.primaryButton} onPress={handleAdvance} disabled={advancing}>
            {advancing ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{step.label}</Text>}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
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
  riderName: { fontSize: 18, fontWeight: "700", marginBottom: 6 },
  address: { fontSize: 13, color: "#555", marginBottom: 2 },
  fare: { fontSize: 20, fontWeight: "700", marginTop: 10, marginBottom: 14 },
  primaryButton: { backgroundColor: "#111", borderRadius: 10, padding: 16, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  cancelledText: { fontSize: 16, textAlign: "center", marginBottom: 20, color: "#c0392b" },
});
