import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { INFO, type InfoId } from "@/lib/info";
import { CARD_SHADOW, COLORS } from "@/lib/theme";

// An info icon that opens a plain-language explanation of its card. The text lives
// in lib/info.ts (same wording as the web dashboard). `extra` shows under the text.
export default function InfoTip({ id, extra }: { id: InfoId; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const info = INFO[id];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={10} accessibilityLabel={`About: ${info.title}`} style={styles.btn}>
        <Ionicons name="information-circle-outline" size={22} color={COLORS.muted} />
      </Pressable>
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.head}>
              <Text style={styles.title}>{info.title}</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityLabel="Close" hitSlop={12}>
                <Text style={styles.close}>X</Text>
              </Pressable>
            </View>
            <ScrollView>
              {info.text.map((p, i) => (
                <Text key={i} style={styles.para}>{p}</Text>
              ))}
              {extra}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// A heading with its info icon: pushed to the far right, or right beside the text when `inline`.
export function TitleRow({ id, children, inline }: { id: InfoId; children: ReactNode; inline?: boolean }) {
  return (
    <View style={[styles.row, inline ? { gap: 8 } : { justifyContent: "space-between" }]}>
      {children}
      <InfoTip id={id} />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { padding: 2 },
  row: { flexDirection: "row", alignItems: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.35)", justifyContent: "center", padding: 16 },
  sheet: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, maxHeight: "82%", ...CARD_SHADOW },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.ink, flex: 1, paddingRight: 12 },
  close: { fontSize: 16, fontWeight: "800", color: COLORS.muted },
  para: { fontSize: 15, lineHeight: 23, color: "#262626", marginBottom: 10 },
});
