import * as THREE from 'three';
import { SOLIDS, SPAWNS } from './solids.js';
import { MAP_LIST, anchors } from './net.js';
import { buildCity } from './city.js';
import { buildSlum } from './slum.js';
import { glowPaint, clearPaint, setSkin } from './paint.js';
import { makeSkin } from './skin.js';
import { SPOTS, moveTargets } from './target.js';
import { buildPark } from './park.js';
import { buildRoom } from './room.js';
/* 맵 바꿔 끼우기. 맵마다 처음 고를 때 한 번만 만든다 */
const BUILD = { city: buildCity, slum: buildSlum, park: buildPark, room: buildRoom };
export const world = { kind: '', night: false };
const made = {}; let scene, renderer, mixed = null;
export const hasMap = k => !!made[k];
const swap = (a, b) => a.splice(0, a.length, ...b);
function make(kind) { const root = new THREE.Group(), m = BUILD[kind](root, renderer); m.root = root; m.skin = makeSkin(root); scene.add(root); return made[kind] = m; }
export function buildWorld(s, r) { scene = s; renderer = r; setMap('city', 0); }
/* 그래피티 자리는 판 번호로 정해서 모두에게 같다 */
export function mixMap(round) { if (made.slum && round !== mixed) { mixed = round; made.slum.mix(round); } }
/* 맵이 바뀌었으면 true */
export function setMap(kind, round) {
  const changed = kind !== world.kind;
  if (changed) {
    const m = made[kind] || make(kind), { background, environment, environmentIntensity, fog } = m.root;
    for (const k in made) made[k].root.visible = k === kind;
    swap(SOLIDS, m.solids); swap(SPAWNS, m.spawns); swap(SPOTS, m.spots); Object.assign(scene, { background, environment, environmentIntensity, fog });
    anchors.clear(); for (const s of m.solids) if (s.key) anchors.set(s.key, s);
    world.kind = kind; world.night = MAP_LIST[kind].night; glowPaint(world.night); clearPaint(); setSkin(m.skin); moveTargets();
  }
  mixMap(round); return changed;
}

/* 맵에서 움직이는 것 */
export function tickMap(t) { const m = made[world.kind]; if (m && m.tick) m.tick(t); }