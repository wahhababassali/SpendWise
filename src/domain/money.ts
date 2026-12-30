import Decimal from "decimal.js";

export type CurrencyCode = string;

/** Pinned ISO 4217 minor-unit exceptions. Intl is not used for this: it differs for some codes. */
const ZERO = ["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"];
const THREE = ["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"];

export const decimalsFor = (code: CurrencyCode): number =>
  ZERO.includes(code) ? 0 : THREE.includes(code) ? 3 : 2;

export interface Money {
  /** Integer number of minor units. */
  minor: number;
  currency: CurrencyCode;
}

export function money(minor: number, currency: CurrencyCode): Money {
  if (!Number.isSafeInteger(minor)) throw new RangeError(`Amount is not a safe integer: ${minor}`);
  return { minor, currency };
}

/** Parses user text such as "1,250.50". Returns null rather than guessing or rounding. */
export function parseAmount(text: string, currency: CurrencyCode): number | null {
  const clean = text.trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(clean)) return null;
  const [, fraction = ""] = clean.replace(/,/g, "").split(".");
  const places = decimalsFor(currency);
  if (fraction.length > places) return null;
  const minor = new Decimal(clean.replace(/,/g, "")).times(new Decimal(10).pow(places));
  return minor.lte(Number.MAX_SAFE_INTEGER) ? minor.toNumber() : null;
}

export function formatMoney({ minor, currency }: Money, opts: { sign?: boolean } = {}): string {
  const places = decimalsFor(currency);
  const digits = Math.abs(minor).toString().padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = places ? "." + digits.slice(-places) : "";
  const sign = minor < 0 ? "−" : opts.sign && minor > 0 ? "+" : "";
  return `${sign}${currency} ${whole}${fraction}`;
}

export function sum(items: Money[], currency: CurrencyCode): Money {
  return items.reduce((total, item) => {
    if (item.currency !== currency) throw new Error(`Cannot add ${item.currency} to ${currency}`);
    return money(total.minor + item.minor, currency);
  }, money(0, currency));
}
