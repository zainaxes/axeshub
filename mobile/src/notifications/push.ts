import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { router } from "expo-router";
import { mobileApi } from "@/api/client";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface PushRegistrationResult {
  granted: boolean;
  token: string | null;
  statusMessage: string;
}

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("orders", {
        name: "Orders & Inventory",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== "granted") {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }

    if (finalStatus !== "granted") {
      return {
        granted: false,
        token: null,
        statusMessage: "Notification permission was declined on this device.",
      };
    }

    let token: string | null = null;
    try {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
      if (projectId) {
        const expoRes = await Notifications.getExpoPushTokenAsync({ projectId });
        token = expoRes.data;
      } else {
        const deviceRes = await Notifications.getDevicePushTokenAsync();
        token = typeof deviceRes.data === "string" ? deviceRes.data : JSON.stringify(deviceRes.data);
      }
    } catch (tokenErr: any) {
      return {
        granted: true,
        token: null,
        statusMessage:
          tokenErr?.message ||
          "Permission granted. Add google-services.json and rebuild APK to receive remote Firebase FCM push alerts.",
      };
    }

    if (token) {
      await mobileApi.updateSettings({
        action: "register_push_token",
        fcmToken: token,
        platform: Platform.OS,
      });
    }

    return {
      granted: true,
      token,
      statusMessage: token ? "Push notifications active." : "Permission granted.",
    };
  } catch (err: any) {
    return {
      granted: false,
      token: null,
      statusMessage: err?.message || "Could not initialize notifications.",
    };
  }
}

export async function unregisterPushTokenAsync(token?: string | null): Promise<void> {
  try {
    await mobileApi.updateSettings({
      action: "unregister_push_token",
      fcmToken: token || "",
    });
  } catch {
    // Non-blocking on sign out
  }
}

export function attachNotificationResponseListener(): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, any> | undefined;
    const route = typeof data?.route === "string" ? data.route : null;
    const orderId = typeof data?.orderId === "string" ? data.orderId : null;
    if (orderId) {
      router.push(`/orders/${orderId}` as any);
    } else if (route) {
      router.push(route as any);
    }
  });
  return () => subscription.remove();
}
