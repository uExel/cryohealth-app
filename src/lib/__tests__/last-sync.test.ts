import * as SecureStore from "expo-secure-store";
import { LAST_SYNC_KEY, parseLastSynced, useLastSyncStore } from "../last-sync";

const mockStore: Record<string, string> = {};
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore[k] ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockStore[k] = v;
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    delete mockStore[k];
  }),
}));

const NOW = Date.parse("2026-12-15T12:00:00.000Z");

beforeEach(() => {
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  useLastSyncStore.setState({ lastSyncedAt: null });
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("parseLastSynced", () => {
  test("accepts an ISO time and normalises it", () => {
    expect(parseLastSynced("2026-12-15T10:00:00Z", NOW)).toBe("2026-12-15T10:00:00.000Z");
  });

  test.each([
    ["null", null],
    ["undefined", undefined],
    ["empty", ""],
    ["not a date", "yesterday"],
    ["a number string that is not a date", "banana"],
    ["more than a minute in the future (a wrong clock)", "2026-12-16T12:00:00.000Z"],
  ])("treats %s as never synced", (_label, raw) => {
    expect(parseLastSynced(raw, NOW)).toBeNull();
  });

  test("tolerates a phone clock a few seconds ahead of itself", () => {
    expect(parseLastSynced("2026-12-15T12:00:30.000Z", NOW)).not.toBeNull();
  });
});

describe("useLastSyncStore", () => {
  test("starts as never synced", () => {
    expect(useLastSyncStore.getState().lastSyncedAt).toBeNull();
  });

  test("markSynced updates the screen state and saves it", async () => {
    await useLastSyncStore.getState().markSynced(new Date("2026-12-15T10:00:00Z"));
    expect(useLastSyncStore.getState().lastSyncedAt).toBe("2026-12-15T10:00:00.000Z");
    expect(mockStore[LAST_SYNC_KEY]).toBe("2026-12-15T10:00:00.000Z");
  });

  test("a restart reads the saved time back", async () => {
    mockStore[LAST_SYNC_KEY] = "2026-12-10T08:30:00.000Z";
    await useLastSyncStore.getState().hydrate();
    expect(useLastSyncStore.getState().lastSyncedAt).toBe("2026-12-10T08:30:00.000Z");
  });

  test("a corrupt saved value reads as never synced, not a crash or 'NaN ago'", async () => {
    mockStore[LAST_SYNC_KEY] = "garbage";
    await useLastSyncStore.getState().hydrate();
    expect(useLastSyncStore.getState().lastSyncedAt).toBeNull();
  });

  test("a sync that finishes while the saved value is loading is not overwritten by the older one", async () => {
    mockStore[LAST_SYNC_KEY] = "2026-12-01T00:00:00.000Z";
    useLastSyncStore.setState({ lastSyncedAt: "2026-12-15T11:59:00.000Z" });
    await useLastSyncStore.getState().hydrate();
    expect(useLastSyncStore.getState().lastSyncedAt).toBe("2026-12-15T11:59:00.000Z");
  });

  test("a storage failure on read is logged and leaves it at never synced", async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error("keystore locked"));
    await expect(useLastSyncStore.getState().hydrate()).resolves.toBeUndefined();
    expect(useLastSyncStore.getState().lastSyncedAt).toBeNull();
  });

  test("a storage failure on write still updates the screen and does not throw", async () => {
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    await expect(useLastSyncStore.getState().markSynced(new Date("2026-12-15T10:00:00Z"))).resolves.toBeUndefined();
    expect(useLastSyncStore.getState().lastSyncedAt).toBe("2026-12-15T10:00:00.000Z");
  });
});
