import { useFocusEffect } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedNumber from "@/components/AnimatedNumber";
import InfoTip from "@/components/InfoTip";
import LineChart from "@/components/LineChart";
import type { InfoId } from "@/lib/info";
import VerticalBars from "@/components/VerticalBars";
import Reveal from "@/components/Reveal";
import ReplayBanner from "@/components/ReplayBanner";
import {
  APPLIANCE_KEYS,
  APPLIANCE_LABELS,
  isProfile,
  PROFILE_LABELS,
  TRIAL_PATHS,
  type Metrics,
  type MeanSD,
  type Models,
  type Scenario,
  type Profile,
  type Stat,
  type TrialsReport,
} from "@/lib/state";
import { shrinkOnScroll } from "@/lib/tabBarScroll";
import { CARD_SHADOW, COLORS, PROFILE_THEME } from "@/lib/theme";
import { loadJson } from "@/lib/offline";
import { useSystem } from "@/lib/useSystem";

// The RO3 report, ordered like RO3's own clauses (PRD 7.3). Every figure comes
// from GET /metrics; anything the server cannot compute renders as
// "Not yet measured", never as a zero.

const WINDOWS = [
  ["session", "Session"],
  ["today", "Today"],
  ["all", "All"],
] as const;
type Win = (typeof WINDOWS)[number][0];

// Model line colours: profile green and blue, a touch deeper than the bars so thin lines read on white.
const MODEL_COLORS = ["#8fc63f", "#6a9ef0"];

const SHORT: Record<string, string> = { A: "Active", T: "Transit.", B: "Resting", C: "Empty", open_palm: "Palm" };

// One soft hue per gesture, in the same pastel family as the four profile colours.
const GESTURE_COLOR: Record<string, string> = {
  open_palm: "#e46a46", peace: "#b79af0", point: "#5fc4b8", rock: "#f08fb0", fist: "#f2994a",
};

const PROFILE_ORDER: Profile[] = ["T", "A", "B", "C"];
const INK = COLORS.ink;

