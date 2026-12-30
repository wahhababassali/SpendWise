/** Spending as glossy bubbles: area follows the amount, the largest is gold. */
import { Bus, HeartPulse, Shapes, ShoppingBag, Tag, Utensils, Zap } from "lucide-react";
import type { CSSProperties } from "react";

const icons = { "Food and dining": Utensils, Transport: Bus, "Bills and utilities": Zap, Shopping: ShoppingBag, Health: HeartPulse, Other: Shapes };
export const iconFor = (name: string) => icons[name as keyof typeof icons] ?? Tag;

export interface Slice { id: string; name: string; value: number }

const WIDTH = 360;
/** Greedy packing: each circle takes the highest free spot, leaning to the centre. */
export function pack(values: number[]) {
  const max = Math.max(...values, 1);
  const placed: { x: number; y: number; r: number }[] = [];
  for (const value of values) {
    const r = Math.max(52, 92 * Math.sqrt(value / max));
    let best = { x: WIDTH / 2, y: Infinity, r, score: Infinity };
    for (let y = r; y < 1400 && y < best.score; y += 4) {
      for (let x = r; x <= WIDTH - r; x += 4) {
        const score = y + Math.abs(x - WIDTH / 2) * 0.3;
        if (score < best.score && placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r + 6)) best = { x, y, r, score };
      }
    }
    placed.push(best);
  }
  return { circles: placed, height: Math.max(...placed.map((p) => p.y + p.r), 1) };
}

/** At most six bubbles; the rest are gathered so every one stays readable. */
export function topSlices(slices: Slice[]) {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= 6) return sorted;
  return [...sorted.slice(0, 5), { id: "rest", name: "Smaller ones", value: sorted.slice(5).reduce((n, s) => n + s.value, 0) }];
}

export const percent = (value: number, total: number) => (total ? `${((value * 100) / total).toFixed(1)}%` : "0%");

export function Bubbles({ slices, total, selected, onSelect, label }: {
  slices: Slice[]; total: number; selected?: string; onSelect: (id: string) => void; label: (s: Slice) => string;
}) {
  const { circles, height } = pack(slices.map((s) => s.value));
  return (
    <div className="bubbles" style={{ aspectRatio: `${WIDTH} / ${height}` }}>
      {slices.map((s, i) => {
        const c = circles[i];
        const Icon = iconFor(s.name);
        return (
          <button
            key={s.id} type="button" aria-pressed={selected === s.id} aria-label={label(s)}
            className={`bubble${selected === s.id ? " picked" : ""}`}
            style={{ left: `${((c.x - c.r) * 100) / WIDTH}%`, top: `${((c.y - c.r) * 100) / height}%`, width: `${(c.r * 200) / WIDTH}%`, "--share": total ? s.value / total : 0, "--i": i } as CSSProperties}
            onClick={() => onSelect(s.id)}
          >
            <span>
              <Icon aria-hidden />
              <span className="bubble-name">{s.name}</span>
              <strong>{percent(s.value, total)}</strong>
            </span>
          </button>
        );
      })}
    </div>
  );
}
