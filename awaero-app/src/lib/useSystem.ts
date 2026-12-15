import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import * as Network from "expo-network";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import type { Decision, SystemState } from "@/lib/state";

// One poller for the whole app, talking to state_server.py on the Mac.
//
// Addressing is automatic. The Mac's /health reports its own WiFi address and
// its Bonjour name; both are remembered, and every reconnect races every
// address we know, highest priority first. That covers three things that each
// broke the link once: the Mac's DHCP lease moving (192.168.0.31 -> .35), the
// owner having to type an address at all, and the phone being plugged in by
// USB, which makes "Amirv-Mac.local" resolve over the cable so that unplugging
// looks like the system died. The WiFi address is tried BEFORE the Bonjour
// name for exactly that reason: the WiFi path is the one the demo depends on.

const TYPED_KEY = "mac_host";       // the owner's override, from Settings
const LEARNED_KEY = "mac_learned";  // { lan_ip, local_name } reported by /health
const PORT = 8000;
// Only used before the app has ever reached the Mac. `scutil --get LocalHostName`.
const FALLBACK_HOST = "Amirv-Mac.local";
// Every address is probed on every round, so the app always knows which paths are alive
// (USB cable, WiFi, Bonjour name) and can switch the moment the one in use dies.
const PROBE_TIMEOUT_MS = 1200; // a path silent for this long counts as down
const POLL_TIMEOUT_MS = 1500;
const HEDGE_MS = 350;          // the best path gets this long to answer before the runner-up's answer is used
const GRACE_MS = 3000;         // a path stays live this long after its last answer, so one dropped packet never shows
const SCAN_EVERY_MS = 10_000;  // how often to sweep the phone's own network while nothing answers

export type Status = "loading" | "searching" | "ok" | "unreachable";
export type Health = {
  ok: boolean;
  source: "live" | "replay";
  server_id: string;
  lan_ip: string;
  ips?: string[]; // every address the Mac answers on (WiFi, cable, ...)
  local_name: string | null;
};
type Learned = { lan_ip?: string; ips?: string[]; local_name?: string };
type Snap = {
  host: string; // the address in use; "" while searching
  signedIn: boolean;
  typed: string;
  learned: Learned;
  status: Status;
  state: SystemState | null;
  history: Decision[];
  paths: PathInfo[]; // every address tried on the last round, and whether it answered
};

export type PathInfo = { host: string; kind: "cable" | "wifi" | "name"; ok: boolean; ms: number | null };

type Session = { token: string; server_id: string };
const SESSION = "awaero_session";
let session: Session | null = null;
let snap: Snap = { signedIn: false, host: "", typed: "", learned: {}, status: "loading", state: null, history: [], paths: [] };
const subs = new Set<() => void>();
const set = (p: Partial<Snap>) => {
  snap = { ...snap, ...p };
  subs.forEach((f) => f());
};

export const baseUrl = (host = snap.host) => `http://${host}:${PORT}`;

// Every address worth trying, in priority order.
export const candidateHosts = (s: Snap = snap): string[] =>
  [...new Set([s.typed, s.learned.lan_ip, ...(s.learned.ips ?? []), s.learned.local_name, FALLBACK_HOST])].filter(
    (h): h is string => !!h,
  );

// Probes (including the LAN sweep) never carry a session. Only use the
// token on paths identified as the paired Mac, even if its IP has changed.
function matchesMac(h?: Health) {
  return !!h?.ok && !!h.server_id && (!session || session.server_id === h.server_id);
}

export function authHeaders(host = snap.host): Record<string, string> {
  return session && matchesMac(healths.get(host)) ? { Authorization: "Bearer " + session.token } : {};
}

function forgetSession() {
  session = null;
  set({ signedIn: false, state: null, history: [], status: "searching" });
  return Promise.all([SecureStore.deleteItemAsync(SESSION), AsyncStorage.removeItem("live_pin")]);
}

export async function signOut() {
  const revoke = snap.host ? sendJson("DELETE", "/session").catch(() => {}) : null;
  await forgetSession();
  await revoke;
}

export async function signIn(password: string) {
  const host = snap.host;
  const health = healths.get(host);
  if (!health || !pathState.get(host)?.ok) throw new Error("Waiting for the Mac.");
  const next = await getJson<Session>("/session", host, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password, mobile: true }),
  }, 5000);
  if (!next.token || next.server_id !== health.server_id) throw new Error("Check the Mac address.");
  await SecureStore.setItemAsync(SESSION, JSON.stringify(next));
  session = next;
  set({ signedIn: true, status: "searching" });
  tick();
}

