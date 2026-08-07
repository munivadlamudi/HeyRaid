import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, apiErrorMessage } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import type { AuthStackParamList } from "../../navigation/types";
import type { Role } from "../../types";

type Props = NativeStackScreenProps<AuthStackParamList, "Signup">;

export default function SignupScreen({ navigation }: Props) {
  const [role, setRole] = useState<Role>("RIDER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setSession = useAuthStore((s) => s.setSession);

  async function handleSignup() {
    setLoading(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { name, email: email.trim(), phone, password, role };
      if (role === "DRIVER") {
        body.vehicle = { make: vehicleMake, model: vehicleModel, plate };
      }
      const { data } = await api.post("/auth/signup", body);
      await setSession(data.token, data.user, null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Create account</Text>

        <View style={styles.roleRow}>
          {(["RIDER", "DRIVER"] as Role[]).map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.roleButton, role === r && styles.roleButtonActive]}
              onPress={() => setRole(r)}
            >
              <Text style={[styles.roleButtonText, role === r && styles.roleButtonTextActive]}>
                {r === "RIDER" ? "I need a ride" : "I want to drive"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />
        <TextInput
          style={styles.input}
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput style={styles.input} placeholder="Phone (optional)" value={phone} onChangeText={setPhone} />
        <TextInput
          style={styles.input}
          placeholder="Password (min 8 characters)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {role === "DRIVER" && (
          <>
            <TextInput
              style={styles.input}
              placeholder="Vehicle make (e.g. Toyota)"
              value={vehicleMake}
              onChangeText={setVehicleMake}
            />
            <TextInput
              style={styles.input}
              placeholder="Vehicle model (e.g. Camry)"
              value={vehicleModel}
              onChangeText={setVehicleModel}
            />
            <TextInput style={styles.input} placeholder="License plate" value={plate} onChangeText={setPlate} />
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity style={styles.button} onPress={handleSignup} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign Up</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("Login")}>
          <Text style={styles.link}>Already have an account? Log in</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#fff" },
  container: { padding: 24, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 24, textAlign: "center" },
  roleRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
  roleButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
  },
  roleButtonActive: { backgroundColor: "#111", borderColor: "#111" },
  roleButtonText: { fontSize: 13, fontWeight: "600", color: "#333" },
  roleButtonTextActive: { color: "#fff" },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    fontSize: 16,
  },
  button: { backgroundColor: "#111", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  link: { color: "#111", textAlign: "center", marginTop: 20, fontSize: 14, textDecorationLine: "underline" },
  error: { color: "#c0392b", marginBottom: 8, textAlign: "center" },
});
