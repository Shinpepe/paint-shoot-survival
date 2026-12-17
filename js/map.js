import * as THREE from 'three';
/* 회색 상자 맵 40×40m. HALF 의 상자는 반대편에도 하나씩 놓인다 (양쪽이 공평하게). [x, z, 폭, 깊이, 높이, 색] */
const HALF = [
  [0, -20.5, 42, 1, 5, 0x8b94a1], [-20.5, 0, 1, 40, 5, 0x8b94a1],                                   // 바깥 벽
  [-11, -8, 8, 8, 6, 0xa7adb8], [8, -10, 8, 6, 5, 0xb5b0a6],                                        // 건물
  [-3, -8, 2, 4.2, 1.4, 0x7f95b5],                                                                  // 자동차
  [-5.5, 1, 3, 0.5, 1.1, 0x9aa58f], [-4, -16, 5, 1, 1.1, 0x9aa58f],                                 // 낮은 담
  [-14, 2, 1, 1, 1, 0xb59a78], [-14, 3.4, 1.3, 1.3, 2, 0xb59a78], [17, -3, 1.2, 1.2, 1, 0xb59a78],  // 나무 상자
  [17, -15, 6, 6, 1.2, 0x9d9fa6], [13.5, -15, 1, 3, 0.6, 0x9d9fa6],                                 // 단상과 디딤돌
];
export const SOLIDS = [];
const add = (x, z, w, d, h, c) => SOLIDS.push({ x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: z - d / 2, z1: z + d / 2, c });
HALF.forEach(([x, z, w, d, h, c]) => { add(x, z, w, d, h, c); add(-x, -z, w, d, h, c); });
add(0, 0, 3, 3, 2.6, 0xc08f7a);   // 가운데 매점
export const SPAWNS = [[-17, -17], [17, 17], [-18, 8], [18, -8]];
export const groundAt = (x, z) => SOLIDS.reduce((y, s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 ? Math.max(y, s.y1) : y, 0);

export function buildMap(scene) {
  scene.background = new THREE.Color(0xcfd8e3); scene.fog = new THREE.Fog(0xcfd8e3, 35, 90);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(18, 30, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 90 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 42).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9ba3ad }));
  floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(40, 20, 0x7d8590, 0x8b939d); grid.position.y = 0.005; scene.add(grid);
  const line = new THREE.LineBasicMaterial({ color: 0x4d5560 });
  for (const s of SOLIDS) {
    const geo = new THREE.BoxGeometry(s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: s.c }));
    m.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2); m.castShadow = m.receiveShadow = true;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), line)); scene.add(m);
  }
}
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