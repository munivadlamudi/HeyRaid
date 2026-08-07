import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

// expo-secure-store has no web implementation (there's no OS keychain in a
// browser), so the web build — used only for our own sanity-check preview,
// not the real target platform — falls back to AsyncStorage's localStorage
// shim. Native builds (the actual Expo Go target) keep using the keychain.
export const secureStorage = {
  getItem: (key: string) => (Platform.OS === "web" ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key)),
  setItem: (key: string, value: string) =>
    Platform.OS === "web" ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value),
  deleteItem: (key: string) => (Platform.OS === "web" ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
