// World (engine units) <-> map image pixels, as a 2D similarity transform.
// With flipY the world y axis is negated first (engines are often y-up, images y-down).

export function solveSimilarity(w1, p1, w2, p2, { flipY = false } = {}) {
  const sy = flipY ? -1 : 1;
  const dwx = w2.x - w1.x;
  const dwy = sy * (w2.y - w1.y);
  const dpu = p2.u - p1.u;
  const dpv = p2.v - p1.v;
  const scale = Math.hypot(dpu, dpv) / Math.hypot(dwx, dwy);
  const rot = Math.atan2(dpv, dpu) - Math.atan2(dwy, dwx);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const wy1 = sy * w1.y;
  return {
    scale,
    rot,
    tx: p1.u - scale * (c * w1.x - s * wy1),
    ty: p1.v - scale * (s * w1.x + c * wy1),
    flipY,
  };
}

export function worldToPixel(cal, { x, y }) {
  const wy = cal.flipY ? -y : y;
  const c = Math.cos(cal.rot);
  const s = Math.sin(cal.rot);
  return {
    u: cal.scale * (c * x - s * wy) + cal.tx,
    v: cal.scale * (s * x + c * wy) + cal.ty,
  };
}

export function pixelToWorld(cal, { u, v }) {
  const c = Math.cos(cal.rot);
  const s = Math.sin(cal.rot);
  const du = (u - cal.tx) / cal.scale;
  const dv = (v - cal.ty) / cal.scale;
  const x = c * du + s * dv;
  const wy = -s * du + c * dv;
  return { x, y: cal.flipY ? -wy : wy };
}

// Harbor District: u = 2x, v = 1200 - 2y.
export const HARBOR_CAL = { scale: 2, rot: 0, tx: 0, ty: 1200, flipY: true };