function dur(s: number): string {
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function Card({ title, source, info, infoExtra, children }: { title: string; source?: string; info: InfoId; infoExtra?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{title}</Text>
        <InfoTip id={info} extra={infoExtra} />
      </View>
      {children}
      {source && <Text style={styles.source}>{source}</Text>}
    </View>
  );
}

function NotMeasured({ why }: { why: string }) {
  return (
    <>
      <Text style={styles.notMeasured}>Not yet measured</Text>
      <Text style={styles.caption}>{why}</Text>
    </>
  );
}

// A strip of time, oldest on the left. Each segment's width is its duration.
// Neighbours of the same color are merged so a 1 px gap only marks a change.
function Lane({ segs }: { segs: { seconds: number; color: string }[] }) {
  const merged: { seconds: number; color: string }[] = [];
  for (const s of segs) {
    if (s.seconds <= 0) continue;
    const last = merged[merged.length - 1];
    if (last && last.color === s.color) last.seconds += s.seconds;
    else merged.push({ ...s });
  }
  return (
    // The 1 px gaps are dropped on long windows: hundreds of them are wider than the
    // card and squeeze every block to nothing.
    <View style={[styles.lane, merged.length > 40 && { gap: 0 }]}>
      {merged.map((s, i) => (
        <View key={i} style={{ flex: s.seconds, backgroundColor: s.color }} />
      ))}
    </View>
  );
}

// Plain-words meaning of each latency step, shown in the info popup.
const LATENCY_WHY = [
  ["Decide, passive", "How long the system takes to work out what you are doing from one camera picture."],
  ["Decide, active", "The same step, but for a hand sign."],
  ["Actuate", "How long it takes to send the on or off command. It is almost instant."],
  ["VLM call", "How long the picture-reading program takes to say if you are sitting, standing or lying. This is the slowest step, so a change takes a moment to show."],
] as const;

// One trials-based row: the mean, with SD and n under it. Median and the full text are in the Explain popup.
function TrialRow({ name, m, last }: { name: string; m: MeanSD; last?: boolean }) {
  return (
    <View style={[styles.latRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.latName}>{name}</Text>
      {m ? (
        <View style={styles.latRight}>
          <Text style={styles.latValue}>{m.mean.toFixed(1)} ms</Text>
          <Text style={styles.caption}>SD {m.sd === null ? "-" : m.sd.toFixed(1)} · n={m.n}</Text>
        </View>
      ) : (
        <Text style={styles.latMissing}>Not yet measured</Text>
      )}
    </View>
  );
}

function LatencyRow({ name, stat, unit, last }: { name: string; stat: Stat | null; unit: string; last?: boolean }) {
  return (
    <View style={[styles.latRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.latName}>{name}</Text>
      {stat ? (
        <View style={styles.latRight}>
          <Text style={styles.latValue}>{stat.mean} {unit}</Text>
          <Text style={styles.caption}>SD {stat.sd == null ? "-" : stat.sd} · p95 {stat.p95}</Text>
        </View>
      ) : (
        <Text style={styles.latMissing}>Not yet measured</Text>
      )}
    </View>
  );
}

export default function Stats() {
  const insets = useSafeAreaInsets();
  const { state, status, host, problem } = useSystem();
  const [win, setWin] = useState<Win>("session");
  // undefined = not loaded yet, null = the server has no rows for this window
  const [m, setM] = useState<Metrics | null | undefined>(undefined);
  const [trials, setTrials] = useState<TrialsReport | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [models, setModels] = useState<Models | undefined>(undefined);
  const [scenario, setScenario] = useState<Scenario | undefined>(undefined);

  // When the Mac cannot be reached, the copy saved on the last connection is shown instead
  // (loadJson), and `saved` says when it was saved so it is never mistaken for live data.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const connected = status === "ok";
      const load = () => {
        loadJson<Metrics | null>(`/metrics?window=${win}`, host, connected).then((x) => {
          if (!alive || !x) return;
          setM(x.data);
          setSaved(x.stale ? x.at : null);
        });
        loadJson<TrialsReport>("/trials", host, connected).then((x) => alive && x && setTrials(x.data));
        loadJson<Models>("/models", host, connected).then((x) => alive && x && setModels(x.data));
        loadJson<Scenario>("/scenario", host, connected).then((x) => alive && x && setScenario(x.data));
      };
      load();
      if (!connected) return () => { alive = false; };
      const id = setInterval(load, 5000);
      return () => {
        alive = false;
        clearInterval(id);
      };
    }, [win, status, host]),
  );

  const data = m;
  const origin = state?.source === "replay" ? "replay fixture" : "live_log.csv";
  const source = data
    ? `Source: ${origin}, ${data.timeline.length} logged decisions, ${clock(data.window.from)} to ${clock(data.window.to)}`
    : undefined;
  // Trial accuracy covers every recorded trial: trials.csv is not windowed.
  const acc = trials;
  const act = data?.activation;
  const tracked = act ? APPLIANCE_KEYS.filter((k) => act.per_appliance[k]) : [];
  const passiveSeconds = data ? PROFILE_ORDER.reduce((a, p) => a + data.profile_distribution[p].seconds, 0) : 0;
  const hasOther = data?.timeline.some((t) => t.mode !== "PASSIVE" && t.seconds > 0);

  return (
    <Reveal>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      {...shrinkOnScroll}
    >
      <Text style={styles.title}>Stats</Text>
      <ReplayBanner state={state} />

      <View style={styles.segmented}>
        {WINDOWS.map(([key, label]) => (
          <Pressable
            key={key}
            style={[styles.segment, win === key && styles.segmentOn]}
            onPress={() => {
              setM(undefined);
              setWin(key);
            }}
          >
            <Text style={[styles.segmentText, win === key && styles.segmentTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {status !== "ok" && (
        <View style={styles.card}>
          <Text style={styles.caption}>
            {problem}.{saved ? ` Showing the copy saved ${new Date(saved).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : " Nothing saved on this phone yet."}
          </Text>
        </View>
      )}

      <Card
        title="Trial accuracy"
        info="stats-path"
        source={acc?.overall ? "Source: trials.csv, all recorded trials" : undefined}
      >
        {acc?.overall ? (
          <>
            <Text style={styles.hero}><AnimatedNumber value={acc.overall.pct} suffix="%" /></Text>
            <Text style={styles.caption}>
              Trial accuracy (n={acc.overall.n}{acc.overall.ci ? `, 95% CI ${acc.overall.ci[0]} to ${acc.overall.ci[1]}` : ""}): {acc.overall.correct} of {acc.overall.n} live trials correct. The
              operator declares the true state and the server scores its own decision.
            </Text>
            <VerticalBars
              bars={TRIAL_PATHS.map((p) => {
                const sm = acc.per_path[p.id];
                return {
                  id: p.id,
                  label: SHORT[p.id] ?? p.label,
                  pct: sm ? sm.pct : null,
                  note: sm ? `${sm.correct}/${sm.n}` : "none",
                  color: isProfile(p.id) ? PROFILE_THEME[p.id].dot : (GESTURE_COLOR[p.id] ?? INK),
                };
              })}
            />
          </>
        ) : (
          <NotMeasured why="Needs labelled trials. Record them on the Trials tab. The decision log has no ground truth." />
        )}
      </Card>

      <Card
        title="Response latency"
        source={source}
        info="stats-latency"
        infoExtra={LATENCY_WHY.map(([name, why]) => (
          <View key={name} style={styles.whyRow}>
            <Text style={styles.latName}>{name}</Text>
            <Text style={styles.caption}>{why}</Text>
          </View>
        ))}
      >
        {data === null ? (
          <NotMeasured why="No decisions logged in this window." />
        ) : (
          <>
            <LatencyRow name="Decide, passive" stat={data?.latency.decide_ms.PASSIVE ?? null} unit="ms" />
            <LatencyRow name="Decide, active" stat={data?.latency.decide_ms.ACTIVE ?? null} unit="ms" />
            <LatencyRow name="Actuate" stat={data?.latency.actuate_ms ?? null} unit="ms" />
            <LatencyRow name="VLM call" stat={data?.latency.vlm_s ?? null} unit="s" />
            <TrialRow name="End to end, passive (trials)" m={acc?.latency?.PASSIVE.total_ms ?? null} />
            <TrialRow name="End to end, active (trials)" m={acc?.latency?.ACTIVE.total_ms ?? null} last />
          </>
        )}
      </Card>

      {(data?.sessions?.length ?? 0) > 1 && (
        <Card title="Latency by session" info="stats-latency" source={`Source: ${origin} and the November log. One point per run (median), oldest first; runs with under 5 timed decisions left out.`}>
          {([["Decision (ms)", "decide_ms"], ["VLM call (s)", "vlm_s"]] as const).map(([name, key]) => {
            const runs = data!.sessions!.filter((r) => r[key]);
            const day = runs.map((r) => new Date(r.at).toLocaleDateString([], { day: "numeric", month: "short" }));
            const months = [...new Set(runs.map((r) => r.at.slice(0, 7)))];
            return (
              <View key={key} style={{ marginTop: 12 }}>
                <Text style={styles.latName}>{name}</Text>
                <LineChart
                  labels={day}
                  series={months.map((m, k) => ({
                    label: m,
                    color: k === months.length - 1 ? INK : "#8aa4d6",
                    start: runs.findIndex((r) => r.at.startsWith(m)),
                    values: runs.filter((r) => r.at.startsWith(m)).map((r) => r[key]!.p50),
                  }))}
                />
              </View>
            );
          })}
          <Text style={styles.caption}>Blue is November, black is December. The system changed between them.</Text>
        </Card>
      )}

      <Card title="Scripted session" info="stats-scenario" source="Source: archive/scenario_run*.csv, see docs/SCENARIO.md">
        {!scenario ? (
          <NotMeasured why={scenario === undefined ? "Loading." : "Run the scripted session in docs/SCENARIO.md."} />
        ) : (
          <>
            <Text style={styles.hero}><AnimatedNumber value={scenario.mean} suffix="%" /></Text>
            <Text style={styles.caption}>
              Simulated Appliance Activation Reduction, mean of {scenario.runs.length} run{scenario.runs.length === 1 ? "" : "s"}
              {scenario.sd === null ? "" : `, SD ${scenario.sd}`}, against an always-on baseline over the fixed script.
            </Text>
            {scenario.runs.map((r) => (
              <Text key={r.file} style={styles.caption}>{r.file}: {r.reduction_pct}% over {Math.round(r.seconds)} s</Text>
            ))}
          </>
        )}
      </Card>

      <Card title="Model latency" info="stats-models" source="Source: eval_two_models_results.csv, same labelled frames through each model">
        {!models ? (
          <NotMeasured why={models === undefined ? "Loading." : "Needs the offline comparison run (eval_two_models.py)."} />
        ) : (
          models.engines.map((m, i) => (
            <View key={m.engine} style={[styles.latRow, i === models.engines.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={styles.latName}>{m.engine}</Text>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.latValue}>{m.latency_s ? `${m.latency_s.mean.toFixed(2)} s` : "-"}</Text>
                <Text style={styles.caption}>
                  {m.latency_s ? `SD ${m.latency_s.sd === null ? "-" : m.latency_s.sd.toFixed(2)}, p95 ${m.latency_s.p95.toFixed(2)}, ` : ""}n={m.n}
                </Text>
                <Text style={styles.caption}>accuracy {m.pct}% ({m.correct}/{m.n})</Text>
              </View>
            </View>
          ))
        )}
        {models && models.engines.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.caption}>Latency per frame (s), in the order the frames were run</Text>
            <View style={[styles.legend, { gap: 14, marginVertical: 8 }]}>
              {models.engines.map((m, k) => (
                <View key={m.engine} style={styles.legend}>
                  <View style={[styles.swatch, { backgroundColor: MODEL_COLORS[k % MODEL_COLORS.length] }]} />
                  <Text style={styles.axisText}>{m.engine}</Text>
                </View>
              ))}
            </View>
            <LineChart series={models.engines.map((m, k) => ({ label: m.engine, color: MODEL_COLORS[k % MODEL_COLORS.length], values: m.series }))} />
          </View>
        )}
      </Card>


      <Card title="Simulated Appliance Activation Reduction" info="stats-activation" source={source}>
        {!data || !act ? (
          <NotMeasured why={data === undefined ? "Loading." : "Needs at least two logged decisions in this window."} />
        ) : (
          <>
            <Text style={styles.hero}><AnimatedNumber value={act.reduction_pct} suffix="%" /></Text>
            <Text style={styles.caption}>
              Mean of {tracked.map((k) => APPLIANCE_LABELS[k]).join(", ")} over {dur(data.window.seconds)}, against an
              always-on baseline. Simulated: LEDs stand in for the appliances.
            </Text>
            <View style={styles.lanes}>
              {/* Only the appliances this log recorded. A run from before the
                  desk lamp and AC existed must not show them as "off all along". */}
              {tracked.map((k) => (
                <View key={k} style={styles.laneRow}>
                  <Text style={styles.laneLabel}>{APPLIANCE_LABELS[k]}</Text>
                  <View style={{ flex: 1 }}>
                    <Lane segs={data.timeline.map((t) => ({ seconds: t.seconds, color: t.appliances[k] ? INK : COLORS.chip }))} />
                    <Text style={styles.laneNote}>
                      on {dur(act.per_appliance[k]!.on_seconds)} of {dur(act.per_appliance[k]!.baseline_seconds)}
                    </Text>
                  </View>
                  <Text style={styles.laneValue}>{act.per_appliance[k]!.reduction_pct}%</Text>
                </View>
              ))}
            </View>
            <View style={styles.axis}>
              <Text style={styles.axisText}>{clock(data.window.from)}</Text>
              <View style={styles.legend}>
                <View style={[styles.swatch, { backgroundColor: INK }]} />
                <Text style={styles.axisText}>on</Text>
                <View style={[styles.swatch, { backgroundColor: COLORS.chip }]} />
                <Text style={styles.axisText}>off</Text>
              </View>
              <Text style={styles.axisText}>{clock(data.window.to)}</Text>
            </View>
          </>
        )}
      </Card>

      <Card title="Profile distribution" info="stats-distribution" source={source}>
        {!data || passiveSeconds <= 0 ? (
          <NotMeasured why={data === undefined ? "Loading." : "Needs passive decisions with a measurable duration."} />
        ) : (
          <>
            <Lane
              segs={data.timeline.map((t) => ({
                seconds: t.seconds,
                color: t.mode === "PASSIVE" && isProfile(t.profile) ? PROFILE_THEME[t.profile].dot : INK,
              }))}
            />
            <View style={styles.axis}>
              <Text style={styles.axisText}>{clock(data.window.from)}</Text>
              {hasOther && (
                <View style={styles.legend}>
                  <View style={[styles.swatch, { backgroundColor: INK }]} />
                  <Text style={styles.axisText}>gesture or manual</Text>
                </View>
              )}
              <Text style={styles.axisText}>{clock(data.window.to)}</Text>
            </View>
            {PROFILE_ORDER.map((p) => {
              const d = data.profile_distribution[p];
              return (
                <View key={p} style={styles.distRow}>
                  <View style={[styles.swatch, { backgroundColor: PROFILE_THEME[p].dot }]} />
                  <Text style={styles.distLabel}>
                    {p} {PROFILE_LABELS[p]}
                  </Text>
                  <View style={styles.distTrack}>
                    <View style={[styles.distFill, { width: `${d.pct}%`, backgroundColor: PROFILE_THEME[p].dot }]} />
                  </View>
                  <Text style={styles.distValue}>{d.pct}%</Text>
                  <Text style={styles.distTime}>{dur(d.seconds)}</Text>
                </View>
              );
            })}
            <Text style={[styles.caption, { marginTop: 12 }]}>Share of passive time, {dur(passiveSeconds)} in total.</Text>
          </>
        )}
      </Card>
    </ScrollView>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 110, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink },

  segmented: { flexDirection: "row", backgroundColor: COLORS.chip, borderRadius: 12, padding: 3 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center" },
  segmentOn: { backgroundColor: COLORS.card },
  segmentText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segmentTextOn: { color: COLORS.ink },

  card: { backgroundColor: COLORS.card, borderRadius: 18, padding: 18, ...CARD_SHADOW },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  cardTitle: { fontSize: 13, fontWeight: "700", color: COLORS.muted },
  source: { fontSize: 11, color: COLORS.subtle, marginTop: 12 },
  caption: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 2 },
  notMeasured: { fontSize: 22, fontWeight: "800", color: COLORS.subtle },
  whyRow: { paddingVertical: 14, borderTopWidth: 1, borderTopColor: COLORS.hairline, gap: 4 },
  hero: { fontSize: 44, fontWeight: "800", color: COLORS.ink, letterSpacing: -1 },


  latRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  latRight: { alignItems: "flex-end" },
  latName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  latValue: { fontSize: 18, fontWeight: "800", color: COLORS.ink },
  latMissing: { fontSize: 14, fontWeight: "600", color: COLORS.subtle },

  lane: { flexDirection: "row", height: 14, borderRadius: 4, overflow: "hidden", gap: 1, backgroundColor: COLORS.card },
  lanes: { gap: 12, marginTop: 16 },
  laneRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  laneLabel: { width: 72, fontSize: 13, fontWeight: "600", color: COLORS.ink },
  laneNote: { fontSize: 11, color: COLORS.muted, marginTop: 3 },
  laneValue: { width: 52, textAlign: "right", fontSize: 14, fontWeight: "800", color: COLORS.ink },

  axis: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  axisText: { fontSize: 11, color: COLORS.muted },
  legend: { flexDirection: "row", alignItems: "center", gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },

  distRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  distLabel: { width: 116, fontSize: 13, fontWeight: "600", color: COLORS.ink },
  distTrack: { flex: 1, height: 8, justifyContent: "center" },
  distFill: { height: 8, borderRadius: 4, minWidth: 2 },
  distValue: { width: 60, textAlign: "right", fontSize: 13, fontWeight: "800", color: COLORS.ink },
  distTime: { width: 50, textAlign: "right", fontSize: 12, color: COLORS.muted },
});
