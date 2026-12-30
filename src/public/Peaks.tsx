/** Decorative particle peaks in the brand's heat colours. Seeded, so it looks the same every visit. */
import { useEffect, useRef } from "react";

/** [position across 0–1, height 0–1, spread] */
const peaks: [number, number, number][] = [
  [.47, 1, .085], [.535, .9, .05], [.4, .62, .13], [.63, .72, .1], [.71, .5, .13], [.29, .34, .13], [.83, .24, .14],
];

function draw(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const c = canvas.getContext("2d");
  if (!c || !width) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  c.scale(scale, scale);

  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const heat = c.createLinearGradient(0, 0, 0, height);
  for (const [at, colour] of [[0, "#fff8f1"], [.45, "#ffe9d2"], [.66, "#ffc476"], [.82, "#f8722f"], [1, "#c42412"]] as const) heat.addColorStop(at, colour);
  c.fillStyle = heat;

  const step = width < 600 ? 1.2 : 1.6;
  let jag = 0;
  for (let x = 0; x < width; x += step) {
    const u = x / width;
    // The tallest nearby peak wins; a wandering offset roughens the ridge.
    const ridge = Math.max(...peaks.map(([p, h, s]) => h * Math.exp(-((Math.abs(u - p) / s) ** 1.15))), .09);
    jag = jag * .7 + (random() - .5) * .09;
    const top = height * .9 * Math.max(ridge + jag * (.4 + ridge), .03) * (random() < .04 ? 1.14 : 1);
    for (let up = 0; up < top; up += step) {
      // Solid in the body, breaking apart toward the tip.
      if (random() < Math.min(1, (top - up) / (top * .22) + .1)) c.fillRect(x + random() * 1.2, height - up, step, step);
    }
    // Loose dust above the ridge.
    for (let i = 0; i < 3; i++) {
      if (random() < ridge * .55) {
        const lift = top + random() * random() * height * .34;
        c.fillRect(x + (random() - .5) * 26, height - lift, 1.1, 1.1);
      }
    }
  }
}

export function Peaks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let drawn = "";
    const watch = new ResizeObserver(() => {
      const { width, height } = canvas.getBoundingClientRect();
      const size = `${Math.round(width)}x${Math.round(height)}`;
      if (size !== drawn) { drawn = size; draw(canvas); }
    });
    watch.observe(canvas);
    return () => watch.disconnect();
  }, []);
  return <canvas ref={ref} className="foot-peaks" aria-hidden="true" />;
}
