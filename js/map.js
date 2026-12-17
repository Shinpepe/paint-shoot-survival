import * as THREE from 'three';
import { rbox } from './shape.js';
/* 도심 한 블록 40×40m. HALF 의 물건은 반대편에도 하나씩 놓인다 (양쪽이 공평하게). [종류, x, z, 폭, 깊이, 높이, 번호] */
const HALF = [
  ['wall', 0, -20.5, 42, 1, 5], ['wall', -20.5, 0, 1, 40, 5],
  ['house', -11, -8, 8, 8, 6, 0], ['house', 8, -10, 8, 6, 5, 1],
  ['car', -3, -8, 2, 4.2, 1.4],
  ['hedge', -5.5, 1, 3, 0.5, 1.1], ['hedge', -4, -16, 5, 1, 1.1],
  ['crate', -14, 2, 1, 1, 1], ['crate', -14, 3.4, 1.3, 1.3, 2], ['crate', 17, -3, 1.2, 1.2, 1],
  ['deck', 17, -15, 6, 6, 1.2], ['deck', 13.5, -15, 1, 3, 0.6],
];
export const SOLIDS = [];
const THINGS = [];
const solid = (x, z, w, d, h, y = 0) => SOLIDS.push({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: h, z0: z - d / 2, z1: z + d / 2 });
function put(kind, x, z, w, d, h, v = 0, far = false) {
  THINGS.push({ kind, x, z, w, d, h, v, far }); 
  if (kind === 'car') { solid(x, z, w, d, 0.85); solid(x, z + (far ? -0.2 : 0.2), 1.7, 2.3, h, 0.85); } else solid(x, z, w, d, h);
}
HALF.forEach(([k, x, z, w, d, h, v]) => { put(k, x, z, w, d, h, v); put(k, -x, -z, w, d, h, v, true); });
put('kiosk', 0, 0, 3, 3, 2.6);
export const SPAWNS = [[-17, -17], [17, 17], [-18, 8], [18, -8]];
export const groundAt = (x, z) => SOLIDS.reduce((y, s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 ? Math.max(y, s.y1) : y, 0);

/* ── 그림판 ── */
const rand = (a, b) => a + Math.random() * (b - a);
function tex(w, h, draw, wrap) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = Math.round(h); draw(cv.getContext('2d'), cv.width, cv.height);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const mat = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(1, 3)); } };
/* 면 크기에 맞춰 무늬가 반복되는 상자 */
function tiled(w, h, d, u, v = u) {
  const g = new THREE.BoxGeometry(w, h, d), a = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const s = S[i >> 2]; a.setXY(i, a.getX(i) * s[0] / u, a.getY(i) * s[1] / v); }
  return g;
}
const PAL = ['#f4e4cb', '#cde4e8', '#f5cfc2', '#dfe6c6'], SHOP = [['분식', '#e5533d'], ['만화방', '#3d6fd0'], ['문구점', '#e09a1c'], ['세탁소', '#2f9e7a']];
function glass(g, x, y, w, h) {
  g.fillStyle = '#fbfaf5'; g.fillRect(x - 5, y - 5, w + 10, h + 10);
  const a = g.createLinearGradient(x, y, x + w * 0.5, y + h); a.addColorStop(0, '#8fb4c8'); a.addColorStop(0.5, '#56788c'); a.addColorStop(1, '#3f5c6e'); g.fillStyle = a; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x + w * 0.15, y + h); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.72, y); g.lineTo(x + w * 0.37, y + h); g.fill();
}
/* 건물 벽 한 면: 아래 3m 는 가게(front)나 옆벽, 위는 창문 */
const facade = (w, h, i, front) => tex(w * 64, h * 64, (g, W, H) => {
  const m = 64, gy = (h - 3) * m; g.fillStyle = PAL[i]; g.fillRect(0, 0, W, H); speck(g, W, H, 1500, 0.025);
  const n = Math.max(2, Math.floor(w / 2)), wy = ((h - 3) / 2 - 0.6) * m;
  for (let k = 0; k < n; k++) { const x = ((k + 0.5) * w / n - 0.55) * m; glass(g, x, wy, 1.1 * m, 1.2 * m); g.fillStyle = '#fbfaf5'; g.fillRect(x + 0.53 * m, wy, 4, 1.2 * m); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x - 5, wy + 1.2 * m + 5, 1.1 * m + 10, 5); }
  g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, gy, W, 3 * m);
  if (front) {
    const c = SHOP[i][1]; g.fillStyle = c; g.fillRect(0.4 * m, gy + 0.6 * m, W - 0.8 * m, 2.4 * m);
    const dw = 1.1 * m, gw = (W - 0.8 * m - dw - 0.8 * m) / 2;
    glass(g, 0.6 * m, gy + 0.85 * m, gw, 1.45 * m); glass(g, W - 0.6 * m - gw, gy + 0.85 * m, gw, 1.45 * m); glass(g, W / 2 - dw / 2, gy + 0.85 * m, dw, 2.0 * m);
    g.fillStyle = '#e9e4d8'; g.fillRect(W / 2 + dw * 0.3, gy + 1.8 * m, 6, 0.4 * m);
  } else {
    g.fillStyle = 'rgba(120,90,70,.35)';
    for (let r = 0; r < 4; r++) for (let x = (r % 2) * -0.25 * m; x < W; x += 0.5 * m) g.fillRect(x + 2, H - (r + 1) * 0.2 * m + 2, 0.5 * m - 4, 0.2 * m - 4);
    ['#f7c948', '#ff7a8a', '#7cc6fe'].forEach((c, k) => { const x = W * (0.22 + 0.28 * k) - 0.35 * m; g.fillStyle = '#fff'; g.fillRect(x, gy + 0.9 * m, 0.7 * m, 1 * m); g.fillStyle = c; g.fillRect(x + 5, gy + 0.9 * m + 5, 0.7 * m - 10, 1 * m - 10); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + 0.35 * m, gy + 1.3 * m, 0.18 * m, 0, 7); g.fill(); });
  }
  const a = g.createLinearGradient(0, H - 0.7 * m, 0, H); a.addColorStop(0, 'rgba(40,30,30,0)'); a.addColorStop(1, 'rgba(40,30,30,.3)'); g.fillStyle = a; g.fillRect(0, H - 0.7 * m, W, 0.7 * m);
});
const stripes = c => tex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fffaf0' : c; g.fillRect(i * w / 8, 0, w / 8, h); } }, true);
const signTex = (t, c) => tex(512, 112, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.font = '800 70px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 4); });
/* 바닥: 도로·보도·광장·횡단보도. 물건 둘레의 어둑한 그늘도 여기에 그려 둔다 */
const groundTex = () => tex(2048, 2048, (g, W) => {
  const k = W / 42, X = v => (v + 21) * k; g.fillStyle = '#747a83'; g.fillRect(0, 0, W, W); speck(g, W, W, 26000, 0.05);
  g.fillStyle = '#d3bfa6'; g.beginPath(); g.arc(X(0), X(0), 5.2 * k, 0, 7); g.fill(); g.strokeStyle = 'rgba(110,85,60,.3)'; g.lineWidth = 3;
  for (let r = 1; r <= 5; r++) { g.beginPath(); g.arc(X(0), X(0), r * 1.04 * k, 0, 7); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.moveTo(X(Math.cos(a) * 2.1), X(Math.sin(a) * 2.1)); g.lineTo(X(Math.cos(a) * 5.2), X(Math.sin(a) * 5.2)); g.stroke(); }
  for (const t of THINGS) {
    if (t.kind === 'house') {
      const x = X(t.x - t.w / 2 - 1.1), y = X(t.z - t.d / 2 - 1.1), w = (t.w + 2.2) * k, d = (t.d + 2.2) * k; g.fillStyle = '#c3c6ca'; g.fillRect(x, y, w, d); g.strokeStyle = 'rgba(90,95,105,.35)'; g.lineWidth = 2;
      for (let a = 0; a <= w; a += k * 0.6) { g.beginPath(); g.moveTo(x + a, y); g.lineTo(x + a, y + d); g.stroke(); } for (let a = 0; a <= d; a += k * 0.6) { g.beginPath(); g.moveTo(x, y + a); g.lineTo(x + w, y + a); g.stroke(); }
    }
    if (t.kind === 'car') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 6; g.strokeRect(X(t.x - 1.4), X(t.z - 2.5), 2.8 * k, 5 * k); }
  }
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) g.fillRect(X(s * 1.1 - 2.3 + i * 0.7), X(s * 12.8 - 1), 0.4 * k, 2 * k); for (let x = -14; x < 13; x += 2.4) g.fillRect(X(x), X(s * 18.6) - 4, 1.3 * k, 8); }
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 32; g.fillStyle = '#555';
  for (const s of SOLIDS) if (!s.y0) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
});

