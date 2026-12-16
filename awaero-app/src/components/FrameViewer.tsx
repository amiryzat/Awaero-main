import { useState } from "react";
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "@/lib/theme";

// One label's captured frames, large, swiped sideways. Removing lives here, behind a
// question: the Mac deletes the file for good and the frames are not in git.
export default function FrameViewer({ label, files, start, source, onRemove, onClose }: {
  label: string;
  files: string[];
  start: number;
  source: (file: string) => { uri: string; headers: Record<string, string> };
  onRemove: (file: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [at, setAt] = useState(start);
  const [busy, setBusy] = useState(false);

  const ask = () =>
    Alert.alert("Remove this frame?", `It is deleted from the Mac for good and leaves the ${label} set.`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await onRemove(files[at]);
            onClose();
          } catch {
            setBusy(false);
            Alert.alert("Not removed", "The Mac did not answer. The frame is still there.");
          }
        },
      },
    ]);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.head}>
          <View>
            <Text style={styles.title}>{label}</Text>
            <Text style={styles.sub}>{at + 1} of {files.length}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={14} accessibilityRole="button">
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: start * width, y: 0 }}
          // Every scroll step, not only the end: Remove must always mean the picture in view.
          scrollEventThrottle={16}
          onScroll={(e) => setAt(Math.min(files.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}
          contentContainerStyle={{ alignItems: "center" }}
        >
          {files.map((file, i) => (
            <View key={file} style={{ width, paddingHorizontal: 16 }}>
              <Image source={source(file)} style={styles.image} resizeMode="contain" accessibilityLabel={`${label} frame ${i + 1}`} />
            </View>
          ))}
        </ScrollView>
        <Pressable onPress={ask} disabled={busy} hitSlop={10} accessibilityRole="button" style={({ pressed }) => [styles.remove, { marginBottom: bottom + 16 }, (busy || pressed) && { opacity: 0.5 }]}>
          <Text style={styles.removeText}>Remove frame</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 22, gap: 18 },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: 20 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  done: { fontSize: 16, fontWeight: "600", color: "#15803d", paddingTop: 4 },
  image: { width: "100%", aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: COLORS.chip },
  remove: { alignSelf: "center", paddingVertical: 10, paddingHorizontal: 16 },
  removeText: { fontSize: 15, fontWeight: "600", color: "#dc2626" },
});
