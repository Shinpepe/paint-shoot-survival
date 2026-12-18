import { N, colorOf, sample, claim } from './net.js';
import { makeActor, poseActor, dropActor } from './actor.js';
import { playAt } from './sound.js';
/* 다른 사람들: 받은 몸을 캐릭터로 그리고, 내 탄에 맞으면 방장에게 알린다 */
const crew = new Map(); let scene, onHit = () => {};
export function buildCrew(s, hit) { scene = s; onHit = hit; }
export function updateCrew(dt) {
  for (const [id, c] of crew) if (!N.ps.some(p => p.id === id)) { dropActor(c.A); crew.delete(id); }
  for (const p of N.ps) {
    if (p.id === N.self) continue; const S = sample(p.id); let c = crew.get(p.id);
    if (!S) { if (c) { c.on = false; c.A.root.visible = false; } continue; }
    let was = null; if (c && c.kind !== N.gun) { was = c; dropActor(c.A); crew.delete(p.id); c = null; }
    if (!c) {
      c = { id: p.id, kind: N.gun, A: makeActor(colorOf(p.id), p.name, N.gun), box: {}, on: true, down: was ? was.down : 0, safe: was ? was.safe : 0, wait: 0 }; scene.add(c.A.root); crew.set(p.id, c);
      c.hit = o => { if (o.by !== N.self) { playAt('splat', o.p); return; } if (c.safe > 0 || c.wait > 0) return; c.wait = 0.5; onHit(); claim(c.id); };
    }
    c.on = true; c.down = Math.max(0, c.down - dt); c.safe = Math.max(0, c.safe - dt); c.wait = Math.max(0, c.wait - dt);
    if (poseActor(c.A, Object.assign(S, { down: c.down, safe: c.safe }), dt) && !S.crouch) playAt('step', c.A.root.position, S.run ? 1.3 : 0.8);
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