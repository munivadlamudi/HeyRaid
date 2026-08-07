import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import type { Ride } from "../../types";

export default function DriverHistoryScreen() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await api.get("/rides");
    setRides(data.rides);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const totalEarnings = rides
    .filter((r) => r.status === "COMPLETED")
    .reduce((sum, r) => sum + (r.fareFinal ?? 0), 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={rides}
      keyExtractor={(r) => r.id}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Total earnings</Text>
          <Text style={styles.summaryValue}>${totalEarnings.toFixed(2)}</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>No trips yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.rider?.name ?? "Rider"}
            </Text>
            <Text style={styles.cardFare}>${(item.fareFinal ?? item.fareEstimate).toFixed(2)}</Text>
          </View>
          <Text style={styles.cardSubtitle} numberOfLines={1}>
            {item.pickupAddress} → {item.dropoffAddress}
          </Text>
          <Text style={styles.date}>{new Date(item.requestedAt).toLocaleString()}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16 },
  empty: { textAlign: "center", color: "#999", marginTop: 60 },
  summary: { backgroundColor: "#111", borderRadius: 14, padding: 20, marginBottom: 16, alignItems: "center" },
  summaryLabel: { color: "#bbb", fontSize: 12, textTransform: "uppercase" },
  summaryValue: { color: "#fff", fontSize: 32, fontWeight: "800", marginTop: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
  },
  cardRow: { flexDirection: "row", justifyContent: "space-between" },
  cardTitle: { fontSize: 15, fontWeight: "700", flex: 1, marginRight: 8 },
  cardFare: { fontSize: 15, fontWeight: "700" },
  cardSubtitle: { fontSize: 12, color: "#777", marginTop: 4 },
  date: { fontSize: 11, color: "#999", marginTop: 6 },
});
