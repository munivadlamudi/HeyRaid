import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Location from "expo-location";
import { RideMapView, type MapMarker } from "../../components/MapView";
import AddressSearch from "../../components/AddressSearch";
import { api, apiErrorMessage } from "../../api/client";
import { estimateFare } from "../../lib/fareEstimate";
import type { GeocodeResult } from "../../api/geocoding";
import type { RiderTabScreenProps } from "../../navigation/types";

type Props = RiderTabScreenProps<"RiderHome">;

const DEFAULT_CENTER = { lat: 37.7749, lng: -122.4194 };

interface Point {
  lat: number;
  lng: number;
  address: string;
}

export default function RiderHomeScreen({ navigation }: Props) {
  const [locationError, setLocationError] = useState<string | null>(null);
  const [pickup, setPickup] = useState<Point | null>(null);
  const [dropoff, setDropoff] = useState<Point | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationError("Location permission denied — using a default pickup location.");
        setPickup({ ...DEFAULT_CENTER, address: "Default pickup location" });
        return;
      }
      try {
        const pos = await Location.getCurrentPositionAsync({});
        setPickup({ lat: pos.coords.latitude, lng: pos.coords.longitude, address: "Current location" });
      } catch {
        setPickup({ ...DEFAULT_CENTER, address: "Default pickup location" });
      }
    })();
  }, []);

  function handleDropoffSelect(result: GeocodeResult) {
    setDropoff({ lat: result.lat, lng: result.lng, address: result.displayName });
  }

  function handlePickupSelect(result: GeocodeResult) {
    setPickup({ lat: result.lat, lng: result.lng, address: result.displayName });
  }

  async function handleRequestRide() {
    if (!pickup || !dropoff) return;
    setRequesting(true);
    setError(null);
    try {
      const { data } = await api.post("/rides", { pickup, dropoff });
      navigation.navigate("RideTracking", { rideId: data.ride.id });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setRequesting(false);
    }
  }

  const center = pickup ?? DEFAULT_CENTER;
  const markers: MapMarker[] = [];
  if (pickup) markers.push({ id: "pickup", lat: pickup.lat, lng: pickup.lng, kind: "user", label: "Pickup" });
  if (dropoff) markers.push({ id: "dropoff", lat: dropoff.lat, lng: dropoff.lng, kind: "pin", color: "#111", label: "Dropoff" });

  const preview = pickup && dropoff ? estimateFare(pickup, dropoff) : null;

  return (
    <View style={styles.container}>
      <RideMapView
        centerLat={center.lat}
        centerLng={center.lng}
        markers={markers}
        route={pickup && dropoff ? [pickup, dropoff] : undefined}
        style={styles.map}
      />

      <View style={styles.panel}>
        {!pickup ? (
          <ActivityIndicator />
        ) : (
          <>
            {locationError && <Text style={styles.warning}>{locationError}</Text>}
            <Text style={styles.label}>Pickup</Text>
            <AddressSearch placeholder={pickup.address} onSelect={handlePickupSelect} />

            <Text style={[styles.label, { marginTop: 12 }]}>Where to?</Text>
            <AddressSearch placeholder="Search destination" onSelect={handleDropoffSelect} />

            {preview && (
              <View style={styles.estimateRow}>
                <Text style={styles.estimateText}>{preview.distanceKm.toFixed(1)} km</Text>
                <Text style={styles.estimateFare}>${preview.fare.toFixed(2)} est.</Text>
              </View>
            )}

            {error && <Text style={styles.error}>{error}</Text>}

            <TouchableOpacity
              style={[styles.requestButton, (!dropoff || requesting) && styles.requestButtonDisabled]}
              disabled={!dropoff || requesting}
              onPress={handleRequestRide}
            >
              {requesting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.requestButtonText}>Request Ride</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  panel: {
    padding: 16,
    paddingBottom: 24,
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  label: { fontSize: 12, fontWeight: "700", color: "#666", textTransform: "uppercase", marginBottom: 6 },
  warning: { color: "#b8860b", fontSize: 12, marginBottom: 8 },
  estimateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    padding: 12,
    backgroundColor: "#f7f7f7",
    borderRadius: 10,
  },
  estimateText: { fontSize: 14, color: "#444" },
  estimateFare: { fontSize: 16, fontWeight: "700" },
  requestButton: {
    backgroundColor: "#111",
    borderRadius: 10,
    padding: 16,
    alignItems: "center",
    marginTop: 16,
  },
  requestButtonDisabled: { opacity: 0.4 },
  requestButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  error: { color: "#c0392b", marginTop: 10, textAlign: "center" },
});