/* ── 세우기 ── */
let scene;
function M(geo, m, x, y, z, parent = scene) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
function sign(text, color, w, h, x, y, z, parent) {
  M(rbox(w + 0.08, h + 0.08, 0.1, 0.03), mat({ color: 0xfffaf0 }), x, y, z, parent); const m = mat({ map: signTex(text, color), roughness: 0.5 });
  [0, Math.PI].forEach(r => { const o = M(new THREE.PlaneGeometry(w, h), m, x, y, z + (r ? -0.055 : 0.055), parent); o.rotation.y = r; o.castShadow = false; });
}
const BUILD = {
  wall(t, A) { M(tiled(t.w, t.h, t.d, 4, 2.5), A.brick, t.x, t.h / 2, t.z); M(rbox(t.w + 0.2, 0.2, t.d + 0.2, 0.05), A.stone, t.x, t.h + 0.08, t.z); },
  house(t, A) {
    const i = t.v + (t.far ? 2 : 0), f = mat({ map: facade(t.w, t.h, i, true) }), s = mat({ map: facade(t.d, t.h, i, false) });
    M(new THREE.BoxGeometry(t.w, t.h, t.d), [s, s, A.roof, A.roof, f, f], t.x, t.h / 2, t.z); M(rbox(t.w + 0.35, 0.28, t.d + 0.35, 0.08), A.white, t.x, t.h + 0.04, t.z);
    const aw = mat({ map: stripes(SHOP[i][1]) });
    for (const r of [1, -1]) { M(rbox(t.w - 0.8, 0.07, 0.75, 0.03), aw, t.x, 2.52, t.z + r * (t.d / 2 + 0.32)).rotation.x = r * 0.35; aw.map.repeat.set(0.5, 1); sign(SHOP[i][0], SHOP[i][1], 2.4, 0.44, t.x, 2.98, t.z + r * (t.d / 2 + 0.08)); }
    M(rbox(1.5, 0.9, 1.1, 0.06), A.white, t.x - t.w * 0.22, t.h + 0.6, t.z + 1); M(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 24), mat({ color: SHOP[i][1] }), t.x + t.w * 0.22, t.h + 0.8, t.z - 1);
  },
  car(t, A) {
    const g = new THREE.Group(), c = mat({ color: t.far ? 0x4aa3df : 0xf2b632, roughness: 0.28 }); g.position.set(t.x, 0, t.z); g.rotation.y = t.far ? Math.PI : 0; scene.add(g);
    M(rbox(2, 0.63, 4.2, 0.18), c, 0, 0.535, 0, g); M(rbox(1.7, 0.55, 2.3, 0.14), A.glass, 0, 1.11, 0.2, g); M(rbox(1.62, 0.05, 2.1, 0.03), c, 0, 1.375, 0.2, g);
    for (const x of [-1, 1]) {
      for (const z of [-1.3, 1.3]) { M(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24).rotateZ(Math.PI / 2), A.rubber, x * 0.89, 0.34, z, g); M(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 20).rotateZ(Math.PI / 2), A.white, x * 0.89, 0.34, z, g); }
      M(rbox(0.4, 0.17, 0.06, 0.03), A.lamp, x * 0.66, 0.62, -2.08, g); M(rbox(0.34, 0.15, 0.06, 0.03), A.red, x * 0.68, 0.62, 2.08, g);
    }
    for (const z of [-2.06, 2.06]) M(rbox(1.8, 0.16, 0.12, 0.05), A.white, 0, 0.34, z, g);
  },
  hedge(t, A) { M(rbox(t.w, 0.5, t.d, 0.05), A.stone, t.x, 0.25, t.z); M(rbox(t.w - 0.06, t.h - 0.46, t.d - 0.06, 0.1), A.leaf, t.x, (t.h + 0.46) / 2, t.z); },
  crate(t, A) { M(new THREE.BoxGeometry(t.w, t.h, t.d), A.wood, t.x, t.h / 2, t.z); },
  deck(t, A) { M(rbox(t.w, t.h, t.d, 0.04), A.stone, t.x, t.h / 2, t.z); M(rbox(t.w + 0.01, 0.09, t.d + 0.01, 0.02), A.yellow, t.x, t.h - 0.045, t.z); M(rbox(t.w - 0.26, 0.09, t.d - 0.26, 0.02), A.stone, t.x, t.h - 0.042, t.z); },
  kiosk(t, A) {
    const f = mat({ map: tex(384, 333, (g, w, h) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#fff6e6' : '#ff8f6b'; g.fillRect(i * 32, 0, 32, h); } glass(g, 50, 50, w - 100, 120); g.fillStyle = '#fffaf0'; g.fillRect(34, 178, w - 68, 16); speck(g, w, h, 400, 0.03); }) });
    M(new THREE.BoxGeometry(t.w, t.h, t.d), [f, f, A.white, A.white, f, f], 0, t.h / 2, 0); M(rbox(3.5, 0.18, 3.5, 0.07), A.white, 0, 2.69, 0); sign('매점', '#ff6b4a', 2.2, 0.5, 0, 3.08, 0);
  },
};
function bunting(a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), mid = A.clone().lerp(B, 0.5); mid.y -= 0.9;
  const c = new THREE.QuadraticBezierCurve3(A, mid, B), n = Math.round(A.distanceTo(B) / 0.45), ry = Math.atan2(-(B.z - A.z), B.x - A.x);
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(24)), new THREE.LineBasicMaterial({ color: 0xffffff })));
  const s = new THREE.Shape(); s.moveTo(-0.13, 0); s.lineTo(0.13, 0); s.lineTo(0, -0.32);
  const F = new THREE.InstancedMesh(new THREE.ShapeGeometry(s), mat({ side: THREE.DoubleSide }), n - 1), o = new THREE.Object3D(), C = [0xff6b6b, 0xffd166, 0x4ecdc4, 0x5b8def, 0xffffff];
  for (let i = 1; i < n; i++) { c.getPoint(i / n, o.position); o.rotation.set(rand(-0.25, 0.25), ry, 0); o.updateMatrix(); F.setMatrixAt(i - 1, o.matrix); F.setColorAt(i - 1, new THREE.Color(C[i % 5])); }
  F.frustumCulled = false; scene.add(F);
}
export function buildMap(sc) {
  scene = sc;
  const sky = tex(1024, 512, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, 0, h); [[0, '#3d8ee3'], [0.4, '#a5d3f6'], [0.5, '#eef5f9'], [0.52, '#c5c9ce'], [1, '#9aa0a6']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.filter = 'blur(5px)'; for (let i = 0; i < 16; i++) { const x = rand(60, w - 60), y = rand(h * 0.2, h * 0.42); for (let j = 0; j < 7; j++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x + rand(-34, 34), y + rand(-5, 4), rand(12, 26), rand(5, 10), 0, 0, 7); g.fill(); } }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = scene.environment = sky; scene.environmentIntensity = 0.65; scene.fog = new THREE.Fog(0xdfeaf2, 40, 130);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0xb9a58f, 0.7));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.8); sun.position.set(18, 30, 10); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, far: 90 }); scene.add(sun);
  const A = {
    brick: mat({ map: tex(512, 320, (g, w, h) => { g.fillStyle = '#e8ddd0'; g.fillRect(0, 0, w, h); for (let r = 0; r < 10; r++) for (let x = (r % 2) * -32; x < w; x += 64) { g.fillStyle = `hsl(${rand(12, 20)},${rand(34, 44)}%,${rand(62, 70)}%)`; g.fillRect(x + 2, r * 32 + 2, 60, 28); } speck(g, w, h, 1500, 0.04); }, true) }),
    wood: mat({ map: tex(256, 256, (g, w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = `hsl(33,45%,${rand(58, 66)}%)`; g.fillRect(0, i * 51.2, w, 49); } g.fillStyle = '#b98a55'; g.fillRect(0, 0, 26, h); g.fillRect(w - 26, 0, 26, h); g.fillRect(0, 0, w, 26); g.fillRect(0, h - 26, w, 26); g.strokeStyle = '#b98a55'; g.lineWidth = 24; g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, h - 14); g.stroke(); speck(g, w, h, 900, 0.06); }) }),
    leaf: mat({ map: tex(256, 256, (g, w, h) => { g.fillStyle = '#5fae57'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = `hsl(${rand(100, 125)},45%,${rand(34, 58)}%)`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(3, 7), rand(2, 4), rand(0, 3), 0, 7); g.fill(); } }, true) }),
    stone: mat({ color: 0xd2d4d6 }), white: mat({ color: 0xf7f4ec }), roof: mat({ color: 0xa9adb3 }), yellow: mat({ color: 0xf6c945 }), rubber: mat({ color: 0x2c2f33 }),
    glass: mat({ color: 0x35505f, roughness: 0.08, metalness: 0.3 }), lamp: mat({ color: 0xfff6d8, roughness: 0.2, emissive: 0xfff0c0, emissiveIntensity: 0.35 }), red: mat({ color: 0xe0443e, roughness: 0.3 }),
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 42).rotateX(-Math.PI / 2), mat({ map: groundTex(), roughness: 0.95 })); floor.receiveShadow = true; scene.add(floor);
  THINGS.forEach(t => BUILD[t.kind](t, A));
  for (const b of [[-7, 5.7, -4], [7, 5.7, 4], [4, 4.7, -7], [-4, 4.7, 7]]) bunting([0, 3.4, 0], b);
  /* 담 너머 건물들 (그림자는 만들지 않는다) */
  const win = tex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) glass(g, x * 128 + 34, y * 128 + 28, 60, 72); }, true);
  const T = ['#f6e2c8', '#cfe2ea', '#f3cfc4', '#e4e4ee', '#d9e6cb'].map(c => mat({ map: win, color: c }));
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283, r = rand(36, 50), w = rand(7, 11), d = rand(7, 11), h = rand(9, 25), o = new THREE.Mesh(tiled(w, h, d, 5), T[i % 5]); o.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); scene.add(o); }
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