import * as THREE from 'three';
/* 모서리가 둥근 상자 (가운데가 원점). 모서리가 빛을 받아 훨씬 덜 밋밋하다 */
export function rbox(w, h, d, r = 0.04) {
  const b = Math.min(r * 0.6, w * 0.2, h * 0.2, d * 0.2), x = w / 2 - b, y = h / 2 - b, c = Math.min(r, x * 0.9, y * 0.9), s = new THREE.Shape();
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c); s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -(d - 2 * b) / 2);
}
/* 두 점을 잇는 둥근 막대 (팔) */
export function limb(a, b, r, mat) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 4, 12), mat);
  m.position.copy(p).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}