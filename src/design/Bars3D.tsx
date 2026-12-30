/** Income and expense as extruded bars. Heights are read from the front face, against one baseline. */
import { useEffect, useRef, useState } from "react";

const H = 250, TOP = 18, BOTTOM = 28, LEFT = 44, DEPTH = 9;

function niceStep(max: number) {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return power * [1, 2, 2.5, 5, 10].find((n) => n * power >= rough)!;
}

export function Bars3D({ data, unit, format }: {
  data: { name: string; Income: number; Expenses: number }[]; unit: number; format: (minor: number) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [picked, setPicked] = useState(data.length - 1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const step = niceStep(Math.max(1, ...data.flatMap((d) => [d.Income, d.Expenses])));
  const max = step * Math.max(1, Math.ceil(Math.max(...data.flatMap((d) => [d.Income, d.Expenses])) / step));
  const y = (v: number) => H - BOTTOM - (v / max) * (H - BOTTOM - TOP);
  const slot = (width - LEFT - DEPTH) / data.length;
  const bar = Math.min(26, (slot - DEPTH - 8) / 2);
  const shown = data[Math.min(picked, data.length - 1)];

  return (
    <div ref={ref} className="bars3d">
      <svg width={width} height={H} role="group" aria-label="Income and expenses by month">
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v} aria-hidden>
            <line x1={LEFT} x2={width} y1={y(v)} y2={y(v)} className="grid" />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{v.toLocaleString("en", { notation: "compact" })}</text>
          </g>
        ))}
        {data.map((d, i) => (
          <g key={d.name} tabIndex={0} role="button" aria-pressed={i === picked} className={i === picked ? "month picked" : "month"}
            aria-label={`${d.name}: income ${format(Math.round(d.Income * unit))}, expenses ${format(Math.round(d.Expenses * unit))}`}
            onClick={() => setPicked(i)} onFocus={() => setPicked(i)} onPointerEnter={() => setPicked(i)}>
            <rect x={LEFT + i * slot} y={0} width={slot} height={H} className="hit" />
            {([["income", d.Income], ["expense", d.Expenses]] as const).map(([kind, value], n) => {
              const x = LEFT + i * slot + (slot - bar * 2 - DEPTH - 4) / 2 + n * (bar + 4);
              const top = y(value);
              const base = H - BOTTOM;
              return value > 0 && (
                <g key={kind} className={`prism ${kind}`}>
                  <path className="side" d={`M${x + bar} ${top}l${DEPTH} ${-DEPTH * 0.6}V${base - DEPTH * 0.6}L${x + bar} ${base}Z`} />
                  <path className="lid" d={`M${x} ${top}l${DEPTH} ${-DEPTH * 0.6}h${bar}l${-DEPTH} ${DEPTH * 0.6}Z`} />
                  <rect className="front" x={x} y={top} width={bar} height={base - top} />
                </g>
              );
            })}
            <text x={LEFT + i * slot + slot / 2} y={H - 8} textAnchor="middle">{d.name}</text>
          </g>
        ))}
      </svg>
      <p className="chart-readout" role="status">
        <strong>{shown.name}</strong> income {format(Math.round(shown.Income * unit))}, expenses {format(Math.round(shown.Expenses * unit))}
      </p>
    </div>
  );
}
