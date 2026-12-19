import { N, colorOf, sample, claim } from './net.js';
import { makeActor, poseActor, dropActor } from './actor.js';
import { playAt } from './sound.js';
import { STRIDE, me } from './player.js';
import { world } from './maps.js';
import { SOLIDS } from './solids.js';
/* 다른 사람들: 받은 몸을 캐릭터로 그리고, 내 탄에 맞으면 방장에게 알린다 */
const crew = new Map(); let scene, onHit = () => {};
export function buildCrew(s, hit) { scene = s; onHit = hit; }
export function updateCrew(dt) {
  for (const [id, c] of crew) if (!N.ps.some(p => p.id === id)) { dropActor(c.A); crew.delete(id); }
  for (const p of N.ps) {
    if (p.id === N.self) continue; const S = sample(p.id); let c = crew.get(p.id);
    if (!S) { if (c) { c.on = false; c.A.root.visible = false; } continue; }
    /* 움직이는 발판 위에 있으면 내 화면의 발판에 발을 맞춘다 */
    if (S.ground) { const f = SOLIDS.find(s => s.move && S.x > s.x0 - 0.3 && S.x < s.x1 + 0.3 && S.z > s.z0 && S.z < s.z1 && Math.abs(s.y1 - S.y) < 0.35); if (f) { S.y = f.y1; S.mx = f.move.x; S.mz = f.move.z; } }
    let was = null; if (c && c.kind !== N.gun) { was = c; dropActor(c.A); crew.delete(p.id); c = null; }
    if (!c) {
      c = { id: p.id, kind: N.gun, A: makeActor(colorOf(p.id), p.name, N.gun), box: {}, on: true, down: was ? was.down : 0, safe: was ? was.safe : 0, wait: 0, walked: 0, fly: 0 }; scene.add(c.A.root); crew.set(p.id, c);
      c.hit = o => { if (o.by !== N.self) { playAt('splat', o.p); return; } if (c.safe > 0 || c.wait > 0) return; c.wait = 0.5; onHit(); claim(c.id); };
    }
    c.on = true; c.down = Math.max(0, c.down - dt); c.safe = Math.max(0, c.safe - dt); c.wait = Math.max(0, c.wait - dt);
    poseActor(c.A, Object.assign(S, { down: c.down, safe: c.safe }), dt);
    /* 밤에는 가까이 있을 때만 이름이 보인다 */
    if (world.night && c.A.tag && c.A.root.position.distanceTo(me.pos) > 9) c.A.tag.visible = false;
    /* 탈락 중이거나 막 다시 나온 동안은 착지로 치지 않는다 (다시 나온 자리가 들키지 않게) */
    if (c.safe > 1.2) c.fly = 0; else if (!S.ground) c.fly += dt; else { if (c.fly > 0.25) { c.walked = 0; playAt('run', c.A.root.position, 1.5); } c.fly = 0; }
    if (S.ground && !S.crouch) { c.walked += c.A.v * dt; if (c.walked > (S.run ? STRIDE.run : STRIDE.walk)) { c.walked = 0; playAt(S.run ? 'run' : 'step', c.A.root.position, S.run ? 1.3 : 0.8); } }
    /* 다시 나온 직후 0.3초는 숨긴다 (새 자리가 도착할 때까지) */
    if (c.down <= 0 && c.safe > 1.2) c.A.root.visible = false;
    Object.assign(c.box, { x0: S.x - 0.3, x1: S.x + 0.3, y0: S.y, y1: S.y + (S.crouch ? 1.2 : 1.75), z0: S.z - 0.3, z1: S.z + 0.3 });
  }
}
const alive = () => [...crew.values()].filter(c => c.on && c.down <= 0);
export const crewTargets = alive;
export const crewSpots = () => alive().map(c => c.A.root.position);
export function crewDown(id) { const c = crew.get(id); if (c) { c.down = 3; c.safe = 4.5; } }
export function crewReset() { crew.forEach(c => { c.down = c.safe = 0; }); }
export function crewHide() { crew.forEach(c => { c.A.root.visible = false; }); }