import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import {
  ClerkLoaded,
  ClerkLoading,
  ClerkProvider,
  SignedIn,
  SignedOut,
} from "@clerk/clerk-expo";
import { tokenCache } from "./src/lib/tokenCache";
import { SignInScreen } from "./src/screens/SignInScreen";
import { HomeScreen } from "./src/screens/HomeScreen";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

export default function App() {
  if (!publishableKey) {
    return (
      <View style={styles.center}>
        <Text style={styles.warn}>
          Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.{"\n"}
          Copy .env.example → .env and add your Clerk key.
        </Text>
        <StatusBar style="auto" />
      </View>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ClerkLoading>
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      </ClerkLoading>
      <ClerkLoaded>
        <SignedIn>
          <HomeScreen />
        </SignedIn>
        <SignedOut>
          <SignInScreen />
        </SignedOut>
      </ClerkLoaded>
      <StatusBar style="auto" />
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  warn: { textAlign: "center", color: "#cf222e", fontSize: 16 },
});
