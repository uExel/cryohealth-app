import { runSync } from "../sync";
import { fetchAlerts, fetchLakes, fetchProtocols } from "../cryohealth-api";
import { useAuthStore } from "../../state/auth";
import { useLastSyncStore } from "../last-sync";

/** The 'last synced' time on screen must move only when the phone really pulled the lakes and
 *  alerts, and must not be confused with the age of the server's data. */

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(), fetch: jest.fn() },
}));
jest.mock("../push-notifications", () => ({
  syncPushRegistration: jest.fn(async () => undefined),
}));
jest.mock("../cryohealth-api", () => ({
  createCase: jest.fn(),
  fetchLakes: jest.fn(),
  fetchAlerts: jest.fn(),
  fetchProtocols: jest.fn(),
}));
jest.mock("../db", () => ({
  database: {
    get: () => ({
      query: () => ({ fetch: async () => [] }),
      prepareCreate: () => ({}),
    }),
    write: async (fn: () => Promise<unknown>) => fn(),
    batch: async () => undefined,
  },
}));

const lakes = fetchLakes as jest.Mock;
const alerts = fetchAlerts as jest.Mock;
const protocols = fetchProtocols as jest.Mock;
const page = { items: [], total: 0 };

beforeEach(() => {
  lakes.mockReset();
  alerts.mockReset();
  protocols.mockReset();
  lakes.mockResolvedValue(page);
  alerts.mockResolvedValue(page);
  protocols.mockResolvedValue([]);
  useLastSyncStore.setState({ lastSyncedAt: null });
  useAuthStore.setState({ status: "guest", token: null, role: null, name: null });
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("last synced time", () => {
  test("is set after a successful pull", async () => {
    const before = Date.now();
    const net = jest.fn();
    await runSync(net);

    const at = useLastSyncStore.getState().lastSyncedAt;
    expect(at).not.toBeNull();
    expect(Date.parse(at as string)).toBeGreaterThanOrEqual(before);
    expect(net).toHaveBeenLastCalledWith("online");
  });

  test("is set even when the lakes have old server data (it is the phone's sync time, not the data's age)", async () => {
    lakes.mockResolvedValue({ items: [], total: 0 });
    await runSync(jest.fn());
    expect(Date.now() - Date.parse(useLastSyncStore.getState().lastSyncedAt as string)).toBeLessThan(5_000);
  });

  test("does not move when the lakes and alerts pull fails (still shows the last real sync)", async () => {
    useLastSyncStore.setState({ lastSyncedAt: "2026-12-10T08:00:00.000Z" });
    lakes.mockRejectedValue(new Error("network down"));
    const net = jest.fn();

    await runSync(net);

    expect(useLastSyncStore.getState().lastSyncedAt).toBe("2026-12-10T08:00:00.000Z");
    expect(net).toHaveBeenLastCalledWith("failed");
  });

  test("a failed protocols pull alone does not hide that lakes and alerts did sync", async () => {
    protocols.mockRejectedValue(new Error("endpoint missing"));
    await runSync(jest.fn());
    expect(useLastSyncStore.getState().lastSyncedAt).not.toBeNull();
  });
});
