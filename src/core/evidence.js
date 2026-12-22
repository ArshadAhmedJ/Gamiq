// The evidence rule: a fix is proven only by a later capture that re-visits the area, with no spikes.
export function evaluateEvidence(hotspot, captures, keptPoints, { K = 60 } = {}) {
  const B = hotspot.fixedInBuild;
  if (B === null || B === undefined) {
    return { perCapture: [], verified: false, state: 'no_fix_build', message: 'Set "Fixed in build" in the Hotspot evidence panel first.' };
  }
  const perCapture = captures
    .filter((c) => c.build >= B)
    .map((c) => {
      let framesInside = 0;
      let overInside = 0;
      for (const p of keptPoints) {
        if (p.captureId !== c.id) continue;
        if (Math.hypot(p.x - hotspot.cx, p.y - hotspot.cy) > hotspot.radius) continue;
        framesInside++;
        if (p.over) overInside++;
      }
      const verdict = overInside > 0 ? 'still_bad' : framesInside >= K ? 'clean' : 'not_revisited';
      return { captureId: c.id, build: c.build, framesInside, overInside, estFramesInside: framesInside * (c.sampleEvery ?? 30), verdict };
    });

  const bad = perCapture.filter((c) => c.verdict === 'still_bad').sort((a, b) => b.overInside - a.overInside)[0];
  const clean = perCapture.filter((c) => c.verdict === 'clean').sort((a, b) => b.framesInside - a.framesInside)[0];
  if (bad) {
    return { perCapture, verified: false, state: 'still_bad', message: `Build ${bad.build} still spikes here: ${bad.overInside} frames over budget.` };
  }
  if (clean) {
    return { perCapture, verified: true, state: 'verified', message: `Verified: re-visited ~${clean.estFramesInside.toLocaleString('en-US')} played frames (${clean.framesInside} sampled) in build ${clean.build}, 0 over budget.` };
  }
  const best = perCapture.reduce((m, c) => Math.max(m, c.framesInside), 0);
  return { perCapture, verified: false, state: 'not_revisited', message: `No capture from build ≥ ${B} re-visited this area (${best} of ${K} sampled frames needed).` };
}
