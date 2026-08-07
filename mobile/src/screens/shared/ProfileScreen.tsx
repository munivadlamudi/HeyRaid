import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuthStore } from "../../store/authStore";
import { disconnectSocket } from "../../api/sockets";

export default function ProfileScreen() {
  const { user, driverProfile, logout } = useAuthStore();

  return (
    <View style={styles.container}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() ?? "?"}</Text>
      </View>
      <Text style={styles.name}>{user?.name}</Text>
      <Text style={styles.email}>{user?.email}</Text>
      <Text style={styles.roleBadge}>{user?.role}</Text>

      {driverProfile && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Vehicle</Text>
          <Text style={styles.cardLine}>
            {driverProfile.vehicleMake} {driverProfile.vehicleModel}
          </Text>
          <Text style={styles.cardLine}>Plate: {driverProfile.plate}</Text>
          <Text style={styles.cardLine}>Rating: ⭐ {driverProfile.rating.toFixed(1)}</Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={() => {
          disconnectSocket();
          logout();
        }}
      >
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 24, paddingTop: 60, backgroundColor: "#fff" },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#111",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "700" },
  name: { fontSize: 20, fontWeight: "700" },
  email: { fontSize: 14, color: "#666", marginTop: 2 },
  roleBadge: {
    marginTop: 10,
    fontSize: 11,
    fontWeight: "700",
    color: "#555",
    backgroundColor: "#f0f0f0",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  card: {
    width: "100%",
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
  },
  cardTitle: { fontSize: 12, fontWeight: "700", color: "#999", marginBottom: 6, textTransform: "uppercase" },
  cardLine: { fontSize: 14, color: "#333", marginBottom: 2 },
  logoutButton: {
    marginTop: 40,
    borderWidth: 1,
    borderColor: "#c0392b",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 32,
  },
  logoutText: { color: "#c0392b", fontWeight: "700" },
});
