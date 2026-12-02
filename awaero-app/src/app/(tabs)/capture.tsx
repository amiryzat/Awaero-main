import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reveal from "@/components/Reveal";
import { TitleRow } from "@/components/InfoTip";
import ReplayBanner from "@/components/ReplayBanner";
import { shrinkOnScroll } from "@/lib/tabBarScroll";
import { CARD_SHADOW, COLORS, PROFILE_THEME } from "@/lib/theme";
import { baseUrl, getJson, sendJson, useSystem } from "@/lib/useSystem";

// Capture: build the VLM evaluation set from the phone. The server saves the
// current clean camera frame under the tapped label (eval_frames/). Mirrors the
// web dashboard's Capture screen; GET/POST/DELETE /capture is the contract.

const TARGET = 10;
const ACTIVITIES = [
  { id: "studying", label: "Studying", sub: "sitting at the desk", color: PROFILE_THEME.A.dot },
  { id: "resting", label: "Resting", sub: "lying on the bed", color: PROFILE_THEME.B.dot },
  { id: "standing", label: "Standing", sub: "moving around", color: PROFILE_THEME.T.dot },
  { id: "empty", label: "Empty", sub: "no one in frame", color: PROFILE_THEME.C.dot },
] as const;

type Info = { counts: Record<string, number>; files: Record<string, string[]>; live: boolean };

