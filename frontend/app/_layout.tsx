import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { useEffect } from "react";
import { LogBox, StatusBar } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ToastProvider } from "@/src/components/Toast";
import { AuthProvider } from "@/src/context/AuthContext";
import { I18nProvider } from "@/src/i18n";
import { useIconFonts } from "@/src/hooks/use-icon-fonts";

// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true);

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [iconsLoaded, iconsError] = useIconFonts();
  const [brandFontsLoaded, brandFontsError] = useFonts({
    // Inter matches the letterforms in the approved mockups (narrower and tighter than
    // Plus Jakarta Sans). Plus Jakarta Sans stays in assets/fonts for reference.
    "Inter-400": require("../assets/fonts/Inter-400.ttf"),
    "Inter-500": require("../assets/fonts/Inter-500.ttf"),
    "Inter-600": require("../assets/fonts/Inter-600.ttf"),
    "Inter-700": require("../assets/fonts/Inter-700.ttf"),
    "Inter-800": require("../assets/fonts/Inter-800.ttf"),
    // Hindi screens use Noto Sans Devanagari (swapped in by useScaledStyles).
    "NotoSansDevanagari-400": require("../assets/fonts/NotoSansDevanagari-400.ttf"),
    "NotoSansDevanagari-500": require("../assets/fonts/NotoSansDevanagari-500.ttf"),
    "NotoSansDevanagari-600": require("../assets/fonts/NotoSansDevanagari-600.ttf"),
    "NotoSansDevanagari-700": require("../assets/fonts/NotoSansDevanagari-700.ttf"),
    "NotoSansDevanagari-800": require("../assets/fonts/NotoSansDevanagari-800.ttf"),
  });

  const iconsReady = iconsLoaded || iconsError;
  const brandReady = brandFontsLoaded || brandFontsError;

  useEffect(() => {
    if (iconsReady && brandReady) {
      SplashScreen.hideAsync();
    }
  }, [iconsReady, brandReady]);

  // If the CDN is unreachable we fall through on error rather than wedging
  // the app — icons will tofu, but the app still boots.
  if (!iconsReady || !brandReady) return null;

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <I18nProvider>
          <AuthProvider>
            <ToastProvider>
              <StatusBar barStyle="dark-content" />
              <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }} />
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
