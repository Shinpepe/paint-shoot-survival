import * as THREE from 'three';
import { rbox } from './shape.js';
import { relief, gritty } from './surface.js';
/* 도심 60×60m. 북서 시장 · 북동 주차장 · 남동 공원 · 남서 주택가 · 가운데 광장. [종류, x, z, 폭, 깊이, 높이, 번호] (x+ 동쪽, z+ 남쪽) */
const LIST = [
  ['wall', 0, -30.5, 62, 1, 5], ['wall', 0, 30.5, 62, 1, 5], ['wall', -30.5, 0, 1, 60, 5], ['wall', 30.5, 0, 1, 60, 5],
  /* 광장 */
  ['kiosk', 0, 0, 3, 3, 2.6], ['hedge', 5.5, -4.5, 3, 0.6, 1.1], ['hedge', -5.5, 4.5, 3, 0.6, 1.1], ['car', -8, -4, 2, 4.2, 1.4, 0], ['car', 7.5, 3.5, 2, 4.2, 1.4, 1],
  ['wall', 5.5, -9, 4, 0.4, 2.2], ['wall', 11, -7, 0.4, 3.6, 2.2], ['wall', -11, -6.5, 0.4, 3, 2.2], ['wall', -5.5, -12, 3.6, 0.4, 2.2], ['crate', 5, -14, 1.5, 1.5, 2.2],
  /* 북쪽·남쪽·동쪽·서쪽 가운데를 막는 건물 */
  ['house', 0, -22, 6, 8, 6, 2], ['house', 0, 21, 8, 7, 6, 5], ['house', 15, 0, 6, 8, 5, 3], ['house', -16, 1, 6, 8, 5.5, 4], ['crate', 0, -28.9, 1.5, 1.5, 2], ['van', 0, 27.8, 5.5, 2.4, 2.7, 1],
  ['deck', 26.5, 0, 5, 6, 1.2], ['deck', 23.5, 0, 1, 3, 0.6], ['hedge', -24, -1, 4, 0.6, 1.1], ['crate', -28.7, 3, 1.3, 1.3, 2], ['crate', -21, 6.5, 1.4, 1.4, 2],
  /* 시장 골목 */
  ['house', -12, -13, 8, 8, 6, 0], ['house', -23, -10, 8, 6, 5, 1],
  ['stall', -25, -21, 3, 1.4, 1, 0], ['stall', -20, -21, 3, 1.4, 1, 1], ['stall', -10, -21, 3, 1.4, 1, 2], ['stall', -22.5, -26.5, 3, 1.4, 1, 3], ['stall', -15, -26.5, 3, 1.4, 1, 0], ['stall', -8, -26.5, 3, 1.4, 1, 1],
  ['crate', -14.5, -21.5, 1.2, 1.2, 1], ['crate', -27.8, -27.8, 1.2, 1.2, 2], ['crate', -17.6, -28.6, 1.2, 1.2, 1],
  /* 주차장 */
  ['hall', 22, -22, 10, 9, 3, 0], ['car', 9, -12, 2, 4.2, 1.4, 2], ['car', 13, -12, 2, 4.2, 1.4, 3], ['car', 21, -11.5, 2, 4.2, 1.4, 0], ['car', 27.5, -14, 2, 4.2, 1.4, 1],
  ['van', 9.5, -22, 2.4, 5.5, 2.7, 0], ['van', 13, -27.6, 5.5, 2.4, 2.7, 2], ['crate', 14.5, -17.5, 1.3, 1.3, 1], ['crate', 26.5, -9.5, 1.3, 1.3, 2], ['crate', 25, -9.5, 1.1, 1.1, 1],
  /* 공원 */
  ['fountain', 17, 17, 4, 4, 0.6], ['hedge', 10, 10, 6, 0.8, 1.9], ['hedge', 20, 8.3, 0.8, 7.6, 1.9], ['hedge', 26, 11, 5, 0.8, 1.9], ['hedge', 8.5, 17, 0.8, 6, 1.9], ['hedge', 14.5, 24.5, 6, 0.8, 1.9],
  ['hedge', 25, 20, 0.8, 6, 1.9], ['hedge', 20.5, 27, 0.8, 4, 1.9], ['hedge', 5.8, 15.5, 3, 0.8, 1.9], ['bench', 12.5, 14, 2, 0.6, 0.5], ['bench', 21.5, 17.5, 0.6, 2, 0.5],
  ['tree', 6.5, 12.5, 0.5, 0.5, 2.8, 0], ['tree', 13, 19.5, 0.5, 0.5, 2.8, 1], ['tree', 22.5, 15, 0.5, 0.5, 2.8, 2], ['tree', 28, 15.5, 0.5, 0.5, 2.8, 0], ['tree', 28, 25.5, 0.5, 0.5, 2.8, 1], ['tree', 10, 27, 0.5, 0.5, 2.8, 2], ['tree', 22, 22.5, 0.5, 0.5, 2.8, 0],
  /* 주택가 */
  ['hall', -12, 13, 10, 8, 3, 1], ['house', -24, 12, 7, 7, 5.5, 6], ['house', -21, 23.5, 8, 6, 5, 7], ['wall', -12, 20.5, 6, 0.4, 2], ['wall', -9, 25, 0.4, 5, 2], ['wall', -28, 18, 4, 0.4, 2],
  ['car', -13.5, 25.5, 2, 4.2, 1.4, 2], ['crate', -28.7, 27, 1.2, 1.2, 1], ['crate', -28.7, 28.4, 1.3, 1.3, 2], ['crate', -6, 19, 1.2, 1.2, 2],
];
const SOLIDS = [];
const THINGS = [], PARTS = [], HALLS = [['정비소', '#e07b1c', 3], ['오락실', '#7a5bd0', 1.6]];
const solid = (x, z, w, d, h, y = 0) => SOLIDS.push({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: h, z0: z - d / 2, z1: z + d / 2 });
/* 들어갈 수 있는 건물: 부딪히는 상자와 보이는 상자가 같다 */
function part(m, x0, x1, y0, y1, z0, z1) { const b = { x0, x1, y0, y1, z0, z1 }; SOLIDS.push(b); PARTS.push([m, b]); }
/* 벽 한 줄. holes: [가운데, 폭, 아래, 위] 를 앞에서부터 */
function row(m, alongX, u0, u1, at, holes) {
  const P = (a, b, lo, hi) => { if (b - a < 0.01 || hi - lo < 0.01) return; if (alongX) part(m, a, b, lo, hi, at - 0.15, at + 0.15); else part(m, at - 0.15, at + 0.15, lo, hi, a, b); };
  let u = u0; for (const [c, w, lo, hi] of holes) { P(u, c - w / 2, 0, 3); P(c - w / 2, c + w / 2, 0, lo); P(c - w / 2, c + w / 2, hi, 3); u = c + w / 2; } P(u, u1, 0, 3);
}
function hall(x, z, w, d, v) {
  const m = 'plaster' + v, X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, R = 3.3, P = 4.2;
  row(m, true, X0, X1, Z0 + 0.15, [[x + 3, 1.5, 0, 2.3]]); row(m, true, X0, X1, Z1 - 0.15, [[x - 2.5, HALLS[v][2], 0, 2.3], [x + 2, 2.4, 1, 2.1]]);
  row(m, false, Z0 + 0.3, Z1 - 0.3, X0 + 0.15, [[z, 2, 1, 2.1]]); row(m, false, Z0 + 0.3, Z1 - 0.3, X1 - 0.15, [[z + 1, 1.5, 0, 2.3]]);
  part('roof', X0, X1, 3, R, Z0, Z1);
  /* 옥상 난간 (계단 끝만 비워 둔다) */
  part(m, X0, x - 0.4, R, P, Z0, Z0 + 0.2); part(m, x + 1, X1, R, P, Z0, Z0 + 0.2); part(m, X0, X1, R, P, Z1 - 0.2, Z1); part(m, X0, X0 + 0.2, R, P, Z0 + 0.2, Z1 - 0.2); part(m, X1 - 0.2, X1, R, P, Z0 + 0.2, Z1 - 0.2);
  for (let i = 0; i < 10; i++) part('stone', x - 4.6 + i * 0.42, x - 4.6 + (i + 1) * 0.42, 0, 0.3 * (i + 1), Z0 - 1.5, Z0);
  part('stone', x - 0.4, x + 1, 0, R, Z0 - 1.5, Z0);
  part('wood', x + 0.2, x + 0.8, 0, 1.9, z - 2.4, z + 1); part('wood', x - 3.6, x - 1.6, 0, 1, z - 1.2, z - 0.5);
}
LIST.forEach(([kind, x, z, w, d, h, v = 0]) => {
  THINGS.push({ kind, x, z, w, d, h, v });
  if (kind === 'hall') hall(x, z, w, d, v);
  else if (kind === 'car') { solid(x, z, w, d, 0.85); solid(x, z + (v % 2 ? -0.2 : 0.2), 1.7, 2.3, h, 0.85); }
  else if (kind === 'van') { const L = Math.max(w, d), c = L * 0.28, t = w > d; solid(t ? x - L / 2 + c / 2 : x, t ? z : z - L / 2 + c / 2, t ? c : w, t ? d : c, 1.95); solid(t ? x + c / 2 : x, t ? z : z + c / 2, t ? L - c : w, t ? d : L - c, h); }
  else if (kind === 'stall') { solid(x, z, w, d, h); solid(x, z, w + 0.6, d + 1, 2.5, 2.35); }
  else if (kind === 'fountain') { solid(x, z, w, d, h); solid(x, z, 0.9, 0.9, 2.1); }
  else if (kind === 'house') { solid(x, z, w, d, h); solid(x, z, w + 0.35, d + 0.35, h + 0.18, h - 0.1); solid(x - w * 0.22, z + 1, 1.5, 1.1, h + 1.05, h + 0.15); solid(x + w * 0.22, z - 1, 1.4, 1.4, h + 1.45, h + 0.15); }
  else solid(x, z, w, d, h);
});
for (let i = 0; i < 17; i++) part('stone', -18.8, -17.4, 0, 0.3 * (i + 1), -15.4 + i * 0.42, i < 16 ? -15.4 + (i + 1) * 0.42 : -7.2);
part('plaster0', -19, -18.8, 0, 5.17, -13.2, -7.2);
/* 앞의 넷은 게임을 시작할 때 서는 구석 자리 */
const SPAWNS = [[-28, -19], [28, 28], [28.5, -28.5], [-27.5, 22], [-5, -28], [14, 28], [-28, -3], [28.5, 6.5]];
/* 혼자 연습 과녁이 나오는 자리 */
const SPOTS = [[0, -6], [0, 5], [-13, -23.7], [-26, -23.8], [13.5, -21], [24, -14.8], [22, 5.5], [17, 13], [12, 22], [-20, 18], [-23, 28.5], [-24, 2.5], [6, -6.7]];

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
const PAL = ['#f4e4cb', '#cde4e8', '#f5cfc2', '#dfe6c6'];
const SHOP = [['분식', '#e5533d'], ['만화방', '#3d6fd0'], ['문구점', '#e09a1c'], ['세탁소', '#2f9e7a'], ['빵집', '#b9733a'], ['꽃집', '#d8568f'], ['사진관', '#5b6bb5'], ['철물점', '#56757f']];
let panes = null;
function glass(g, x, y, w, h) {
  if (panes) panes.push([x, y, w, h]);
  g.fillStyle = '#fbfaf5'; g.fillRect(x - 5, y - 5, w + 10, h + 10);
  const a = g.createLinearGradient(x, y, x + w * 0.5, y + h); a.addColorStop(0, '#8fb4c8'); a.addColorStop(0.5, '#56788c'); a.addColorStop(1, '#3f5c6e'); g.fillStyle = a; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x + w * 0.15, y + h); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.72, y); g.lineTo(x + w * 0.37, y + h); g.fill();
}
/* 건물 벽 한 면: 아래 3m 는 가게(front)나 옆벽, 위는 창문 */
const facade = (w, h, i, front) => tex(w * 64, h * 64, (g, W, H) => {
  const m = 64, gy = (h - 3) * m; g.fillStyle = PAL[i % 4]; g.fillRect(0, 0, W, H); speck(g, W, H, 1500, 0.025);
  const n = Math.max(2, Math.floor(w / 2)), wy = ((h - 3) / 2 - 0.6) * m;
  for (let k = 0; k < n; k++) { const x = ((k + 0.5) * w / n - 0.55) * m; glass(g, x, wy, 1.1 * m, 1.2 * m); g.fillStyle = '#fbfaf5'; g.fillRect(x + 0.53 * m, wy, 4, 1.2 * m); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x - 5, wy + 1.2 * m + 5, 1.1 * m + 10, 5); }
  g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, gy, W, 3 * m);
  if (front) {
    const c = SHOP[i][1]; g.fillStyle = c; g.fillRect(0.4 * m, gy + 0.6 * m, W - 0.8 * m, 2.4 * m);
    const dw = 1.1 * m, gw = (W - 0.8 * m - dw - 0.8 * m) / 2;
    glass(g, 0.6 * m, gy + 0.85 * m, gw, 1.45 * m); glass(g, W - 0.6 * m - gw, gy + 0.85 * m, gw, 1.45 * m); glass(g, W / 2 - dw / 2, gy + 0.85 * m, dw, 2.0 * m);
    /* 진열창 속 선반과 상품 */
    for (const x0 of [0.6 * m, W - 0.6 * m - gw]) {
      for (let r = 0; r < 2; r++) { const y = gy + (1.5 + r * 0.66) * m, n = Math.floor(gw / 26); g.fillStyle = 'rgba(58,42,34,.75)'; g.fillRect(x0 + 5, y, gw - 10, 5); for (let k = 0; k < n; k++) { const q = rand(13, 25), x = x0 + 12 + k * (gw - 20) / n; g.fillStyle = [c, '#f7d98a', '#f4efe2', '#e58a7a', '#8fc0a0'][(k + r * 2 + i) % 5]; if ((k + i) % 3) g.fillRect(x, y - q, 16, q); else { g.beginPath(); g.arc(x + 8, y - 9, 9, 0, 7); g.fill(); } } }
      g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(x0 + gw * 0.15, gy + 2.3 * m); g.lineTo(x0 + gw * 0.5, gy + 0.85 * m); g.lineTo(x0 + gw * 0.72, gy + 0.85 * m); g.lineTo(x0 + gw * 0.37, gy + 2.3 * m); g.fill();
    }
    g.fillStyle = '#e9e4d8'; g.fillRect(W / 2 + dw * 0.3, gy + 1.8 * m, 6, 0.4 * m);
  } else {
    g.fillStyle = 'rgba(120,90,70,.35)';
    for (let r = 0; r < 4; r++) for (let x = (r % 2) * -0.25 * m; x < W; x += 0.5 * m) g.fillRect(x + 2, H - (r + 1) * 0.2 * m + 2, 0.5 * m - 4, 0.2 * m - 4);
    ['#f7c948', '#ff7a8a', '#7cc6fe'].forEach((c, k) => { const x = W * (0.22 + 0.28 * k) - 0.35 * m; g.fillStyle = '#fff'; g.fillRect(x, gy + 0.9 * m, 0.7 * m, 1 * m); g.fillStyle = c; g.fillRect(x + 5, gy + 0.9 * m + 5, 0.7 * m - 10, 1 * m - 10); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + 0.35 * m, gy + 1.3 * m, 0.18 * m, 0, 7); g.fill(); });
  }
  const a = g.createLinearGradient(0, H - 0.7 * m, 0, H); a.addColorStop(0, 'rgba(40,30,30,0)'); a.addColorStop(1, 'rgba(40,30,30,.3)'); g.fillStyle = a; g.fillRect(0, H - 0.7 * m, W, 0.7 * m);
});
/* 유리창만 매끈한 벽 */
function wallMat(w, h, i, front) {
  panes = []; const map = facade(w, h, i, front), P = panes; panes = null;
  const gloss = tex(w * 64, h * 64, (g, W, H) => { g.fillStyle = 'rgb(0,255,0)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgb(0,26,110)'; for (const p of P) g.fillRect(...p); }); gloss.colorSpace = THREE.NoColorSpace;
  return relief(mat({ map, roughnessMap: gloss, metalnessMap: gloss, metalness: 1 }), 0.5);
}
const stripes = c => tex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fffaf0' : c; g.fillRect(i * w / 8, 0, w / 8, h); } }, true);
const signTex = (t, c) => tex(512, 112, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.font = '800 70px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 4); });
/* 바닥: 구역마다 다른 색. 물건 둘레의 어둑한 그늘도 여기에 그려 둔다 */
const groundTex = () => tex(3072, 3072, (g, W) => {
  const k = W / 62, X = v => (v + 31) * k, box = (c, x0, z0, x1, z1) => { g.fillStyle = c; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const grid = (x0, z0, x1, z1, s, c) => { g.strokeStyle = c; g.lineWidth = 2; for (let a = x0; a <= x1 + 0.01; a += s) { g.beginPath(); g.moveTo(X(a), X(z0)); g.lineTo(X(a), X(z1)); g.stroke(); } for (let a = z0; a <= z1 + 0.01; a += s) { g.beginPath(); g.moveTo(X(x0), X(a)); g.lineTo(X(x1), X(a)); g.stroke(); } };
  g.fillStyle = '#747a83'; g.fillRect(0, 0, W, W);
  box('#c9a98c', -30, -30, -6, -17.5); grid(-30, -30, -6, -17.5, 0.8, 'rgba(110,75,50,.28)');
  box('#b9b6ae', -30, 7, -5, 30); grid(-30, 7, -5, 30, 2, 'rgba(90,90,90,.25)');
  box('#7fb065', 6, 7, 30, 30);
  /* 풀과 들꽃 (산책로보다 먼저 그린다) */
  g.lineWidth = 2; for (let i = 0; i < 9000; i++) { const x = X(rand(6, 30)), y = X(rand(7, 30)); g.strokeStyle = `hsl(${rand(92, 118)},38%,${rand(38, 60)}%)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y - rand(4, 9)); g.stroke(); }
  for (let i = 0; i < 420; i++) { const x = X(rand(6.3, 29.7)), y = X(rand(7.3, 29.7)); g.fillStyle = ['#fff6e0', '#ffd75e', '#f7a6bd'][i % 3]; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.57) * 3, y + Math.sin(k * 1.57) * 3, 2.4, 0, 7); g.fill(); } }
  g.strokeStyle = '#dcc9a4'; g.lineWidth = 2.4 * k; g.lineCap = 'round';
  for (const p of [[17, 7.5], [29, 17], [7, 28]]) { g.beginPath(); g.moveTo(X(17), X(17)); g.lineTo(X(p[0]), X(p[1])); g.stroke(); }
  g.fillStyle = '#dcc9a4'; g.beginPath(); g.arc(X(17), X(17), 4.6 * k, 0, 7); g.fill(); speck(g, W, W, 50000, 0.05);
  g.fillStyle = '#d3bfa6'; g.beginPath(); g.arc(X(0), X(0), 6.8 * k, 0, 7); g.fill(); g.strokeStyle = 'rgba(110,85,60,.3)'; g.lineWidth = 3;
  for (let r = 1; r <= 6; r++) { g.beginPath(); g.arc(X(0), X(0), r * 1.13 * k, 0, 7); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.moveTo(X(Math.cos(a) * 2.1), X(Math.sin(a) * 2.1)); g.lineTo(X(Math.cos(a) * 6.8), X(Math.sin(a) * 6.8)); g.stroke(); }
  for (const t of THINGS) {
    if (t.kind === 'house') { const a = [t.x - t.w / 2 - 1, t.z - t.d / 2 - 1, t.x + t.w / 2 + 1, t.z + t.d / 2 + 1]; box('#c3c6ca', ...a); grid(...a, 0.6, 'rgba(90,95,105,.35)'); }
    if (t.kind === 'hall') { const a = [t.x - t.w / 2, t.z - t.d / 2, t.x + t.w / 2, t.z + t.d / 2]; box(t.v ? '#d9cfe6' : '#b4b8bd', ...a); grid(...a, 1, 'rgba(60,60,80,.25)'); }
    if (t.kind === 'car') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 6; g.strokeRect(X(t.x - 1.4), X(t.z - 2.5), 2.8 * k, 5 * k); }
  }
  g.fillStyle = 'rgba(255,255,255,.85)'; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.fillRect(X(-2.3 + i * 0.7), X(s * 11 - 1), 0.4 * k, 2 * k);
  /* 얼룩과 맨홀 */
  for (let i = 0; i < 150; i++) { const x = rand(0, W), y = rand(0, W), r = rand(40, 190), a = g.createRadialGradient(x, y, 0, x, y, r), c = i % 3 ? '30,30,40' : '255,250,235'; a.addColorStop(0, `rgba(${c},.07)`); a.addColorStop(1, `rgba(${c},0)`); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (const [x, z] of [[9, -6], [24, -6], [-21, -5], [1, 13], [-20, 4.6], [4, -16]]) { g.fillStyle = '#5c626b'; g.beginPath(); g.arc(X(x), X(z), 0.42 * k, 0, 7); g.fill(); g.strokeStyle = '#8d939c'; g.lineWidth = 4; g.stroke(); g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(X(x - 0.24), X(z + i * 0.12)); g.lineTo(X(x + 0.24), X(z + i * 0.12)); g.stroke(); } }
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#555';
  for (const s of SOLIDS) if (!s.y0) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
});

/* ── 세우기 ── */
let scene, town;
function M(geo, m, x, y, z, parent = town) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
function sign(text, color, w, h, x, y, z) {
  M(rbox(w + 0.08, h + 0.08, 0.1, 0.03), mat({ color: 0xfffaf0 }), x, y, z); const m = mat({ map: signTex(text, color), roughness: 0.5 });
  [0, Math.PI].forEach(r => { const o = M(new THREE.PlaneGeometry(w, h), m, x, y, z + (r ? -0.055 : 0.055)); o.rotation.y = r; o.castShadow = false; });
}
/* 울퉁불퉁한 잎 덩어리 */
function puffy(r) {
  const g = new THREE.SphereGeometry(r, 26, 18), p = g.attributes.position, v = new THREE.Vector3(), s = rand(0, 9);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(r); const k = 1 + 0.12 * Math.sin(v.x * 8 + s) * Math.sin(v.y * 7 + s) * Math.sin(v.z * 8 - s) + 0.05 * Math.sin(v.x * 19 + s) * Math.sin(v.y * 17) * Math.sin(v.z * 18); p.setXYZ(i, v.x * r * k, v.y * r * k, v.z * r * k); }
  g.computeVertexNormals(); return g;
}
/* 건물 안 칸막이에 붙는 그림: 0 공구 선반 · 1 오락기 */
function inside(v) {
  const C = ['#e8506a', '#3d8fd8', '#f0b030', '#49b98a'], film = { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
  if (!v) return mat({ ...film, map: tex(680, 380, (g, W, H) => {
    g.fillStyle = '#8d7a62'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(40,28,18,.35)'; for (let x = 14; x < W; x += 20) for (let y = 14; y < 120; y += 20) g.fillRect(x, y, 4, 4);
    for (let i = 0; i < 9; i++) { const x = 45 + i * 72; g.fillStyle = '#4b525e'; g.fillRect(x, 26, 10, 72); g.fillStyle = C[i % 4]; g.fillRect(x - 3, 66, 16, 40); g.fillStyle = '#c4c9d0'; g.beginPath(); g.arc(x + 5, 26, 13, 0, 7); g.fill(); }
    for (const y of [222, 366]) { g.fillStyle = '#4e4237'; g.fillRect(0, y, W, 14); }
    for (let i = 0; i < 12; i++) { const h = rand(38, 74); g.fillStyle = C[i % 4]; g.fillRect(16 + i * 55, 222 - h, 42, h); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(16 + i * 55, 222 - h * 0.65, 42, h * 0.28); }
    for (let i = 0; i < 6; i++) { const x = 62 + i * 111; g.fillStyle = '#2b2e33'; g.beginPath(); g.arc(x, 312, 52, 0, 7); g.fill(); g.fillStyle = '#b9bec6'; g.beginPath(); g.arc(x, 312, 24, 0, 7); g.fill(); g.fillStyle = '#5a606a'; g.beginPath(); g.arc(x, 312, 9, 0, 7); g.fill(); } speck(g, W, H, 900, 0.06);
  }) });
  const screen = (g, k) => { const x = k * 170 + 30; g.fillStyle = '#14203c'; g.fillRect(x, 84, 110, 92); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if ((i * 7 + j * 5 + k * 3) % 4 === 0) { g.fillStyle = C[(i + j + k) % 4]; g.fillRect(x + 6 + i * 11, 90 + j * 12, 9, 9); } g.fillStyle = '#fff3cf'; g.fillRect(x, 24, 110, 34); };
  const map = tex(680, 380, (g, W, H) => { for (let k = 0; k < 4; k++) { const x = k * 170; g.fillStyle = '#262b3a'; g.fillRect(x, 0, 170, H); g.fillStyle = C[k]; g.fillRect(x + 8, 6, 154, H - 6); g.fillStyle = '#1d2230'; g.fillRect(x + 20, 14, 130, 172); screen(g, k); g.fillStyle = C[k]; g.font = '800 22px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['STAR', 'RACE', 'PUNCH', 'BALL'][k], x + 85, 42); g.fillStyle = '#2d3346'; g.fillRect(x + 14, 196, 142, 46); for (let i = 0; i < 4; i++) { g.fillStyle = i ? C[(k + i) % 4] : '#f4f4f4'; g.beginPath(); g.arc(x + 42 + i * 29, 219, i ? 9 : 13, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 52, 282, 66, 60); } });
  const glow = tex(680, 380, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let k = 0; k < 4; k++) screen(g, k); });
  return mat({ ...film, map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.8 });
}
const BUILD = {
  wall(t, A) { M(tiled(t.w, t.h, t.d, 4, 2.5), A.brick, t.x, t.h / 2, t.z); M(rbox(t.w + 0.16, 0.16, t.d + 0.16, 0.05), A.stone, t.x, t.h + 0.04, t.z); },
  house(t, A) {
    const i = t.v, f = wallMat(t.w, t.h, i, true), s = wallMat(t.d, t.h, i, false);
    M(new THREE.BoxGeometry(t.w, t.h, t.d), [s, s, A.roof, A.roof, f, f], t.x, t.h / 2, t.z); M(rbox(t.w + 0.35, 0.28, t.d + 0.35, 0.08), A.white, t.x, t.h + 0.04, t.z);
    const aw = mat({ map: stripes(SHOP[i][1]) }); aw.map.repeat.set(0.5, 1);
    for (const r of [1, -1]) { M(rbox(t.w - 0.8, 0.07, 0.75, 0.03), aw, t.x, 2.52, t.z + r * (t.d / 2 + 0.32)).rotation.x = r * 0.35; sign(SHOP[i][0], SHOP[i][1], 2.4, 0.44, t.x, 2.98, t.z + r * (t.d / 2 + 0.08)); }
    M(rbox(1.5, 0.9, 1.1, 0.06), A.white, t.x - t.w * 0.22, t.h + 0.6, t.z + 1); M(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 24), mat({ color: SHOP[i][1] }), t.x + t.w * 0.22, t.h + 0.8, t.z - 1);
    /* 네 벽: 창틀, 화분, 실외기, 빗물관 */
    for (const [r, W, D] of [[0, t.w, t.d], [Math.PI, t.w, t.d], [Math.PI / 2, t.d, t.w], [-Math.PI / 2, t.d, t.w]]) {
      const n = Math.max(2, Math.floor(W / 2)), y = (t.h + 3) / 2, s = Math.sin(r), c = Math.cos(r), side = Math.abs(s) > 0.5;
      const on = (geo, m, u, v, o) => { M(geo, m, t.x + c * u + s * (D / 2 + o), v, t.z - s * u + c * (D / 2 + o)).rotation.y = r; };
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) * W / n - W / 2; on(new THREE.BoxGeometry(1.4, 0.07, 0.18), A.white, u, y - 0.68, 0.09); on(new THREE.BoxGeometry(1.4, 0.08, 0.1), A.white, u, y + 0.69, 0.05); for (const e of [-0.63, 0.63]) on(new THREE.BoxGeometry(0.08, 1.3, 0.07), A.white, u + e, y, 0.035);
        if ((k + i) % 3 === 0) { on(new THREE.BoxGeometry(1, 0.14, 0.15), A.bark, u, y - 0.57, 0.09); on(new THREE.BoxGeometry(0.94, 0.1, 0.13), A.leaf, u, y - 0.46, 0.09); for (let f = 0; f < 6; f++) on(new THREE.SphereGeometry(0.06, 8, 6), [A.red, A.yellow, A.white][(f + i) % 3], u - 0.4 + f * 0.16, y - 0.39, 0.06 + (f % 2) * 0.06); }
        else if (side && t.h >= 5.5 && (k + i) % 3 === 1) { on(rbox(0.8, 0.42, 0.3, 0.04), A.white, u, y - 0.95, 0.15); on(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 18).rotateX(Math.PI / 2), A.roof, u - 0.14, y - 0.95, 0.31); }
      }
      if (!side) on(new THREE.CylinderGeometry(0.045, 0.045, t.h, 8), A.roof, W / 2 - 0.16, t.h / 2, 0.05);
    }
  },
  hall(t, A) {
    const [name, c, dw] = HALLS[t.v], S = t.z + t.d / 2, N = t.z - t.d / 2; sign(name, c, 2.8, 0.6, t.x, 3.75, S + 0.06); sign(name, c, 2.8, 0.6, t.x + 3, 3.75, N - 0.06);
    M(rbox(dw + 0.2, 0.1, 0.36, 0.03), A.white, t.x - 2.5, 2.33, S - 0.15); M(rbox(1.7, 0.1, 0.36, 0.03), A.white, t.x + 3, 2.33, N + 0.15); M(rbox(0.36, 0.1, 1.7, 0.03), A.white, t.x + t.w / 2 - 0.15, 2.33, t.z + 1);
    M(rbox(2.5, 0.07, 0.42, 0.02), A.white, t.x + 2, 1, S - 0.15); M(rbox(0.42, 0.07, 2.1, 0.02), A.white, t.x - t.w / 2 + 0.15, 1, t.z);
    for (const x of [-2.6, 2.6]) M(rbox(1.8, 0.06, 0.4, 0.02), A.lamp, t.x + x, 2.96, t.z);
    const skin = inside(t.v); for (const s of [-1, 1]) { const o = M(new THREE.PlaneGeometry(3.4, 1.9), skin, t.x + 0.5 + s * 0.303, 0.95, t.z - 0.7); o.rotation.y = s * Math.PI / 2; o.castShadow = false; }
  },
  car(t, A) {
    const g = new THREE.Group(), c = A.paint[t.v]; g.position.set(t.x, 0, t.z); g.rotation.y = t.v % 2 ? Math.PI : 0; town.add(g);
    M(rbox(2, 0.63, 4.2, 0.18), c, 0, 0.535, 0, g); M(rbox(1.7, 0.55, 2.3, 0.14), A.glass, 0, 1.11, 0.2, g); M(rbox(1.62, 0.05, 2.1, 0.03), c, 0, 1.375, 0.2, g);
    for (const x of [-1, 1]) {
      for (const z of [-1.3, 1.3]) { M(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24).rotateZ(Math.PI / 2), A.rubber, x * 0.89, 0.34, z, g); M(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 20).rotateZ(Math.PI / 2), A.white, x * 0.89, 0.34, z, g); }
      M(rbox(0.4, 0.17, 0.06, 0.03), A.lamp, x * 0.66, 0.62, -2.08, g); M(rbox(0.34, 0.15, 0.06, 0.03), A.red, x * 0.68, 0.62, 2.08, g);
    }
    for (const z of [-2.06, 2.06]) M(rbox(1.8, 0.16, 0.12, 0.05), A.white, 0, 0.34, z, g);
  },
  van(t, A) {
    const g = new THREE.Group(), W = Math.min(t.w, t.d), L = Math.max(t.w, t.d), c = L * 0.28, p = A.paint[t.v]; g.position.set(t.x, 0, t.z); g.rotation.y = t.w > t.d ? Math.PI / 2 : 0; town.add(g);
    M(rbox(W, t.h - 0.45, L - c - 0.04, 0.06), A.white, 0, (t.h + 0.45) / 2, c / 2, g); M(rbox(W + 0.02, 0.35, L - c - 0.2, 0.03), p, 0, 1.2, c / 2, g);
    M(rbox(W - 0.05, 1.55, c, 0.16), p, 0, 1.17, -L / 2 + c / 2, g); M(rbox(W - 0.35, 0.6, 0.08, 0.03), A.glass, 0, 1.45, -L / 2 - 0.01, g); M(rbox(W - 0.02, 0.5, c * 0.5, 0.03), A.glass, 0, 1.45, -L / 2 + c * 0.45, g);
    for (const x of [-1, 1]) { for (const z of [-L / 2 + 0.8, L / 2 - 1]) { M(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 24).rotateZ(Math.PI / 2), A.rubber, x * (W / 2 - 0.12), 0.4, z, g); M(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20).rotateZ(Math.PI / 2), A.white, x * (W / 2 - 0.12), 0.4, z, g); } M(rbox(0.35, 0.18, 0.06, 0.03), A.lamp, x * (W / 2 - 0.35), 0.75, -L / 2 - 0.01, g); }
  },
  stall(t, A) {
    M(rbox(t.w, t.h - 0.08, t.d, 0.04), A.wood, t.x, (t.h - 0.08) / 2, t.z); M(rbox(t.w + 0.1, 0.1, t.d + 0.1, 0.03), A.white, t.x, t.h - 0.04, t.z); M(rbox(t.w + 0.6, 0.14, t.d + 1, 0.05), A.awning[t.v], t.x, 2.43, t.z);
    for (const x of [-1, 1]) for (const z of [-1, 1]) M(new THREE.CylinderGeometry(0.035, 0.035, 2.36, 10), A.white, t.x + x * (t.w / 2 + 0.1), 1.18, t.z + z * (t.d / 2 + 0.2));
    for (let i = 0; i < 4; i++) M(rbox(0.5, 0.16, 0.7, 0.04), [A.red, A.yellow, A.leaf, A.paint[1]][(i + t.v) % 4], t.x - 1.05 + i * 0.7, t.h + 0.07, t.z);
  },
  hedge(t, A) { M(rbox(t.w, 0.5, t.d, 0.05), A.stone, t.x, 0.25, t.z); M(rbox(t.w - 0.06, t.h - 0.46, t.d - 0.06, 0.1), A.leaf, t.x, (t.h + 0.46) / 2, t.z); },
  tree(t, A) {
    M(new THREE.CylinderGeometry(0.15, 0.27, 3.2, 14), A.bark, t.x, 1.6, t.z); const f = t.v === 1 ? -1 : 1;
    [[0, 4.2, 0, 1.4], [0.85, 3.8, 0.4, 0.95], [-0.75, 3.85, -0.5, 1.05], [0.1, 5.0, 0.2, 1.0], [-0.5, 4.4, 0.75, 0.8], [0.55, 4.5, -0.7, 0.85], [-0.9, 4.6, 0.2, 0.7]].forEach(([x, y, z, r], i) => { M(puffy(r), i % 3 === 1 ? A.leaf2 : A.leaf, t.x + x * f, y + t.v * 0.15, t.z + z).rotation.y = i + t.v; });
  },
  bench(t, A) { const a = t.w > t.d; M(rbox(t.w, 0.1, t.d, 0.03), A.wood, t.x, 0.45, t.z); for (const s of [-1, 1]) M(rbox(a ? 0.12 : t.w - 0.1, 0.42, a ? t.d - 0.1 : 0.12, 0.03), A.stone, t.x + (a ? s * (t.w / 2 - 0.25) : 0), 0.21, t.z + (a ? 0 : s * (t.d / 2 - 0.25))); },
  fountain(t, A) { M(rbox(t.w, t.h, t.d, 0.08), A.stone, t.x, t.h / 2, t.z); M(rbox(t.w - 0.6, 0.04, t.d - 0.6, 0.02), A.water, t.x, t.h + 0.005, t.z); M(rbox(0.9, 2.1, 0.9, 0.08), A.stone, t.x, 1.05, t.z); M(new THREE.CylinderGeometry(0.95, 0.5, 0.3, 28), A.white, t.x, 1.75, t.z); },
  crate(t, A) { const n = Math.max(1, Math.round(t.h / t.w)), h = t.h / n; for (let i = 0; i < n; i++) M(new THREE.BoxGeometry(t.w, h - 0.01, t.d), A.wood, t.x, h * (i + 0.5), t.z); },
  deck(t, A) { M(rbox(t.w, t.h - 0.02, t.d, 0.04), A.stone, t.x, (t.h - 0.02) / 2, t.z); M(rbox(t.w + 0.01, 0.09, t.d + 0.01, 0.02), A.yellow, t.x, t.h - 0.045, t.z); M(rbox(t.w - 0.26, 0.09, t.d - 0.26, 0.02), A.stone, t.x, t.h - 0.042, t.z); },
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
/* 움직이지 않는 것을 재질별로 한 덩어리로 합친다 (그리는 횟수를 줄인다) */
function bake() {
  const by = new Map(), all = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); town.updateMatrixWorld(true); town.traverse(o => { if (o.isMesh) all.push(o); });
  for (const o of all) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, { position: p, normal: n, uv: u } = g.attributes, many = Array.isArray(o.material); nm.getNormalMatrix(o.matrixWorld);
    for (const r of many ? g.groups : [{ start: 0, count: p.count, materialIndex: 0 }]) {
      const m = many ? o.material[r.materialIndex] : o.material, key = m.uuid + o.castShadow; if (!by.has(key)) by.set(key, { m, cast: o.castShadow, P: [], N: [], U: [] }); const b = by.get(key);
      for (let i = r.start; i < r.start + r.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); b.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyNormalMatrix(nm); b.N.push(v.x, v.y, v.z); b.U.push(u.getX(i), u.getY(i)); }
    }
  }
  town.clear(); all.forEach(o => o.geometry.dispose());
  by.forEach(b => { const g = new THREE.BufferGeometry(); [['position', b.P, 3], ['normal', b.N, 3], ['uv', b.U, 2]].forEach(([k, a, s]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s))); const o = new THREE.Mesh(g, b.m); o.castShadow = b.cast; o.receiveShadow = true; town.add(o); });
}
export function buildCity(sc) {
  scene = sc; town = new THREE.Group(); scene.add(town);
  const sky = tex(2048, 1024, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, 0, h); [[0, '#3d8ee3'], [0.4, '#a5d3f6'], [0.5, '#eef5f9'], [0.52, '#c5c9ce'], [1, '#9aa0a6']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.filter = 'blur(3px)'; for (let i = 0; i < 20; i++) {
      const x = rand(170, w - 170), y = rand(h * 0.22, h * 0.43), k = rand(0.6, 1.3), P = [...Array(16)].map(() => { const a = rand(-1, 1); return [x + a * 105 * k, y - rand(0, 20) * (1 - a * a) * k, (10 + 24 * (1 - a * a)) * k]; });
      for (const [c, o] of [['rgba(150,182,214,.5)', 9], ['rgba(255,255,255,.85)', 0]]) { g.fillStyle = c; for (const [a, b, r] of P) { g.beginPath(); g.ellipse(a, b + o * k, r, r * 0.6, 0, 0, 7); g.fill(); } }
    }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = scene.environment = sky; scene.environmentIntensity = 0.65; scene.fog = new THREE.Fog(0xdfeaf2, 50, 150);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0xb9a58f, 0.7));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.8); sun.position.set(28, 47, 16); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, far: 130 }); scene.add(sun);
  const plaster = c => mat({ map: tex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); speck(g, w, h, 1200, 0.04); }, true) });
  const A = {
    brick: mat({ map: tex(512, 320, (g, w, h) => { g.fillStyle = '#e8ddd0'; g.fillRect(0, 0, w, h); for (let r = 0; r < 10; r++) for (let x = (r % 2) * -32; x < w; x += 64) { g.fillStyle = `hsl(${rand(12, 20)},${rand(34, 44)}%,${rand(62, 70)}%)`; g.fillRect(x + 2, r * 32 + 2, 60, 28); } speck(g, w, h, 1500, 0.04); }, true) }),
    wood: mat({ map: tex(256, 256, (g, w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = `hsl(33,45%,${rand(58, 66)}%)`; g.fillRect(0, i * 51.2, w, 49); } g.fillStyle = '#b98a55'; g.fillRect(0, 0, 26, h); g.fillRect(w - 26, 0, 26, h); g.fillRect(0, 0, w, 26); g.fillRect(0, h - 26, w, 26); g.strokeStyle = '#b98a55'; g.lineWidth = 24; g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, h - 14); g.stroke(); speck(g, w, h, 900, 0.06); }, true) }),
    leaf: mat({ map: tex(256, 256, (g, w, h) => { g.fillStyle = '#5fae57'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = `hsl(${rand(100, 125)},45%,${rand(34, 58)}%)`; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(3, 7), rand(2, 4), rand(0, 3), 0, 7); g.fill(); } }, true) }),
    stone: mat({ color: 0xd2d4d6 }), white: mat({ color: 0xf7f4ec }), roof: mat({ color: 0xa9adb3 }), yellow: mat({ color: 0xf6c945 }), rubber: mat({ color: 0x2c2f33 }), bark: mat({ color: 0x8a6446 }), water: mat({ color: 0x5fb8d6, roughness: 0.08 }),
    glass: mat({ color: 0x35505f, roughness: 0.08, metalness: 0.3 }), lamp: mat({ color: 0xfff6d8, roughness: 0.2, emissive: 0xfff0c0, emissiveIntensity: 0.6 }), red: mat({ color: 0xe0443e, roughness: 0.3 }),
    plaster0: plaster('#f0d9b8'), plaster1: plaster('#d8d0ee'), paint: [0xf2b632, 0x4aa3df, 0xe8eaec, 0x57b98a].map(c => mat({ color: c, roughness: 0.28 })), awning: ['#e5533d', '#2f9e7a', '#e09a1c', '#3d6fd0'].map(c => mat({ map: stripes(c) })),
  };
  A.leaf2 = mat({ map: A.leaf.map, color: 0xd9f0a0 });
  relief(A.brick, -0.8); relief(A.wood, 0.7); relief(A.leaf, 1); relief(A.leaf2, 1); relief(A.plaster0, 0.5); relief(A.plaster1, 0.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(62, 62).rotateX(-Math.PI / 2), gritty(mat({ map: groundTex(), roughness: 0.95 }))); floor.receiveShadow = true; scene.add(floor);
  THINGS.forEach(t => BUILD[t.kind](t, A));
  for (const [m, b] of PARTS) M(tiled(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, m === 'wood' ? 1 : 2), A[m], (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  /* 담 너머 건물들 (그림자는 만들지 않는다) */
  const win = tex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) glass(g, x * 128 + 34, y * 128 + 28, 60, 72); }, true);
  const T = ['#f6e2c8', '#cfe2ea', '#f3cfc4', '#e4e4ee', '#d9e6cb'].map(c => mat({ map: win, color: c }));
  for (let i = 0; i < 40; i++) {
    const u = -42 + (i >> 2) * 9.3, r = rand(38, 46), w = rand(7, 11), d = rand(7, 11), h = rand(9, 25), s = i % 4, X = s === 0 ? u : s === 1 ? r : s === 2 ? -u : -r, Z = s === 0 ? r : s === 1 ? -u : s === 2 ? -r : u, far = (g, m, x, y, z) => { M(g, m, x, y, z).castShadow = false; };
    far(tiled(w, h, d, 5), T[i % 5], X, h / 2, Z); far(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), A.white, X, h + 0.1, Z);
    if (i % 3) far(new THREE.BoxGeometry(2.4, 2, 2.4), A.roof, X + rand(-2, 2), h + 1.3, Z + rand(-2, 2)); if (i % 4 === 1) far(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), A.roof, X, h + 2.4, Z);
  }
  bake();
  const top = [0, 3.4, 0]; for (const b of [[-8, 5.7, -9], [12, 4.7, -4], [-7, 4.1, 9], [4, 5.7, 17.5]]) bunting(top, b); bunting([-19, 4.7, -13], [-3, 5.7, -20]); bunting([-8, 5.7, -17], [-3, 5.7, -26]);
  return { solids: SOLIDS, spawns: SPAWNS, spots: SPOTS };
}