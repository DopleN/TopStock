// Minimal email + password auth using Clerk hooks. Handles both sign-in and
// sign-up (with email verification code). This is a Phase 0 proof of the auth
// flow — styling/UX is intentionally bare.
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSignIn, useSignUp } from "@clerk/clerk-expo";

type Mode = "signIn" | "signUp" | "verify";

export function SignInScreen() {
  const { signIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn();
  const { signUp, setActive: setSignUpActive, isLoaded: signUpLoaded } = useSignUp();

  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const ready = signInLoaded && signUpLoaded;

  async function handleSignIn() {
    if (!signIn) return;
    setBusy(true);
    try {
      const attempt = await signIn.create({ identifier: email, password });
      if (attempt.status === "complete") {
        await setSignInActive({ session: attempt.createdSessionId });
      } else {
        Alert.alert("Sign in incomplete", attempt.status ?? "unknown");
      }
    } catch (e: any) {
      Alert.alert("Sign in failed", e?.errors?.[0]?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp() {
    if (!signUp) return;
    setBusy(true);
    try {
      await signUp.create({ emailAddress: email, password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setMode("verify");
    } catch (e: any) {
      Alert.alert("Sign up failed", e?.errors?.[0]?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!signUp) return;
    setBusy(true);
    try {
      const attempt = await signUp.attemptEmailAddressVerification({ code });
      if (attempt.status === "complete") {
        await setSignUpActive({ session: attempt.createdSessionId });
      } else {
        Alert.alert("Verification incomplete", attempt.status ?? "unknown");
      }
    } catch (e: any) {
      Alert.alert("Verification failed", e?.errors?.[0]?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <View style={styles.container}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>TopStock</Text>

      {mode === "verify" ? (
        <>
          <Text style={styles.hint}>Enter the code sent to {email}</Text>
          <TextInput
            style={styles.input}
            placeholder="Verification code"
            keyboardType="number-pad"
            value={code}
            onChangeText={setCode}
          />
          <PrimaryButton label="Verify" onPress={handleVerify} busy={busy} />
        </>
      ) : (
        <>
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          {mode === "signIn" ? (
            <>
              <PrimaryButton label="Sign in" onPress={handleSignIn} busy={busy} />
              <Switcher
                prompt="No account?"
                action="Sign up"
                onPress={() => setMode("signUp")}
              />
            </>
          ) : (
            <>
              <PrimaryButton label="Create account" onPress={handleSignUp} busy={busy} />
              <Switcher
                prompt="Have an account?"
                action="Sign in"
                onPress={() => setMode("signIn")}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  busy,
}: {
  label: string;
  onPress: () => void;
  busy: boolean;
}) {
  return (
    <TouchableOpacity style={styles.button} onPress={onPress} disabled={busy}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
    </TouchableOpacity>
  );
}

function Switcher({
  prompt,
  action,
  onPress,
}: {
  prompt: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.switcher}>
      <Text style={styles.switcherText}>
        {prompt} <Text style={styles.link}>{action}</Text>
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 32, fontWeight: "700", textAlign: "center", marginBottom: 16 },
  hint: { textAlign: "center", color: "#555" },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: "#1f6feb",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  switcher: { alignItems: "center", marginTop: 8 },
  switcherText: { color: "#555" },
  link: { color: "#1f6feb", fontWeight: "600" },
});
