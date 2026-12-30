// CLF and UYW use four decimals, which the money module does not support yet.
export const currencies: string[] = Intl.supportedValuesOf("currency").filter((c) => c !== "CLF" && c !== "UYW");

const names = new Intl.DisplayNames(["en"], { type: "currency" });

export function CurrencySelect({ id, value, onChange, disabled }: {
  id: string; value: string; onChange: (code: string) => void; disabled?: boolean;
}) {
  return (
    <select id={id} className="input" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a currency</option>
      {currencies.map((c) => <option key={c} value={c}>{c}, {names.of(c)}</option>)}
    </select>
  );
}
