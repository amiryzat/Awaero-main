import type { Decision } from "./types";

// The four profiles and the five gestures: one name and one colour each, everywhere.
export const PROFILE_META: Record<string, { label: string; accent: string; text: string; tint: string }> = {
  A: { label: "Active", accent: "var(--a)", text: "var(--a-text)", tint: "var(--a-tint)" },
  T: { label: "Transitional", accent: "var(--t)", text: "var(--t-text)", tint: "var(--t-tint)" },
  B: { label: "Resting", accent: "var(--b)", text: "var(--b-text)", tint: "var(--b-tint)" },
  C: { label: "Unoccupied", accent: "var(--c)", text: "var(--c-text)", tint: "var(--c-tint)" },
};
const GESTURES: Record<string, string> = { open_palm: "Open palm", peace: "Peace", point: "Point", rock: "Rock", fist: "Fist" };
export const MODES = { PASSIVE: "Passive mode", ACTIVE: "Gesture mode", MANUAL: "Manual mode" };

// The profile column means a different thing per mode, so pick the name by mode.
export const decisionLabel = (d: Decision) =>
  d.mode === "MANUAL" ? "Manual override" : d.mode === "ACTIVE" ? (GESTURES[d.profile] ?? d.profile) : (PROFILE_META[d.profile]?.label ?? d.profile);
// Gesture and override rows carry no profile, so they have no colour of their own.
export const decisionMeta = (d: Decision | null) => (d?.mode === "PASSIVE" ? PROFILE_META[d.profile] : undefined);
