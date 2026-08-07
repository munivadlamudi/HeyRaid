import Constants from "expo-constants";

// When running in Expo Go, hostUri points at the Metro bundler's LAN address
// (e.g. "192.168.1.23:8081") — the same machine running the API server on
// port 4000. This lets a phone on the same Wi-Fi reach the backend without
// hardcoding an IP. Override with EXPO_PUBLIC_API_URL for tunnel/prod setups.
function detectLanApiUrl(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  const host = hostUri.split(":")[0];
  if (!host) return null;
  return `http://${host}:4000`;
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? detectLanApiUrl() ?? "http://localhost:4000";
