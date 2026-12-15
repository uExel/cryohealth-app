/** When this phone last pulled the lakes and alerts successfully, kept in secure storage so it
 *  survives a restart. This is the phone's own sync time. It is not the age of the server's data
 *  (a lake's `serverUpdatedAt`): a phone that synced a second ago can hold data a month old, and a
 *  phone offline for a week still holds the same data. A health worker offline needs the first one
 *  to judge how far to trust what is on screen. Storage failures are logged, never thrown. */
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export const LAST_SYNC_KEY = 'cryohealth_last_synced_at';

/** The saved value is text read back from the phone, so it is not trusted: anything that is not an
 *  ISO time, or is in the future, is treated as never synced. */
export function parseLastSynced(raw: string | null | undefined, now: number = Date.now()): string | null {
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (Number.isNaN(ms) || ms > now + 60_000) return null;
  return new Date(ms).toISOString();
}

type LastSyncState = {
  /** ISO time of the last successful pull, or null if this phone has never synced. */
  lastSyncedAt: string | null;
  hydrate: () => Promise<void>;
  markSynced: (at?: Date) => Promise<void>;
};

export const useLastSyncStore = create<LastSyncState>((set) => ({
  lastSyncedAt: null,
  hydrate: async () => {
    try {
      const saved = parseLastSynced(await SecureStore.getItemAsync(LAST_SYNC_KEY));
      // A sync that finished while this was reading is newer than what was saved.
      set((st) => ({ lastSyncedAt: st.lastSyncedAt ?? saved }));
    } catch (err) {
      console.warn('Last sync time could not be read', err);
    }
  },
  markSynced: async (at = new Date()) => {
    const iso = at.toISOString();
    set({ lastSyncedAt: iso });
    try {
      await SecureStore.setItemAsync(LAST_SYNC_KEY, iso);
    } catch (err) {
      console.warn('Last sync time could not be saved', err);
    }
  },
}));
