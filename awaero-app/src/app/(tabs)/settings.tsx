import { useCallback, useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reveal from "@/components/Reveal";
import { COLORS } from "@/lib/theme";
import { router } from "expo-router";
import { checkWifiPath, diagnose, reconnect, signOut, setHost, useSystem, type Diag } from "@/lib/useSystem";

type Wifi = { ip: string | null; ok: boolean } | "checking" | null;

export default function Settings() {
  const insets = useSafeAreaInsets();
  const { host, typed, status, state, candidates, paths } = useSystem();
  const [draft, setDraft] = useState(typed);
  const [wifi, setWifi] = useState<Wifi>(null);
  const [diag, setDiag] = useState<Diag | "running" | null>(null);

  const run = useCallback(() => checkWifiPath().then(setWifi), []);
  const check = useCallback(() => {
    setWifi("checking");
    void run();
  }, [run]);

  // Answer the cable question on open, not in the middle of a demo.
  useEffect(() => {
    if (status === "ok") void run();
  }, [status, run]);

  const line =
    status === "ok"
      ? `Connected to ${host}. Data source: ${state?.source === "replay" ? "replay fixture" : "live log"}.`
      : status === "unreachable"
        ? "Cannot reach the Mac. Check that this phone is on the same WiFi, that iPhone Settings, Awaero, Local Network is switched on, and that state_server.py is running."
        : "Looking for the Mac...";

  return (
    <Reveal>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      <Text style={styles.title}>Settings</Text>
      <Text style={[styles.status, status === "ok" && { color: "#15803d" }]}>{line}</Text>

      <Text style={styles.label}>Connections</Text>
      <View style={styles.card}>
        {paths.length === 0 && <Text style={styles.cardText}>Looking...</Text>}
        {paths.map((p) => (
          <Text key={p.host} style={[styles.cardText, p.ok ? { color: "#15803d", fontWeight: p.host === host ? "700" : "400" } : { color: COLORS.subtle }]}>
            {p.kind === "cable" ? "USB cable" : p.kind === "wifi" ? "WiFi" : "Mac name"} {p.host}: {p.ok ? `connected, ${p.ms} ms${p.host === host ? " (in use)" : ""}` : "not answering"}
          </Text>
        ))}
        <Text style={styles.help}>The app checks every path about once a second. If the one in use stops, it switches to another by itself. The USB cable is preferred when it is plugged in.</Text>
      </View>

      <Text style={styles.label}>Wireless check</Text>
      <View style={styles.card}>
        {status !== "ok" ? (
          <Text style={styles.cardText}>Not connected to the Mac right now, so there is nothing to check here. Use the Connection check below.</Text>
        ) : wifi === "checking" ? (
          <Text style={styles.cardText}>Checking...</Text>
        ) : wifi === null ? (
          <Text style={styles.cardText}>Connect first, then this tells you if the cable is needed.</Text>
        ) : wifi.ok ? (
          <Text style={[styles.cardText, { color: "#15803d", fontWeight: "700" }]}>
            Reachable at {wifi.ip} over WiFi. The USB cable is not needed.
          </Text>
        ) : (
          <Text style={[styles.cardText, { color: "#b45309", fontWeight: "700" }]}>
            {wifi.ip
              ? `Not reachable at the Mac's WiFi address ${wifi.ip}. This phone is not on the same WiFi as the Mac, so the app is running over the USB cable and will stop when it is unplugged.`
              : "The Mac's WiFi address is not known yet. Connect once, then check again."}
          </Text>
        )}
        <Pressable style={({ pressed }) => [styles.minor, pressed && { opacity: 0.6 }]} onPress={check}>
          <Text style={styles.minorText}>Check again</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Connection check</Text>
      <View style={styles.card}>
        {diag === "running" && <Text style={styles.cardText}>Checking...</Text>}
        {diag && diag !== "running" && (
          <>
            <Text style={styles.cardText}>Phone network: {diag.net}{diag.phoneIp ? `, address ${diag.phoneIp}` : ""}</Text>
            {diag.tries.map((t) => (
              <Text key={t.host} style={[styles.cardText, { color: t.ok ? "#15803d" : "#b45309" }]}>
                {t.ok ? "OK" : "No"}  {t.host}: {t.why}
              </Text>
            ))}
            <Text style={[styles.cardText, { fontWeight: "700" }]}>{diag.hint}</Text>
          </>
        )}
        {!diag && <Text style={styles.cardText}>Shows why the phone can or cannot reach the Mac.</Text>}
        <Pressable style={({ pressed }) => [styles.minor, pressed && { opacity: 0.6 }]} onPress={() => { setDiag("running"); void diagnose().then(setDiag); }}>
          <Text style={styles.minorText}>Run the check</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Saved logs</Text>
      <View style={styles.card}>
        <Text style={styles.cardText}>Logs are saved on this phone whenever it connects, so you can still read them with no connection.</Text>
        <Pressable style={({ pressed }) => [styles.minor, pressed && { opacity: 0.6 }]} onPress={() => router.push("/logs" as never)}>
          <Text style={styles.minorText}>Open saved logs</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Addresses the app will try</Text>
      <View style={styles.card}>
        {candidates.map((c) => (
          <Text key={c} style={[styles.cardText, c === host && { color: "#15803d", fontWeight: "700" }]}>
            {c}
            {c === host ? "  (in use)" : ""}
          </Text>
        ))}
        <Pressable style={({ pressed }) => [styles.minor, pressed && { opacity: 0.6 }]} onPress={reconnect}>
          <Text style={styles.minorText}>Search again</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Mac address (optional)</Text>
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        placeholder="leave empty to find it automatically"
        placeholderTextColor={COLORS.subtle}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        onSubmitEditing={() => setHost(draft)}
      />
      <Pressable style={({ pressed }) => [styles.save, pressed && { opacity: 0.7 }]} onPress={() => { Keyboard.dismiss(); void setHost(draft); }}>
        <Text style={styles.saveText}>Save</Text>
      </Pressable>

      <Text style={styles.help}>
        The app finds the Mac by itself: it remembers the WiFi address and the Bonjour name that
        state_server.py reports, and tries them all on every reconnect. Only type an address if
        that fails. On the Mac, run python state_server.py.
      </Text>
      <Pressable accessibilityRole="button" style={styles.save} onPress={() => void signOut()}>
        <Text style={styles.saveText}>Sign out</Text>
      </Pressable>
    </ScrollView>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.muted, marginLeft: 4, marginTop: 6 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 16, gap: 8 },
  cardText: { fontSize: 15, color: COLORS.ink, lineHeight: 21 },
  input: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    color: COLORS.ink,
  },
  save: { backgroundColor: COLORS.ink, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  minor: { alignSelf: "flex-start", paddingVertical: 4 },
  minorText: { fontSize: 15, fontWeight: "700", color: "#1d4ed8" },
  status: { fontSize: 14, fontWeight: "600", color: "#b45309", marginLeft: 4, lineHeight: 20 },
  help: { fontSize: 13, color: COLORS.subtle, marginLeft: 4, lineHeight: 19 },
});
