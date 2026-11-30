/** CRITICAL interstitial. Appears instantly (Stack animation: 'none'); no close X —
 *  dismiss is an explicit acknowledgement. Announces itself to the screen reader. */
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TriangleAlert } from 'lucide-react-native';
import withObservables from '@nozbe/with-observables';
import { Q } from '@nozbe/watermelondb';
import { useStyles } from '../design/styles';
import { criticalStatusBarStyle } from '../design/system-bars';
import { useTheme } from '../design/theme';
import { useApp } from '../state/app';
import { tierLabel } from '../lib/format';
import { localizeDigits } from '../lib/i18n';
import { database } from '../lib/db';
import { AlertModel } from '../lib/db/models/AlertModel';

/** Generic critical-alert chrome — not per-alert data, so unlike the rows below it's
 *  fine as fixed copy (same wording for any critical alert by design). */
const HEAD = 'MOVE TO HIGH GROUND NOW';
const HEAD_UR = 'فوراً اونچی جگہ پر جائیں';

function Critical({ alerts }: { alerts: AlertModel[] }) {
  const t = useTheme();
  const s = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, rtl, tr } = useApp();
  const headRef = useRef<Text>(null);
  const alert = alerts[0];

  const rows: [string, string][] = [];
  if (alert?.downstreamSummary) rows.push([tr('critical.where'), alert.downstreamSummary]);
  const window = [alert?.windowStart, alert?.windowEnd].filter(Boolean).join(' – ');
  if (window) rows.push([tr('critical.when'), localizeDigits(window, lang)]);
  if (alert?.chips?.length) rows.push([tr('critical.take'), alert.chips.join(tr('common.separator'))]);

  useEffect(() => {
    if (Platform.OS === 'web') return; // findNodeHandle is native-only; web relies on role="alert"
    const node = findNodeHandle(headRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);

  return (
    // s.critical's own paddingTop was a fixed guess (56px) tied to whichever device it
    // was last measured against — this is a fullScreenModal with no navigator safe-area
    // handling, so it's overridden here with the real per-device inset + breathing room.
    <View style={[s.critical, { paddingTop: insets.top + t.space.lg, paddingBottom: 28 + insets.bottom }]}>
      <StatusBar style={criticalStatusBarStyle(t.isDark)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TriangleAlert size={18} color={t.color.onTier} strokeWidth={2.8} />
        {/* No tracking in Urdu: it breaks the joins between letters. */}
        <Text style={{ ...t.type.label, color: t.color.onTier, opacity: 0.9, letterSpacing: rtl ? 0 : 2 }}>{tierLabel('critical', lang)}</Text>
      </View>
      <Text ref={headRef} accessibilityRole="alert" style={[s.criticalHead, { marginTop: 14 }]}>
        {HEAD}
      </Text>
      <Text style={s.criticalUrdu}>{HEAD_UR}</Text>
      <View style={s.criticalRule} />
      <View style={{ gap: 13, flex: 1 }}>
        {rows.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Text style={s.criticalKey}>{k}</Text>
            <Text style={s.criticalVal}>{v}</Text>
          </View>
        ))}
        <Text style={{ ...t.type.footnote, color: t.color.onTier, opacity: 0.9, marginTop: 'auto' }}>{tr('critical.honest')}</Text>
      </View>
      <Pressable
        style={{ minHeight: t.size.controlPrimary, backgroundColor: t.color.onTier, justifyContent: 'center', paddingHorizontal: t.space.lg }}
        onPress={() => {
          // Close this root-stack modal first, then open the detail inside the tabs, so
          // the detail keeps its tab bar and back button instead of stacking a second
          // tab navigator on top.
          router.back();
          if (alert) router.push(`/alert/${alert.remoteId}`);
        }}
      >
        <Text style={{ ...t.type.headline, fontSize: 16, color: t.color.tier.critical }}>{tr('critical.seeWhat')}</Text>
      </Pressable>
      <Pressable
        style={{ minHeight: t.size.control, borderWidth: 1, borderColor: t.color.onTier, justifyContent: 'center', paddingHorizontal: t.space.lg, marginTop: 10 }}
        onPress={() => router.back()}
      >
        <Text style={{ ...t.type.headline, fontSize: 15, color: t.color.onTier }}>{tr('critical.seen')}</Text>
      </Pressable>
    </View>
  );
}

export default withObservables([], () => ({
  alerts: database
    .get<AlertModel>('alerts')
    .query(Q.where('tier', 'critical'), Q.where('status', 'active'), Q.sortBy('issued_at', Q.desc), Q.take(1))
    .observe(),
}))(Critical);
