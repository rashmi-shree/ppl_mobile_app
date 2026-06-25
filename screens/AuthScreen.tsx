import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { login, register, type AuthUser } from "../lib/auth";

type Mode = "signin" | "signup";

interface Props {
  onAuth: (user: AuthUser) => void;
}

export default function AuthScreen({ onAuth }: Props) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const user =
        mode === "signup"
          ? await register(email, password)
          : await login(email, password);
      if (mode === "signup") setMsg("Account created — you're in!");
      onAuth(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode((m) => (m === "signin" ? "signup" : "signin"));
    setError("");
    setMsg("");
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>PPL Program</Text>
          <Text style={styles.subtitle}>
            {mode === "signin"
              ? "Sign in to your account"
              : "Create your account"}
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="#666"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            editable={!busy}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor="#666"
            secureTextEntry
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            editable={!busy}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {msg ? <Text style={styles.successMsg}>{msg}</Text> : null}

          <TouchableOpacity
            style={[styles.btn, busy && styles.btnDisabled]}
            onPress={submit}
            disabled={busy}
            activeOpacity={0.8}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>
                {mode === "signin" ? "Sign in" : "Sign up"}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={switchMode} style={styles.switchRow}>
            <Text style={styles.switchText}>
              {mode === "signin"
                ? "New here? Create an account"
                : "Already have an account? Sign in"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#0f1115" },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    backgroundColor: "#1a1d23",
    borderRadius: 16,
    padding: 28,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    marginBottom: 28,
  },
  label: {
    fontSize: 13,
    color: "#aaa",
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: "#252830",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#fff",
    borderWidth: 1,
    borderColor: "#2e3240",
  },
  error: {
    color: "#f87171",
    fontSize: 13,
    marginTop: 10,
    textAlign: "center",
  },
  successMsg: {
    color: "#4ade80",
    fontSize: 13,
    marginTop: 10,
    textAlign: "center",
  },
  btn: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 22,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  switchRow: { marginTop: 20, alignItems: "center" },
  switchText: { color: "#6366f1", fontSize: 14 },
});
