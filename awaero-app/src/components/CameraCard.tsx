import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import DeviceCard from "@/components/DeviceCard";
import { COLORS, PROFILE_THEME } from "@/lib/theme";
import { authHeaders, baseUrl, useSystem } from "@/lib/useSystem";

// The Mac's annotated camera view, relayed over the LAN. live_system.py owns
// the camera and writes its latest frame; the server only serves a frame that
// is seconds old, so a stale picture can never pass as live.
// ponytail: polled stills at 2 fps, not a video stream. Each frame lands in the
// image cache. Move to a real stream if the feed needs to be smoother.
export default function CameraCard() {
  const { host, status } = useSystem();
  const enabled = status === "ok";
  const [uri, setUri] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let alive = true;
      let misses = 0;
      const id = setInterval(async () => {
        const next = `${baseUrl(host)}/frame.jpg?t=${Date.now()}`;
        const ok = await Image.getSizeWithHeaders(next, authHeaders(host)).catch(() => null);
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
    }, [host, enabled]),
  );

  const live = enabled && !!uri;
  return (
    <DeviceCard
      icon={live ? "videocam" : "videocam-outline"}
      tint={live ? PROFILE_THEME.A : undefined}
      name="Room camera"
      status={live ? "Live" : "Offline"}
    >
      <View style={styles.feed}>
        {live ? (
          <Image
            source={{ uri, headers: authHeaders(host) }}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
            fadeDuration={0}
            accessibilityLabel="Live camera view of the room"
          />
        ) : (
          <>
            <Ionicons name="videocam-off-outline" size={28} color={COLORS.subtle} />
            <Text style={styles.offline}>Shows the room while the live system is running.</Text>
          </>
        )}
      </View>
    </DeviceCard>
  );
}

const styles = StyleSheet.create({
  // 16:9 like the relayed frame (960 x 540), so the picture fills the box.
  feed: {
    width: "100%",
    aspectRatio: 16 / 9,
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
  },
  offline: { fontSize: 13, color: COLORS.muted, textAlign: "center", paddingHorizontal: 24 },
});
