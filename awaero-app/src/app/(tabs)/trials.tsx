import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { Activity, Fragment, useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Capture from "@/components/Capture";
import ProgressTile from "@/components/ProgressTile";
import Reveal from "@/components/Reveal";
import ReplayBanner from "@/components/ReplayBanner";
import RoomStatus from "@/components/RoomStatus";
import { TRIAL_PATHS, TRIAL_TARGET, trialLabel, type TrialsReport } from "@/lib/state";
import { CARD_SHADOW, COLORS, pathColor } from "@/lib/theme";
import { arm, DELAYS, setDelay, undoLast, useTrials } from "@/lib/trials";
import { getJson, useSystem } from "@/lib/useSystem";

// Trials: the RO3 live-accuracy instrument (PRD 7.4), the same recorder as the
// web dashboard and the same trials.csv. Tap what the system SHOULD read, get
// into that state before the countdown ends, and the server scores its own
// decision at zero. This screen only sends the label and shows progress.

const GOOD = "#15803d";
const BAD = "#e46a46";
const POSTURES = TRIAL_PATHS.slice(0, 4);
const GESTURES = TRIAL_PATHS.slice(4);

export default function Trials() {
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<"Trials" | "Capture">("Trials");

  return (
    <Reveal>
      <View style={styles.screen}>
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <Text style={styles.title}>{panel}</Text>
          <View style={styles.segmented}>
            {(["Trials", "Capture"] as const).map((label) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected: panel === label }}
                style={[styles.segment, panel === label && styles.segmentOn]}
                onPress={() => setPanel(label)}
              >
                <Text style={[styles.segmentText, panel === label && styles.segmentTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {/* Keep each scroll position and stop the hidden panel's effects. */}
        <Activity mode={panel === "Trials" ? "visible" : "hidden"}>
          <TrialRecorder />
        </Activity>
        <Activity mode={panel === "Capture" ? "visible" : "hidden"}>
          <Capture />
        </Activity>
      </View>
    </Reveal>
  );
}

function TrialRecorder() {
  const { state, status, host, problem, current: cur } = useSystem();
  const { delay, pending, version } = useTrials();
  const [report, setReport] = useState<TrialsReport | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (status !== "ok") return;
    getJson<TrialsReport>("/trials", host)
      .then(setReport)
      .catch(() => {});
  }, [status, host]);

  // The 3 s poll picks up trials recorded from the web dashboard.
  useFocusEffect(
    useCallback(() => {
      load();
      const id = setInterval(load, 3000);
      return () => clearInterval(id);
    }, [load]),
  );
  // version bumps when this phone recorded or removed a trial: refresh at once.
  useEffect(load, [load, version]);

  const data = status === "ok" ? report : null;
  const replay = state?.source === "replay";
  // A trial is only evidence when it scores the LIVE system. Never against a
  // fixture, never while the system is down.
  const blocked = busy || !cur || replay || !!pending;
  const last = data?.rows[0];
  const undo = () => {
    if (!last) return;
    // This deletes a row of the RO3 dataset, so it has to be asked for twice.
    Alert.alert(
      "Remove the last trial?",
      `Expected ${trialLabel(last.expected)}, system read ${trialLabel(last.got)}. This deletes it from trials.csv on the Mac.`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await undoLast();
            } catch {
              Alert.alert("Not removed", "The Mac did not answer. The trial is still in trials.csv.");
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ReplayBanner state={state} />

      <View style={styles.card}>
        <RoomStatus
          current={cur}
          problem={problem === "System not running" ? "System not running. Press Start on Home." : problem}
          idleIcon="scan-outline"
          idleName="Not ready to record"
        />
        {replay && <Text style={[styles.caption, { marginTop: 10 }]}>Trials are only recorded against the live system.</Text>}
      </View>

      <Text style={styles.sectionTitle}>Capture delay</Text>
      <View style={styles.segmented}>
        {DELAYS.map((d) => (
          <Pressable key={d} style={[styles.segment, delay === d && styles.segmentOn]} onPress={() => setDelay(d)}>
            <Text style={[styles.segmentText, delay === d && styles.segmentTextOn]}>{d}s</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.caption, { marginLeft: 4 }]}>Use 20s for Unoccupied.</Text>

      {([["Record a posture", POSTURES], ["Record a gesture", GESTURES]] as const).map(([title, paths]) => (
        <Fragment key={title}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <View style={styles.grid}>
            {paths.map((p) => (
              <ProgressTile
                key={p.id}
                name={p.label}
                sub={p.sub}
                count={data ? (data.per_path[p.id]?.n ?? 0) : null}
                target={TRIAL_TARGET}
                color={pathColor(p.id)}
                disabled={blocked}
                action={`Record a trial: ${p.label}`}
                onPress={() => arm(p.id)}
              />
            ))}
          </View>
        </Fragment>
      ))}

      <Text style={styles.sectionTitle}>Accuracy so far</Text>
      <View style={styles.card}>
        {data?.overall ? (
          <View style={styles.overall}>
            <Text style={styles.hero}>{data.overall.pct}%</Text>
            <Text style={styles.caption}>
              {data.overall.correct} of {data.overall.n} trials correct
            </Text>
          </View>
        ) : (
          <Text style={styles.caption}>{data ? "No trials yet. Record one above." : "Not loaded yet."}</Text>
        )}
      </View>

      {data && data.rows.length > 0 && (
        <>
          <View style={styles.titleRow}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={14}
              style={({ pressed }) => [(busy || !!pending) && styles.dim, pressed && { opacity: 0.6 }]}
              onPress={undo}
              disabled={busy || !!pending}
            >
              <Text style={styles.undoText}>Undo last</Text>
            </Pressable>
          </View>
          <View style={[styles.card, { paddingVertical: 0 }]}>
            {data.rows.slice(0, 8).map((r, i) => {
              const ok = r.correct === "True";
              return (
                <View key={`${r.time}-${i}`} style={[styles.recentRow, i > 0 && styles.divider]}>
                  <Text style={styles.recentText}>
                    {trialLabel(r.expected)}
                    <Text style={styles.recentGot}> read as {trialLabel(r.got)}</Text>
                  </Text>
                  <Ionicons name={ok ? "checkmark-circle" : "close-circle"} size={20} color={ok ? GOOD : BAD} />
                </View>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },
  // Extra bottom room: the capture banner floats above the tab bar.
  content: { padding: 16, paddingBottom: 190, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },
  dim: { opacity: 0.45 },
  titleRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#334155", marginTop: 2, marginLeft: 4 },
  caption: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, ...CARD_SHADOW },

  segmented: { flexDirection: "row", backgroundColor: COLORS.chip, borderRadius: 12, padding: 3 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center" },
  segmentOn: { backgroundColor: COLORS.card },
  segmentText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segmentTextOn: { color: COLORS.ink },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },

  overall: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  hero: { fontSize: 32, fontWeight: "800", color: COLORS.ink, letterSpacing: -1 },
  undoText: { fontSize: 14, fontWeight: "600", color: "#15803d", marginRight: 4 },
  recentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 13 },
  divider: { borderTopWidth: 1, borderTopColor: COLORS.hairline },
  recentText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  recentGot: { fontWeight: "400", color: COLORS.muted },
});
