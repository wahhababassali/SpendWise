/** Order and batching for erasing one person's records. Kept free of Firebase so it can be tested. */
export const COLLECTIONS = ["transactions", "recurring", "goals", "budgets", "categories", "accounts"] as const;

export interface EraseStore {
  hasProfile: () => Promise<boolean>;
  /** Flags the profile. The rules allow accounts and categories to be deleted only after this. */
  mark: () => Promise<void>;
  ids: (collection: string) => Promise<string[]>;
  remove: (collection: string, ids: string[]) => Promise<void>;
  removeProfile: () => Promise<void>;
}

/** Safe to run again after an interruption: it removes whatever is left. */
export async function eraseRecords(store: EraseStore, chunk = 400) {
  const profile = await store.hasProfile();
  if (profile) await store.mark();
  for (const name of COLLECTIONS) {
    const ids = await store.ids(name);
    for (let i = 0; i < ids.length; i += chunk) await store.remove(name, ids.slice(i, i + chunk));
  }
  // Last, so an interrupted run is still recognised on the next visit.
  if (profile) await store.removeProfile();
}
