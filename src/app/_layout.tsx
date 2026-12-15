import React, { useEffect } from "react";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Archivo_400Regular,
  Archivo_600SemiBold,
  Archivo_800ExtraBold,
} from "@expo-google-fonts/archivo";
import { NotoNastaliqUrdu_400Regular } from "@expo-google-fonts/noto-nastaliq-urdu";
import { AppProvider, LayoutDirection, useApp } from "../state/app";
import { statusBarStyle } from "../design/system-bars";
import { useTheme } from "../design/theme";
import { useAuthStore } from "../state/auth";
import { queryClient } from "../lib/query-client";
import { useLastSyncStore } from "../lib/last-sync";
import { startSyncEngine } from "../lib/sync";
import { createStartupGate } from "../lib/startup-gate";
import * as Notifications from "expo-notifications";
import {
  alertIdFromResponse,
  alertTierFromResponse,
  cacheAlertFromPush,
  refreshPushToken,
} from "../lib/push-notifications";

/** Status bar icons follow the app's own theme, which Settings can pin apart from the phone's. */
const ThemedStatusBar = () => <StatusBar style={statusBarStyle(useTheme().isDark)} />;

/** Runs once auth/theme context exist: hydrates the saved session and wires the
 *  sync engine's connectivity state into the existing sync banner (`net`). */
const AppEffects = () => {
  const { setNet } = useApp();
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateLastSync = useLastSyncStore((s) => s.hydrate);
  const router = useRouter();
  const pathname = usePathname();

  // See startup-gate.ts: a cold-start notification tap must not navigate until the splash
  // route has routed away from "/". The timeout below keeps a stuck session load from
  // swallowing the tap.
  const [gate] = React.useState(createStartupGate);
  useEffect(() => {
    if (pathname !== "/") gate.open();
  }, [pathname, gate]);

  // Sync starts only once the saved session is loaded: NetInfo fires immediately on
  // subscribe, and a first sync racing hydrate() would push queued cases with no token.
  // `.finally`, not `.then` — public lakes/alerts/protocols must still sync for guests
  // and if hydrate fails.
  useEffect(() => {
    let cancelled = false;
    let stopSync: (() => void) | undefined;
    void hydrateLastSync();
    hydrate()
      .catch((err) => console.warn("Session hydrate failed", err))
      .finally(() => {
        if (!cancelled) {
          stopSync = startSyncEngine(setNet);
        }
      });
    return () => {
      cancelled = true;
      stopSync?.();
    };
  }, [hydrate, hydrateLastSync, setNet]);

  useEffect(() => {
    let cancelled = false;
    const handled = new Set<string>();

    const openAlert = async (response: Notifications.NotificationResponse) => {
      const alertId = alertIdFromResponse(response);
      if (!alertId) return;
      // One handling per tap (the cold-start response is also replayed by the listener),
      // but a later push for the same alert still opens it.
      const tapId = response.notification.request.identifier;
      if (handled.has(tapId)) return;
      handled.add(tapId);
      // Still on the splash route => this tap launched the app (cold start).
      const coldStart = !gate.done;
      let cached = true;
      try {
        await cacheAlertFromPush(alertId);
      } catch (err) {
        // Offline or API down: the detail screen has its own "not on this phone yet" state.
        cached = false;
        console.warn("Could not cache the alert from this notification", err);
      }
      if (coldStart) {
        await Promise.race([
          gate.wait,
          new Promise<void>((resolve) => setTimeout(resolve, 5000)),
        ]);
        // Land on Home with the alert above it, so Back goes Home and not out of the app.
        if (!cancelled) router.replace("/home");
      }
      if (cancelled) return;
      // /critical shows the newest critical alert in the local DB, so only use it when
      // this alert was just cached.
      if (cached && alertTierFromResponse(response) === "critical") {
        router.push("/critical");
      } else {
        router.push(`/alert/${alertId}`);
      }
    };

    const subscription =
      Notifications.addNotificationResponseReceivedListener(openAlert);
    const tokenSubscription = Notifications.addPushTokenListener((token) => {
      void refreshPushToken(token.data).catch((err: unknown) =>
        console.warn("Push token refresh registration failed", err),
      );
    });
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) void openAlert(response);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch((err: unknown) => {
        console.warn(
          "Could not read the notification that opened the app",
          err,
        );
      });

    return () => {
      cancelled = true;
      subscription.remove();
      tokenSubscription.remove();
    };
  }, [router, gate]);

  return null;
};

export default function RootLayout() {
  // Registered under the exact family names design/theme.ts emits on Android.
  // iOS resolves the plain "Archivo" family + fontWeight; register the regular cut for it too.
  const [loaded] = useFonts({
    "Archivo-Regular": Archivo_400Regular,
    "Archivo-SemiBold": Archivo_600SemiBold,
    "Archivo-ExtraBold": Archivo_800ExtraBold,
    Archivo: Archivo_400Regular,
    NotoNastaliqUrdu: NotoNastaliqUrdu_400Regular,
  });
  if (!loaded) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <AppEffects />
        <ThemedStatusBar />
        {/* Urdu lays the whole tree out right-to-left, live, with no restart. */}
        <LayoutDirection>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "fade",
              animationDuration: 180,
            }}
          >
            <Stack.Screen name="(tabs)" />
            {/* A warning never animates in (theme.motion.critical). */}
            <Stack.Screen
              name="critical"
              options={{ presentation: "fullScreenModal", animation: "none" }}
            />
          </Stack>
        </LayoutDirection>
      </AppProvider>
    </QueryClientProvider>
  );
}
