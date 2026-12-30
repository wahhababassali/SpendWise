import { describe, expect, it } from "vitest";
import { COLLECTIONS, eraseRecords, type EraseStore } from "./erase";

const fake = (profile: boolean, failOn?: string) => {
  const log: string[] = [];
  const store: EraseStore = {
    hasProfile: async () => profile,
    mark: async () => { log.push("mark"); },
    ids: async (c) => (c === "transactions" ? ["1", "2", "3"] : c === "accounts" ? ["a"] : []),
    remove: async (c, ids) => {
      if (c === failOn) throw new Error("lost connection");
      log.push(`${c}:${ids.length}`);
    },
    removeProfile: async () => { log.push("profile"); },
  };
  return { log, store };
};

describe("erasing an account's records", () => {
  it("marks first, works in batches and removes the profile last", async () => {
    const { log, store } = fake(true);
    await eraseRecords(store, 2);
    expect(log).toEqual(["mark", "transactions:2", "transactions:1", "accounts:1", "profile"]);
    expect(COLLECTIONS.at(-1)).toBe("accounts");
  });
  it("keeps the profile when a step fails, so the run can be repeated", async () => {
    const { log, store } = fake(true, "accounts");
    await expect(eraseRecords(store)).rejects.toThrow();
    expect(log).not.toContain("profile");
  });
  it("does not create a profile for someone who never set one up", async () => {
    const { log, store } = fake(false);
    await eraseRecords(store);
    expect(log).toEqual(["transactions:3", "accounts:1"]);
  });
});
