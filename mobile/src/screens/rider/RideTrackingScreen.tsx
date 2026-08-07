import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { RideMapView, type MapMarker } from "../../components/MapView";
import { api, apiErrorMessage } from "../../api/client";
import { getSocket } from "../../api/sockets";
import type { RiderStackParamList } from "../../navigation/types";
import type { Ride } from "../../types";

type Props = NativeStackScreenProps<RiderStackParamList, "RideTracking">;

const STATUS_COPY: Record<Ride["status"], string> = {
  REQUESTED: "Looking for a nearby driver…",
  ACCEPTED: "Your driver is on the way",
  ARRIVED: "Your driver has arrived",
  IN_PROGRESS: "Trip in progress",
  COMPLETED: "Trip completed",
  CANCELLED: "Ride cancelled",
};

export default function RideTrackingScreen({ route, navigation }: Props) {
  const { rideId } = route.params;
  const [ride, setRide] = useState<Ride | null>(null);
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const rideRef = useRef<Ride | null>(null);

  const loadRide = useCallback(async () => {
    const { data } = await api.get(`/rides/${rideId}`);
    setRide(data.ride);
    rideRef.current = data.ride;
    if (data.ride.driver) setDriverPos({ lat: data.ride.driver.currentLat, lng: data.ride.driver.currentLng });
    setLoading(false);
  }, [rideId]);

  useEffect(() => {
    loadRide().catch((err) => Alert.alert("Error", apiErrorMessage(err)));
  }, [loadRide]);

  useFocusEffect(
    useCallback(() => {
      const socket = getSocket();
      if (!socket) return;
      socket.emit("ride:subscribe", rideId);

      const onRideUpdated = (payload: Ride) => {
        if (payload.id !== rideId) return;
        setRide(payload);
        rideRef.current = payload;
      };
      const onDriverLocation = (payload: { driverProfileId: string; lat: number; lng: number }) => {
        if (rideRef.current?.driverProfileId === payload.driverProfileId) {
          setDriverPos({ lat: payload.lat, lng: payload.lng });
        }
      };

      socket.on("ride:updated", onRideUpdated);
      socket.on("driver:location", onDriverLocation);

      return () => {
        socket.emit("ride:unsubscribe", rideId);
        socket.off("ride:updated", onRideUpdated);
        socket.off("driver:location", onDriverLocation);
      };
    }, [rideId]),
  );

  async function handleCancel() {
    try {
      await api.post(`/rides/${rideId}/cancel`);
      navigation.goBack();
    } catch (err) {
      Alert.alert("Could not cancel", apiErrorMessage(err));
    }
  }

  async function handlePay() {
    setPaying(true);
    try {
      const { data } = await api.post("/payments/create-checkout-session", { rideId });
      await WebBrowser.openBrowserAsync(data.checkoutUrl);
    } catch (err) {
      Alert.alert("Payment unavailable", apiErrorMessage(err));
    } finally {
      setPaying(false);
    }
  }

  if (loading || !ride) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const markers: MapMarker[] = [
    { id: "pickup", lat: ride.pickupLat, lng: ride.pickupLng, kind: "user", label: "Pickup" },
    { id: "dropoff", lat: ride.dropoffLat, lng: ride.dropoffLng, kind: "pin", label: "Dropoff" },
  ];
  if (driverPos) markers.push({ id: "driver", lat: driverPos.lat, lng: driverPos.lng, kind: "car", label: "Driver" });

  const canCancel = ride.status === "REQUESTED" || ride.status === "ACCEPTED";
  const isCompleted = ride.status === "COMPLETED";
  const isPaid = ride.payment?.status === "PAID";

  return (
    <View style={styles.container}>
      <RideMapView centerLat={ride.pickupLat} centerLng={ride.pickupLng} markers={markers} style={styles.map} />

      <View style={styles.panel}>
        <Text style={styles.status}>{STATUS_COPY[ride.status]}</Text>

        {ride.driver && (
          <Text style={styles.driverInfo}>
            {ride.driver.user?.name} · {ride.driver.vehicleMake} {ride.driver.vehicleModel} ({ride.driver.plate}) · ⭐
            {ride.driver.rating.toFixed(1)}
          </Text>
        )}

        <View style={styles.fareRow}>
          <Text style={styles.fareLabel}>{isCompleted ? "Final fare" : "Estimated fare"}</Text>
          <Text style={styles.fareValue}>${(ride.fareFinal ?? ride.fareEstimate).toFixed(2)}</Text>
        </View>

        {canCancel && (
          <TouchableOpacity style={styles.secondaryButton} onPress={handleCancel}>
            <Text style={styles.secondaryButtonText}>Cancel ride</Text>
          </TouchableOpacity>
        )}

        {isCompleted && !isPaid && (
          <TouchableOpacity style={styles.primaryButton} onPress={handlePay} disabled={paying}>
            {paying ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Pay now</Text>}
          </TouchableOpacity>
        )}

        {isCompleted && isPaid && <Text style={styles.paidBadge}>✓ Paid</Text>}

        {isCompleted && (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate("RateDriver", { rideId })}
          >
            <Text style={styles.secondaryButtonText}>Rate this trip</Text>
          </TouchableOpacity>
        )}

        {ride.status === "CANCELLED" && (
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.primaryButtonText}>Back home</Text>
          </TouchableOpacity>
        )}
      </View>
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
  status: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  driverInfo: { fontSize: 13, color: "#555", marginBottom: 12 },
  fareRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#f7f7f7",
    borderRadius: 10,
    marginBottom: 12,
  },
  fareLabel: { fontSize: 13, color: "#666" },
  fareValue: { fontSize: 16, fontWeight: "700" },
  primaryButton: { backgroundColor: "#111", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 8 },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },
  secondaryButtonText: { color: "#111", fontSize: 15, fontWeight: "600" },
  paidBadge: { color: "#1a7f37", fontWeight: "700", textAlign: "center", marginTop: 8 },
});
