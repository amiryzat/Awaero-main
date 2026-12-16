import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import CameraFeed from "@/components/CameraFeed";
import FrameViewer from "@/components/FrameViewer";
import ProgressTile from "@/components/ProgressTile";
import ReplayBanner from "@/components/ReplayBanner";
import RoomStatus, { startHint } from "@/components/RoomStatus";
import { CARD_SHADOW, COLORS, PROFILE_THEME } from "@/lib/theme";
import { authHeaders, baseUrl, getJson, sendJson, useSystem } from "@/lib/useSystem";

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
  const { state, status, host, problem, current } = useSystem();
  const [info, setInfo] = useState<Info | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  // The opened row as it was when tapped: if the list changes meanwhile, Remove must still
  // mean the picture on screen.
  const [open, setOpen] = useState<{ label: string; files: string[]; at: number } | null>(null);
  const connected = status === "ok";
  // Not only info.live: the last frame stays fresh on the Mac for 5 s after a stop.
  const live = connected && !!state?.online && (info?.live ?? false);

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

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(id);
  }, [flash]);

  const capture = async (label: string) => {
    setBusy(true);
    try {
      const res = await sendJson<{ counts: Record<string, number> }>("POST", "/capture", { label });
      setFlash({ ok: true, text: "Saved" });
      setInfo((i) => (i ? { ...i, counts: res.counts } : i));
      void refresh(); // bring the new picture into the row below now, not at the next poll
    } catch {
      setFlash({ ok: false, text: "Not saved. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const del = (file: string) =>
    sendJson("DELETE", `/capture?file=${encodeURIComponent(file)}`).then(refresh);

  const source = (file: string) => ({ uri: `${baseUrl(host)}/eval/${encodeURIComponent(file)}`, headers: authHeaders(host) });
  const total = info ? Object.values(info.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ReplayBanner state={state} />

      <View style={[styles.card, { gap: 14 }]}>
        <RoomStatus current={current} problem={startHint(problem)} idleName="Not ready to capture" />
        <CameraFeed on={connected && !!state?.online && state.source !== "replay"} stoppedAt={0} />
      </View>

      <View style={styles.titleRow}>
        <Text style={styles.sectionTitle}>Capture a frame</Text>
        {flash && <Text accessibilityRole="alert" style={[styles.flash, { color: flash.ok ? "#15803d" : "#e46a46" }]}>{flash.text}</Text>}
      </View>
      <View style={styles.grid}>
        {ACTIVITIES.map((a) => (
          <ProgressTile
            key={a.id}
            name={a.label}
            sub={a.sub}
            count={info ? (info.counts[a.id] ?? 0) : null}
            target={TARGET}
            color={a.color}
            disabled={busy || !live}
            action={`Capture a frame: ${a.label}`}
            onPress={() => void capture(a.id)}
          />
        ))}
      </View>

      {total > 0 && (
        <>
          <Text style={styles.sectionTitle}>Captured frames</Text>
          <View style={[styles.card, { gap: 16 }]}>
            {ACTIVITIES.map((a) => {
              const files = info?.files[a.id] ?? [];
              if (files.length === 0) return null;
              return (
                <View key={a.id}>
                  <View style={styles.rowHead}>
                    <Text style={styles.rowLabel}>{a.label}</Text>
                    <Text style={styles.rowCount}>{files.length}</Text>
                  </View>
                  {/* Runs to the card's edges, so a cut-off picture shows there is more. */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripIn}>
                    {files.map((file, i) => (
                      <Pressable
                        key={file}
                        onPress={() => setOpen({ label: a.label, files, at: i })}
                        accessibilityRole="button"
                        accessibilityLabel={`${a.label} frame ${i + 1}. Open to check or remove it`}
                        style={({ pressed }) => pressed && { opacity: 0.6 }}
                      >
                        <Image source={source(file)} style={styles.thumb} />
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              );
            })}
          </View>
          <Text style={styles.hint}>Tap a picture to check it or remove it.</Text>
        </>
      )}

      {open && (
        <FrameViewer label={open.label} files={open.files} start={open.at} source={source} onRemove={del} onClose={() => setOpen(null)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 120, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, ...CARD_SHADOW },
  titleRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#334155", marginTop: 2, marginLeft: 4 },
  flash: { fontSize: 14, fontWeight: "600", marginRight: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  rowHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  rowLabel: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  rowCount: { fontSize: 13, color: COLORS.muted },
  strip: { marginHorizontal: -16, marginTop: 8 },
  stripIn: { paddingHorizontal: 16, gap: 8 },
  thumb: { width: 128, height: 72, borderRadius: 10, backgroundColor: COLORS.chip },
  hint: { fontSize: 12, lineHeight: 17, color: COLORS.muted, marginHorizontal: 4, marginTop: -6 },
});
