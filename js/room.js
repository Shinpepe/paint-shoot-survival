import * as THREE from 'three';
import { rbox } from './shape.js';
import { PI, Q, V3, FONT, rand, root, solids, begin, sheet, lettered, mat, dot, put, bake, ride, place, scaleUV, box, S, B, C, circ, tube, cone, ball, ring, bar, steps, row, lamp, zone, check } from './kit.js';
import { relief } from './surface.js';
/* 장난감 방 50×50m (게임 1m = 실제 9cm). 북서 침대 · 동 책상과 책장 · 남서 장난감 · 남동 인형의 집 (x+ 동쪽, z+ 남쪽)
   sun 햇빛 · sky 방 안 밝기 · env 은은한 반사 · lamp 전등 밝기 */
export const ROOM = { sun: 2.2, sky: 1.5, env: 0.45, lamp: 1 };
/* 기차. speed 빠르기(m/s) · wait 역에 서 있는 초 · ease 출발하고 멈추는 데 걸리는 초 · gap 칸 사이 거리 */
export const TRAIN = { speed: 5, wait: 3, ease: 1.5, gap: 2.9, cars: 4 };
const WAY = [[-22.9, 16], [-22.9, -4.9], [4, -4.9], [4, -18.5], [15.7, -18.5], [15.7, 1], [17.4, 4], [17.4, 13.4], [2, 13.4], [-2, 16]];
const STOPS = [[-11, -4.9], [15.7, -11], [17.4, 7.7], [-11.2, 16]];
const H = 26; let M, pick = 0;
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(60,35,20,${a})` : `rgba(255,250,235,${a})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 4), rand(1, 4)); } };
const cover = () => M.cov[pick++ % M.cov.length];

