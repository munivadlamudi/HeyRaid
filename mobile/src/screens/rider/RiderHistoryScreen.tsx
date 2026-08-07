import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import type { RiderTabScreenProps } from "../../navigation/types";
import type { Ride } from "../../types";

type Props = RiderTabScreenProps<"RiderHistory">;

export default function RiderHistoryScreen({ navigation }: Props) {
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
      ListEmptyComponent={<Text style={styles.empty}>No rides yet — request your first ride!</Text>}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => {
            if (item.status !== "CANCELLED") navigation.navigate("RideTracking", { rideId: item.id });
          }}
        >
          <View style={styles.cardRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.dropoffAddress}
            </Text>
            <Text style={styles.cardFare}>${(item.fareFinal ?? item.fareEstimate).toFixed(2)}</Text>
          </View>
          <Text style={styles.cardSubtitle} numberOfLines={1}>
            from {item.pickupAddress}
          </Text>
          <View style={styles.cardFooter}>
            <Text style={[styles.badge, badgeStyle(item.status)]}>{item.status.replace("_", " ")}</Text>
            <Text style={styles.date}>{new Date(item.requestedAt).toLocaleString()}</Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

function badgeStyle(status: Ride["status"]) {
  if (status === "COMPLETED") return { backgroundColor: "#e6f4ea", color: "#1a7f37" };
  if (status === "CANCELLED") return { backgroundColor: "#fdecea", color: "#c0392b" };
  return { backgroundColor: "#fff4e5", color: "#b8860b" };
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16 },
  empty: { textAlign: "center", color: "#999", marginTop: 60 },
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
  cardSubtitle: { fontSize: 12, color: "#777", marginTop: 2 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  badge: { fontSize: 10, fontWeight: "700", paddingVertical: 3, paddingHorizontal: 8, borderRadius: 20, overflow: "hidden" },
  date: { fontSize: 11, color: "#999" },
});
