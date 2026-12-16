import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { COLORS } from "@/lib/theme";
import { useReduceMotion } from "@/lib/useReduceMotion";
import { authHeaders, baseUrl, useSystem } from "@/lib/useSystem";

const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const POLL_MS = 500;
const OLD_FRAME_MS = 5500; // the server serves the last frame for 5 s after a stop
const LOST_AFTER = 3;     // misses before a picture that stopped coming is taken away
const GIVE_UP_AFTER = 60; // misses before "Loading video" becomes "No camera picture"

// One of the three things the box can show. The one leaving fades and shrinks a
// little, then the one arriving grows in, the same move as the ring above
// (RoomStatus). Each uses half the time, so two labels never overlap.
function Fade({ show, children }: { show: boolean; children: ReactNode }) {
  const reduced = useReduceMotion();
  const [p] = useState(() => new Animated.Value(show ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(p, { toValue: show ? 1 : 0, duration: 380, easing: EASE_IN_OUT, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [show, p]);
  const half = (from: number) => p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [from, from, 1] });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden={!show}
      importantForAccessibility={show ? "auto" : "no-hide-descendants"}
      style={[styles.layer, { opacity: half(0), transform: [{ scale: half(reduced ? 1 : 0.92) }] }]}
    >
      {children}
    </Animated.View>
  );
}

// A video icon with an arc turning around it. It only turns while it is shown.
function Loading({ on }: { on: boolean }) {
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return;
    turn.setValue(0);
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, turn]);
  return (
    <View style={styles.icon}>
      <Animated.View style={[styles.arc, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]} />
      <Ionicons name="videocam-outline" size={20} color={COLORS.muted} />
    </View>
  );
}

// The Mac's annotated camera view, relayed over the LAN. live_system.py owns
// the camera and writes its latest frame. The server goes on serving the last
// frame for 5 s after the system stops, so `on` (is it running?) decides whether
// the picture may show, and a quick restart waits until that old frame is gone.
// ponytail: polled stills at 2 fps, not a video stream. Each frame lands in the
// image cache. Move to a real stream if the feed needs to be smoother.
export default function CameraFeed({ on, stoppedAt }: { on: boolean; stoppedAt: number }) {
  const { host } = useSystem();
  const [uri, setUri] = useState<string | null>(null); // the last picture, kept so it can fade out
  const [feed, setFeed] = useState<"loading" | "picture" | "none">("loading");

  useFocusEffect(
    useCallback(() => {
      if (!on) {
        setFeed("loading"); // the next start begins with the loader, not the old picture
        return;
      }
      let alive = true;
      let misses = 0;
      const id = setInterval(async () => {
        if (Date.now() - stoppedAt < OLD_FRAME_MS) return;
        const next = `${baseUrl(host)}/frame.jpg?t=${Date.now()}`;
        const ok = await Image.getSizeWithHeaders(next, authHeaders(host)).catch(() => null);
        if (!alive) return;
        if (ok) {
          misses = 0;
          setUri(next);
          setFeed("picture");
        } else if (++misses >= GIVE_UP_AFTER) setFeed("none");
        else if (misses === LOST_AFTER) setFeed((f) => (f === "picture" ? "loading" : f));
      }, POLL_MS);
      return () => {
        alive = false;
        clearInterval(id);
      };
    }, [host, on, stoppedAt]),
  );

  const loading = on && feed === "loading";
  return (
    <View style={styles.box}>
      <Fade show={!on || feed === "none"}>
        <View style={styles.icon}>
          <Ionicons name="videocam-off-outline" size={26} color={COLORS.subtle} />
        </View>
        <Text style={styles.note}>No camera picture</Text>
      </Fade>
      <Fade show={loading}>
        <Loading on={loading} />
        <Text style={styles.note}>Loading video</Text>
      </Fade>
      <Fade show={on && feed === "picture"}>
        {uri && (
          <Image
            source={{ uri, headers: authHeaders(host) }}
            style={styles.picture}
            resizeMode="contain"
            fadeDuration={0}
            accessibilityLabel="Live camera view of the room"
          />
        )}
      </Fade>
    </View>
  );
}

const styles = StyleSheet.create({
  // 16:9 like the relayed frame (960 x 540), so the picture fills the box.
  box: { width: "100%", aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: COLORS.bg, overflow: "hidden" },
  layer: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", gap: 8 },
  picture: { width: "100%", height: "100%", borderRadius: 12 },
  note: { fontSize: 13, color: COLORS.muted },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  arc: { position: "absolute", width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: COLORS.hairline, borderTopColor: COLORS.muted },
});
