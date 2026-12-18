import * as THREE from 'three';
import { buildMap, SOLIDS, SPAWNS } from './map.js';
import { buildSlum } from './slum.js';
import { glowPaint, clearPaint } from './paint.js';
import { SPOTS, moveTargets } from './target.js';
/* 맵 바꿔 끼우기. 밤 맵은 처음 고를 때 한 번만 만든다 */
export const MAPS = { day: '낮 도심지', slum: '밤 뒷골목' };
export const world = { kind: '', night: false };
const made = {}; let scene, renderer, mixed = null;
const swap = (a, b) => a.splice(0, a.length, ...b);
function make(kind) {
  const root = new THREE.Group(); let m;
  if (kind === 'slum') m = buildSlum(root, renderer);
  else { buildMap(root); m = { solids: SOLIDS.slice(), spawns: SPAWNS.slice(), spots: SPOTS.slice() }; }
  m.root = root; scene.add(root); return made[kind] = m;
}
export function buildWorld(s, r) { scene = s; renderer = r; setMap('day', 0); }
/* 그래피티 자리는 판 번호로 정해서 모두에게 같다 */
export function mixMap(round) { if (made.slum && round !== mixed) { mixed = round; made.slum.mix(round); } }
/* 맵이 바뀌었으면 true */
export function setMap(kind, round) {
  const changed = kind !== world.kind;
  if (changed) {
    const m = made[kind] || make(kind), { background, environment, environmentIntensity, fog } = m.root;
    for (const k in made) made[k].root.visible = k === kind;
    swap(SOLIDS, m.solids); swap(SPAWNS, m.spawns); swap(SPOTS, m.spots); Object.assign(scene, { background, environment, environmentIntensity, fog });
    world.kind = kind; world.night = kind === 'slum'; glowPaint(world.night); clearPaint(); moveTargets();
  }
  mixMap(round); return changed;
}