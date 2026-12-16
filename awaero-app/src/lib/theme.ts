import { isProfile, type Decision, type Profile } from "@/lib/state";

// App-wide color tokens. Keep colors here, not scattered across screens.
export const COLORS = {
  bg: "#f6f7f8",
  card: "#ffffff",
  ink: "#0a0a0a",
  muted: "#737373",
  subtle: "#a3a3a3",
  hairline: "#e8e8ec",
  chip: "#ececef",
};

type Accent = { dot: string; tint: string; text: string };

// Same palette as the web dashboard (web-dashboard/src/index.css): A green, T blue, B yellow, C grey.
export const PROFILE_THEME: Record<Profile, Accent> = {
  // A is green-700, not the brighter 500: next to B's amber the brighter one fails
  // the colorblind separation check (protan). Checked with the dataviz validator.
  A: { dot: "#8fc63f", tint: "#f1f8e6", text: "#3f6212" },
  T: { dot: "#93bafa", tint: "#eef4fe", text: "#1e40af" },
  B: { dot: "#efcf5c", tint: "#fdf8e4", text: "#854d0e" },
  C: { dot: "#c4ccd8", tint: "#f4f6f9", text: "#475569" },
};

// One soft hue per gesture, in the same pastel family as the four profile colours.
const GESTURE_COLOR: Record<string, string> = {
  open_palm: "#e46a46", peace: "#b79af0", point: "#5fc4b8", rock: "#f08fb0", fist: "#f2994a",
};

// The colour of a trial path (posture or gesture), the same on Trials and Stats.
export const pathColor = (id: string) => (isProfile(id) ? PROFILE_THEME[id].dot : (GESTURE_COLOR[id] ?? COLORS.ink));

// Gesture and override rows carry no profile, so they get a neutral ink accent.
const NEUTRAL: Accent = { dot: "#0a0a0a", tint: "#f6f7f8", text: "#0a0a0a" };

export function themeFor(d: Decision | null): Accent {
  if (!d) return PROFILE_THEME.C;
  return d.mode === "PASSIVE" && isProfile(d.profile) ? PROFILE_THEME[d.profile] : NEUTRAL;
}

export const CARD_SHADOW = {
  shadowColor: "#000",
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;