/* ── 재질 ── */
function materials() {
  const P = (color, roughness = 0.6, o) => mat(Object.assign({ color, roughness }, o)), flat = (color, roughness = 0.7) => mat({ color, roughness }, 1), T = (map, color, u, o) => mat(Object.assign({ map, color }, o), u);
  const grain = sheet(512, 512, (g, w, h) => { g.fillStyle = '#f2e6d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const y = rand(0, h); g.strokeStyle = `rgba(110,70,40,${rand(0.05, 0.2)})`; g.lineWidth = rand(1, 4); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rand(-9, 9), w * 0.7, y + rand(-9, 9), w, y); g.stroke(); } speck(g, w, h, 1500, 0.05); }, true);
  const brick = sheet(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) { const x = i * 128 + r % 2 * 64, y = r * 64; g.fillStyle = `rgba(0,0,0,${rand(0, 0.07)})`; g.fillRect(x, y, 128, 64); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; g.strokeRect(x, y, 128, 64); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 5, y + 5, 116, 4); } }, true);
  const shine = (w, h, draw, e) => { const t = sheet(w, h, draw); return mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: e, roughness: 0.6 }); };
  M = {
    oak: T(grain, 0xc99a68, 3.2), dark: T(grain, 0x7d5a42, 3.2), white: T(grain, 0xf3ece0, 3.2), tie: T(grain, 0xb98552, 1.4), card: T(grain, 0xc9a276, 4),
    red: T(brick, 0xd0584c, 1.2), blue: T(brick, 0x4a7fb8, 1.2), yellow: T(brick, 0xe5b84a, 1.2), green: T(brick, 0x5f9f6a, 1.2),
    cov: [0xb9504a, 0x3f7396, 0xd79a3e, 0x57875c, 0x7a62a0, 0xd98a7c, 0x3d8c88].map(c => flat(c)), linen: P(0xf5efe4, 0.95), pillow: P(0xdfe8ee, 0.95), pink: flat(0xeab8b4), roof: P(0xb5565a, 0.7),
    gold: P(0xd9b25e, 0.35, { metalness: 0.35 }), metal: P(0x9aa2ac, 0.35, { metalness: 0.5 }), black: P(0x34323a, 0.6), fur: P(0xb98a5c, 1), fur2: P(0xe6cba2, 1), tRed: P(0xc8483f, 0.35), tBlue: P(0x3f78b5, 0.35), tGreen: P(0x4f9a66, 0.35), tYel: P(0xe8b845, 0.4), leaf: P(0x5f9456, 0.9), pot: P(0xb96f4e, 0.9), soil: P(0x4c3a30, 1), lit: new THREE.MeshBasicMaterial({ color: 0xffe9b8 }), ceil: P(0xf6f0e6, 1),
    page: T(sheet(64, 64, (g, w, h) => { g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,95,65,.28)'; for (let y = 2; y < h; y += 6) g.fillRect(0, y, w, 2); }, true), 0xffffff, 0.35),
    wall: T(sheet(512, 512, (g, w, h) => { g.fillStyle = '#f0dfc4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i += 2) { g.fillStyle = 'rgba(214,176,140,.28)'; g.fillRect(i * 128, 0, 128, h); } for (const [x, y] of [[64, 120], [320, 120], [192, 376], [448, 376]]) { g.fillStyle = 'rgba(94,140,160,.55)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 11 : 25; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.fill(); } speck(g, w, h, 1200, 0.04); }, true), 0xffffff, 6),
    quilt: T(sheet(512, 512, (g, w) => { const c = ['#6f9fb8', '#f0dcae', '#d98a7c', '#8fb08a']; for (let i = 0; i < 16; i++) { const x = i % 4 * 128, y = (i >> 2) * 128; g.fillStyle = c[(i % 4 + (i >> 2) * 3) % 4]; g.fillRect(x, y, 128, 128); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeRect(x + 8, y + 8, 112, 112); dot(g, x + 64, y + 64, 13, 'rgba(255,255,255,.4)'); } speck(g, w, w, 4000, 0.05); }, true), 0xffffff, 5.6, { roughness: 1 }),
    view: shine(1024, 800, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#7fbce6'); a.addColorStop(1, '#e4f3fb'); g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { const x = rand(80, w - 80), y = rand(80, 380); for (let j = 0; j < 8; j++) dot(g, x + rand(-85, 85), y + rand(-16, 16), rand(24, 48), 'rgba(255,255,255,.8)'); } for (let i = 0; i < 34; i++) dot(g, i * 32, h - rand(10, 95), rand(48, 88), `hsl(${rand(85, 120)},34%,${rand(42, 56)}%)`); }, 0.75),
    screen: shine(512, 340, (g, w, h) => { g.fillStyle = '#26384a'; g.fillRect(0, 0, w, h); ['#e2685c', '#4f9ed0', '#e9bd4c', '#68b07a'].forEach((c, i) => { for (let j = 0; j < 5; j++) dot(g, rand(40, w - 40), rand(30, h - 30), rand(14, 46), c); }); g.fillStyle = '#fff'; g.font = `400 62px ${FONT}`; g.textAlign = 'center'; g.fillText('GAME', w / 2, h / 2 + 22); }, 0.7),
    draw: mat({ map: sheet(512, 360, (g, w, h) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h); g.lineWidth = 9; g.lineCap = 'round'; dot(g, 425, 75, 38, '#f0b63e'); g.strokeStyle = '#4b8a56'; g.beginPath(); g.moveTo(20, 305); g.quadraticCurveTo(250, 265, 490, 308); g.stroke(); g.strokeStyle = '#c8554b'; g.strokeRect(80, 165, 125, 112); g.beginPath(); g.moveTo(65, 165); g.lineTo(142, 92); g.lineTo(220, 165); g.stroke(); g.strokeStyle = '#3f78b5'; for (const x of [285, 345]) { g.beginPath(); g.arc(x, 185, 18, 0, 7); g.moveTo(x, 203); g.lineTo(x, 252); g.lineTo(x - 16, 280); g.moveTo(x, 252); g.lineTo(x + 16, 280); g.moveTo(x - 24, 224); g.lineTo(x + 24, 224); g.stroke(); } }) }),
  };
}
/* ── 그림 · 지구본 · 슬리퍼 ── */
/* 지구본의 땅 모양: [경도, 위도] */
const LAND = [
  [[-168,66],[-156,71],[-128,70],[-110,68],[-95,69],[-82,68],[-78,62],[-92,59],[-88,56],[-80,52],[-78,58],[-70,61],[-62,57],[-56,52],[-66,48],[-64,45],[-70,43],[-75,38],[-81,31],[-80,26],[-84,30],[-94,29],[-97,25],[-95,18],[-87,21],[-88,15],[-83,10],[-78,8],[-86,12],[-95,16],[-106,22],[-113,31],[-121,35],[-124,42],[-125,49],[-135,58],[-150,60],[-162,56],[-158,60],[-166,62]],
  [[-70,77],[-55,82],[-30,83],[-20,76],[-25,70],[-42,61],[-52,66],[-58,75]],
  [[-78,8],[-72,12],[-62,10],[-51,4],[-44,-2],[-35,-6],[-39,-15],[-42,-23],[-49,-28],[-57,-36],[-64,-41],[-67,-48],[-69,-54],[-74,-50],[-73,-40],[-71,-28],[-71,-18],[-77,-12],[-81,-5],[-79,1]],
  [[-6,35],[10,37],[20,32],[32,31],[37,21],[43,12],[51,11],[43,0],[39,-7],[40,-15],[35,-22],[31,-29],[20,-35],[17,-29],[12,-17],[13,-6],[9,2],[5,5],[-5,5],[-11,7],[-17,14],[-16,23],[-9,31]],
  [[-9,37],[-9,43],[-2,44],[-4,48],[3,51],[8,54],[9,57],[12,55],[20,55],[24,59],[29,60],[22,63],[24,66],[17,62],[18,59],[13,56],[6,58],[6,62],[14,68],[26,71],[40,67],[60,69],[70,73],[90,75],[104,78],[114,74],[140,73],[160,70],[179,69],[178,64],[163,60],[160,53],[156,57],[142,59],[136,54],[140,48],[130,42],[127.5,40],[129.5,37],[129,35],[126,34],[126,38],[124,40],[121,39],[118,38],[122,36],[121,29],[114,22],[108,21],[109,13],[105,9],[100,13],[103,2],[98,9],[97,17],[91,22],[86,20],[80,14],[77,8],[73,17],[70,22],[61,25],[50,30],[56,25],[59,22],[52,16],[43,13],[39,21],[34,28],[36,36],[27,37],[27,41],[41,41],[38,45],[31,46],[28,43],[23,38],[19,42],[13,45],[18,40],[15,38],[10,44],[3,43],[-1,37]],
  [[-5,50],[1,51],[0,54],[-3,58],[-5,57],[-3,54]], [[130,32],[135,34],[140,36],[142,41],[145,44],[141,45],[139,39],[133,36]], [[114,-22],[122,-18],[130,-12],[137,-12],[141,-17],[143,-11],[146,-19],[153,-27],[150,-37],[144,-38],[138,-34],[130,-32],[118,-35],[115,-33]],
  [[173,-35],[178,-38],[174,-41],[168,-46],[171,-42]], [[49,-12],[50,-16],[47,-25],[44,-22]], [[109,1],[117,7],[118,1],[115,-4],[110,-2]], [[95,5],[104,-2],[105,-6],[99,0]], [[131,-1],[141,-3],[150,-10],[143,-9],[138,-8]], [[-23,65],[-14,66],[-18,63]],
];
function pictures() {
  M.slip = mat({ color: 0x6f9fc0, roughness: 1, side: THREE.DoubleSide });
  M.puff1 = mat({ color: 0xf07f5f, roughness: 1 }); M.puff2 = mat({ color: 0x6cae8a, roughness: 1 });
  /* 짐상자 무늬: 물방울 · 줄무늬 · 별. lid 는 뚜껑 색 */
  const wrap = (bg, f) => mat({ roughness: 0.85, map: sheet(256, 256, (g, w) => { g.fillStyle = bg; g.fillRect(0, 0, w, w); f(g); speck(g, w, w, 700, 0.06); }, true) }, 1.6), pair = [[64, 64], [192, 192]];
  M.box = [
    wrap('#9cc3d9', g => pair.forEach(([x, y]) => dot(g, x, y, 24, '#f7fafa'))),
    wrap('#f6ecd9', g => { g.fillStyle = '#e39a88'; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 19, 0, 26, 256); }),
    wrap('#b3a6d3', g => pair.forEach(([x, y]) => { g.fillStyle = '#fbf3d4'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 14 : 32; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.fill(); })),
  ];
  M.lid = [0x4a74a3, 0xcf6f5f, 0x7a6aa6].map(c => mat({ color: c, roughness: 0.7 }, 1));
  /* 침대 쿠션: 줄무늬 · 별 · 체크 */
  const cloth = (bg, f) => mat({ roughness: 1, map: sheet(512, 512, g => { g.fillStyle = bg; g.fillRect(0, 0, 512, 512); f(g); speck(g, 512, 512, 2500, 0.06); }) });
  M.cush = [
    cloth('#c9574c', g => { g.fillStyle = '#f5ead6'; for (let i = 0; i < 6; i++) g.fillRect(i * 86 + 30, 0, 26, 512); }),
    cloth('#e8bb52', g => { for (const [x, y, r] of [[110, 110, 46], [400, 120, 46], [110, 400, 46], [400, 400, 46], [256, 70, 26], [70, 256, 26], [442, 256, 26], [256, 442, 26]]) { g.fillStyle = '#fdf6e0'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); } g.fill(); } }),
    cloth('#4f7fae', g => { g.fillStyle = 'rgba(245,239,228,.45)'; for (let i = 0; i < 6; i++) { g.fillRect(i * 86 + 22, 0, 42, 512); g.fillRect(0, i * 86 + 22, 512, 42); } }),
  ];
  M.trim = [0xf5ead6, 0xfdf6e0, 0x2f5780].map(c => mat({ color: c, roughness: 1 }));
  /* 캐리어와 손가방 */
  M.mint = mat({ color: 0x5fa8a0, roughness: 0.45 }); M.mint2 = mat({ color: 0x4f928b, roughness: 0.45 }); M.duf = mat({ color: 0x7a86b5, roughness: 1 }); M.duf2 = mat({ color: 0x6b77a6, roughness: 1 }); M.strap = mat({ color: 0xe3ddd0, roughness: 1 });
  const badge = (c, f) => mat({ alphaTest: 0.5, roughness: 0.5, map: sheet(256, 256, g => { dot(g, 128, 128, 122, '#fffaf0'); dot(g, 128, 128, 108, c); f(g); }) });
  M.badge = [
    badge('#3f7396', g => { g.fillStyle = '#f4d35e'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? 32 : 74; g.lineTo(128 + Math.sin(a) * r, 132 - Math.cos(a) * r); } g.fill(); }),
    badge('#d9705f', g => { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(128, 46); g.quadraticCurveTo(170, 100, 158, 172); g.lineTo(98, 172); g.quadraticCurveTo(86, 100, 128, 46); g.fill(); g.beginPath(); g.moveTo(98, 140); g.lineTo(68, 190); g.lineTo(100, 172); g.moveTo(158, 140); g.lineTo(188, 190); g.lineTo(156, 172); g.fill(); dot(g, 128, 112, 16, '#3f7396'); }),
    badge('#57875c', g => { for (const [x, y, r] of [[80, 84, 24], [176, 84, 24], [128, 136, 60]]) dot(g, x, y, r, '#e6cba2'); for (const [x, y, r] of [[106, 126, 8], [150, 126, 8], [128, 148, 10]]) dot(g, x, y, r, '#34323a'); }),
  ];
  M.earth = mat({ roughness: 0.35, map: sheet(2048, 1024, (g, w, h) => {
    const X = v => (v + 180) / 360 * w, Y = v => (90 - v) / 180 * h, a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#8cc4da'); a.addColorStop(0.5, '#3f8dbb'); a.addColorStop(1, '#8cc4da'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const P = new Path2D(); for (const L of LAND) { const q = L.map(([x, y]) => [X(x), Y(y)]), n = q.length, mid = i => [(q[i % n][0] + q[(i + 1) % n][0]) / 2, (q[i % n][1] + q[(i + 1) % n][1]) / 2]; P.moveTo(...mid(n - 1)); for (let i = 0; i < n; i++) P.quadraticCurveTo(...q[i], ...mid(i)); P.closePath(); }
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(190,230,235,.55)'; g.lineWidth = 16; g.stroke(P); g.fillStyle = '#8db86a'; g.fill(P); g.save(); g.clip(P);
    for (const [x, y, p, q, c] of [[10, 23, 32, 11, '#e3c98a'], [47, 24, 14, 10, '#e3c98a'], [98, 42, 22, 8, '#d9c188'], [133, -25, 16, 9, '#dcb877'], [-110, 37, 11, 10, '#d3bd80'], [-60, -5, 17, 11, '#4f9152'], [20, 0, 12, 8, '#4f9152'], [100, 61, 52, 8, '#5f9a68'], [-105, 57, 34, 8, '#5f9a68'], [85, 33, 14, 4, '#f3f1ea'], [-42, 74, 32, 14, '#f7f9f8'], [90, 78, 80, 6, '#eef3f1'], [-100, 72, 60, 5, '#eef3f1']]) for (const k of [1, 0.8, 0.6, 0.4]) { g.globalAlpha = 0.38; g.fillStyle = c; g.beginPath(); g.ellipse(X(x), Y(y), p * k * w / 360, q * k * h / 180, 0, 0, 7); g.fill(); }
    g.restore(); g.strokeStyle = '#55794a'; g.lineWidth = 3; g.stroke(P);
    g.fillStyle = '#f5f8f8'; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 48; i++) g.lineTo(i * w / 48, Y(-72 + Math.sin(i / 48 * 6 * PI) * 3)); g.lineTo(w, h); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; for (let v = -150; v <= 180; v += 30) { g.beginPath(); g.moveTo(X(v), 0); g.lineTo(X(v), h); g.stroke(); } for (const v of [-60, -30, 0, 30, 60]) { g.lineWidth = v ? 2 : 5; g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(w, Y(v)); g.stroke(); }
  }) });

  /* 크레파스 그림 다섯 장 */
  const way = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); }, edge = g => { g.strokeStyle = 'rgba(50,40,45,.75)'; g.lineWidth = 4; g.stroke(); };
  const line = (g, c, w, p) => { way(g, p); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, poly = (g, c, p) => { way(g, p); g.closePath(); g.fillStyle = c; g.fill(); edge(g); }, egg = (g, c, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = c; g.fill(); edge(g); };
  const rub = (g, c, x0, x1, y0, y1, n) => { g.globalAlpha = 0.5; line(g, c, 10, [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, (i % 2 ? y0 : y1) + rand(-5, 5)])); g.globalAlpha = 1; };
  const star = (g, x, y, r, c) => poly(g, c, [...Array(10)].map((_, i) => { const a = i * PI / 5, k = i % 2 ? r * 0.45 : r; return [x + Math.sin(a) * k, y - Math.cos(a) * k]; }));
  const page = (bg, f) => mat({ roughness: 0.95, map: sheet(512, 360, (g, w, h) => { g.lineCap = g.lineJoin = 'round'; g.fillStyle = bg; g.fillRect(0, 0, w, h); f(g); speck(g, w, h, 900, 0.1); }) });
  /* 통통 쿠션을 알려 주는 그림: 0 토끼 · 1 사람 */
  const jump = (cu, who) => mat({ roughness: 0.95, map: sheet(640, 448, (g, w, h) => {
    g.lineCap = g.lineJoin = 'round'; g.fillStyle = '#fffdf3'; g.fillRect(0, 0, w, h);
    for (const [c, s] of [['#e0524a', [[[66, 48], [122, 44]], [[96, 46], [97, 138], [74, 166], [44, 146]]]], ['#f0913e', [[[152, 46], [154, 136], [180, 166], [208, 136], [211, 44]]]], ['#4f9a56', [[[246, 166], [251, 48], [287, 116], [322, 44], [332, 166]]]], ['#3f78b5', [[[372, 168], [369, 48], [420, 50], [437, 82], [416, 113], [372, 114]]]], ['#8462b4', [[[484, 40], [479, 124]]]]]) for (const p of s) line(g, c, 21, p); dot(g, 477, 160, 13, '#8462b4');
    rub(g, '#b98a5c', 0, 640, 416, 440, 32); poly(g, '#b07a4c', [[404, 312], [604, 308], [604, 342], [404, 344]]); for (const x of [414, 584]) line(g, '#8a5a3a', 15, [[x, 344], [x, 408]]); line(g, '#8a5a3a', 15, [[608, 236], [608, 408]]); poly(g, '#86b4d0', [[406, 282], [552, 280], [556, 312], [406, 314]]); egg(g, '#fdf6e0', 576, 290, 24, 16);
    egg(g, cu, 122, 386, 84, 27); line(g, '#fff3d8', 5, [[52, 388], [122, 396], [192, 388]]);
    g.setLineDash([17, 18]); g.beginPath(); g.moveTo(132, 344); g.quadraticCurveTo(205, 130, 438, 258); g.strokeStyle = '#e0524a'; g.lineWidth = 9; g.stroke(); g.setLineDash([]); line(g, '#e0524a', 11, [[404, 262], [446, 264], [434, 222]]);
    for (const [x, y, a, b] of [[58, 346, 44, 322], [90, 334, 82, 308], [176, 336, 188, 312]]) line(g, '#f0913e', 8, [[x, y], [a, b]]); who(g); speck(g, w, h, 1200, 0.08);
  }) });
  const kid = g => {
    const x = 268, y = 252; for (const s of [-1, 1]) { line(g, '#e9b78e', 9, [[x + s * 16, y + 34], [x + s * 46, y + 2]]); line(g, '#4a5270', 12, [[x + s * 8, y + 76], [x + s * 30, y + 104]]); } poly(g, '#ff4f7b', [[x - 18, y + 26], [x + 18, y + 26], [x + 23, y + 82], [x - 23, y + 82]]); egg(g, '#f3c9a2', x, y, 29, 29);
    line(g, '#5b3d2e', 11, [[x - 24, y - 12], [x - 8, y - 27], [x + 10, y - 27], [x + 24, y - 12]]); for (const s of [-1, 1]) dot(g, x + s * 10, y - 1, 4, '#26222c'); line(g, '#c8483f', 4, [[x - 10, y + 10], [x, y + 16], [x + 10, y + 10]]);
  };
  const bunny = g => {
    const x = 268, y = 262, c = '#f7f1e6'; for (const s of [-1, 1]) { egg(g, c, x + s * 12, y - 44, 9, 27, s * 0.2); egg(g, c, x + s * 30, y + 34, 17, 8, -s * 0.7); egg(g, c, x + s * 24, y + 80, 19, 10, s * 0.5); } egg(g, c, x, y + 48, 28, 36); egg(g, c, x, y, 29, 26);
    for (const s of [-1, 1]) { dot(g, x + s * 10, y - 3, 4, '#26222c'); dot(g, x + s * 18, y + 7, 6, '#f0b0b0'); } dot(g, x, y + 5, 4, '#d9705f');
  };
  M.jump = [jump('#6cae8a', bunny), jump('#f07f5f', kid)]; M.masking = mat({ color: 0xefdf9f, roughness: 0.6 });
  M.pics = [
    page('#2d3866', g => { rub(g, '#46559a', 0, 512, 10, 350, 46); for (const [x, y, r] of [[60, 60, 17], [170, 120, 11], [430, 290, 16], [330, 50, 13], [90, 290, 12], [470, 150, 10]]) star(g, x, y, r, '#f4d35e'); egg(g, '#e89a5b', 410, 95, 46, 46); line(g, '#f3dfb0', 9, [[340, 118], [410, 108], [480, 74]]); poly(g, '#f0793f', [[215, 262], [250, 345], [268, 290], [290, 345], [318, 262]]); poly(g, '#d8483f', [[212, 190], [165, 268], [222, 258]]); poly(g, '#d8483f', [[318, 190], [366, 268], [308, 258]]); egg(g, '#f2efe6', 265, 170, 56, 108); poly(g, '#d8483f', [[222, 104], [265, 38], [308, 104]]); egg(g, '#7cc3e0', 265, 155, 25, 25); }),
    page('#fff8e4', g => { rub(g, '#79b657', 0, 512, 300, 356, 60); poly(g, '#9a6b4f', [[20, 300], [85, 150], [125, 150], [190, 300]]); for (const [x, y] of [[82, 130], [108, 100], [130, 122]]) egg(g, '#e8663f', x, y, 17, 14); egg(g, '#f3b73c', 452, 58, 34, 34); for (let i = 0; i < 6; i++) poly(g, '#f0a03c', [[232 + i * 34, 178 - Math.sin(i / 5 * PI) * 26], [248 + i * 34, 138 - Math.sin(i / 5 * PI) * 26], [264 + i * 34, 178 - Math.sin(i / 5 * PI) * 26]]); poly(g, '#5fa25a', [[400, 215], [490, 262], [395, 262]]); egg(g, '#5fa25a', 325, 222, 100, 58); poly(g, '#5fa25a', [[232, 215], [210, 110], [250, 100], [290, 190]]); egg(g, '#5fa25a', 205, 108, 46, 28); for (const x of [272, 320, 365]) poly(g, '#5fa25a', [[x, 262], [x, 318], [x + 28, 318], [x + 28, 262]]); dot(g, 196, 98, 6, '#26222c'); line(g, '#26222c', 4, [[166, 116], [184, 124], [206, 121]]); }),
    page('#cfeaf2', g => { rub(g, '#62b3d2', 0, 512, 80, 350, 50); line(g, '#3d88b5', 9, [...Array(27)].map((_, i) => [i * 20, 62 + (i % 2 ? -10 : 8)])); egg(g, '#5275a8', 330, 165, 110, 62); poly(g, '#5275a8', [[428, 150], [492, 105], [486, 160], [498, 200]]); egg(g, '#eef3f5', 312, 198, 78, 22); dot(g, 258, 152, 7, '#1f2330'); line(g, '#7cc7e8', 8, [[322, 98], [318, 62], [290, 46]]); line(g, '#7cc7e8', 8, [[322, 98], [328, 60], [356, 46]]); for (const [x, y, c] of [[95, 145, '#ee8044'], [150, 250, '#e9c140'], [60, 285, '#d96a8a']]) { poly(g, c, [[x + 26, y], [x + 56, y - 20], [x + 56, y + 20]]); egg(g, c, x, y, 34, 21); dot(g, x - 16, y - 4, 4, '#1f2330'); } for (const x of [230, 400, 455]) line(g, '#4c9a5f', 10, [[x, 356], [x - 12, 325], [x + 10, 300], [x - 6, 270]]); star(g, 320, 322, 21, '#ee9a4a'); }),
    page('#fffdf3', g => { for (const [x, y, r, c] of [[70, 70, 34, '#ff4f7b'], [250, 48, 26, '#2f9bff'], [440, 80, 38, '#35c46a'], [160, 100, 18, '#ffa81f']]) { dot(g, x, y, r, c); for (let i = 0; i < 8; i++) dot(g, x + Math.cos(i * 0.8) * r * 1.45, y + Math.sin(i * 0.8) * r * 1.45, r * 0.2, c); } rub(g, '#83b96a', 0, 512, 318, 356, 60); ['#ff4f7b', '#2f9bff', '#ffa81f', '#35c46a'].forEach((c, i) => { const x = 85 + i * 114; line(g, '#e9b78e', 9, [[x - 57, 238], [x, 226], [x + 57, 238]]); for (const s of [-1, 1]) line(g, '#4a5270', 12, [[x, 275], [x + s * 18, 328]]); poly(g, c, [[x - 24, 212], [x + 24, 212], [x + 32, 282], [x - 32, 282]]); egg(g, '#f3c9a2', x, 176, 36, 36); line(g, '#5b3d2e', 13, [[x - 30, 160], [x - 12, 142], [x + 12, 142], [x + 30, 160]]); for (const s of [-1, 1]) dot(g, x + s * 12, 173, 4, '#26222c'); line(g, '#c8483f', 4, [[x - 12, 189], [x, 196], [x + 12, 189]]); }); }),
    page('#e8f4fa', g => { ['#e0524a', '#f0913e', '#f2cf4a', '#62ad5d', '#4a8fd0', '#8462b4'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 19; g.beginPath(); g.arc(256, 292, 222 - i * 19, PI, 2 * PI); g.stroke(); }); for (const x of [62, 450]) for (const [a, b, r] of [[-34, 8, 27], [0, -10, 36], [34, 8, 27]]) dot(g, x + a, 285 + b, r, '#ffffff'); rub(g, '#7db862', 0, 512, 318, 356, 60); for (const [x, c] of [[190, '#e8658a'], [258, '#f0b63e'], [326, '#8462b4']]) { line(g, '#4b8a4c', 7, [[x, 340], [x, 270]]); for (let i = 0; i < 6; i++) egg(g, c, x + Math.cos(i * PI / 3) * 17, 262 + Math.sin(i * PI / 3) * 17, 11, 11); egg(g, '#fff3b8', x, 262, 10, 10); } }),
  ];
}
/* 지구본: 비스듬한 축과 금색 테, 받침 */
function earth(x, y, z) {
  const c = y + 1.95, t = 0.41, r = 1.42; tube(M.dark, 0.62, 0.8, 0.14, x, y + 0.07, z); tube(M.gold, 0.16, 0.34, 0.2, x, y + 0.24, z); tube(M.gold, 0.09, 0.09, 0.25, x, y + 0.44, z);
  put(new THREE.SphereGeometry(1.3, 56, 36).rotateY(PI / 3), M.earth, x, c, z, true, 0, 0, -t); put(new THREE.TorusGeometry(r, 0.06, 12, 64, PI), M.gold, x, c, z, true, 0, 0, -(Q + t)); for (const s of [-1, 1]) ball(M.gold, 0.11, x + s * Math.sin(t) * r, c + s * Math.cos(t) * r, z);
  S(x - 0.6, x + 0.6, y, y + 0.5, z - 0.6, z + 0.6); circ(x, z, 1.02, y + 0.6, y + 3.2);
}
/* 슬리퍼: 발 모양 밑창과 둥근 발등, 털 장식 */
function slipper(x, z, ry) {
  const L = 1.45, half = s => 0.52 * Math.sqrt(Math.max(0, 1 - s ** 4)) * (0.87 + 0.13 * s), out = []; for (let i = 0; i <= 24; i++) { const s = -Math.cos(i / 24 * PI); out.push([half(s), s * L]); } for (let i = 23; i > 0; i--) { const s = -Math.cos(i / 24 * PI); out.push([-half(s), s * L]); }
  const foot = k => new THREE.Shape(out.map(([a, b]) => new THREE.Vector2(a * k, b * k))), arch = (s, a) => { const h = 0.66 * Math.sin(Math.min(1, (1 - s) / 0.8) * Q) ** 0.8; return [Math.cos(a) * (half(s) + 0.02), 0.2 + h * Math.max(0, Math.sin(a)) ** 0.8, -s * L]; };
  zone('슬리퍼', x - 0.68, x + 0.68, z - 1.5, z + 1.5); C(null, x, z, 1.1, 2.9, 0.25); C(null, x, z - 0.72, 1.1, 1.45, 0.84);
  place(x, 0, z, ry, () => {
    put(new THREE.ExtrudeGeometry(foot(1), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 }).rotateX(-Q), M.linen, 0, 0.04, 0); put(new THREE.ShapeGeometry(foot(0.92)).rotateX(-Q), M.fur2, 0, 0.25, 0, false);
    const P = [], U = [], I = []; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 24; i++) { P.push(...arch(0.99 - j / 14 * 1.04, i / 24 * PI)); U.push(i / 24, j / 14); if (i < 24 && j < 14) { const k = j * 25 + i; I.push(k, k + 25, k + 1, k + 1, k + 25, k + 26); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); put(g, M.slip, 0, 0, 0);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(13)].map((_, i) => new V3(...arch(-0.05, i / 12 * PI)))), 36, 0.08, 10, false), M.linen, 0, 0, 0); ball(M.linen, 0.17, 0, 0.9, -0.55);
  });
}
/* ── 글자판과 책 ── */
function sign(text, c, w, h, x, y, z, ry) {
  const t = lettered(sheet(w * 120, h * 120, (g, W, K) => { g.fillStyle = c; g.fillRect(0, 0, W, K); g.strokeStyle = '#fff3d6'; g.lineWidth = K * 0.06; g.strokeRect(K * 0.1, K * 0.1, W - K * 0.2, K * 0.8); let s = K * 0.58; g.font = `400 ${s}px ${FONT}`; const k = g.measureText(text).width, L = W - K * 0.5; if (k > L) g.font = `400 ${s * L / k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffaf0'; g.fillText(text, W / 2, K / 2 + 2); }), text), m = mat({ map: t, roughness: 0.6 });
  place(x, y, z, ry, () => { put(rbox(w + 0.14, h + 0.14, 0.1, 0.04), M.white, 0, 0, 0); for (const s of [0, PI]) put(new THREE.PlaneGeometry(w, h), m, 0, 0, s ? -0.06 : 0.06, false, s); });
}
/* 눕힌 책 한 권 (그림만). ax 는 긴 쪽, sp 는 책등이 있는 쪽 */
function book(m, x0, x1, y, z0, z1, h, ax = 'x', sp = 1) {
  const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; for (const v of [y + 0.025, y + h - 0.025]) box(m, X, v, Z, w, 0.05, d);
  box(M.page, X, y + h / 2, Z, w - 0.14, h - 0.1, d - 0.14); if (ax === 'x') box(m, X, y + h / 2, sp > 0 ? z1 - 0.03 : z0 + 0.03, w, h - 0.1, 0.06); else box(m, sp > 0 ? x1 - 0.03 : x0 + 0.03, y + h / 2, Z, 0.06, h - 0.1, d);
}
/* 책 계단: 책 더미를 이어 붙인다. s 에서 dir 쪽으로 n 칸 */
function climb(ax, dir, s, lo, hi, n, y0 = 0) {
  const run = 0.42, rise = 0.3, put3 = (p, q, a, b) => ax === 'x' ? S(p, q, a, b, lo, hi) : S(lo, hi, a, b, p, q), end = s + dir * n * run;
  if (!y0) zone('책 계단', ...(ax === 'x' ? [Math.min(s, end), Math.max(s, end), lo, hi] : [lo, hi, Math.min(s, end), Math.max(s, end)]));
  for (let i = 0; i < n; i += 7) {
    const k = Math.min(7, n - i), a = s + dir * i * run, e = a + dir * k * run; if (i) put3(Math.min(a, e), Math.max(a, e), y0, y0 + i * rise);
    for (let j = 0; j < i + k; j++) { const f = a + dir * Math.max(0, j - i) * run, p = Math.min(f, e), q = Math.max(f, e), y = y0 + j * rise, u = rand(0, 0.07), v = rand(0, 0.07); if (ax === 'x') book(cover(), p, q, y, lo + u, hi - v, rise, 'x', j % 3 ? 1 : -1); else book(cover(), lo + u, hi - v, y, p, q, rise, 'z', j % 3 ? -1 : 1); if (j >= i) put3(p, q, y, y + rise); }
  }
}
/* 책장에 세워 둔 책들 */
function spines(z0, z1, y, max) { S(21.7, 23.3, y, y + max - 0.3, z0, z1); let z = z0; while (z < z1 - 0.2) { const t = Math.min(rand(0.25, 0.5), z1 - z), h = rand(max - 0.7, max); box(cover(), 22.5, y + h / 2, z + t / 2, 1.6, h, t - 0.02); box(M.page, 22.55, y + h + 0.005, z + t / 2, 1.4, 0.02, t - 0.1, false); for (const v of [0.25, 0.72]) box(M.gold, 21.69, y + h * v, z + t / 2, 0.03, 0.12, t - 0.08, false); z += t; } }
const globe = (m, r, x, y, z) => { put(new THREE.SphereGeometry(r, 32, 22), m, x, y + r, z); circ(x, z, r * 0.78, y, y + r * 1.86); };
/* ── 짐상자 · 서랍 · 통통 쿠션 ── */
function carton(x, z, w, d, h, y0 = 0, k = 0) {
  if (!y0) zone('짐상자', x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  C(M.box[k], x, z, w, d, h, y0); box(M.lid[k], x, y0 + h - 0.172, z, w + 0.08, 0.36, d + 0.08);
}
/* 책상 서랍. 열린 것은 앞으로 2m 나오고 물건이 가득 차서 밟을 수 있다 */
function drawer(z0, z1, a, b, open) {
  const f = open ? 16.5 : 18.5, z = (z0 + z1) / 2; box(M.oak, f + 0.06, (a + b) / 2 + 0.015, z, 0.12, b - a - 0.03, z1 - z0); ball(M.gold, 0.15, f - 0.1, (a + b) / 2, z); if (!open) return;
  S(f, 18.6, a, b, z0, z1); for (const e of [z0 + 0.09, z1 - 0.09]) box(M.white, 17.6, (a + b) / 2 + 0.02, e, 1.96, b - a - 0.06, 0.1); box(M.white, 17.6, a + 0.1, z, 1.96, 0.1, z1 - z0 - 0.28);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(M.cov[(i + j * 2) % 7], 16.87 + i * 0.49, b - 0.63 + j * 0.25, z, 0.47, 0.24, z1 - z0 - 0.32);
}
/* 튀는 힘 15.6 = 약 6.7m 높이. 밟으면 납작해졌다가 출렁인다 */
let puffs = [], now = 0;
function cushion(m, x, z) {
  zone('통통 쿠션', x - 1.4, x + 1.4, z - 1.4, z + 1.4); const from = solids.length; circ(x, z, 1.35, 0, 0.72);
  const soft = new THREE.SphereGeometry(1, 40, 24), q = soft.attributes.position, f = (v, k) => Math.sign(v) * Math.abs(v) ** k; for (let i = 0; i < q.count; i++) q.setXYZ(i, f(q.getX(i), 0.5) * 1.4, f(q.getY(i), 0.65) * 0.38, f(q.getZ(i), 0.5) * 1.4); soft.computeVertexNormals();
  const p = { at: -1e9, g: ride(x, 0, z, () => { put(soft, m, 0, 0.38, 0); ring(M.linen, 1.28, 0.06, 0, 0.38, 0); ball(M.linen, 0.16, 0, 0.74, 0); }) };
  for (const s of solids.slice(from)) Object.assign(s, { bounce: 15.6, boing() { p.at = now; } }); puffs.push(p);
}
const sway = t => { now = t; for (const p of puffs) { const u = Math.max(0, t - p.at); p.g.scale.y = 1 - 0.5 * Math.exp(-5 * u) * Math.cos(22 * u); } };
/* 침대 틀에 윗부분만 테이프로 붙인 그림. 아래는 침대 밑을 가리며 늘어진다. t 는 기울기 */
const poster = (k, x, y, z, ry, t) => place(x, y, z, ry, () => {
  put(new THREE.PlaneGeometry(3.2, 2.24), M.jump[k], 0, 0, 0, false, 0, 0, t); put(new THREE.PlaneGeometry(3.2, 2.24), M.linen, 0, 0, -0.004, false, PI, 0, -t);
  for (const a of [-1.2, 1.2]) put(new THREE.PlaneGeometry(0.27, 0.46), M.masking, a * Math.cos(t) - 1.12 * Math.sin(t), 1.12 * Math.cos(t) + a * Math.sin(t), 0.012, false, 0, 0, t + (a > 0 ? 0.12 : -0.1));
});
/* 침대 위 쿠션: 가운데가 볼록하고 귀퉁이가 뾰족하다 */
function pad(k, x, z, ry) {
  const n = 28, P = [], U = [], I = [], edge = [], rim = (u, v) => [1.5 * u * (1 - 0.1 * (1 - v * v) * u * u), 1.5 * v * (1 - 0.1 * (1 - u * u) * v * v)];
  for (const s of [1, -1]) { const o = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1, q = rim(u, v), b = Math.max(0, (1 - u * u) * (1 - v * v)) ** 0.4; P.push(q[0], s > 0 ? 0.85 * b - 0.2 * Math.exp(-(u * u + v * v) * 40) : -0.45 * b, q[1]); U.push(i / n, j / n); if (i < n && j < n) { const a = o + j * (n + 1) + i, c = a + n + 1; if (s > 0) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let i = 0; i < 14; i++) { const q = rim(a + (c - a) * i / 14, b + (d - b) * i / 14); edge.push(new V3(q[0], 0, q[1])); }
  S(x - 1.25, x + 1.25, 5.6, 6.85, z - 1.25, z + 1.25);
  place(x, 6.05, z, ry, () => { put(g, M.cush[k], 0, 0, 0); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 220, 0.055, 8, true), M.trim[k], 0, 0, 0); put(new THREE.SphereGeometry(0.15, 20, 14).scale(1, 0.6, 1), M.trim[k], 0, 0.66, 0); });
}
/* 침대 옆 캐리어와 손가방. 캐리어 윗면(4.6m)은 침대에서 내려설 수 있다 */
function luggage() {
  const slab = (w, h, r, d, b) => {
    const s = new THREE.Shape(), p = w / 2 - b, q = h / 2 - b; s.moveTo(-p + r, -q); s.lineTo(p - r, -q); s.quadraticCurveTo(p, -q, p, -q + r); s.lineTo(p, q - r); s.quadraticCurveTo(p, q, p - r, q); s.lineTo(-p + r, q); s.quadraticCurveTo(-p, q, -p, q - r); s.lineTo(-p, -q + r); s.quadraticCurveTo(-p, -q, -p + r, -q);
    return new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, b - d / 2);
  };
  const puffy = (a, b, c, k, l) => { const g = new THREE.SphereGeometry(1, 48, 28), p = g.attributes.position, f = (v, e) => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i), k) * a, f(p.getY(i), l) * b, f(p.getZ(i), k) * c); g.computeVertexNormals(); return g; };
  const loop = (r, t, arc = PI) => new THREE.TorusGeometry(r, t, 12, 36, arc);
  zone('캐리어', -6.9, -3.1, -11.4, -9.2); S(-6.72, -3.28, 0, 4.6, -11.27, -9.33);
  place(-5, 0, -10.3, -0.06, () => {
    put(slab(3.5, 4.2, 0.45, 1.9, 0.2), M.mint, 0, 2.5, 0); put(slab(3.56, 4.26, 0.47, 0.1, 0.02), M.black, 0, 2.5, 0); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) put(slab(0.2, 3.4, 0.06, 0.08, 0.03), M.mint2, i * 0.6, 2.5, s * 0.96);
    for (const x of [-1.35, 1.35]) for (const z of [-0.62, 0.62]) { put(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 20).rotateZ(Q), M.black, x, 0.2, z); box(M.metal, x, 0.34, z, 0.28, 0.24, 0.24); }
    for (const x of [-0.7, 0.7]) bar(M.metal, [x, 4.55, -0.6], [x, 6.35, -0.6], 0.07); put(slab(1.75, 0.28, 0.07, 0.3, 0.06), M.black, 0, 6.4, -0.6); put(loop(0.5, 0.09).scale(1, 0.62, 1), M.black, 0, 4.55, 0.25); put(loop(0.5, 0.09).scale(1, 0.55, 1), M.black, 1.74, 2.7, 0, true, 0, 0, -Q);
    [[1.05, -0.85, 3.5, 0.2], [1.2, 0.75, 2.2, -0.25], [0.95, -0.6, 1.35, -0.1]].forEach(([s, x, y, a], i) => put(new THREE.PlaneGeometry(s, s), M.badge[i], x, y, 1.012, false, 0, 0, a));
    bar(M.black, [0.5, 4.5, 0.98], [0.54, 4.15, 1.03], 0.02); put(slab(0.42, 0.68, 0.08, 0.06, 0.015), M.linen, 0.59, 3.85, 1.05, true, 0, 0, 0.18);
  });
  zone('손가방', -10.68, -7.02, -11.38, -9.32); S(-10.5, -7.2, 0, 1.5, -11.1, -9.6);
  place(-8.85, 0, -10.35, 0.1, () => {
    put(puffy(1.75, 0.78, 0.85, 0.55, 0.75), M.duf, 0, 0.78, 0); for (const x of [-0.75, 0.75]) put(loop(0.8, 0.06, 2 * PI).scale(1.06, 1, 1), M.strap, x, 0.8, 0, true, Q);
    for (const s of [-1, 1]) put(loop(0.75, 0.055).scale(1, 0.75, 1), M.strap, 0, 1.42, s * 0.22, true, 0, s * 0.45); box(M.black, 0, 1.55, 0, 2.7, 0.03, 0.06, false); put(puffy(0.6, 0.32, 0.12, 0.4, 0.5), M.duf2, 0, 0.72, 0.82);
  });
}
/* ── 가구 ── */
function bed() {
  zone('침대', -24.5, -0.5, -24.5, -11.5); for (const x of [-24, -1]) for (const z of [-24, -12]) C(M.oak, x, z, 0.9, 0.9, 2.6);
  B(M.oak, -24.5, -0.5, 2.6, 3.4, -24.5, -11.5); B(M.oak, -24.5, -23.85, 3.4, 9.6, -24.5, -11.5); B(M.oak, -1.1, -0.5, 3.4, 6.6, -24.5, -11.5); for (const [x, y] of [[-24.18, 9.68], [-0.8, 6.68]]) box(M.dark, x, y, -18, 0.85, 0.18, 13.2);
  S(-23.85, -1.1, 3.4, 5.4, -24.3, -11.6); put(rbox(22.7, 2, 12.7, 0.3), M.linen, -12.48, 4.4, -17.95); S(-17, -1.1, 5.4, 5.6, -24.3, -11.6); box(M.quilt, -9.05, 5.5, -17.95, 15.9, 0.2, 12.74); box(M.quilt, -9.05, 4.75, -11.54, 15.9, 1.7, 0.08); box(M.linen, -16.6, 5.63, -17.95, 1.3, 0.1, 12.74);
  for (const z of [-21.2, -15]) { S(-23.2, -20, 5.4, 6.5, z - 2.5, z + 2.5); put(rbox(3.4, 1.15, 5.2, 0.5), M.pillow, -21.6, 5.95, z); }
  /* 이불 위의 쿠션들 */
  pad(0, -12.5, -20.5, 0.35); pad(1, -5, -15.2, -0.3); pad(2, -4.2, -22, 0.2);
  cushion(M.puff1, 1.15, -16.9); cushion(M.puff2, -17.3, -9.7);
  poster(0, -17.3, 1.98, -11.46, 0, 0.03); poster(1, -0.46, 1.98, -16.9, Q, -0.03);
  luggage();
  for (const [x, z, w, d, h] of [[-8, -20, 4, 3, 1.7], [-16.5, -16.5, 3.4, 2.6, 1.5], [-4, -22.8, 2.8, 2, 1.2]]) { C(M.card, x, z, w, d, h); box(M.white, x, h - 0.25, z, w + 0.1, 0.4, d + 0.1); }
  /* 협탁 */
  zone('협탁', -24.5, -19.5, -11.3, -6.9); B(M.white, -24.5, -19.5, 0, 5.2, -11.3, -6.9); B(M.oak, -24.6, -19.4, 5.2, 5.4, -11.35, -6.85); for (const y of [1.5, 3.8]) { box(M.oak, -19.46, y, -9.1, 0.1, 1.9, 3.7); ball(M.gold, 0.2, -19.3, y, -9.1); }
  tube(M.oak, 0.75, 0.85, 0.25, -23, 5.52, -9.6); bar(M.gold, [-23, 5.6, -9.6], [-23, 7.6, -9.6], 0.11); tube(M.tYel, 0.9, 1.5, 1.7, -23, 8.2, -9.6, 1, 1, 32, true); ball(M.lit, 0.45, -23, 7.9, -9.6); circ(-23, -9.6, 0.75, 5.4, 7.5); lamp(-22.6, 7.4, -9.2, 0xffd08a, 26, 14);
  put(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 32).rotateX(Q), M.tRed, -20.8, 6.1, -8); put(new THREE.CircleGeometry(0.5, 32), M.linen, -20.8, 6.1, -7.74, false); bar(M.black, [-20.8, 6.1, -7.72], [-20.8, 6.45, -7.72], 0.03); bar(M.black, [-20.8, 6.1, -7.72], [-20.55, 6, -7.72], 0.03); S(-21.35, -20.25, 5.4, 6.7, -8.25, -7.75);
}
function desk() {
  zone('책상', 18.1, 24.8, -14, -0.4); B(M.oak, 18.1, 24.8, 7.5, 8, -14, -0.4); B(M.white, 18.6, 24.6, 0, 7.5, -13.8, -9.6); for (const x of [18.5, 24.4]) C(M.oak, x, -0.8, 0.6, 0.6, 7.5);
  for (const [a, b, o] of [[0.3, 1.9], [1.9, 3.5], [3.5, 5.05], [5.05, 6.05, true], [6.05, 7.4]]) drawer(-11.65, -9.68, a, b, o); for (const [a, b, o] of [[0.3, 1.9], [1.9, 3.5], [3.5, 4.75], [4.75, 6], [6, 7, true]]) drawer(-13.72, -11.75, a, b, o);
  /* 노트북 · 지구본 · 연필꽂이 · 컵 · 우유갑 · 휴지 상자 · 스탠드 */
  B(M.metal, 20.8, 23.3, 8, 8.15, -8.8, -5.2); B(M.metal, 23.15, 23.3, 8.15, 10.5, -8.8, -5.2); put(new THREE.PlaneGeometry(3.4, 2.1), M.screen, 23.13, 9.33, -7, false, -Q); box(M.black, 21.9, 8.16, -7, 1.3, 0.02, 3.1, false);
  earth(22.8, 8, -12.2);
  tube(M.tRed, 0.5, 0.45, 1.2, 23.6, 8.6, -3.8); circ(23.6, -3.8, 0.5, 8, 9.2); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, x = 23.6 + Math.cos(a) * 0.25, z = -3.8 + Math.sin(a) * 0.25, m = [M.tYel, M.tGreen, M.tBlue][i % 3]; bar(m, [x, 8.3, z], [x + Math.cos(a) * 0.3, 10, z + Math.sin(a) * 0.3], 0.06); ball(M.black, 0.06, x + Math.cos(a) * 0.3, 10.04, z + Math.sin(a) * 0.3); }
  tube(M.linen, 0.5, 0.45, 1.1, 20.2, 8.55, -12.6); ring(M.linen, 0.3, 0.07, 20.2, 8.6, -12, 0, Q); circ(20.2, -12.6, 0.5, 8, 9.1); C(M.cov[1], 20, -3.4, 2.6, 1.3, 1.2, 8); put(rbox(1.2, 0.5, 0.4, 0.15), M.linen, 20, 9.35, -3.4); C(M.cov[5], 22, -1.6, 0.85, 0.85, 1.9, 8); box(M.white, 22, 10.1, -1.6, 0.8, 0.4, 0.1);
  bar(M.metal, [24.2, 8, -9.8], [24.2, 11, -9.8], 0.09); bar(M.metal, [24.2, 11, -9.8], [22.9, 11.8, -9.8], 0.08); cone(M.tYel, 0.8, 0.9, 22.8, 11.7, -9.8, 1); ball(M.lit, 0.3, 22.8, 11.25, -9.8); tube(M.metal, 0.6, 0.7, 0.16, 24.1, 8.08, -9.8); S(24.05, 24.35, 8, 11, -9.95, -9.65); lamp(22.6, 10.8, -9.6, 0xffd9a0, 18, 11);
  /* 의자: 다리 사이로 기차가 지나간다 */
  zone('의자', 13.4, 18, -9.5, -4.9); B(M.oak, 13.4, 18, 4.7, 5.1, -9.5, -4.9); for (const z of [-9.28, -5.12]) { for (const x of [13.62, 17.78]) C(M.oak, x, z, 0.44, 0.44, 4.7); C(M.oak, 13.62, z, 0.44, 0.44, 5.6, 5.1); } for (const [a, b] of [[6.4, 7.3], [8.1, 9], [9.8, 10.7]]) B(M.oak, 13.46, 13.76, a, b, -9.06, -5.34);
  /* 짐상자: 빙 돌아 의자까지 뛰어오른다 */
  carton(7.4, -4.2, 1.8, 1.6, 0.9); carton(7.9, -6.7, 1.9, 1.9, 1.8, 0, 1); carton(10.4, -7.4, 2.05, 2.05, 1.5); carton(10.4, -7.4, 1.95, 1.95, 1.2, 1.5, 2); carton(10.9, -4.9, 1.95, 1.95, 1.9, 0, 1); carton(10.9, -4.9, 1.85, 1.85, 1.6, 1.9, 2); carton(13.3, -3.4, 1.95, 1.95, 2.4); carton(13.3, -3.4, 1.85, 1.85, 1.9, 2.4, 1);
}
function shelf() {
  const o = M.white; zone('책장', 21.5, 24.8, -0.1, 9.9); B(o, 21.5, 24.8, 0, 15, 9.6, 9.9); B(o, 21.5, 24.8, 0, 0.3, -0.1, 9.6); B(o, 21.5, 24.8, 0.3, 7.5, -0.1, 0.2); B(o, 21.5, 24.65, 3.9, 4.2, 0.2, 9.6); B(o, 21.5, 24.65, 11.1, 11.4, 3.2, 9.6); B(o, 21.5, 24.8, 15, 15.3, 3.2, 9.9);
  /* 3층 바닥: 남쪽 뒤편에 2층에서 올라오는 구멍이 있다 */
  B(o, 21.5, 24.8, 7.5, 7.8, -0.1, 7.8); B(o, 21.5, 23.35, 7.5, 7.8, 7.8, 9.6); B(M.oak, 24.65, 24.8, 7.5, 7.8, 7.8, 9.6);
  B(M.oak, 24.65, 24.8, 0.3, 7.5, 0.2, 9.6); B(M.oak, 24.65, 24.8, 7.8, 15, 3.2, 9.6); B(o, 21.5, 24.65, 11.4, 15, 3.2, 3.5); B(o, 24.45, 24.65, 7.8, 11.1, 3.2, 3.5); B(o, 21.5, 21.7, 7.8, 11.1, 3.2, 3.5);
  /* 책은 앞쪽에 꽂고 뒤로 1.3m 길을 비운다. 책 사이가 드나드는 문 */
  spines(1.7, 4.4, 0.3, 2.9); spines(5.9, 9.5, 0.3, 2.8); spines(1.6, 5.9, 4.2, 2.8); spines(7.7, 9.5, 4.2, 2.9); spines(3.6, 6.6, 7.8, 2.8); spines(3.6, 9.5, 11.4, 2.9);
  /* 2층 책 뒤에 숨은 상자 계단 */
  carton(24, 7.35, 1.2, 0.9, 0.8, 4.2, 1); carton(24, 8.25, 1.2, 0.9, 1.45, 4.2); carton(24, 9.15, 1.2, 0.88, 1.3, 4.2, 1); carton(24, 9.15, 1.14, 0.84, 1.22, 5.5, 2);
  climb('z', -1, 12.5, 19.85, 21.45, 14); C(M.green, 22.2, 0.9, 1.1, 1.1, 1.1, 7.8); globe(M.tYel, 0.9, 23.2, 15.3, 5); C(M.card, 23.2, 7.6, 2.2, 2.6, 1.6, 15.3);
}

/* ── 장난감 ── */
const stud = (m, x, y, z) => tube(m, 0.17, 0.17, 0.12, x, y + 0.06, z, 1, 1, 14);
function castle() {
  zone('블록 성', -20.5, -12.5, 5.6, 13.6); const { red: r, blue: b, yellow: y, green: g } = M;
  for (const [x0, x1, z0, z1, m] of [[-18.7, -16.5, 5.6, 6.8, r], [-14.5, -12.5, 5.6, 6.8, r], [-20.5, -19.3, 7.4, 13.6, b], [-19.3, -14.3, 12.4, 13.6, y], [-13.7, -12.5, 6.8, 8.3, g], [-13.7, -12.5, 10.3, 11.8, g]]) B(m, x0, x1, 0, 3, z0, z1);
  B(y, -16.5, -14.5, 2.4, 3, 5.6, 6.8); B(y, -13.7, -12.5, 2.4, 3, 8.3, 10.3);
  for (const [x, z, m] of [[-19.6, 6.5, y], [-13.4, 12.7, r]]) { C(m, x, z, 1.8, 1.8, 4.4); for (const a of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) stud(m, x + a, 4.4, z + c); cone(M.tBlue, 1.05, 1.5, x, 5.25, z, 1, 24); bar(M.gold, [x, 5.9, z], [x, 6.9, z], 0.04); box(M.tRed, x + 0.4, 6.65, z, 0.75, 0.42, 0.04); }
  const tooth = (m, x, z, w, d) => { C(m, x, z, w, d, 0.9, 3); stud(m, x, 3.9, z); }; for (const x of [-18.2, -16.6, -15, -13.4]) tooth(b, x, 5.78, 0.8, 0.36); for (const x of [-18.4, -16.8, -15.2]) tooth(g, x, 13.42, 0.8, 0.36); for (const z of [8.2, 9.8, 11.4, 13]) tooth(r, -20.32, z, 0.36, 0.8); for (const z of [7.4, 9.3, 11.2]) tooth(y, -12.68, z, 0.36, 0.8);
  steps(g, 'z', 1, 8, -19.3, -18.1, 10); C(r, -15, 11.5, 1.1, 1.1, 1.1);
}
function toybox() {
  zone('장난감 상자', -24.2, -16.2, 18.2, 23.3); const o = M.tBlue; B(o, -24.2, -16.2, 0, 1.8, 18.2, 23); for (const a of [[-24.2, -16.2, 18.2, 18.5], [-24.2, -16.2, 22.7, 23], [-24.2, -23.9, 18.5, 22.7], [-16.5, -16.2, 18.5, 22.7]]) B(o, a[0], a[1], 1.8, 3.3, a[2], a[3]);
  B(M.tYel, -24.2, -16.2, 3.3, 7.6, 23, 23.3); sign('장난감', '#c8483f', 3.6, 1, -20.2, 1.7, 18.12, 0); C(M.yellow, -17.1, 22.1, 1.1, 1.1, 0.5, 1.8); C(M.red, -17.1, 21, 1.1, 1.1, 1, 1.8); C(M.green, -20.6, 20.6, 1.1, 1.1, 1.1, 1.8); globe(M.tRed, 0.7, -22.7, 1.8, 19.6); globe(M.tYel, 0.6, -22.4, 1.8, 21.8);
  zone('블록 계단', -16.2, -11.58, 21, 22.4); steps(M.yellow, 'x', -1, -11.58, 21, 22.4, 11);
}
function dollhouse() {
  zone('인형의 집', 13.5, 21.5, 16.5, 22.5); const w = M.pink; B(M.oak, 13.8, 21.2, 0, 0.2, 16.5, 22.2); row(w, false, 16.5, 22.2, 13.65, 7.2, [[18.5, 1.6, 0.2, 2.7]]); row(w, false, 16.5, 22.2, 21.35, 7.2, [[18.5, 1.7, 4.7, 6.3]]); row(w, true, 13.5, 21.5, 22.35, 7.2, [[20, 1.8, 4.7, 6.3]]);
  B(M.oak, 13.8, 21.2, 3.5, 3.8, 16.5, 20.9); B(M.oak, 19.24, 21.2, 3.5, 3.8, 20.9, 22.2); for (let i = 0; i < 12; i++) B(M.white, 14.2 + i * 0.42, 14.62 + i * 0.42, 0.2, 0.5 + i * 0.3, 20.9, 22.2);
  B(M.white, 13.8, 21.2, 3.8, 4.6, 16.5, 16.66); B(M.white, 13.8, 18.6, 3.8, 4.6, 20.74, 20.9); B(M.white, 13.3, 21.7, 7.2, 7.4, 16.3, 22.7);
  const s = new THREE.Shape(); s.moveTo(-4.4, 0); s.lineTo(0, 3); s.lineTo(4.4, 0); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: 6.6, bevelEnabled: false }), M.roof, 17.5, 7.4, 16.2); for (let i = 0; i < 4; i++) S(13.4 + i, 21.6 - i, 7.4 + i * 0.7, 8.1 + i * 0.7, 16.3, 22.7); C(M.red, 20, 20.4, 0.9, 0.9, 3.4, 7.4);
  C(M.tYel, 17.4, 18.4, 1.9, 1.2, 0.9, 0.2); C(M.tBlue, 20.2, 17.6, 1.2, 1.2, 1.5, 0.2); C(M.linen, 15.4, 19.4, 2.4, 1.6, 0.8, 3.8); C(M.white, 20.6, 19.9, 1, 1.4, 2, 3.8); ball(M.lit, 0.16, 17.5, 3.3, 18.4); lamp(17.5, 2.9, 18.4, 0xffdca0, 14, 8);
}
function toys() {
  /* 곰 인형 */
  const x = 0.5, z = 3.5, egg = (m, r, a, y, c, sx = 1, sy = 1, sz = 1) => put(new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz), m, x + a, y, z + c);
  zone('곰 인형', -1.4, 2.4, 2.1, 5.8); egg(M.fur, 1.4, 0, 1.45, 0, 1, 1.05, 0.9); egg(M.fur2, 1, 0, 1.4, 0.42, 1, 1.05, 0.9); egg(M.fur, 1.05, 0, 3.3, 0.1); egg(M.fur2, 0.45, 0, 3.05, 1, 1.15, 0.85, 0.8); egg(M.black, 0.15, 0, 3.22, 1.36, 1.3, 1, 1);
  for (const s of [-1, 1]) { egg(M.fur, 0.4, s * 0.8, 4.12, 0); egg(M.fur2, 0.25, s * 0.8, 4.12, 0.22); egg(M.black, 0.11, s * 0.4, 3.48, 1.02); egg(M.fur, 0.5, s * 1.35, 1.8, 0.4, 0.8, 1.6, 0.9); egg(M.fur, 0.55, s * 0.85, 0.52, 1.35, 1, 0.95, 1.6); egg(M.fur2, 0.36, s * 0.85, 0.55, 2.1, 1, 1, 0.5); S(x + s * 0.85 - 0.45, x + s * 0.85 + 0.45, 0, 0.95, z + 1, z + 2.15); }
  for (const s of [-1, 1]) egg(M.tRed, 0.32, s * 0.32, 2.42, 0.98, 1.2, 0.8, 0.5); S(x - 1.3, x + 1.3, 0, 2.6, z - 1.1, z + 1); S(x - 0.9, x + 0.9, 2.6, 4.2, z - 0.8, z + 1);
  /* 펼쳐 세운 그림책 */
  zone('그림책', -7.7, -5.3, 0, 2.5); B(M.cov[1], -7.7, -5.3, 0, 3.2, 0, 0.1); B(M.cov[1], -5.4, -5.3, 0, 3.2, 0.1, 2.5); B(M.page, -7.6, -5.4, 0.06, 3.12, 0.1, 0.24); B(M.page, -5.54, -5.4, 0.06, 3.12, 0.24, 2.4); put(new THREE.PlaneGeometry(1.9, 1.5), M.draw, -6.6, 1.8, 0.255, false);
  /* 신발 상자 · 자동차 · 북 · 슬리퍼 */
  zone('신발 상자', 4.7, 8.3, 6.9, 9.1); C(M.card, 6.5, 8, 3.5, 2.1, 1.3); box(M.tRed, 6.5, 1.22, 8, 3.6, 0.4, 2.2); S(4.7, 8.3, 1.02, 1.42, 6.9, 9.1);
  zone('장난감 자동차', 6.5, 9.5, -0.3, 1.3); S(6.5, 9.5, 0, 0.95, -0.25, 1.25); S(7.2, 8.7, 0.95, 1.6, -0.15, 1.15); put(rbox(3, 0.65, 1.5, 0.2), M.tYel, 8, 0.62, 0.5); put(rbox(1.5, 0.7, 1.3, 0.2), M.tBlue, 7.95, 1.25, 0.5); for (const a of [7.1, 8.9]) for (const b of [-0.2, 1.2]) { put(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 24).rotateX(Q), M.black, a, 0.36, b); put(new THREE.CylinderGeometry(0.17, 0.17, 0.25, 16).rotateX(Q), M.linen, a, 0.36, b); }
  zone('북', -7.4, -4.6, 6.6, 9.4); tube(M.tRed, 1.35, 1.35, 1.5, -6, 0.75, 8); for (const y of [0.1, 1.45]) ring(M.gold, 1.36, 0.08, -6, y, 8); tube(M.linen, 1.3, 1.3, 0.04, -6, 1.52, 8); circ(-6, 8, 1.35, 0, 1.54); for (let i = 0; i < 12; i++) { const a = i / 6 * PI, b = a + PI / 12; bar(M.linen, [-6 + Math.cos(a) * 1.37, 0.15, 8 + Math.sin(a) * 1.37], [-6 + Math.cos(b) * 1.37, 1.4, 8 + Math.sin(b) * 1.37], 0.03); }
  slipper(-2.6, -1.6, 0.1); slipper(-1.2, -1.25, -0.08);
  for (const [a, b, r, m] of [[10.5, 4, 1.1, M.tRed], [-7.5, 12.2, 1.1, M.tGreen], [1.5, 20, 1.2, M.linen], [20.2, -23, 1.3, M.pot]]) { zone('공', a - r, a + r, b - r, b + r); globe(m, r, a, 0, b); ring(M.black, r * 1.003, 0.025, a, r, b, 0); ring(M.black, r * 1.003, 0.025, a, r, b, 0, Q); }
  /* 글자 블록 */
  const cube = (m, a, b, n = 1) => { zone('글자 블록', a - 0.55, a + 0.55, b - 0.55, b + 0.55); for (let i = 0; i < n; i++) { C([m, M.tYel, M.tGreen][i], a, b, 1.1, 1.1, 1.1, i * 1.1); for (const s of [0, Q, PI, -Q]) put(new THREE.RingGeometry(0.2, 0.34, 4, 1, PI / 4), M.linen, a + Math.sin(s) * 0.555, 0.55 + i * 1.1, b + Math.cos(s) * 0.555, false, s); } };
  cube(M.tBlue, 2, 8.6, 2); cube(M.tRed, 3.2, 8.8); cube(M.tRed, -9.6, 10.6, 2); cube(M.tGreen, -9.6, 9.4); cube(M.tBlue, 12, 10, 2); cube(M.tRed, -12, -1.4); cube(M.tBlue, 10.4, -10.4, 2); cube(M.tRed, 8.4, -14);
  /* 도화지와 크레파스 */
  put(new THREE.PlaneGeometry(3.3, 2.3), M.draw, 4.9, 0.014, 4.2, false, 0, -Q); [[3.9, 2.4, 0.5, M.tRed], [5.2, 2.6, 1.9, M.tBlue], [7.2, 4.3, 2.7, M.tGreen], [6.3, 5.8, 0.2, M.tYel]].forEach(([a, b, r, m]) => place(a, 0.06, b, r, () => { put(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 12).rotateX(Q), m, 0, 0, 0); put(new THREE.ConeGeometry(0.05, 0.15, 12).rotateX(Q), m, 0, 0, 0.48); }));
  /* 로봇 */
  zone('로봇', -4.9, -3.1, 19.8, 21.2); for (const s of [-1, 1]) { C(M.metal, -4 + s * 0.42, 20.5, 0.6, 0.9, 0.9); box(M.tRed, -4 + s * 0.83, 1.6, 20.5, 0.28, 1.2, 0.5); ball(M.lit, 0.11, -4 + s * 0.25, 2.75, 20.04); } C(M.tBlue, -4, 20.5, 1.36, 1, 1.35, 0.9); C(M.metal, -4, 20.5, 1, 0.9, 0.85, 2.27); box(M.gold, -4, 1.65, 19.98, 0.8, 0.6, 0.06); bar(M.metal, [-4, 3.1, 20.5], [-4, 3.5, 20.5], 0.04); ball(M.tRed, 0.12, -4, 3.55, 20.5);
  zone('보드게임 상자', 5, 9, 19.1, 21.9); C(M.cov[0], 7, 20.5, 4, 2.8, 0.6); C(M.cov[1], 7.1, 20.45, 3.6, 2.6, 0.6, 0.6); C(M.cov[2], 6.8, 20.5, 3.2, 2.4, 0.6, 1.2); sign('가족 오락관', '#3f7396', 2.6, 0.42, 7.1, 0.9, 19.1, PI);
  /* 책가방 · 종이 상자 · 휴지통 · 화분 */
  zone('책가방', 2.8, 6.2, -24.1, -21.6); C(null, 4.5, -23, 3.2, 2, 4.2); C(null, 4.5, -21.8, 2.4, 0.5, 1.9); put(rbox(3.3, 4.2, 2.1, 0.6), M.tGreen, 4.5, 2.1, -23); put(rbox(2.4, 1.8, 0.6, 0.22), M.tYel, 4.5, 1, -21.85); put(new THREE.TorusGeometry(0.45, 0.09, 10, 24, PI), M.black, 4.5, 4.15, -23);
  zone('종이 상자', 9.8, 14.2, -24.4, -21.2); for (const a of [[9.8, 9.95, 0, 3, -24.4, -21.2], [14.05, 14.2, 0, 3, -24.4, -21.2], [9.95, 14.05, 0, 3, -24.4, -24.25], [9.8, 14.2, 3, 3.15, -24.4, -21.2]]) B(M.card, ...a);
  zone('휴지통', 16.2, 18.6, -24.2, -21.8); tube(M.metal, 1.2, 1, 2.8, 17.4, 1.4, -23); ring(M.black, 1.2, 0.07, 17.4, 2.8, -23); circ(17.4, -23, 1.15, 0, 2.8);
  zone('화분', 22, 24.6, -24.4, -21.8); tube(M.pot, 1.25, 0.95, 2.2, 23.3, 1.1, -23.1); tube(M.soil, 1.12, 1.12, 0.05, 23.3, 2.21, -23.1); circ(23.3, -23.1, 1.15, 0, 2.2); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.3 + i % 3 * 0.4; bar(M.leaf, [23.3, 2.2, -23.1], [23.3 + Math.cos(a) * r, 4.4 + i * 0.16, -23.1 + Math.sin(a) * r], 0.04); put(new THREE.SphereGeometry(0.55, 14, 10).scale(1, 0.35, 0.7), M.leaf, 23.3 + Math.cos(a) * r, 4.5 + i * 0.16, -23.1 + Math.sin(a) * r, true, -a); }
}

/* ── 기찻길 ── */
function track() {
  const P = [], n = WAY.length, mixed = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const line = q => { const p = P[P.length - 1], m = Math.ceil(far(p, q) / 0.25); for (let k = 1; k <= m; k++) P.push(mixed(p, q, k / m)); };
  WAY.forEach((b, i) => { const cut = q => { const d = far(b, q); return mixed(b, q, Math.min(4, d / 2) / d); }, s = cut(WAY[(i + n - 1) % n]), e = cut(WAY[(i + 1) % n]); if (P.length) line(s); else P.push(s); for (let k = 1; k <= 24; k++) P.push(mixed(mixed(s, b, k / 24), mixed(b, e, k / 24), k / 24)); }); line(P[0]);
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + far(P[i - 1], P[i])); const total = D[D.length - 1];
  const at = d => { d = (d % total + total) % total; let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (D[m] <= d) lo = m; else hi = m; } return mixed(P[lo], P[hi], (d - D[lo]) / Math.max(1e-6, D[hi] - D[lo])); };
  const near = p => { let k = 0; P.forEach((q, i) => { if (far(p, q) < far(p, P[k])) k = i; }); return D[k]; };
  const N = Math.round(total / 0.6), L = [[], []]; for (let i = 0; i < N; i++) { const d = i * total / N, p = at(d - 0.05), q = at(d + 0.05), ry = Math.atan2(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; box(M.tie, x, 0.03, z, 1.5, 0.06, 0.3, false, ry); if (i % 2 === 0) [-1, 1].forEach((s, j) => L[j].push(new V3(x + Math.cos(ry) * s * 0.5, 0.09, z - Math.sin(ry) * s * 0.5))); }
  for (const l of L) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, true), 520, 0.045, 6, true), M.metal, 0, 0, 0, false);
  /* 길을 막는 물건이 있으면 콘솔에 알린다 */
  const bad = new Set(); for (let d = 0; d < total; d += 0.5) { const [x, z] = at(d); for (const s of solids) if (s.y0 < 2.75 && s.y1 > 0.3 && Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)) < 1.12) bad.add(`${x.toFixed(1)}, ${z.toFixed(1)}`); } if (bad.size) console.warn('[장난감 방] 기찻길이 막힌 자리:', [...bad].join(' / '));
  return { at, near, total };
}
/* 역. ax 길이 방향 · back 기찻길 반대쪽(계단이 있는 쪽) */
function station(name, c, ax, x0, x1, z0, z1, back) {
  B(M.white, x0, x1, 0, 0.6, z0, z1); const X = (x0 + x1) / 2, Z = (z0 + z1) / 2;
  if (ax === 'x') { const e = back > 0 ? z1 : z0, f = e + back * 0.42; zone(name, x0, x1, Math.min(z0, f), Math.max(z1, f)); B(M.oak, x0, x1, 0, 0.3, Math.min(e, f), Math.max(e, f)); box(M.tYel, X, 0.61, (back > 0 ? z0 : z1) + back * 0.25, x1 - x0 - 0.2, 0.02, 0.14, false); for (const s of [-1, 1]) C(M.oak, X + s * 1.5, e - back * 0.2, 0.14, 0.14, 2.9, 0.6); sign(name, c, 2.8, 0.8, X, 3.1, e - back * 0.2, 0); }
  else { const e = back > 0 ? x1 : x0, f = e + back * 0.42; zone(name, Math.min(x0, f), Math.max(x1, f), z0, z1); B(M.oak, Math.min(e, f), Math.max(e, f), 0, 0.3, z0, z1); box(M.tYel, (back > 0 ? x0 : x1) + back * 0.25, 0.61, Z, 0.14, 0.02, z1 - z0 - 0.2, false); for (const s of [-1, 1]) C(M.oak, e - back * 0.2, Z + s * 1.5, 0.14, 0.14, 2.9, 0.6); sign(name, c, 2.8, 0.8, e - back * 0.2, 3.1, Z, Q); }
}

/* ── 기차 ── */
function engine() {
  put(rbox(1.4, 0.35, 2.5, 0.08), M.black, 0, 0.5, 0); put(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 28).rotateX(Q), M.tRed, 0, 1.18, 0.45); for (const z of [-0.1, 0.5, 1.1]) put(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 28).rotateX(Q), M.gold, 0, 1.18, z); put(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 28).rotateX(Q), M.black, 0, 1.18, 1.27); ball(M.lit, 0.15, 0, 1.18, 1.32);
  tube(M.black, 0.22, 0.14, 0.6, 0, 1.92, 0.95); tube(M.gold, 0.24, 0.24, 0.07, 0, 2.22, 0.95); ball(M.gold, 0.2, 0, 1.7, 0.3); put(rbox(1.4, 1.65, 1, 0.1), M.tBlue, 0, 1.5, -0.75); put(rbox(1.6, 0.16, 1.25, 0.06), M.tYel, 0, 2.4, -0.75); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(0.6, 0.55), M.lit, s * 0.71, 1.8, -0.75, false, s * Q); for (let i = -2; i <= 2; i++) bar(M.gold, [i * 0.1, 0.62, 1.25], [i * 0.28, 0.16, 1.5], 0.04); wheels(3);
}
function wheels(n) { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 1.5 / (n - 1); put(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 22).rotateZ(Q), M.black, s * 0.62, 0.36, z); put(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 14).rotateZ(Q), M.gold, s * 0.62, 0.36, z); } }
function wagon(m) { put(rbox(1.5, 0.4, 2.5, 0.08), m, 0, 0.67, 0); put(rbox(1.36, 0.04, 2.36, 0.02), M.linen, 0, 0.88, 0); for (const s of [-1, 1]) box(M.gold, s * 0.755, 0.7, 0, 0.03, 0.1, 2.3); box(M.black, 0, 0.5, 1.4, 0.16, 0.1, 0.5); wheels(2); }
function train(road) {
  const { speed: v, wait, ease: a, gap, cars: n } = TRAIN, stops = STOPS.map(p => road.near(p) + gap * (n - 1) / 2), legs = stops.map((s, i) => { const L = ((stops[(i + 1) % stops.length] - s) % road.total + road.total) % road.total; return { s, L, T: L / v + a }; }), lap = legs.reduce((k, l) => k + wait + l.T, 0);
  const cars = []; for (let i = 0; i < n; i++) {
    const g = ride(0, 0, 0, i ? () => wagon([M.tGreen, M.tYel, M.tBlue][i - 1]) : engine), boxes = [0.8, 0, -0.8].map((off, j) => { S(0, 0, 1, 1, 0, 0); return Object.assign(solids[solids.length - 1], { off, top: i ? 0.9 : j < 2 ? 1.7 : 2.48, move: new V3(), at: new V3(), key: 1 + i * 3 + j }); }); boxes.forEach(s => { s.body = boxes; }); cars.push({ g, boxes });
  }
  /* 시각표: 쉬었다가 천천히 출발해서 천천히 멈춘다. 같은 시각이면 누구에게나 같은 자리 */
  const where = t => { let u = (t % lap + lap) % lap; for (const { s, L, T } of legs) { if (u < wait) return s; u -= wait; if (u < T) return s + (u < a ? v * u * u / (2 * a) : u < T - a ? v * (u - a / 2) : L - v * (T - u) ** 2 / (2 * a)); u -= T; } return legs[0].s; };
  const run = t => {
    const d = where(t); cars.forEach(({ g, boxes }, i) => {
      const p = road.at(d - i * gap + 0.8), q = road.at(d - i * gap - 0.8), l = Math.hypot(p[0] - q[0], p[1] - q[1]), dx = (p[0] - q[0]) / l, dz = (p[1] - q[1]) / l, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; g.position.set(x, 0, z); g.rotation.y = Math.atan2(dx, dz);
      for (const s of boxes) { const X = x + dx * s.off, Z = z + dz * s.off; s.move.set(X - s.at.x, 0, Z - s.at.z); s.at.set(X, s.top, Z); s.x0 = X - 0.72; s.x1 = X + 0.72; s.y0 = 0.12; s.y1 = s.top; s.z0 = Z - 0.72; s.z1 = Z + 0.72; }
    });
  };
  return { cars, run, lap };
}

/* ── 방 ── */
function shell() {
  for (const a of [[-26, 26, -26, -25], [-26, 26, 25, 26], [-26, -25, -25, 25], [25, 26, -25, 25]]) { S(a[0], a[1], 0, H, a[2], a[3]); box(M.wall, (a[0] + a[1]) / 2, H / 2, (a[2] + a[3]) / 2, a[1] - a[0], H, a[3] - a[2], false); }
  for (const s of [-1, 1]) { box(M.white, 0, 0.5, s * 24.95, 50, 1, 0.14, false); box(M.white, s * 24.95, 0.5, 0, 0.14, 1, 49.8, false); box(M.white, 0, H - 0.3, s * 24.9, 50, 0.6, 0.24, false); box(M.white, s * 24.9, H - 0.3, 0, 0.24, 0.6, 49.5, false); } put(new THREE.PlaneGeometry(50, 50), M.ceil, 0, H, 0, false, 0, Q);
  /* 창문과 커튼 */
  put(new THREE.PlaneGeometry(15, 11), M.view, 5, 14.5, -24.98, false); for (const s of [-1, 0, 1]) box(M.white, 5 + s * 7.5, 14.5, -24.85, 0.5, 11.5, 0.3, false); for (const y of [9, 14.5, 20]) box(M.white, 5, y, -24.83, 15.5, y === 14.5 ? 0.35 : 0.5, 0.32, false); box(M.white, 5, 8.65, -24.6, 16.5, 0.3, 0.8, false); bar(M.gold, [-5.5, 21.4, -24.3], [15.5, 21.4, -24.3], 0.14); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) tube(i % 2 ? M.tYel : M.linen, 0.28, 0.36, 13.2, 5 + s * (8 + i * 0.42), 14.7, -24.35, 1, 1, 12);
  /* 문 */
  box(M.white, 3, 11.2, 24.94, 10.2, 22.4, 0.2, false); box(M.oak, 3, 11, 24.84, 9, 21.6, 0.2, false); for (const y of [5.6, 15.6]) for (const s of [-1, 1]) box(M.white, 3 + s * 2.1, y, 24.72, 3.1, 8, 0.1, false); ball(M.gold, 0.45, -0.6, 10.8, 24.4);
  /* 벽에 걸린 것들 */
  [[-24.96, 13, 2, Q, 7, 5], [-24.96, 12, 12, Q, 5, 3.6], [-13, 14, 24.96, PI, 7, 5], [24.96, 14.5, -7, -Q, 7, 5], [-15, 15.5, -24.96, 0, 7, 5]].forEach(([x, y, z, ry, w, h], i) => place(x, y, z, ry, () => { box([M.oak, M.tBlue, M.white, M.tRed, M.tYel][i], 0, 0, 0.06, w + 0.5, h + 0.5, 0.12, false); put(new THREE.PlaneGeometry(w, h), M.pics[i], 0, 0, 0.13, false); }));
  tube(M.white, 2.2, 2.2, 0.4, 0, H - 0.2, 0); put(new THREE.SphereGeometry(1.9, 28, 12, 0, 7, Q, Q).scale(1, 0.5, 1), M.lit, 0, H - 0.4, 0, false);
}
/* 바닥: 나무 마루와 둥근 깔개, 물건 둘레의 그늘 */
const floorTex = () => sheet(2560, 2560, (g, W) => {
  const k = W / 50, X = v => (v + 25) * k; for (let i = 0; i < 39; i++) { const y = i * 1.3 * k; let x = -rand(0, 8) * k; while (x < W) { const l = rand(7, 12) * k; g.fillStyle = `hsl(${rand(27, 33)},${rand(36, 44)}%,${rand(56, 65)}%)`; g.fillRect(x, y, l - 2, 1.3 * k - 2); g.fillStyle = 'rgba(70,40,20,.5)'; g.fillRect(x + l - 2, y, 2, 1.3 * k); x += l; } g.fillStyle = 'rgba(70,40,20,.5)'; g.fillRect(0, y + 1.3 * k - 2, W, 2); }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(90,52,26,${rand(0.04, 0.16)})`; g.lineWidth = rand(1, 3); const x = rand(0, W), y = rand(0, W); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(60, 340), y + rand(-3, 3)); g.stroke(); }
  const c = [X(0.5), X(4)]; g.save(); g.shadowColor = 'rgba(50,25,10,.5)'; g.shadowBlur = 24; dot(g, ...c, 7.4 * k, '#5d8ea6'); g.restore(); [[6.9, '#f1e2c2'], [6.4, '#5d8ea6'], [5, '#d98a7c'], [4.6, '#f1e2c2'], [2.6, '#e3b75c']].forEach(([r, f]) => dot(g, ...c, r * k, f)); for (let i = 0; i < 24; i++) { const a = i / 12 * PI; dot(g, c[0] + Math.cos(a) * 5.7 * k, c[1] + Math.sin(a) * 5.7 * k, 0.24 * k, i % 2 ? '#f1e2c2' : '#e3b75c'); } speck(g, W, W, 26000, 0.05);
  g.shadowColor = 'rgba(50,25,12,.6)'; g.shadowBlur = 26; g.fillStyle = '#8a6444'; for (const s of solids) if (s.y0 <= 0) g.fillRect(X(s.x0), X(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
});
const airTex = () => { const t = sheet(512, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); [[0, '#fffaf0'], [0.45, '#f1e0c6'], [0.55, '#d9b78e'], [1, '#a57f5c']].forEach(s => a.addColorStop(...s)); g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = '#eaf6ff'; g.fillRect(w * 0.18, h * 0.2, w * 0.16, h * 0.22); }); t.mapping = THREE.EquirectangularReflectionMapping; return t; };

