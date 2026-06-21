// Signed-in landing screen. Proves the full auth chain: it calls the protected
// backend /me endpoint with the Clerk session token and shows the result.
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth, useUser } from "@clerk/clerk-expo";
import { apiGet } from "../lib/api";

export function HomeScreen() {
  const { signOut, getToken } = useAuth();
  const { user } = useUser();
  const [backendId, setBackendId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function callBackend() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<{ clerk_user_id: string }>("/me", getToken);
      setBackendId(data.clerk_user_id);
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome 👋</Text>
      <Text style={styles.text}>{user?.primaryEmailAddress?.emailAddress}</Text>

      <TouchableOpacity style={styles.button} onPress={callBackend} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Call backend /me</Text>
        )}
      </TouchableOpacity>

      {backendId && <Text style={styles.ok}>Backend verified: {backendId}</Text>}
      {error && <Text style={styles.err}>Error: {error}</Text>}

      <TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => signOut()}>
        <Text style={styles.buttonText}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 14 },
  title: { fontSize: 28, fontWeight: "700", textAlign: "center" },
  text: { textAlign: "center", color: "#555" },
  button: { backgroundColor: "#1f6feb", padding: 14, borderRadius: 8, alignItems: "center" },
  secondary: { backgroundColor: "#888" },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  ok: { color: "#1a7f37", textAlign: "center" },
  err: { color: "#cf222e", textAlign: "center" },
});
