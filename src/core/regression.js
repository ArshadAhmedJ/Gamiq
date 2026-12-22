// A verified hot spot that spikes again in a later build.
export function detectRegression(hotspot, captures, keptPoints, { minOver = 3 } = {}) {
  const V = hotspot.verifiedBuild;
  const none = { regressed: false, build: null, overInside: 0, message: null };
  if (V === null || V === undefined) return none;
  const buildOf = new Map(captures.filter((c) => c.build > V).map((c) => [c.id, c.build]));
  const over = new Map();
  for (const p of keptPoints) {
    if (!p.over || !buildOf.has(p.captureId)) continue;
    if (Math.hypot(p.x - hotspot.cx, p.y - hotspot.cy) > hotspot.radius) continue;
    const b = buildOf.get(p.captureId);
    over.set(b, (over.get(b) ?? 0) + 1);
  }
  const hit = [...over.entries()].filter(([, n]) => n >= minOver).sort((a, b) => a[0] - b[0])[0];
  if (!hit) return none;
  const [build, overInside] = hit;
  return { regressed: true, build, overInside, message: `Regressed in build ${build}: ${overInside} frames over budget after it was verified in build ${V}.` };
}
