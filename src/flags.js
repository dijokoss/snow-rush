import * as THREE from 'three';
/* Strings of prayer flags: blue, white, red, green and yellow, always in that order. */
const COL = ['#1f56b0', '#f2f4f5', '#c2271f', '#23824a', '#e6b422'].map(c => new THREE.Color(c));
let mat; export const flagMat = () => mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 });
export function flagLine(a, b, sag, step = 1.15, size = .62, seed = 1) {
  const P = [], C = [], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.floor(L / step)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, quad = (p, q, r, s, c) => { P.push(...p, ...q, ...r, ...q, ...s, ...r); for (let i = 0; i < 6; i++) C.push(c.r, c.g, c.b); }, rope = new THREE.Color('#d8d2c0');
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n), w = size * .8, s = Math.sin(i * 2.4 + seed) * .22 + .16, s2 = Math.sin(i * 1.7 + seed * 3) * .16 + .12; quad(p, q, [p[0], p[1] - .022, p[2]], [q[0], q[1] - .022, q[2]], rope);
    const m = at((i + .5) / n), l = [m[0] - dx * w / 2, m[1], m[2] - dz * w / 2], r = [m[0] + dx * w / 2, m[1], m[2] + dz * w / 2], c = COL[i % 5]; quad(l, r, [l[0] - dz * s, l[1] - size, l[2] + dx * s], [r[0] - dz * s2, r[1] - size * .97, r[2] + dx * s2], c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
