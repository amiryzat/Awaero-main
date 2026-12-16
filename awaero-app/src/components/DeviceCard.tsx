import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { CARD_SHADOW, COLORS } from "@/lib/theme";

// One thing in the room: round icon, optional control on the right, name, status.
// The camera card and the appliance tiles share it so they line up.
export default function DeviceCard({ icon, tint, name, status, right, style, children }: {
  icon: keyof typeof Ionicons.glyphMap;
  tint?: { tint: string; text: string }; // set when the thing is on
  name: string;
  status: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.head}>
        <View style={[styles.badge, tint && { backgroundColor: tint.tint }]}>
          <Ionicons name={icon} size={20} color={tint ? tint.text : COLORS.muted} />
        </View>
        {right}
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.status}>{status}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 16, ...CARD_SHADOW },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16, fontWeight: "600", color: COLORS.ink, marginTop: 12 },
  status: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
});