export async function getJson<T>(path: string, host?: string, init?: RequestInit, timeoutMs = 2500): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const current = session;
    const headers = path === "/health" ? {} : authHeaders(host);
    const r = await fetch(baseUrl(host) + path, {
      ...init, credentials: "omit", headers: { ...init?.headers, ...headers }, signal: ctl.signal,
    });
    if (r.status === 401 && current && current === session && headers.Authorization) {
      await forgetSession();
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

// POST / DELETE to the address in use. Throws on a non-2xx or a timeout.
export const sendJson = <T>(method: "POST" | "DELETE", path: string, body?: unknown) =>
  getJson<T>(path, undefined, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function learn(h: Health) {
  const next: Learned = { lan_ip: h.lan_ip || undefined, ips: [...new Set([...(h.ips ?? []), ...(snap.learned.ips ?? [])])].slice(0, 8), local_name: h.local_name || undefined };
  if (JSON.stringify(next) === JSON.stringify(snap.learned)) return;
  set({ learned: next });
  await AsyncStorage.setItem(LEARNED_KEY, JSON.stringify(next)).catch(() => {});
}

const kindOf = (h: string): PathInfo["kind"] =>
  h.startsWith("169.254.") ? "cable" : /^\d+\.\d+\.\d+\.\d+$/.test(h) ? "wifi" : "name";

// Lower is better: the address the user typed, then the cable (it needs no network at all),
// then WiFi addresses, then Bonjour names.
const rank = (h: string, typed: string) => (h === typed ? 0 : { cable: 1, wifi: 2, name: 3 }[kindOf(h)]);

const healths = new Map<string, Health>();
const pathState = new Map<string, { ok: boolean; ms: number | null; lastOk: number }>();
let lastGood = 0; // when data last arrived from any path
const inflight = new Set<string>();

const publishPaths = () =>
  set({ paths: candidateHosts().map((host) => ({ host, kind: kindOf(host), ok: !!pathState.get(host)?.ok, ms: pathState.get(host)?.ms ?? null })) });

// A path is declared dead when it has been silent for GRACE_MS, or at once if another live path
// can take over (that is the instant failover). One failure alone never blanks the screen.
function fail(host: string) {
  const p = pathState.get(host);
  const other = candidateHosts().some((h) => h !== host && pathState.get(h)?.ok);
  if (other || !p || Date.now() - p.lastOk >= GRACE_MS) pathState.set(host, { ok: false, ms: null, lastOk: p?.lastOk ?? 0 });
}

// Probe every address in the background. Each answer lands in the table the moment it arrives,
// so one silent path (a dead WiFi, a stale address) never holds up the others. Resolves as soon
// as one path answers, or when all have finished.
function probeAll(): Promise<void> {
  const hosts = candidateHosts().filter((h) => !inflight.has(h));
  return new Promise((resolve) => {
    let left = hosts.length;
    if (!left) return resolve();
    for (const host of hosts) {
      inflight.add(host);
      const t = Date.now();
      getJson<Health>("/health", host, undefined, PROBE_TIMEOUT_MS)
        .then((h) => {
          if (!matchesMac(h)) {
            healths.delete(host);
            pathState.delete(host);
            throw new Error("not the paired Mac");
          }
          healths.set(host, h);
          pathState.set(host, { ok: true, ms: Date.now() - t, lastOk: Date.now() });
          resolve();
        })
        .catch(() => fail(host))
        .finally(() => {
          inflight.delete(host);
          publishPaths();
          if (--left === 0) resolve();
        });
    }
  });
}

// Last resort when every remembered address is dead (new WiFi, new DHCP lease,
// Bonjour not resolving): ask every host on the phone's own /24 for /health.
// ponytail: /24 only, 40 at a time; a bigger or non-/24 network needs the typed address.
async function scanLan(): Promise<{ host: string; health: Health } | null> {
  const ip = (await Network.getIpAddressAsync().catch(() => "")) || "";
  const m = ip.match(/^(\d+\.\d+\.\d+)\.\d+$/);
  if (!m || ip === "0.0.0.0") return null;
  const hosts = Array.from({ length: 254 }, (_, i) => `${m[1]}.${i + 1}`).filter((h) => h !== ip);
  let found: { host: string; health: Health } | null = null;
  for (let i = 0; i < hosts.length && !found; i += 40) {
    await Promise.all(
      hosts.slice(i, i + 40).map(async (host) => {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 700);
        try {
          const r = await fetch(baseUrl(host) + "/health", { signal: ctl.signal });
          const health = (await r.json()) as Health;
          if (matchesMac(health) && !found) found = { host, health };
        } catch { /* not it */ } finally {
          clearTimeout(t);
        }
      }),
    );
  }
  return found as { host: string; health: Health } | null; // assigned inside the async callbacks above
}

let busy = false;
let scanning = false;
let lastScan = 0;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const polling = new Set<string>();

const pollState = async (host: string) => {
  try {
    const [state, history] = await Promise.all([
      getJson<SystemState>("/state", host, undefined, POLL_TIMEOUT_MS),
      getJson<Decision[]>("/history?limit=20", host, undefined, POLL_TIMEOUT_MS),
    ]);
    return { state, history };
  } catch {
    return null;
  }
};

// pollState that also records the outcome: the path is marked failed (see fail()) when it
// does not answer, and is skipped by later rounds while this request is still in flight.
const pollOf = (host: string) => {
  polling.add(host);
  return pollState(host).then((d) => {
    polling.delete(host);
    if (!d) {
      fail(host);
      publishPaths();
    }
    return d;
  });
};

// One round. Probes run in the background and keep the path table fresh. The data comes from the
// best live path (typed address, then the cable, then WiFi, then names). If that path fails, the
// next live one is tried in the same breath: no "give up first" step, no waiting for the next
// round. If nothing answers, keep searching, and sweep the phone's own network every SCAN_EVERY_MS.
// The app never settles into a failed state, and the cable wins again the moment it is back.
async function tick() {
  if (busy || snap.status === "loading") return;
  busy = true;
  try {
    const current = session;
    const probing = probeAll();
    const live = () =>
      candidateHosts()
        .filter((h) => pathState.get(h)?.ok && matchesMac(healths.get(h)))
        .sort((a, b) => rank(a, snap.typed) - rank(b, snap.typed) || (pathState.get(a)!.ms ?? 0) - (pathState.get(b)!.ms ?? 0));
    if (live().length === 0) await probing; // nothing known yet: wait for the first answer only

    // A pulled USB cable does not fail at once: its request just hangs until the timeout. So the
    // best path and the runner-up are asked side by side, and if the best has not answered within
    // HEDGE_MS the runner-up's answer is taken. The switch costs ~0.35 s, not the 1.5 s timeout.
    const accept = (host: string, data: { state: SystemState; history: Decision[] }) => {
      if (!current || current !== session) return;
      lastGood = Date.now();
      const p = pathState.get(host);
      pathState.set(host, { ok: true, ms: p?.ms ?? null, lastOk: lastGood });
      const health = healths.get(host);
      if (health) learn(health);
      set({ host, status: "ok", state: data.state, history: data.history });
    };
    if (current !== session) return;
    if (!current && live().length) {
      const host = live()[0];
      void learn(healths.get(host)!);
      set({ host, status: "searching" });
      return;
    }
    const askable = live().filter((h) => !polling.has(h)); // a path with a request still hanging is skipped
    const ask = askable.slice(0, 2).map((h) => [h, pollOf(h)] as const);
    if (ask.length) {
      const [a, pa] = ask[0];
      const first = await Promise.race([pa.then((d) => d && { host: a, data: d }), sleep(HEDGE_MS).then(() => "slow" as const)]);
      let win = first && first !== "slow" ? first : null;
      if (!win) {
        win = await new Promise<{ host: string; data: { state: SystemState; history: Decision[] } } | null>((resolve) => {
          let left = ask.length;
          for (const [h, p] of ask) p.then((d) => (d ? resolve({ host: h, data: d }) : --left === 0 && resolve(null)));
        });
      }
      if (win) return accept(win.host, win.data);
    }
    for (const host of askable.slice(2)) {
      const data = await pollOf(host);
      if (data) return accept(host, data);
    }

    if (snap.status === "ok" && Date.now() - lastGood < GRACE_MS) return; // a brief hiccup: keep the last good data
    set({ host: "", status: snap.status === "ok" ? "searching" : "unreachable", state: null, history: [] });
    if (!scanning && Date.now() - lastScan > SCAN_EVERY_MS) {
      scanning = true;
      lastScan = Date.now();
      void scanLan().then((f) => f && learn(f.health)).finally(() => { scanning = false; });
    }
  } finally {
    busy = false;
  }
}

export async function setHost(input: string) {
  // Accept "192.168.0.35", "http://192.168.0.35:8000/" and similar. Empty means
  // fully automatic.
  const typed = input.trim().replace(/^https?:\/\//, "").replace(/[:/].*$/, "");
  await AsyncStorage.setItem(TYPED_KEY, typed).catch(() => {});
  set({ typed, host: "", status: "searching", state: null, history: [] });
  tick();
}

export function reconnect() {
  set({ host: "", status: "searching" });
  tick();
}

// Is the Mac reachable at its own WiFi address, whatever address we happen to be
// using? If this fails while the app is connected, the link is going over the
// USB cable and unplugging will kill it. That question has to be answerable
// before a demo, not during one.
export async function checkWifiPath(): Promise<{ ip: string | null; ok: boolean }> {
  const ip = snap.learned.lan_ip ?? null;
  if (!ip) return { ip: null, ok: false };
  try {
    const h = await getJson<Health>("/health", ip);
    return { ip, ok: !!h?.ok };
  } catch {
    return { ip, ok: false };
  }
}

// "Why can't I connect?" in plain steps: what the phone is on, what each saved address
// answered, and a hint. Runs on demand from Settings, so it can be read at the viva.
export type Diag = {
  phoneIp: string | null;
  net: string;
  tries: { host: string; ok: boolean; why: string }[];
  hint: string;
};

const subnet = (ip: string | null | undefined) => (ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? ip.split(".").slice(0, 3).join(".") : null);

export async function diagnose(): Promise<Diag> {
  const [phoneIp, st] = await Promise.all([
    Network.getIpAddressAsync().catch(() => null),
    Network.getNetworkStateAsync().catch(() => null),
  ]);
  const net = !st?.isConnected ? "No network" : st.type === Network.NetworkStateType.WIFI ? "WiFi" : st.type === Network.NetworkStateType.CELLULAR ? "Mobile data only" : String(st.type ?? "Unknown");
  const tries = await Promise.all(
    candidateHosts().map(async (host) => {
      try {
        const h = await getJson<Health>("/health", host);
        return { host, ok: !!h?.ok, why: h?.ok ? "answered" : "answered, but it is not the Awaero server" };
      } catch (e) {
        return { host, ok: false, why: String(e).includes("Abort") ? "no answer (timed out)" : "refused or unreachable" };
      }
    }),
  );
  const macNets = [snap.learned.lan_ip, ...(snap.learned.ips ?? [])].map(subnet).filter(Boolean);
  const mine = subnet(phoneIp);
  let hint: string;
  if (tries.some((t) => t.ok)) hint = "Connected. Everything is working.";
  else if (net === "No network" || net === "Mobile data only") hint = "The phone is not on WiFi. Turn WiFi on and join the same network as the Mac, or plug in the USB cable.";
  else if (mine && macNets.length && !macNets.includes(mine)) hint = `The phone is on ${mine}.x but the Mac was last seen on ${macNets[0]}.x. They are on different networks. Join the Mac's network, or plug in the USB cable.`;
  else hint = "The phone and Mac look like they share a network, but the Mac does not answer. Check that the Mac is awake and the server is running. Check iPhone Settings, Awaero, Local Network is on. Some public or campus WiFi stops devices seeing each other: use your own router or the USB cable.";
  return { phoneIp, net, tries, hint };
}

// 2 s in the foreground, 30 s otherwise (iOS suspends timers in the background anyway).
let timer: ReturnType<typeof setInterval>;
const schedule = () => {
  clearInterval(timer);
  timer = setInterval(tick, AppState.currentState === "active" ? 600 : 30_000);
};

let started = false;
function start() {
  if (started) return;
  started = true;
  Promise.all([
    SecureStore.getItemAsync(SESSION).catch(() => null),
    AsyncStorage.getItem(TYPED_KEY).catch(() => null),
    AsyncStorage.getItem(LEARNED_KEY).catch(() => null),
  ]).then(([saved, typed, learnedRaw]) => {
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.server_id && parsed?.token) session = parsed;
      } catch { /* Sign in again if the saved session is unreadable. */ }
    }
    let learned: Learned = {};
    try {
      learned = learnedRaw ? (JSON.parse(learnedRaw) as Learned) : {};
    } catch {
      learned = {};
    }
    set({ signedIn: !!session, typed: typed ?? "", learned, status: "searching" });
    tick();
  });
  AppState.addEventListener("change", (s) => {
    schedule();
    if (s === "active") tick();
  });
  schedule();
}

const subscribe = (cb: () => void) => {
  start();
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
};

// Why there is no trustworthy current decision, or null when there is one.
function problemOf(s: Snap): string | null {
  if (s.status === "loading" || s.status === "searching") return "Looking for the Mac";
  if (s.status === "unreachable") return "Cannot reach the Mac";
  if (!s.state?.online || !s.state.current) return "System not running";
  return null;
}

export function useSystem() {
  const s = useSyncExternalStore(subscribe, () => snap);
  const problem = problemOf(s);
  // Never present a stale decision as current: any problem hides it.
  return {
    ...s,
    problem,
    candidates: candidateHosts(s),
    current: problem ? null : (s.state?.current ?? null),
  };
}
