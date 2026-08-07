import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useAuthStore } from "./src/store/authStore";
import { api } from "./src/api/client";
import { connectSocket, disconnectSocket } from "./src/api/sockets";
import AuthNavigator from "./src/navigation/AuthNavigator";
import RiderNavigator from "./src/navigation/RiderNavigator";
import DriverNavigator from "./src/navigation/DriverNavigator";

export default function App() {
  const { token, user, hydrated, hydrate, setSession, logout } = useAuthStore();
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Restores a persisted session on cold start by re-fetching the profile
  // for a stored token. Does nothing once a session is already established
  // via login/signup (user is already set), so it never fights with the
  // socket-lifecycle effect below over reconnecting.
  useEffect(() => {
    if (!hydrated) return;
    if (!token || user) {
      setBootstrapping(false);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get("/auth/me");
        await setSession(token, data.user, data.driverProfile);
      } catch {
        await logout();
      } finally {
        setBootstrapping(false);
      }
    })();
  }, [hydrated, token, user]);

  // Single source of truth for the socket connection lifecycle, keyed only
  // on token so login/signup/restore/logout each trigger exactly one
  // connect-or-disconnect instead of racing multiple call sites.
  useEffect(() => {
    if (token) {
      connectSocket(token);
    } else {
      disconnectSocket();
    }
  }, [token]);

  if (!hydrated || bootstrapping) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      {!user ? <AuthNavigator /> : user.role === "DRIVER" ? <DriverNavigator /> : <RiderNavigator />}
    </NavigationContainer>
  );
}
