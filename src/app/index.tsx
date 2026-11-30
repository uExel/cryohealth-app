/** Splash — cold start. Full-bleed accentInk field, white mark, tagline, progress bar,
 *  and an honest connectivity note. Advances on its own; a warning-capable app never
 *  parks the user on a logo. */
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff, RefreshCw } from 'lucide-react-native';
import { Logo, Wordmark } from '../components/chrome';
import { useApp } from '../state/app';
import { splashStatusBarStyle } from '../design/system-bars';
import { useTheme } from '../design/theme';
import { useAuthStore } from '../state/auth';
import { shouldShowBatteryPrompt } from '../lib/battery-settings';

export default function Splash() {
  const router = useRouter();
  const { net, rtl, tr } = useApp();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const authStatus = useAuthStore((s) => s.status);
  const offline = net === 'offline' || net === 'failed' || net === 'stale';

  // Wait for the saved session to load (never route on 'loading', which would send a
  // signed-in user through welcome), but keep the mark up briefly so it doesn't flash.
  useEffect(() => {
    if (authStatus === 'loading') return;
    const id = setTimeout(async () => {
      // A restored session (SecureStore) skips straight past welcome/login.
      if (authStatus === 'authenticated') {
        router.replace('/home');
        return;
      }
      // First launch on Android: ask for battery access before anything else, once.
      const askBattery = await shouldShowBatteryPrompt().catch(() => false);
      router.replace(askBattery ? '/battery' : '/welcome');
    }, 600);
    return () => clearTimeout(id);
  }, [router, authStatus]);

  return (
    <View style={{ flex: 1, backgroundColor: '#0a4d76' }}>
      <StatusBar style={splashStatusBarStyle} />
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 26 }}>
        <View style={{ marginBottom: 22 }}>
          <Logo size={76} color="#ffffff" />
        </View>
        <Wordmark size={40} color="#ffffff" />
        <View style={{ height: 2, backgroundColor: 'rgba(255,255,255,0.4)', marginTop: 16, marginBottom: 14, width: 120 }} />
        <Text
          style={[
            rtl ? t.typeUrdu.footnote : { fontFamily: 'Archivo-Regular', fontSize: 15, lineHeight: 22 },
            { color: 'rgba(255,255,255,0.9)', maxWidth: 240 },
          ]}
        >
          {tr('splash.tagline')}
        </Text>
      </View>
      <View style={{ paddingHorizontal: 26, paddingBottom: 34 + insets.bottom }}>
        <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.28)', marginBottom: 12 }}>
          <View style={{ height: 4, width: authStatus === 'loading' ? '40%' : '100%', backgroundColor: '#ffffff' }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {offline ? (
            <WifiOff size={15} color="rgba(255,255,255,0.9)" strokeWidth={2.4} />
          ) : (
            <RefreshCw size={15} color="rgba(255,255,255,0.9)" strokeWidth={2.4} />
          )}
          <Text
            style={[
              rtl ? t.typeUrdu.footnote : { fontFamily: 'Archivo-SemiBold', fontSize: 13 },
              { color: 'rgba(255,255,255,0.9)' },
            ]}
          >
            {offline ? tr('splash.offline') : tr('splash.checking')}
          </Text>
        </View>
      </View>
    </View>
  );
}
