export type GlucosePoint = [minute: number, value: number];

// Smooth SVG path (Catmull-Rom to Bezier) through glucose readings in a width x height box
export const glucosePath = (points: GlucosePoint[], width: number, height: number, min: number, max: number): string => {
  const last = points[points.length - 1][0];
  const p = points.map(([t, v]) => [(t / last) * width, height - ((v - min) / (max - min)) * height]);
  const f = (n: number) => n.toFixed(1);
  let path = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i];
    const b = p[i];
    const c = p[i + 1];
    const d = p[i + 2] || c;
    path += ` C${f(b[0] + (c[0] - a[0]) / 6)},${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (d[0] - b[0]) / 6)},${f(c[1] - (d[1] - b[1]) / 6)} ${f(c[0])},${f(c[1])}`;
  }
  return path;
};
