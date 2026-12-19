import { groundAt } from './solids.js';
import { N, COLORS } from './net.js';
import { makeActor, poseActor, poseArms, dropActor } from './actor.js';
/* 메인 화면에 서 있는 캐릭터들. x·z 서는 자리(+z 쪽을 본다) · gap 간격 · far 카메라 거리 · side 화면 오른쪽으로 미는 정도 */
export const LOBBY = { x: 0, z: 5, gap: 0.95, far: 5, fov: 40, side: 0.15 };
/* 맵마다 다르게 하고 싶은 값만 적는다 */
const SPOT = { room: { x: -9, z: -1.5 } };
const here = () => Object.assign({}, LOBBY, SPOT[N.map]);
/* 방에 들어가기 전에 보이는 셋 */
export const SHOW = [{ id: 'a', slot: 1, name: '' }, { id: 'b', slot: 0, name: '' }, { id: 'c', slot: 2, name: '' }];
const cast = new Map(); let scene;
export function buildLobby(s) { scene = s; }
export function updateLobby(list, dt, time) {
  const L = here(), want = new Map(list.map(p => [`${p.id}/${p.slot}/${p.name}/${N.gun}/${N.map}`, p])); let i = 0;
  for (const [k, c] of cast) if (!want.has(k)) { dropActor(c.A); cast.delete(k); }
  for (const [k, p] of want) {
    const x = L.x + (i - (want.size - 1) / 2) * L.gap, z = L.z - (i % 2) * 0.3; let c = cast.get(k);
    if (!c) { c = { A: makeActor(COLORS[p.slot], p.name, N.gun), x, t: 0 }; c.A.legs.forEach((l, n) => { l.th.rotation.z = n ? 0.09 : -0.09; }); scene.add(c.A.root); cast.set(k, c); }
    c.x += (x - c.x) * Math.min(1, dt * 5); c.t = Math.min(1, c.t + dt / 0.4);
    poseActor(c.A, { x: c.x, y: groundAt(c.x, z), z, yaw: Math.PI - 0.2 + (i % 3 - 1) * 0.12, pitch: 0, crouch: false, ground: true, run: false, down: 0, safe: 0 }, dt);
    /* 총을 내리고 숨 쉬며 두리번거린다. 처음에는 통 튀어나온다 */
    const b = Math.sin(time * 1.8 + i * 1.7), u = c.t - 1; c.A.aim.rotation.x = -0.45 - (i % 2) * 0.12 + b * 0.025; c.A.body.rotation.y = 0.15 - (i % 2) * 0.25; c.A.body.position.y = b * 0.006;
    poseArms(c.A); c.A.head.rotation.set(0, Math.sin(time * 0.6 + i * 2.1) * 0.3, 0); c.A.root.scale.setScalar(Math.max(0.01, 1 + 2.7 * u * u * u + 1.7 * u * u)); i++;
  }
}
export function lobbyCam(camera, time) {
  const L = here(), y = groundAt(L.x, L.z), x = L.x - 2 * L.far * Math.tan(L.fov * Math.PI / 360) * camera.aspect * L.side;
  camera.fov = L.fov; camera.position.set(x + Math.sin(time * 0.3) * 0.18, y + 1.25, L.z + L.far); camera.lookAt(x, y + 1.05, L.z);
}