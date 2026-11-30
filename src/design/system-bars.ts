import type { StatusBarStyle } from 'expo-status-bar';

/** Status bar icon colour over the app's own background: light icons on a dark app. */
export const statusBarStyle = (isDark: boolean): StatusBarStyle => (isDark ? 'light' : 'dark');

/** The critical screen is filled with the critical colour and draws `onTier` on it, so the icons
 *  take the same colour as that text. */
export const criticalStatusBarStyle = (isDark: boolean): StatusBarStyle => (isDark ? 'dark' : 'light');

/** The splash is dark blue in both themes. */
export const splashStatusBarStyle: StatusBarStyle = 'light';