export function buildRoom(r) {
  begin(r, '장난감 방', ROOM.lamp); pick = 0; puffs = []; materials(); pictures(); for (const k of ['oak', 'dark', 'white', 'tie', 'card']) relief(M[k], 0.7); for (const k of ['red', 'blue', 'yellow', 'green', 'quilt']) relief(M[k], 1); relief(M.wall, 0.3); shell(); bed(); desk(); shelf(); castle(); toybox(); dollhouse(); toys();
  station('침대역', '#3f7396', 'x', -15, -7, -8.2, -6.2, -1); station('책상역', '#b9504a', 'z', 12.4, 14.4, -15.5, -10.2, -1); station('책장역', '#57875c', 'z', 14.1, 16.1, 5.6, 9.8, -1); station('장난감역', '#7a62a0', 'x', -14.5, -8, 17.3, 19.3, 1);
  const spawns = [[23, -17.5], [-17, 1], [23.3, 23.5], [-9.5, 23.5], [1.2, -19], [10.5, 23], [-12, -20, 0], [22.3, 14.5]], spots = [[3, -1], [-9, -2], [-3, 11], [10, 8], [10, -12.5], [1.2, -14.5], [8, -20.8], [-6, -14], [-16, 2.8], [-16.2, 9.5], [22.5, -6], [11.5, 17.5], [-5.5, 18], [21, -19]];
  for (const [x, z] of [...spawns, ...spots]) if (solids.some(s => s.y0 < 1.8 && s.y1 > 0.05 && x > s.x0 - 0.4 && x < s.x1 + 0.4 && z > s.z0 - 0.4 && z < s.z1 + 0.4)) console.warn(`[장난감 방] 서는 자리가 막힘: ${x}, ${z}`);
  const road = track(); bake(); check();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50).rotateX(-Q), mat({ map: floorTex(), roughness: 0.6 })); floor.receiveShadow = true; root.add(floor);
  const rides = train(road), tick = t => { rides.run(t); sway(t); };
  root.background = root.environment = airTex(); root.environmentIntensity = ROOM.env; root.fog = new THREE.Fog(0xf3e4cc, 70, 220); root.add(new THREE.HemisphereLight(0xfff6e6, 0xb08a66, ROOM.sky));
  const sun = new THREE.DirectionalLight(0xfff0d0, ROOM.sun); sun.position.set(16, 48, -34); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, far: 130 }); root.add(sun); tick(0);
  return { solids, rides, tick, spawns, spots };
}