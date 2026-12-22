// DBSCAN over 2D points with a uniform grid index (cell size = eps). minPts counts the point itself.
export function dbscan(points, { eps, minPts }) {
  const n = points.length;
  const labels = new Int32Array(n).fill(-2); // -2 unvisited, -1 noise
  const grid = new Map();
  const key = (cx, cy) => cx + ',' + cy;
  points.forEach((p, i) => {
    const k = key(Math.floor(p.x / eps), Math.floor(p.y / eps));
    const cell = grid.get(k);
    if (cell) cell.push(i); else grid.set(k, [i]);
  });
  const eps2 = eps * eps;
  const neighbors = (i) => {
    const p = points[i];
    const cx = Math.floor(p.x / eps);
    const cy = Math.floor(p.y / eps);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cell = grid.get(key(cx + dx, cy + dy));
        if (!cell) continue;
        for (const j of cell) {
          const q = points[j];
          if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= eps2) out.push(j);
        }
      }
    }
    return out;
  };

  const clusters = [];
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const nb = neighbors(i);
    if (nb.length < minPts) { labels[i] = -1; continue; }
    const id = clusters.length;
    const members = [];
    clusters.push(members);
    labels[i] = id;
    members.push(i);
    const queue = nb;
    for (let h = 0; h < queue.length; h++) {
      const j = queue[h];
      if (labels[j] === -1) { labels[j] = id; members.push(j); continue; }
      if (labels[j] !== -2) continue;
      labels[j] = id;
      members.push(j);
      const nb2 = neighbors(j);
      if (nb2.length >= minPts) queue.push(...nb2);
    }
  }
  return { labels, clusters };
}
