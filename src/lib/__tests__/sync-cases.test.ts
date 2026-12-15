import { runSync } from "../sync";
import { createCase } from "../cryohealth-api";
import { ApiError } from "../api-client";
import { useAuthStore } from "../../state/auth";

/** Which CHW pushes which queued case. The local queue lives on the phone, but POST /cases
 *  files a case under whoever's token is sent, so a case queued by one health worker must
 *  never be pushed by another who signs in on the same phone afterwards. */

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
  // The pull half is not under test: failing it keeps the cases push isolated.
  fetchLakes: jest.fn(async () => {
    throw new Error("offline");
  }),
  fetchAlerts: jest.fn(async () => {
    throw new Error("offline");
  }),
  fetchProtocols: jest.fn(async () => {
    throw new Error("offline");
  }),
}));

type FakeCase = {
  clientCaseId: string;
  capturedAt: string;
  payload: Record<string, unknown>;
  outcome?: string;
  deviceId: string;
  ownerId?: string;
  syncState: "queued" | "synced";
  update: (fn: (rec: FakeCase) => void) => Promise<void>;
};

let mockQueued: FakeCase[] = [];

jest.mock("../db", () => ({
  database: {
    get: () => ({
      query: () => ({ fetch: async () => mockQueued.filter((c) => c.syncState === "queued") }),
    }),
    write: async (fn: () => Promise<unknown>) => fn(),
  },
}));

const create = createCase as jest.Mock;

/** A login token whose payload carries `sub`, as CryoHealth-api issues them. */
const tokenFor = (sub: string) =>
  `header.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.signature`;

const fakeCase = (id: string, ownerId?: string): FakeCase => {
  const c: FakeCase = {
    clientCaseId: id,
    capturedAt: "2026-12-15T08:00:00.000Z",
    payload: { age: "2 years", sex: "Female", problem: "Fever" },
    outcome: "Referred to facility",
    deviceId: "device-1",
    ownerId,
    syncState: "queued",
    update: async (fn) => fn(c),
  };
  return c;
};

const signInAs = (token: string | null) =>
  useAuthStore.setState({
    status: token ? "authenticated" : "guest",
    token,
    role: token ? "chw" : null,
    name: token ? "Someone" : null,
  });

const pushedIds = () => create.mock.calls.map(([input]) => (input as { clientCaseId: string }).clientCaseId);

beforeEach(() => {
  create.mockReset();
  create.mockResolvedValue({});
  mockQueued = [];
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("pushing queued CHW cases", () => {
  test("does not push another health worker's case under the signed-in account", async () => {
    mockQueued = [fakeCase("case-by-amina", "user-amina")];
    signInAs(tokenFor("user-bilal"));

    await runSync(() => undefined);

    expect(create).not.toHaveBeenCalled();
    expect(mockQueued[0].syncState).toBe("queued"); // kept, not lost: Amina's own login will push it
  });

  test("pushes the signed-in health worker's own cases and marks them synced", async () => {
    mockQueued = [fakeCase("case-by-amina", "user-amina")];
    signInAs(tokenFor("user-amina"));

    await runSync(() => undefined);

    expect(pushedIds()).toEqual(["case-by-amina"]);
    expect(mockQueued[0].syncState).toBe("synced");
  });

  test("with a mixed queue, pushes only the signed-in worker's cases", async () => {
    mockQueued = [fakeCase("a1", "user-amina"), fakeCase("b1", "user-bilal"), fakeCase("a2", "user-amina")];
    signInAs(tokenFor("user-bilal"));

    await runSync(() => undefined);

    expect(pushedIds()).toEqual(["b1"]);
    expect(mockQueued.map((c) => c.syncState)).toEqual(["queued", "synced", "queued"]);
  });

  test("still pushes cases saved before owners were recorded, so nothing already queued is stranded", async () => {
    mockQueued = [fakeCase("legacy-1"), fakeCase("legacy-2", undefined)];
    signInAs(tokenFor("user-amina"));

    await runSync(() => undefined);

    expect(pushedIds()).toEqual(["legacy-1", "legacy-2"]);
  });

  test("when the token's user id cannot be read, falls back to pushing everything (as before)", async () => {
    mockQueued = [fakeCase("c1", "user-amina")];
    signInAs("an-opaque-token-without-a-payload");

    await runSync(() => undefined);

    expect(pushedIds()).toEqual(["c1"]);
  });

  test("pushes nothing without a session", async () => {
    mockQueued = [fakeCase("c1", "user-amina")];
    signInAs(null);

    await runSync(() => undefined);

    expect(create).not.toHaveBeenCalled();
  });

  test("stops at the first 401 or 403 and leaves the rest queued", async () => {
    mockQueued = [fakeCase("c1", "user-amina"), fakeCase("c2", "user-amina")];
    signInAs(tokenFor("user-amina"));
    create.mockRejectedValueOnce(new ApiError(403, "Forbidden"));

    await runSync(() => undefined);

    expect(create).toHaveBeenCalledTimes(1);
    expect(mockQueued.map((c) => c.syncState)).toEqual(["queued", "queued"]);
  });
});
