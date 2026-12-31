import * as THREE from 'three';
/* 표면 질감. relief 그림의 밝기를 높낮이로 읽는다 · gritty 바닥 알갱이 */
const made = new WeakMap();
function normalOf(t) {
  if (made.has(t)) return made.get(t);
  const c = t.image, w = c.width, h = c.height, P = c.getContext('2d').getImageData(0, 0, w, h).data, H = new Float32Array(w * h);
  for (let i = 0; i < H.length; i++) H[i] = (P[i * 4] * 0.3 + P[i * 4 + 1] * 0.59 + P[i * 4 + 2] * 0.11) / 255;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), I = g.createImageData(w, h), D = I.data;
  for (let y = 0; y < h; y++) {
    const at = y * w, up = (y + h - 1) % h * w, dn = (y + 1) % h * w;
    for (let x = 0; x < w; x++) {
      const a = (H[at + (x + w - 1) % w] - H[at + (x + 1) % w]) * 3, b = (H[dn + x] - H[up + x]) * 3, n = Math.sqrt(a * a + b * b + 1), o = (at + x) * 4;
      D[o] = (a / n * 0.5 + 0.5) * 255; D[o + 1] = (b / n * 0.5 + 0.5) * 255; D[o + 2] = (0.5 / n + 0.5) * 255; D[o + 3] = 255;
    }
  }
  g.putImageData(I, 0, 0); const N = new THREE.CanvasTexture(cv); N.wrapS = t.wrapS; N.wrapT = t.wrapT; N.anisotropy = 4; made.set(t, N); return N;
}
/* k 깊이. 음수면 어두운 곳이 튀어나온다 · rough 를 주면 거칠기도 바꾼다 */
export function relief(m, k = 1, rough) { m.normalMap = normalOf(m.map); m.normalScale.set(k, k); if (rough !== undefined) m.roughness = rough; return m; }

let grit = null;
export function gritty(m, k = 0.7) {
  if (!grit) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 0.8 + Math.random() * 1.8, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; grit = normalOf(t); grit.repeat.set(24, 24);
  }
  m.normalMap = grit; m.normalScale.set(k, k); return m;
}