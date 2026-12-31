/* 모든 맵이 함께 쓰는 것. 지금 맵의 내용은 maps.js 가 채워 넣는다 */
export const SOLIDS = [], SPAWNS = [];
export const groundAt = (x, z, top = Infinity) => SOLIDS.reduce((y, s) => s.y1 <= top && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 ? Math.max(y, s.y1) : y, 0);
/* 선분 p → p+d 가 상자 b 에 처음 닿는 곳: { t 0..1, n 축, s 방향 } */
export function segBox(p, d, b) {
  let t0 = 0, t1 = 1, n = null, sg = 0;
  for (const a of ['x', 'y', 'z']) {
    const lo = b[a + '0'], hi = b[a + '1'];
    if (Math.abs(d[a]) < 1e-9) { if (p[a] < lo || p[a] > hi) return null; continue; }
    let ta = (lo - p[a]) / d[a], tb = (hi - p[a]) / d[a], s = -1; if (ta > tb) { [ta, tb] = [tb, ta]; s = 1; }
    if (ta > t0) { t0 = ta; n = a; sg = s; }
    t1 = Math.min(t1, tb); if (t0 > t1) return null;
  }
  return n ? { t: t0, n, s: sg } : null;
}