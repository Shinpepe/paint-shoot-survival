import * as THREE from 'three';
/* 맞은 방향: 탈락한 순간에 한 번만 정한다. 그 뒤로는 상대를 따라가지 않는다 */
const ring = document.getElementById('ring'), arc = document.getElementById('ringG'), f = new THREE.Vector3();
const WAY = ['앞', '오른쪽 앞', '오른쪽', '오른쪽 뒤', '뒤', '왼쪽 뒤', '왼쪽', '왼쪽 앞'];
export const hitWay = { text: '' };
export function clearHit() { hitWay.text = ''; }
/* from 맞힌 사람(수류탄은 터진 자리), color 그 사람의 색. 발밑이면 방향이 없다 */
export function aimHit(camera, from, color) {
  camera.getWorldDirection(f); const x = from.x - camera.position.x, z = from.z - camera.position.z;
  if (Math.hypot(x, z) < 0.5) { clearHit(); return; }
  const d = Math.atan2(f.x * z - f.z * x, f.x * x + f.z * z) * 180 / Math.PI;
  arc.setAttribute('transform', `rotate(${d.toFixed(1)})`); ring.style.color = color;
  hitWay.text = `${WAY[(Math.round(d / 45) + 8) % 8]}에서 맞았습니다`;
}
export function showHit(on) { ring.classList.toggle('on', on && !!hitWay.text); }