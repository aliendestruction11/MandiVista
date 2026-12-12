import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { api } from "@/src/api/client";

/**
 * Registers this device for push and routes a tapped notification.
 *
 * Push is a native concern: the web preview has no device token, and a simulator cannot
 * receive one either, so both paths exit quietly rather than asking for a permission that
 * can never be granted. Registration failures are never surfaced — the in-app notification
 * centre still works without push.
 */
export function usePushNotifications(enabled: boolean) {
  const router = useRouter();
  const registered = useRef(false);

  useEffect(() => {
    if (!enabled || registered.current) return;
    if (Platform.OS === "web" || !Device.isDevice) return;
    registered.current = true;

    (async () => {
      try {
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("default", {
            name: "Price alerts",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
          });
        }
        const existing = await Notifications.getPermissionsAsync();
        let status = existing.status;
        if (status !== "granted") {
          status = (await Notifications.requestPermissionsAsync()).status;
        }
        if (status !== "granted") return;

        const projectId =
          (Constants.expoConfig?.extra as any)?.eas?.projectId ??
          (Constants as any).easConfig?.projectId;
        const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
        await api("/notifications/push-token", {
          method: "POST",
          auth: true,
          body: { token, platform: Platform.OS },
        });
      } catch {
        // No push is a degraded experience, never a broken one.
      }
    })();
  }, [enabled]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = (response.notification.request.content.data as any)?.route;
      if (typeof route === "string" && route.startsWith("/")) router.push(route as any);
    });
    return () => sub.remove();
  }, [router]);
}
