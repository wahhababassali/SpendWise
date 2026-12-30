/** Latest rates from our Worker. Kept in memory; each transaction stores its own snapshot. */
import { useEffect, useState } from "react";
import type { Account, Rate } from "../domain/ledger";
import { services } from "./firebase";

import { SOURCE } from "./source";
const url = (import.meta.env.VITE_RATES_URL as string | undefined)?.replace(/\/$/, "");

export function useLatestRates(accounts: Account[], base: string | null | undefined) {
  const wanted = base ? [...new Set(accounts.map((a) => a.currency))].filter((c) => c !== base).sort().join() : "";
  const [state, setState] = useState<{ latest: Rate[]; note?: string }>({ latest: [] });

  useEffect(() => {
    let current = true;
    setState({ latest: [] });
    if (!wanted || !base) return;
    if (!url) {
      setState({ latest: [], note: "automatic rates are not set up." });
      return;
    }
    (async () => {
      const token = await services!.auth.currentUser!.getIdToken();
      const results = await Promise.allSettled(wanted.split(",").map(async (from): Promise<Rate> => {
        const response = await fetch(`${url}/rates/${from}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error(String(response.status));
        const body = await response.json();
        const value = body.rates?.[base];
        if (typeof value !== "string") throw new Error("No rate");
        return { from, to: base, value, date: body.date, source: SOURCE };
      }));
      if (!current) return;
      const latest = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      setState({ latest, note: latest.length < results.length ? "the rate service didn't answer for it." : undefined });
    })().catch(() => current && setState({ latest: [], note: "the rate service didn't answer." }));
    return () => { current = false; };
  }, [wanted, base]);

  return state;
}
