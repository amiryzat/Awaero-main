import { useKeepAwake } from "expo-keep-awake";
import { Stack } from "expo-router";
import LaunchLogo from "@/components/LaunchLogo";
import SignIn from "@/components/SignIn";
import { useSystem } from "@/lib/useSystem";
import { useLogSync } from "@/lib/offline";

export default function RootLayout() {
  useKeepAwake(); // a locked iPhone stops answering on WiFi and pauses the app, so keep the screen on while it is open
  useLogSync();
  const { signedIn, status } = useSystem();
  return <>
    {signedIn ? <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: "Settings", presentation: "modal" }} />
      <Stack.Screen name="logs" options={{ title: "Saved logs", presentation: "modal" }} />
    </Stack> : status !== "loading" && <SignIn />}
    <LaunchLogo />
  </>;
}
