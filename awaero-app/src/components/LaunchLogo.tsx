import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { EASE_OUT } from "@/components/Reveal";

// Two independent paths traced from the supplied mark.
export function Logo({ size, color, rise, sparkle }: {
  size: number; color: string; rise?: Animated.Value; sparkle?: Animated.Value;
}) {
  const side = size * 0.45;
  return (
    <View accessible accessibilityLabel="Awaero" accessibilityRole="image" style={{ width: size, height: size * 410 / 462 }}>
      <Animated.View style={rise && { opacity: rise.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }), transform: [
        { translateX: rise.interpolate({ inputRange: [0, 1], outputRange: [-4, 0] }) },
        { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
      ] }}>
        <Svg width={size} height={size * 410 / 462} viewBox="0 0 462 410">
          <Path fill={color} d="M0 410L253 0H335Q364 0 364 31V185H350V84C350 74 338 71 333 80L130 410Z" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", bottom: 0, right: 0 }, sparkle && {
        opacity: sparkle, transform: [
          { scale: sparkle.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.55, 1.06, 1] }) },
          { rotate: sparkle.interpolate({ inputRange: [0, 1], outputRange: ["-27deg", "0deg"] }) },
        ],
      }]}>
        <Svg width={side} height={side * 196 / 208} viewBox="0 0 208 196">
          <Path fill={color} d="M104 0C108 52 151 96 208 98C151 100 108 144 104 196C100 144 57 100 0 98C57 96 100 52 104 0Z" />
        </Svg>
      </Animated.View>
    </View>
  );
}

export default function LaunchLogo() {
  const [rise] = useState(() => new Animated.Value(0));
  const [sparkle] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const [done, setDone] = useState(false);
  useEffect(() => {
    let active = true;
    const entrance = Animated.stagger(180, [rise, sparkle].map(value =>
      Animated.timing(value, { toValue: 1, duration: 380, easing: EASE_OUT, useNativeDriver: true })));
    const exit = Animated.timing(fade, { toValue: 0, duration: 180, easing: Easing.linear, useNativeDriver: true });
    AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then(reduced => {
      if (!active) return;
      if (reduced) {
        rise.setValue(1);
        sparkle.setValue(1);
      }
      Animated.sequence([reduced ? Animated.delay(100) : entrance, Animated.delay(140), exit])
        .start(() => { if (active) setDone(true); });
    });
    return () => { active = false; entrance.stop(); exit.stop(); };
  }, [rise, sparkle, fade]);
  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#000", alignItems: "center", justifyContent: "center", opacity: fade }]}>
      <Logo size={124} color="#fff" rise={rise} sparkle={sparkle} />
    </Animated.View>
  );
}
