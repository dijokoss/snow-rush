import * as THREE from 'three';
import { makeNoise, rng, clamp } from './world.js';
const { sin, cos, PI, floor, abs, max, min } = Math;
const lazy = f => { let v; return () => v ||= f(); };
export function canvasTex(w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!o.linear) t.colorSpace = THREE.SRGBColorSpace; return t; }
// height function on a tile -> tangent space normal map
export function normalTex(S, H, k, rx = 1, ry = 1) {
  const h = new Float32Array(S * S), d = new Uint8Array(S * S * 4), at = (x, y) => h[((y + S) % S) * S + (x + S) % S]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = H(x / S, y / S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (at(x - 1, y) - at(x + 1, y)) * k, b = (at(x, y - 1) - at(x, y + 1)) * k, l = 1 / Math.hypot(a, b, 1), o = (y * S + x) * 4; d[o] = (a * l * .5 + .5) * 255; d[o + 1] = (b * l * .5 + .5) * 255; d[o + 2] = (l * .5 + .5) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const nn = makeNoise(412), tile = (u, v, f) => { const q = (a, b) => nn(a * f + 31, b * f + 7); return q(u, v) * (1 - u) * (1 - v) + q(u - 1, v) * u * (1 - v) + q(u, v - 1) * (1 - u) * v + q(u - 1, v - 1) * u * v; };
// shell fabric: soft puckers and folds with a fine ripstop weave
export const fabricN = lazy(() => normalTex(256, (u, v) => { const a = tile(u, v, 5), b = tile(u, v, 13); return (1 - abs(a)) ** 3 * .5 + (1 - abs(b)) ** 2 * .16 + .012 * (sin(u * PI * 2 * 64) * sin(v * PI * 2 * 64)); }, 7));
export const knitN = lazy(() => normalTex(256, (u, v) => { const r = u * 24, c = r % 1, y = (v * 26 + abs(c - .5) * .9) % 1; return .5 * sin(c * PI) ** .7 * (.55 + .45 * sin(y * PI)); }, 5, 1.5, 1));
export const leatherN = lazy(() => normalTex(128, (u, v) => abs(tile(u, v, 17)) + .5 * abs(tile(u, v, 34)), 1.6, 2, 2));
export const woodT = lazy(() => canvasTex(256, 1024, (x, w, h) => {
  x.fillStyle = '#a5693a'; x.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 260; i++) { const px = r() * w, a = .05 + r() * .16; x.strokeStyle = r() < .6 ? `rgba(70,34,12,${a})` : `rgba(226,170,110,${a})`; x.lineWidth = .6 + r() * 2.6; x.beginPath(); for (let y = 0; y <= h; y += 32) x.lineTo(px + sin(y * .008 + px * .03) * 9 + nn(px * .05, y * .004) * 14, y); x.stroke(); }
  for (let i = 0; i < 4; i++) { const px = r() * w, py = r() * h; for (let k = 9; k > 0; k--) { x.strokeStyle = `rgba(66,30,10,${.32 - k * .025})`; x.lineWidth = 1.6; x.beginPath(); x.ellipse(px, py, k * 1.7, k * 4.4, 0, 0, 7); x.stroke(); } }
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(50,22,6,${r() * .3})`; x.fillRect(r() * w, r() * h, 1, 5 + r() * 16); }
}));
export const carbonT = lazy(() => canvasTex(64, 64, x => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = (i + j) % 4 < 2, g = x.createLinearGradient(i * 8, j * 8, i * 8 + (a ? 8 : 0), j * 8 + (a ? 0 : 8)); g.addColorStop(0, '#15181c'); g.addColorStop(.5, '#3b4048'); g.addColorStop(1, '#15181c'); x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8); } }));

/* ---- fir branch atlas: two snowy boughs and a strip of bark ---- */
export const firAtlas = lazy(() => {
  const W = 1024, H = 1024, t = canvasTex(W, H, x => {
    const r = rng(21); x.lineCap = 'round';
    const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k | 0);
    const bough = (ox, w, seed) => {
      const q = rng(seed), cx = ox + w / 2, Y = v => H - 14 - v * (H - 34);
      x.strokeStyle = '#38281c'; x.lineWidth = 9; x.beginPath(); x.moveTo(cx, H); x.lineTo(cx, Y(.97)); x.stroke();
      const twigs = []; for (let i = 0; i < 46; i++) { const v = .02 + i / 46 * .96, s = i % 2 ? 1 : -1, len = w * .47 * Math.min(1, .55 + v * 1.5) * (1 - v) ** .55 * (.82 + q() * .22) + 12; twigs.push([cx, Y(v), s, len, .62 + q() * .22]); } twigs.push([cx, Y(.9), 0, 90, 0]);
      for (const pass of [0, 1]) for (const [tx, ty, s, len, ang] of twigs) {
        const dx = s * cos(ang), dy = -sin(ang) - (s ? 0 : 1), N = max(8, len / 2.3 | 0); if (!pass) { x.strokeStyle = '#4a3625'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + dx * len, ty + dy * len); x.stroke(); }
        for (let k = 0; k < N; k++) { const f = k / N, px = tx + dx * len * f, py = ty + dy * len * f; for (const sd of [-1, 1]) { const a = Math.atan2(dy, dx) + sd * (.62 + q() * .5) * (1 - f * .5), nl = (17 + q() * 13) * (1 - f * .35), c = mixc([14, 34, 22], [62, 98, 62], pass ? .35 + q() * .65 : q() * .4); x.strokeStyle = `rgb(${c})`; x.lineWidth = 2.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + cos(a) * nl, py + sin(a) * nl); x.stroke(); } }
      }
      // settled snow: soft clumps riding the twigs, thicker towards the spine
      for (const [tx, ty, s, len, ang] of twigs) { const dx = s * cos(ang), dy = -sin(ang) - (s ? 0 : 1); if (q() < .1) continue; const end = .55 + q() * .4; for (let f = 0; f < end; f += .05) { if (q() < .16) continue; const px = tx + dx * len * f + (q() - .5) * 7, py = ty + dy * len * f + (q() - .5) * 7, rr = (13 - 7 * f) * (.6 + q() * .7), g = x.createRadialGradient(px - 1, py - 2, 0, px, py, rr); const b = 236 + q() * 19 | 0; g.addColorStop(0, `rgba(${b - 4},${b},255,1)`); g.addColorStop(.62, `rgba(${b - 26},${b - 14},${b},.94)`); g.addColorStop(1, 'rgba(190,206,226,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rr * 1.25, rr, -s * ang, 0, 7); x.fill(); } }
    };
    bough(6, 436, 5); bough(454, 436, 8);
    x.fillStyle = '#4b3a2d'; x.fillRect(904, 0, 120, H); for (let i = 0; i < 900; i++) { x.fillStyle = r() < .55 ? `rgba(24,16,11,${r() * .5})` : `rgba(140,118,98,${r() * .35})`; x.fillRect(904 + r() * 120, r() * H, 3 + r() * 9, 8 + r() * 34); }
  }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
});

/* ---- smooth lofted bodies: rings of [y, rx, rz, cx, cz] ---- */
export function loft(rings, o = {}) {
  const seg = o.seg || 26, sub = o.sub || 5, R = []; const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), g = i => rings[clamp(i, 0, rings.length - 1)];
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sub + (i === rings.length - 2 ? 1 : 0); k++) { const t = k / sub; R.push([0, 1, 2, 3, 4].map(j => cr(g(i - 1)[j] || 0, g(i)[j] || 0, g(i + 1)[j] || 0, g(i + 2)[j] || 0, t))); }
  const P = [], U = [], I = [], w = seg + 1, C = []; R.forEach((q, r) => { for (let s = 0; s <= seg; s++) { const a = s / seg * PI * 2, sx = sin(a), sz = cos(a); let k = 1; if (o.amp) k += o.amp * (abs(nn(sx * 1.6 + 5 + (o.seed || 0), q[0] * (o.freq || 13) + sz * 1.4)) - .22) * 2; const x = q[3] + sx * max(0, q[1]) * k, z = q[4] + sz * max(0, q[2]) * k; P.push(x, q[0], z); U.push(s / seg, r / (R.length - 1)); if (o.color) { const c = o.color(sx, q[0], sz, r / (R.length - 1)); C.push(c.r, c.g, c.b); } } });
  const up = rings[0][0] < rings[rings.length - 1][0]; for (let r = 0; r < R.length - 1; r++) for (let s = 0; s < seg; s++) { const a = r * w + s; up ? I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) : I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (o.color) G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals();
  const N = G.attributes.normal; for (let r = 0; r < R.length; r++) { const a = r * w, b = a + seg, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return G;
}

/* ---- shell fur: stacked skins, each thinner than the last ---- */
const furNoise = lazy(() => { const S = 256, d = new Uint8Array(S * S * 4), r = rng(77); for (let i = 0; i < S * S; i++) { d[i * 4] = 40 + r() * 215; d[i * 4 + 1] = r() * 255; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; });
export function furMat(color, map) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, vertexColors: false }); m.onBeforeCompile = s => { s.uniforms.fN = { value: furNoise() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH; varying float vH; varying vec3 vO; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=aH; vO=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D fN; varying float vH; varying vec3 vO; varying vec3 vON;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a=abs(vON); vec2 p=a.x>a.y&&a.x>a.z?vO.yz:(a.y>a.z?vO.xz:vO.xy); vec4 f=texture2D(fN,p*.75); vec4 c=texture2D(fN,p*.09+.3); if(vH>0.&&f.r*(.72+.5*c.r)<vH) discard; diffuseColor.rgb*=(.34+.78*vH)*(.82+.3*f.g)*(.85+.3*c.g); }`); };
  m.customProgramCacheKey = () => 'fur'; return m;
}
export function furGeo(geo, len, shells, droop = .5) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, c = p.count, P = new Float32Array(c * 3 * shells), N = new Float32Array(c * 3 * shells), H = new Float32Array(c * shells);
  for (let s = 0; s < shells; s++) { const h = s / shells, e = len * h; for (let i = 0; i < c; i++) { const o = (s * c + i) * 3; P[o] = p.getX(i) + n.getX(i) * e; P[o + 1] = p.getY(i) + n.getY(i) * e - droop * len * h * h; P[o + 2] = p.getZ(i) + n.getZ(i) * e; N[o] = n.getX(i); N[o + 1] = n.getY(i); N[o + 2] = n.getZ(i); H[s * c + i] = h; } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('aH', new THREE.BufferAttribute(H, 1)); return G;
}
