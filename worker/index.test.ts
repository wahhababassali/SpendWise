import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { normalise, allow } from "./index";

const env = { FIREBASE_PROJECT_ID: "p1", ALLOWED_ORIGIN: "https://app.example" };
const upstream = { result: "success", base_code: "USD", time_last_update_unix: 1798329751, rates: { GHS: 12.8, VND: 26000, XBT: 0.0000001, BAD: -1 } };
const b64 = (v: ArrayBuffer | object) =>
  btoa(v instanceof ArrayBuffer ? String.fromCharCode(...new Uint8Array(v)) : JSON.stringify(v))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function setup(claims: object = {}, provider: () => Response = () => Response.json(upstream)) {
  const algorithm = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
  const pair = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", kid: "k1" })}.${b64({ aud: "p1", iss: "https://securetoken.google.com/p1", sub: "u1", iat: now, exp: now + 3600, ...claims })}`;
  const signature = await crypto.subtle.sign(algorithm.name, pair.privateKey, new TextEncoder().encode(unsigned));
  const fetch = vi.fn(async (input: RequestInfo | URL) => (String(input).includes("googleapis") ? Response.json({ keys: [jwk] }) : provider()));
  vi.stubGlobal("fetch", fetch);
  return { token: `${unsigned}.${b64(signature)}`, fetch };
}
const get = (token?: string, path = "/rates/USD") =>
  worker.fetch(new Request(`https://w.example${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} }), env);

afterEach(() => vi.unstubAllGlobals());

describe("rates worker", () => {
  it("returns decimal strings with date and source", async () => {
    const { token } = await setup();
    const response = await get(token);
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example");
    const body = await response.json() as any;
    expect(body.rates).toEqual({ GHS: "12.8", VND: "26000", XBT: "0.0000001" });
    expect(body.date).toBe("2026-12-27");
  });
  it("refuses missing, tampered, expired and other-project tokens", async () => {
    const { token, fetch } = await setup();
    expect((await get()).status).toBe(401);
    expect((await get(token.slice(0, -20) + (token.at(-20) === "A" ? "B" : "A") + token.slice(-19))).status).toBe(401);
    expect((await get((await setup({ exp: 1 })).token)).status).toBe(401);
    expect((await get((await setup({ aud: "other" })).token)).status).toBe(401);
    expect(fetch.mock.calls.every(([u]) => String(u).includes("googleapis"))).toBe(true);
  });
  it("answers 502 rather than inventing a rate", async () => {
    const { token } = await setup({}, () => new Response("busy", { status: 429 }));
    expect((await get(token)).status).toBe(502);
    expect(() => normalise({ result: "error" }, "USD")).toThrow();
    expect(() => normalise(upstream, "EUR")).toThrow();
  });
  it("rejects other paths", async () => {
    expect((await get(undefined, "/rates/usd")).status).toBe(404);
  });
});

describe("advice", () => {
  const body = { period: "December", income: "GHS 10.00", spent: "GHS 5.00", categories: [{ name: "Food", amount: "GHS 5.00", share: "100%", note: "secret" }], budgets: [], question: "Where can I cut?", email: "a@b.c" };
  const post = (token: string | undefined, data: unknown, run = vi.fn(async (_m: string, _i: any) => ({ response: "Cook at home." }))) =>
    worker.fetch(new Request("https://w.example/advice", { method: "POST", body: JSON.stringify(data), headers: token ? { Authorization: `Bearer ${token}` } : {} }), { ...env, AI: { run } })
      .then(async (response) => ({ status: response.status, body: (await response.json()) as any, run }));

  it("needs a signed-in user", async () => {
    await setup();
    const result = await post(undefined, body);
    expect(result.status).toBe(401);
    expect(result.run).not.toHaveBeenCalled();
  });
  it("sends the model only the named fields", async () => {
    const { token } = await setup();
    const result = await post(token, body);
    expect(result.body.advice).toBe("Cook at home.");
    const sent = result.run.mock.calls[0][1].messages[1].content;
    expect(sent).not.toContain("secret");
    expect(sent).not.toContain("a@b.c");
  });
  it("refuses bad input and reports failure", async () => {
    const { token } = await setup();
    expect((await post(token, { ...body, question: "x".repeat(400) })).status).toBe(400);
    expect((await post(token, body, vi.fn(async () => { throw new Error("quota"); }))).status).toBe(503);
  });
  it("limits one person to ten an hour", () => {
    for (let i = 0; i < 10; i++) expect(allow("busy", 1000)).toBe(true);
    expect(allow("busy", 1000)).toBe(false);
    expect(allow("busy", 3_700_000)).toBe(true);
  });
});
