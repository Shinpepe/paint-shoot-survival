import * as THREE from 'three';
import { rbox, limb } from './shape.js';
import { gunParts } from './gun.js';
/* 캐릭터: 원점 = 발바닥, 앞 = −z. root → hip(다리 · body(몸통 · 머리 · 총 든 팔)) */
function tag(name) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = '700 34px system-ui,"Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 32); g.fillStyle = '#fff'; g.fillText(name, 128, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.9, 0.225, 1); return s;
}
export function makeActor(color, name) {
  const root = new THREE.Group(), hip = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), aim = new THREE.Group(), legs = []; root.rotation.order = 'YXZ'; root.add(hip); hip.add(body);
  const S = (hex, r = 0.8) => new THREE.MeshStandardMaterial({ color: hex, roughness: r }), shirt = S(color, 0.7), dark = S(0x343a44), white = S(0xf7f4ec), skin = S(0xf2cfb0), lens = S(0x1b2730, 0.08), glove = S(0x3a4250);
  const add = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  add(body, rbox(0.4, 0.5, 0.25, 0.09), shirt, 0, 0.27, 0); add(body, rbox(0.43, 0.32, 0.29, 0.07), dark, 0, 0.29, 0); add(body, rbox(0.22, 0.13, 0.02, 0.01), white, 0, 0.33, 0.15); add(body, rbox(0.36, 0.17, 0.24, 0.06), dark, 0, 0, 0);
  head.position.y = 0.66; body.add(head); add(head, new THREE.SphereGeometry(0.135, 24, 18), skin, 0, 0, 0); add(head, new THREE.SphereGeometry(0.158, 24, 14, 0, 6.2832, 0, 1.65), shirt, 0, 0.015, 0.005);
  add(head, rbox(0.22, 0.1, 0.1, 0.04), lens, 0, 0.005, -0.1); add(head, rbox(0.16, 0.08, 0.09, 0.03), dark, 0, -0.085, -0.095);
  aim.position.y = 0.42; body.add(aim); const g = gunParts(color); g.position.set(0.09, -0.04, -0.34); g.traverse(o => { o.castShadow = true; }); aim.add(g);
  [[[0.22, -0.02, 0], [0.28, -0.22, -0.08]], [[0.28, -0.22, -0.08], [0.1, -0.13, -0.24]], [[-0.22, -0.02, 0], [-0.2, -0.2, -0.26]], [[-0.2, -0.2, -0.26], [0.07, -0.09, -0.5]]].forEach(([a, b]) => { const o = limb(a, b, 0.05, shirt); o.castShadow = true; aim.add(o); });
  add(aim, rbox(0.085, 0.09, 0.1, 0.035), glove, 0.095, -0.13, -0.25); add(aim, rbox(0.1, 0.07, 0.11, 0.03), glove, 0.085, -0.085, -0.52);
  for (const s of [-1, 1]) {
    const th = new THREE.Group(), sh = new THREE.Group(); th.position.set(s * 0.1, -0.04, 0); sh.position.y = -0.42; hip.add(th); th.add(sh);
    add(th, new THREE.CapsuleGeometry(0.078, 0.28, 6, 14), dark, 0, -0.2, 0); add(sh, new THREE.CapsuleGeometry(0.062, 0.28, 6, 14), dark, 0, -0.19, 0);
    legs.push({ th, sh, boot: add(sh, rbox(0.115, 0.1, 0.26, 0.035), white, 0, -0.395, -0.04) });
  }
  const A = { root, hip, body, head, aim, legs, k: 0, ph: 0, v: 0, x: null, z: 0, tag: null }; if (name) { A.tag = tag(name); root.add(A.tag); }
  return A;
}
/* S: { x, y, z, yaw, pitch, crouch, ground, run, down 남은 탈락 시간, safe 무적 }. 발이 땅에 닿는 순간 true */
export function poseActor(A, S, dt) {
  const lerp = (a, b, s) => a + (b - a) * Math.min(1, dt * s); A.k = lerp(A.k, S.crouch ? 1 : 0, 12);
  const dx = A.x === null ? 0 : S.x - A.x, dz = A.x === null ? 0 : S.z - A.z, d = Math.hypot(dx, dz), ok = d < 2; A.x = S.x; A.z = S.z;
  A.v = lerp(A.v, ok && dt > 0 ? d / dt : 0, 10); const back = -Math.sin(S.yaw) * dx - Math.cos(S.yaw) * dz < -1e-4 ? -1 : 1, was = Math.floor(A.ph / Math.PI);
  if (ok && S.ground) A.ph += d * 3.3;
  const amp = Math.min(1, A.v / 4.5) * 0.65, a = A.k;
  A.hip.position.y = 0.04 + 0.865 * Math.cos(a);
  A.legs.forEach((l, i) => {
    const q = A.ph + i * Math.PI, t = S.ground ? a + Math.sin(q) * amp * back : 0.55 + i * 0.3, s = S.ground ? -2 * a - Math.max(0, Math.cos(q)) * amp * 1.2 : -1;
    l.th.rotation.x = t; l.sh.rotation.x = s; l.boot.rotation.x = -(t + s) * 0.8;
  });
  const lean = -0.45 * A.k - (S.run ? 0.16 : 0); A.body.rotation.x = lerp(A.body.rotation.x, lean, 10);
  A.head.rotation.x = Math.max(-0.9, Math.min(0.9, S.pitch - A.body.rotation.x)); A.aim.rotation.x = lerp(A.aim.rotation.x, S.pitch - A.body.rotation.x - (S.run ? 0.4 : 0), 25);
  const t = S.down > 0 ? 3 - S.down : 0, f = Math.min(1, t / 0.35);
  A.root.position.set(S.x, S.y + 0.12 * f, S.z); A.root.rotation.set(1.5 * f * f, S.yaw, 0);
  A.root.visible = S.down > 0 ? t < 2.2 : !(S.safe > 0 && Math.floor(S.safe * 10) % 2); if (A.tag) { A.tag.position.y = A.hip.position.y + 1.08; A.tag.visible = !(S.down > 0); }
  return S.ground && Math.floor(A.ph / Math.PI) !== was;
}
export function dropActor(A) { A.root.removeFromParent(); A.root.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }