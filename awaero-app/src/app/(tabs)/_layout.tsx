import { NativeTabs } from "expo-router/native-tabs";
import { useState } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CaptureBanner from "@/components/CaptureBanner";
import { COLORS } from "@/lib/theme";

const tabs = [
  ["index", "Home", "house", "house.fill"],
  ["stats", "Stats", "chart.bar", "chart.bar.fill"],
  ["trials", "Trials", "checkmark.circle", "checkmark.circle.fill"],
  ["settings", "Settings", "gearshape", "gearshape.fill"],
] as const;

const colors = { default: "#737373", selected: "#16a34a" };

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  const [bannerHeight, setBannerHeight] = useState(0);
  // The floating bar also needs clearance on phones without a home indicator.
  const barSpace = parseInt(String(Platform.Version), 10) >= 26 ? Math.max(92, bottom + 60) : bottom + 56;
  const contentStyle = { backgroundColor: COLORS.bg, paddingBottom: bannerHeight ? barSpace + bannerHeight + 8 : 0 };

  return (
    <View style={{ flex: 1 }}>
      <NativeTabs
        tintColor={colors.selected}
        iconColor={colors}
        labelStyle={{ default: { color: colors.default }, selected: { color: colors.selected } }}
      >
        {tabs.map(([name, label, icon, selected]) => (
          <NativeTabs.Trigger key={name} name={name} disableAutomaticContentInsets contentStyle={contentStyle}>
            <NativeTabs.Trigger.Label>{label}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: icon, selected }} />
          </NativeTabs.Trigger>
        ))}
      </NativeTabs>
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", left: 16, right: 16, bottom: barSpace }}
        onLayout={(event) => setBannerHeight(event.nativeEvent.layout.height)}
      >
        <CaptureBanner />
      </View>
    </View>
  );
}
