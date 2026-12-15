import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { setHost, signIn, useSystem } from "@/lib/useSystem";
import { COLORS } from "@/lib/theme";
import { Logo } from "./LaunchLogo";

export default function SignIn() {
  const { host, typed } = useSystem();
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    if (pending || !password || !host) return;
    setPending(true);
    setError("");
    try {
      await signIn(password);
    } catch (e) {
      setError(String(e).includes("401") ? "Incorrect password." : String(e).includes("429")
        ? "Too many attempts. Try again in a minute." : "Could not sign in. Check the Mac connection.");
    } finally {
      setPending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.bg }} behavior="padding">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Logo size={60} color={COLORS.ink} />
        <Text style={styles.title}>Sign in to Awaero</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: host ? "#8fc63f" : "#b45309" }} />
          <Text style={{ color: COLORS.ink }}>{host || "Looking for your Mac…"}</Text>
        </View>
        <TextInput style={styles.field} placeholder="Server password" accessibilityLabel="Server password"
          secureTextEntry autoCapitalize="none" autoCorrect={false} value={password}
          onChangeText={setPassword} onSubmitEditing={submit} returnKeyType="go" />
        {!!error && <Text accessibilityRole="alert" style={{ color: "#b91c1c" }}>{error}</Text>}
        <Pressable style={[styles.button, (!host || !password || pending) && { opacity: 0.55 }]}
          accessibilityRole="button" disabled={!host || !password || pending} onPress={submit}>
          <Text style={styles.action}>{pending ? "Signing in…" : "Sign in"}</Text>
        </Pressable>
        <Text style={styles.note}>On your Mac, open ~/.awaero/password.txt in Finder. This device stays signed in for 90 days.</Text>
        {address !== null && <TextInput style={styles.field} accessibilityLabel="Mac address"
          autoCapitalize="none" autoCorrect={false} placeholder="Leave blank for automatic discovery"
          value={address} onChangeText={setAddress} />}
        <Pressable accessibilityRole="button" style={{ paddingVertical: 14 }} onPress={() => {
          if (address === null) return setAddress(typed);
          void setHost(address);
          setAddress(null);
        }}>
          <Text style={{ fontWeight: "600", fontSize: 16 }}>{address === null ? "Change Mac address" : "Save address"}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 28, paddingVertical: 70, gap: 16 },
  title: { fontWeight: "700", fontSize: 32, letterSpacing: -1, color: COLORS.ink, marginTop: 14 },
  field: { backgroundColor: COLORS.card, color: COLORS.ink, borderRadius: 14, padding: 16, fontSize: 17 },
  button: { backgroundColor: COLORS.ink, alignItems: "center", borderRadius: 14, padding: 16 },
  action: { color: "#fff", fontSize: 17, fontWeight: "600" },
  note: { color: "#525252", fontSize: 14, lineHeight: 21 },
});
