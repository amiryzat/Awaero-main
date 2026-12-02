import { useEffect, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { readLog, savedLogs, syncLogs, type LogMeta } from "@/lib/offline";
import { COLORS } from "@/lib/theme";
import { getJson, useSystem } from "@/lib/useSystem";

// Every CSV the Mac keeps (live log, trials, archived runs). Files are saved on the phone
// whenever it connects, so they can be read and shared later with no connection.

const kb = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${Math.round(n / 1024)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);
const when = (ms?: number) => (ms ? new Date(ms).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null);

export default function Logs() {
  const { status, host } = useSystem();
  const online = status === "ok";
  const [files, setFiles] = useState<LogMeta[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<{ name: string; text: string } | null>(null);

  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const saved = await savedLogs();
      let list: LogMeta[] = Object.values(saved);
      if (online) {
        try {
          const live = await getJson<LogMeta[]>("/logs", host);
          list = live.map((f) => ({ ...f, syncedAt: saved[f.name]?.syncedAt }));
        } catch {
          /* keep the saved list */
        }
      }
      if (alive) setFiles(list.sort((a, b) => (a.modified < b.modified ? 1 : -1)));
    })();
    return () => {
      alive = false;
    };
  }, [online, host, reload]);

  const sync = async (only?: string) => {
    setBusy(only ?? "all");
    setMsg(null);
    try {
      const n = await syncLogs(host, only);
      setMsg(n ? `Saved ${n} file${n === 1 ? "" : "s"} to this phone.` : "Already up to date.");
      setReload((n) => n + 1);
    } catch {
      setMsg("Could not reach the Mac. Saved copies are still here.");
    } finally {
      setBusy(null);
    }
  };

  const show = async (name: string) => {
    const text = await readLog(name);
    if (text !== null) setOpen({ name, text });
  };

  if (open) {
    const lines = open.text.trim().split("\n");
    const tail = lines.slice(0, 1).concat(lines.slice(-25));
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Pressable onPress={() => setOpen(null)} hitSlop={10}>
          <Text style={styles.link}>Back to the list</Text>
        </Pressable>
        <Text style={styles.name}>{open.name}</Text>
        <Text style={styles.sub}>{lines.length - 1} rows. Showing the header and the last {Math.min(25, lines.length - 1)}.</Text>
        <View style={styles.card}>
          <Text style={styles.mono}>{tail.join("\n")}</Text>
        </View>
        <Pressable style={styles.btn} onPress={() => Share.share({ title: open.name, message: open.text })}>
          <Text style={styles.btnText}>Share or save this file</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={[styles.sub, online && { color: "#15803d", fontWeight: "700" }]}>
        {online
          ? "Connected. Logs are saved to this phone automatically every minute."
          : "Not connected to the Mac. Showing the copies saved on this phone."}
      </Text>
      {online && (
        <Pressable style={[styles.btn, busy === "all" && { opacity: 0.6 }]} disabled={!!busy} onPress={() => sync()}>
          <Text style={styles.btnText}>{busy === "all" ? "Saving..." : "Save all logs now"}</Text>
        </Pressable>
      )}
      {msg && <Text style={styles.sub}>{msg}</Text>}

      {files.length === 0 && <Text style={styles.sub}>No logs saved yet. Connect to the Mac once and they will appear here.</Text>}
      {files.map((f) => (
        <View key={f.name} style={styles.card}>
          <Text style={styles.name}>{f.name}</Text>
          <Text style={styles.sub}>
            {kb(f.bytes)} · {f.syncedAt ? `saved ${when(f.syncedAt)}` : "not saved on this phone yet"}
          </Text>
          <View style={styles.row}>
            {f.syncedAt && (
              <Pressable onPress={() => show(f.name)} hitSlop={8}>
                <Text style={styles.link}>Open</Text>
              </Pressable>
            )}
            {online && (!f.syncedAt || f.bytes > 400_000) && (
              <Pressable disabled={!!busy} onPress={() => sync(f.name)} hitSlop={8}>
                <Text style={styles.link}>{busy === f.name ? "Saving..." : "Save to phone"}</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 16, gap: 6 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  mono: { fontSize: 11, color: COLORS.ink, fontFamily: "Courier", lineHeight: 16 },
  row: { flexDirection: "row", gap: 20, marginTop: 4 },
  link: { fontSize: 15, fontWeight: "700", color: "#1d4ed8" },
  btn: { backgroundColor: COLORS.ink, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
