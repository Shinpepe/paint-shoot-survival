import * as THREE from 'three';
import { gunParts } from './gun.js';
import { bodyGeos } from './body.js';
/* 상체를 숙이는 정도(rad): walk 걷기 · run 달리기 · crouch 앉기 · knee 움직일 때 무릎을 굽히는 정도 */
export const LEAN = { walk: 0.2, run: 0.42, crouch: 0.45, knee: 0.22 };
/* 캐릭터: 원점 = 발바닥, 앞 = −z. root → hip(다리 · body(머리 · 총 든 팔)) */
function tag(name) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = '700 34px system-ui,"Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, 128, 32); g.fillStyle = '#fff'; g.fillText(name, 128, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.9, 0.225, 1); return s;
}
export function makeActor(color, name) {
  const G = bodyGeos(), root = new THREE.Group(), hip = new THREE.Bone(), body = new THREE.Bone(), aim = new THREE.Bone(), head = new THREE.Bone(), legs = []; root.rotation.order = 'YXZ';
  root.add(hip); hip.position.y = 0.905; hip.add(body); aim.position.y = 0.42; head.position.y = 0.66; body.add(aim, head);
  for (const s of [-1, 1]) { const th = new THREE.Bone(), sh = new THREE.Bone(), boot = new THREE.Bone(); th.position.set(s * 0.1, -0.04, 0); sh.position.y = -0.42; boot.position.y = -0.37; hip.add(th); th.add(sh); sh.add(boot); legs.push({ th, sh, boot }); }
  root.updateMatrixWorld(true); const sk = new THREE.Skeleton([hip, body, aim, ...legs.flatMap(l => [l.th, l.sh, l.boot])]);
  const S = (hex, r) => new THREE.MeshStandardMaterial({ color: hex, roughness: r }), main = S(color, 0.75), dark = S(0x3a4356, 0.85), vest = S(0x2b3240, 0.8), white = S(0xf3efe6, 0.7), glove = S(0x2f3642, 0.8), skin = S(0xf3cdae, 0.6), lens = S(0x27506b, 0.05);
  for (const [k, m] of [['jacket', main], ['vest', vest], ['pants', dark], ['boots', white], ['sole', main], ['pads', main], ['gloveR', glove], ['gloveL', glove]]) { const o = new THREE.SkinnedMesh(G[k], m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(sk); }
  const add = (p, k, m) => { const o = new THREE.Mesh(G[k], m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  add(body, 'neck', skin).position.set(0, 0.55, 0.008); add(head, 'skull', skin); add(head, 'helmet', main); add(head, 'stripe', white); add(head, 'frame', glove); add(head, 'lens', lens); add(head, 'strap', glove);
  const g = gunParts(color); g.position.set(0.1, -0.04, -0.36); g.traverse(o => { o.castShadow = true; }); aim.add(g);
  const A = { root, hip, body, head, aim, legs, sk, k: 0, ph: 0, v: 0, x: null, z: 0, tag: null }; if (name) { A.tag = tag(name); root.add(A.tag); }
  return A;
}
/* S: { x, y, z, yaw, pitch, crouch, ground, run, down 남은 탈락 시간, safe 무적 }. 발이 땅에 닿는 순간 true */
export function poseActor(A, S, dt) {
  const lerp = (a, b, s) => a + (b - a) * Math.min(1, dt * s); A.k = lerp(A.k, S.crouch ? 1 : 0, 12);
  const dx = A.x === null ? 0 : S.x - A.x, dz = A.x === null ? 0 : S.z - A.z, d = Math.hypot(dx, dz), ok = d < 2; A.x = S.x; A.z = S.z;
  A.v = lerp(A.v, ok && dt > 0 ? d / dt : 0, 10); const back = -Math.sin(S.yaw) * dx - Math.cos(S.yaw) * dz < -1e-4 ? -1 : 1, was = Math.floor(A.ph / Math.PI);
  if (ok && S.ground) A.ph += d * 3.3;
  const go = Math.min(1, A.v / 4), amp = Math.min(1, A.v / 4.5) * 0.65, a = Math.max(A.k, LEAN.knee * go);
  A.legs.forEach((l, i) => {
    const q = A.ph + i * Math.PI, t = S.ground ? a + Math.sin(q) * amp * back : 0.55 + i * 0.3, s = S.ground ? -2 * a - Math.max(0, Math.cos(q)) * amp * 1.2 : -1;
    l.th.rotation.x = t; l.sh.rotation.x = s; l.boot.rotation.x = -(t + s) * 0.8;
  });
  /* 움직이면 상체를 숙인다 (뒷걸음은 조금만). 엉덩이를 살짝 빼서 넘어질 듯 보이지 않게 한다 */
  const lean = Math.max(LEAN.crouch * A.k, (S.run ? LEAN.run : LEAN.walk * (back < 0 ? 0.3 : 1)) * go); A.body.rotation.x = lerp(A.body.rotation.x, -lean, 8);
  A.hip.position.set(0, 0.04 + 0.865 * Math.cos(a) + (S.ground ? Math.abs(Math.sin(A.ph)) * amp * 0.03 : 0), -Math.sin(A.body.rotation.x) * 0.2);
  A.head.rotation.x = Math.max(-0.9, Math.min(0.9, S.pitch - A.body.rotation.x)); A.aim.rotation.x = lerp(A.aim.rotation.x, S.pitch - A.body.rotation.x - (S.run ? 0.4 : 0), 25);
  const t = S.down > 0 ? 3 - S.down : 0, f = Math.min(1, t / 0.35);
  A.root.position.set(S.x, S.y + 0.12 * f, S.z); A.root.rotation.set(1.5 * f * f, S.yaw, 0);
  A.root.visible = S.down > 0 ? t < 2.2 : !(S.safe > 0 && Math.floor(S.safe * 10) % 2); if (A.tag) { A.tag.position.y = A.hip.position.y + 1.08; A.tag.visible = !(S.down > 0); }
  return S.ground && Math.floor(A.ph / Math.PI) !== was;
}
/* 몸 모양은 모두가 같이 쓰니 지우지 않는다 */
export function dropActor(A) {
  const keep = new Set(Object.values(bodyGeos())); A.root.removeFromParent(); A.sk.dispose();
  A.root.traverse(o => { if (o.geometry && !o.isSprite && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
}