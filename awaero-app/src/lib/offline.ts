import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { authHeaders, baseUrl, getJson, useSystem } from "@/lib/useSystem";

// Keeps what the Mac showed so it can still be read when the Mac is out of reach.
// Two stores in AsyncStorage: JSON answers by path ("cache:"), and whole log files ("log:").
// Only history is replayed from here, never a live decision: stale data must not pass as current.

const P = "cache:";

export type Cached<T> = { data: T; at: number; stale: boolean };

export async function cacheSet(key: string, data: unknown) {
  await AsyncStorage.setItem(P + key, JSON.stringify({ at: Date.now(), data })).catch(() => {});
}

export async function cacheGet<T>(key: string): Promise<{ data: T; at: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(P + key);
    return raw ? (JSON.parse(raw) as { data: T; at: number }) : null;
  } catch {
    return null;
  }
}

// The live answer when connected (and saved for later), the saved copy when not.
// stale = true means this is the saved copy and `at` is when it was saved.
export async function loadJson<T>(path: string, host: string, connected: boolean): Promise<Cached<T> | null> {
  if (connected) {
    try {
      const data = await getJson<T>(path, host);
      void cacheSet(path, data);
      return { data, at: Date.now(), stale: false };
    } catch {
      /* fall through to the saved copy */
    }
  }
  const c = await cacheGet<T>(path);
  return c ? { ...c, stale: true } : null;
}

// ---- logs -------------------------------------------------------------------

export type LogMeta = { name: string; bytes: number; modified: string; syncedAt?: number };
const INDEX_KEY = "log:index";
const AUTO_MAX_BYTES = 400_000; // bigger files (the 1 MB VLM descriptions) are fetched on request

export async function savedLogs(): Promise<Record<string, LogMeta>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(INDEX_KEY)) ?? "{}");
  } catch {
    return {};
  }
}

export const readLog = (name: string) => AsyncStorage.getItem("log:" + name).catch(() => null);

async function fetchText(path: string, host: string): Promise<string> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15_000);
  try {
    const r = await fetch(baseUrl(host) + path, { headers: authHeaders(host), signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally {
    clearTimeout(t);
  }
}

// Download the logs that changed. `only` = fetch that one file whatever its size.
// Returns how many files were saved.
export async function syncLogs(host: string, only?: string): Promise<number> {
  const list = await getJson<LogMeta[]>("/logs", host);
  const index = await savedLogs();
  let saved = 0;
  for (const f of list) {
    if (only ? f.name !== only : f.bytes > AUTO_MAX_BYTES) continue;
    const have = index[f.name];
    if (have && have.modified === f.modified && have.bytes === f.bytes) continue;
    const text = await fetchText("/logs/" + encodeURI(f.name), host);
    await AsyncStorage.setItem("log:" + f.name, text);
    index[f.name] = { ...f, syncedAt: Date.now() };
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index));
    saved++;
  }
  return saved;
}

// Mounted once at the root: whenever the app is connected, save the logs now and every minute.
export function useLogSync() {
  const { status, host } = useSystem();
  useEffect(() => {
    if (status !== "ok") return;
    const run = () => void syncLogs(host).catch(() => {});
    run();
    const id = setInterval(run, 60_000);
    return () => clearInterval(id);
  }, [status, host]);
}
