import * as THREE from 'three';
import { rbox } from './shape.js';
import { N, COLORS } from './net.js';
import { makeActor, poseActor, poseArms, dropActor } from './actor.js';
import { play, fanfare } from './sound.js';
/* 시상대: 광장에 숨겨 두었다가 게임이 끝나면 보여 준다. x·z 자리 · far 카메라 거리 */
export const PODIUM = { x: 0, y: 0, z: 5, far: 8.2, fov: 32 };
/* 맵마다 다르게 하고 싶은 값만 적는다. 장난감 방은 침대 위 */
const PLACE = { room: { x: -9, y: 5.6, z: -17.7 } };
const here = () => Object.assign({}, PODIUM, PLACE[N.map]);
/* 1·2·3등: [x, 높이, 색] · 나오는 때(초) */
const SPOT = [[0, 0.66, 0xf6c945], [-1.12, 0.44, 0xcdd5de], [1.12, 0.28, 0xd08f5a]], WHEN = [1.5, 0.8, 0.2], BASE = 0.14, PAPERS = 360;
const V3 = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a), _v = new V3(), _o = new THREE.Object3D();
let scene, set, paper, cast = [], rank = [], kind = '', T = 0, next = 0, pi = 0; const bits = [], sway = [];
function numTex(n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1d2433'; g.font = '900 92px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildPodium(s) {
  scene = s; set = new THREE.Group(); set.position.set(PODIUM.x, 0, PODIUM.z); set.visible = false; scene.add(set);
  const S = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), white = S(0xf7f4ec), pink = S(COLORS[0], 0.4), dark = S(0x2c3340, 0.7);
  const add = (geo, m, x, y, z, p = set) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  /* 둥근 무대 */
  add(new THREE.CylinderGeometry(2.6, 2.7, BASE, 72), white, 0, BASE / 2, 0).scale.z = 0.56; add(new THREE.TorusGeometry(2.62, 0.04, 12, 96).rotateX(Math.PI / 2), pink, 0, BASE, 0).scale.z = 0.56;
  /* 단상: 흰 몸통 · 색 앞판 · 윗면 테 · 숫자 메달 */
  SPOT.forEach(([x, h, c], i) => {
    const metal = S(c, 0.32, 0.35), r = Math.min(0.2, h * 0.36), y = BASE + h / 2;
    add(rbox(1.06, h, 1, 0.05), white, x, y, 0); add(rbox(0.94, h - 0.07, 0.05, 0.04), metal, x, y - 0.01, 0.5); add(rbox(1.1, 0.06, 1.04, 0.03), metal, x, BASE + h, 0);
    add(new THREE.CylinderGeometry(r, r, 0.05, 40).rotateX(Math.PI / 2), white, x, y - 0.01, 0.535); add(new THREE.CircleGeometry(r * 0.86, 40), new THREE.MeshStandardMaterial({ map: numTex(i + 1), roughness: 0.6 }), x, y - 0.01, 0.562);
  });
  for (const s of [-1, 1]) {
    /* 폭죽 대포 */
    const g = new THREE.Group(); g.position.set(s * 2.3, BASE, 0.42); set.add(g); add(rbox(0.36, 0.12, 0.36, 0.04), dark, 0, 0.06, 0, g);
    const tube = new THREE.Group(); tube.rotation.z = s * 0.32; tube.position.y = 0.1; g.add(tube); add(new THREE.CylinderGeometry(0.14, 0.1, 0.56, 32, 1, true), new THREE.MeshStandardMaterial({ color: COLORS[0], roughness: 0.4, side: THREE.DoubleSide }), 0, 0.3, 0, tube);
    for (const y of [0.08, 0.32, 0.57]) add(new THREE.TorusGeometry(0.1 + y * 0.075, 0.018, 10, 36).rotateX(Math.PI / 2), white, 0, y, 0, tube);
    /* 풍선 묶음 */
    const b = new THREE.Group(); b.position.set(s * 2.1, BASE, -0.7); set.add(b); sway.push(b); add(rbox(0.2, 0.1, 0.2, 0.03), dark, 0, 0.05, 0, b);
    [[0, 1.95, 0, 0], [0.27, 1.66, 0.05, 1], [-0.26, 1.62, 0.08, 2], [0.04, 1.4, 0.2, 3]].forEach(([x, y, z, c]) => {
      add(new THREE.SphereGeometry(0.2, 28, 20), S(COLORS[c], 0.14), x, y, z, b).scale.y = 1.18; add(new THREE.ConeGeometry(0.03, 0.05, 12), S(COLORS[c], 0.3), x, y - 0.25, z, b);
      b.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(0, 0.1, 0), new V3(x * 0.5, y * 0.55, z * 0.5), new V3(x, y - 0.27, z)]), new THREE.LineBasicMaterial({ color: 0xffffff })));
    });
  }
  /* 색종이 */
  paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.08), new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }), PAPERS); paper.frustumCulled = false; paper.count = 0; set.add(paper);
  const C = [...COLORS, 0xf6c945, 0xffffff].map(c => new THREE.Color(c)); for (let i = 0; i < PAPERS; i++) { paper.setColorAt(i, C[i % C.length]); bits.push({ p: new V3(), v: new V3(), r: new V3(), w: new V3(), rest: true }); }
}
function dress() {
  cast.forEach(dropActor); kind = N.gun;
  cast = rank.map(p => { const A = makeActor(COLORS[p.slot], '', kind); A.legs.forEach((l, n) => { l.th.rotation.z = n ? 0.09 : -0.09; }); scene.add(A.root); return A; });
}
export function showPodium(list) { rank = list.slice(0, 3); T = next = pi = 0; paper.count = 0; set.visible = true; dress(); }
export function hidePodium() { set.visible = false; cast.forEach(dropActor); cast = []; rank = []; }
export const podiumTime = () => T;
function bang() {
  play('bang');
  for (const s of [-1, 1]) for (let i = 0; i < 45; i++) {
    const b = bits[pi]; pi = (pi + 1) % PAPERS; paper.count = Math.max(paper.count, pi || PAPERS); b.rest = false;
    b.p.set(s * 2.1, 0.8, 0.42); b.v.set(-s * rand(0.4, 3.6), rand(4, 8), rand(-1.6, 1.2)); b.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); b.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
  }
}
const floorAt = (x, z) => { for (const [sx, h] of SPOT) if (Math.abs(x - sx) < 0.54 && Math.abs(z) < 0.51) return BASE + h + 0.035; return (x / 2.65) ** 2 + (z / 1.48) ** 2 < 1 ? BASE + 0.008 : 0.012; };
export function updatePodium(dt) {
  const was = T, P = here(); T += dt; set.position.set(P.x, P.y, P.z); if (kind !== N.gun) dress();
  if (was < WHEN[0] && T >= WHEN[0]) fanfare();
  if (T >= WHEN[0] && T > next && T < 12) { next = T + 1.7; bang(); }
  sway.forEach((b, i) => { b.rotation.z = Math.sin(T * 1.1 + i * 2) * 0.035; b.rotation.x = Math.sin(T * 0.8 + i) * 0.02; });
  cast.forEach((A, i) => {
    const [x, h] = SPOT[i], u = Math.min(1, Math.max(0, (T - WHEN[i]) / 0.4)) - 1, hop = i ? 0 : Math.abs(Math.sin(T * 4.2)) * 0.07;
    poseActor(A, { x: P.x + x, y: P.y + BASE + h + 0.03 + hop, z: P.z, yaw: Math.PI + [0, 0.12, -0.12][i], pitch: 0, crouch: false, ground: true, run: false, down: 0, safe: 0 }, dt);
    /* 1등은 총을 치켜들고, 나머지는 총을 내리고 1등을 본다 */
    if (i) { A.aim.rotation.x = -0.5 + Math.sin(T * 1.8 + i) * 0.025; A.head.rotation.set(0.14, (i === 1 ? 0.6 : -0.6) + Math.sin(T * 0.7 + i) * 0.12, 0); }
    else { A.aim.position.y = 0.525; A.aim.rotation.x = 1.05 + Math.sin(T * 8.4) * 0.07; A.head.rotation.set(0.16, Math.sin(T * 0.9) * 0.25, 0); }
    poseArms(A); A.root.scale.setScalar(Math.max(0.01, 1 + 2.7 * u * u * u + 1.7 * u * u));
  });
  for (let i = 0; i < paper.count; i++) {
    const b = bits[i];
    if (!b.rest) {
      const k = Math.exp(-1.5 * dt); b.v.multiplyScalar(k); b.v.y -= 3.6 * dt; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(T * 3 + i) * 0.25 * dt; b.r.addScaledVector(b.w, dt);
      const y = floorAt(b.p.x, b.p.z); if (b.v.y < 0 && b.p.y < y) { b.p.y = y + (i % 20) * 0.0004; b.rest = true; b.r.set(-Math.PI / 2, 0, rand(0, 6)); }
    }
    _o.position.copy(b.p); _o.rotation.set(b.r.x, b.r.y, b.r.z); _o.updateMatrix(); paper.setMatrixAt(i, _o.matrix);
  }
  paper.instanceMatrix.needsUpdate = true;
}
export function podiumCam(camera) {
  const P = here(); camera.fov = P.fov; camera.position.set(P.x + Math.sin(T * 0.35) * 0.25, P.y + 1.55, P.z + P.far + 1.8 * Math.exp(-T * 1.8)); camera.lookAt(P.x, P.y + 0.98, P.z); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
/* 이름표를 단상 아래에 맞춘다 */
export function podiumTags(camera, els) {
  const P = here();
  for (let i = 0; i < els.length; i++) { _v.set(P.x + SPOT[i][0], P.y, P.z + 1.3).project(camera); els[i].style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(0.5 - _v.y * 0.5) * innerHeight}px) translateX(-50%)`; els[i].style.opacity = T > WHEN[i] + 0.2 ? 1 : 0; }
}