export default function Capture() {
  const insets = useSafeAreaInsets();
  const { state, status, host, problem } = useSystem();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const connected = status === "ok";
  const live = connected && (info?.live ?? false);

  const refresh = useCallback(
    () => getJson<Info>("/capture", host).then(setInfo).catch(() => setInfo(null)),
    [host],
  );

  useFocusEffect(
    useCallback(() => {
      if (!connected) return;
      void refresh();
      const id = setInterval(() => void refresh(), 3000);
      return () => clearInterval(id);
    }, [connected, refresh]),
  );

  // Polled stills at 2 fps, same as the Live tab.
  useFocusEffect(
    useCallback(() => {
      if (!live) {
        setUri(null);
        return;
      }
      let alive = true;
      let misses = 0;
      const id = setInterval(async () => {
        const next = `${baseUrl(host)}/frame.jpg?t=${Date.now()}`;
        const ok = await Image.prefetch(next).catch(() => false);
        if (!alive) return;
        if (ok) {
          misses = 0;
          setUri(next);
        } else if (++misses >= 3) setUri(null);
      }, 500);
      return () => {
        alive = false;
        clearInterval(id);
      };
    }, [host, live]),
  );

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(id);
  }, [flash]);

  const capture = async (label: string) => {
    setBusy(true);
    try {
      const res = await sendJson<{ counts: Record<string, number> }>("POST", "/capture", { label });
      setFlash({ ok: true, text: `Saved: ${label}` });
      setInfo((i) => (i ? { ...i, counts: res.counts } : i));
    } catch {
      setFlash({ ok: false, text: "Not saved. The Mac did not accept the frame." });
    } finally {
      setBusy(false);
    }
  };

  const del = (file: string) =>
    sendJson("DELETE", `/capture?file=${encodeURIComponent(file)}`).then(refresh).catch(() => {});

  const total = info ? Object.values(info.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <Reveal>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      {...shrinkOnScroll}
    >
      <TitleRow id="capture-camera" inline><Text style={styles.title}>Capture</Text></TitleRow>
      <ReplayBanner state={state} />
      {!connected && (
        <View style={styles.card}>
          <Text style={styles.caption}>{problem}</Text>
        </View>
      )}

      <View style={styles.preview}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" fadeDuration={0} />
        ) : (
          <View style={styles.offline}>
            <Text style={styles.offlineTitle}>Camera feed offline</Text>
            <Text style={styles.offlineSub}>start live_system.py on the Mac</Text>
          </View>
        )}
      </View>

      <Text style={styles.caption}>
        Get into the position, then tap the matching activity. The server saves the current frame under that label.
        Aim for {TARGET} of each.
      </Text>

      <View style={styles.grid}>
        {ACTIVITIES.map((a) => {
          const n = info?.counts[a.id];
          const done = n !== undefined && n >= TARGET;
          const off = busy || !live;
          return (
            <Pressable
              key={a.id}
              style={[styles.tile, off && { opacity: 0.5 }]}
              disabled={off}
              onPress={() => capture(a.id)}
            >
              <View style={styles.tileHead}>
                <View style={[styles.dot, { backgroundColor: a.color }]} />
                <Text style={styles.tileLabel}>{a.label}</Text>
              </View>
              <Text style={styles.caption}>{a.sub}</Text>
              <Text style={[styles.count, done && { color: PROFILE_THEME.A.text }]}>
                {n === undefined ? "Not yet measured" : done ? `done, ${n}` : `${n}/${TARGET}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.caption}>
        {info ? `${total} frame${total === 1 ? "" : "s"} captured` : "Not yet measured"}
        {" · "}
        {live ? "camera live" : "camera offline. Start live_system.py to capture frames."}
      </Text>

      {flash && (
        <View style={styles.card}>
          <Text style={[styles.flash, { color: flash.ok ? PROFILE_THEME.A.text : "#e46a46" }]}>{flash.text}</Text>
        </View>
      )}

      {total > 0 && (
        <View style={styles.card}>
          <TitleRow id="capture-review"><Text style={styles.cardTitle}>Review and fix labels</Text></TitleRow>
          <Text style={styles.caption}>Check each frame matches its label. Tap X to remove a bad one.</Text>
          {ACTIVITIES.map((a) => {
            const files = info?.files[a.id] ?? [];
            if (files.length === 0) return null;
            return (
              <View key={a.id} style={{ marginTop: 14 }}>
                <View style={styles.tileHead}>
                  <View style={[styles.dot, { backgroundColor: a.color }]} />
                  <Text style={styles.tileLabel}>{a.label}</Text>
                  <Text style={styles.caption}>{files.length}</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                  {files.map((file) => (
                    <View key={file} style={styles.thumbWrap}>
                      <Image
                        source={{ uri: `${baseUrl(host)}/eval/${encodeURIComponent(file)}` }}
                        style={styles.thumb}
                      />
                      <Pressable style={styles.del} onPress={() => del(file)} accessibilityLabel="delete frame">
                        <Text style={styles.delText}>X</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 16, paddingBottom: 120, gap: 14 },
  title: { fontSize: 30, fontWeight: "800", color: COLORS.ink },
  card: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, ...CARD_SHADOW },
  cardTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  caption: { fontSize: 13, color: COLORS.muted, lineHeight: 18 },
  preview: { aspectRatio: 16 / 9, borderRadius: 16, overflow: "hidden", backgroundColor: "#11161c" },
  offline: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  offlineTitle: { color: "#8a94a6", fontSize: 15, fontWeight: "600" },
  offlineSub: { color: "#8a94a6", fontSize: 12, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", flexGrow: 1, backgroundColor: COLORS.card, borderRadius: 16, padding: 14, ...CARD_SHADOW },
  tileHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  tileLabel: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  dot: { width: 10, height: 10, borderRadius: 5 },
  count: { fontSize: 12, fontWeight: "600", color: COLORS.muted, marginTop: 8 },
  flash: { fontSize: 14, fontWeight: "600" },
  thumbWrap: { marginRight: 10, paddingTop: 6, paddingRight: 6 },
  thumb: { width: 96, height: 72, borderRadius: 8, backgroundColor: "#11161c" },
  del: {
    position: "absolute", top: 0, right: 0, width: 24, height: 24, borderRadius: 12,
    backgroundColor: "#dc2626", alignItems: "center", justifyContent: "center",
  },
  delText: { color: "#fff", fontSize: 12, fontWeight: "800" },
});
