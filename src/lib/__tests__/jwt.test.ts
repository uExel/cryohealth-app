import { userIdFromToken } from "../jwt";

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (payload: unknown) => `header.${b64url(payload)}.signature`;

describe("userIdFromToken", () => {
  test("reads the sub claim", () => {
    expect(userIdFromToken(token({ sub: "3f2a-user", role: "chw", name: "Amina" }))).toBe("3f2a-user");
  });

  test("handles base64url payloads that need padding and use - and _", () => {
    // These bytes encode to a payload containing '-' and '_' in base64url and no '=' padding.
    const payload = { sub: "user-?>>?>>" };
    const encoded = b64url(payload);
    expect(encoded).toMatch(/[-_]/);
    expect(userIdFromToken(`h.${encoded}.s`)).toBe("user-?>>?>>");
  });

  test.each([
    ["null", null],
    ["undefined", undefined],
    ["empty", ""],
    ["not a JWT", "plain-token"],
    ["two parts", "a.b"],
    ["four parts", "a.b.c.d"],
    ["payload is not base64 JSON", "h.@@@.s"],
    ["payload is not valid JSON", `h.${Buffer.from("nope").toString("base64url")}.s`],
    ["payload is an array", token(["x"])],
    ["payload is null", token(null)],
    ["no sub", token({ role: "chw" })],
    ["sub is not a string", token({ sub: 42 })],
    ["sub is empty", token({ sub: "" })],
  ])("returns null when the token is %s", (_label, value) => {
    expect(userIdFromToken(value as string | null | undefined)).toBeNull();
  });
});
