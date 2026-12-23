import * as THREE from 'three';
import { rng, clamp, makeNoise } from './world.js';
import { firAtlas, woodT, canvasTex } from './tex.js';
const { sin, cos, PI, max, min } = Math;
const SPEC = [[3, 7.6, 2.0, 21], [9, 6.6, 2.2, 18], [17, 9.2, 1.85, 25]];
function fir(seed, h, R, W) {
  const r = rng(seed), P = [], N = [], U = [], C = [], I = []; const push = (x, y, z, nx, ny, nz, u, v, c) => { const l = Math.hypot(nx, ny, nz) || 1; P.push(x, y, z); N.push(nx / l, ny / l, nz / l); U.push(u, v); C.push(c, c, c); };
  const tr = 9; for (let k = 0; k <= 4; k++) for (let s = 0; s <= tr; s++) { const a = s / tr * PI * 2, t = k / 4, q = .17 * (1 - t * .95) * h / 7.5 * (k ? 1 : 1.5); push(cos(a) * q, t * h * .97 - .3, sin(a) * q, cos(a), 0, sin(a), .9 + .085 * (s / tr), t * 2.99 % 1, .75); }
  for (let k = 0; k < 4; k++) for (let s = 0; s < tr; s++) { const a = k * (tr + 1) + s; I.push(a, a + tr + 1, a + 1, a + 1, a + tr + 1, a + tr + 2); }
  for (let i = 0; i <= W; i++) {
    const t = i / W, y0 = h * (.05 + .91 * t ** .93), len0 = R * (1 - t) ** .78 + .2, per = i === W ? 4 : t > .8 ? 5 : 8, off = r() * 6;
    for (let b = 0; b < per; b++) {
      const a = off + (b + (r() - .5) * .55) / per * PI * 2, len = len0 * (.78 + r() * .4), pitch = i === W ? 1.15 : -.42 + 1.0 * t ** 1.5 + (r() - .5) * .2, w = min(len * .62, .95) + .16, dx = cos(a), dz = sin(a), sx = -dz, sz = dx, vr = r() < .5 ? [6, 442] : [454, 890], roll = (r() - .5) * .5, y = y0 + (r() - .5) * h / W * .7, base = P.length / 3, sag = .2 + r() * .14;
      for (let k = 0; k <= 3; k++) { const v = k / 3, hd = cos(pitch) * len * v, yy = y + sin(pitch) * len * v - sag * len * v * v * (1 - t); for (let s = -1; s <= 1; s++) { const e = s * w * .5 * (.55 + .45 * v), dy = -Math.abs(s) * w * .2 + s * roll * w * .5; push(dx * hd + sx * e, yy + dy, dz * hd + sz * e, dx * .62 + sx * s * .35, .72, dz * .62 + sz * s * .35, (vr[0] + (vr[1] - vr[0]) * (s * .5 + .5)) / 1024, .012 + v * .97, (.5 + .62 * min(1, v * 1.25)) * (.86 + .2 * t)); } }
      for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) { const q = base + k * 3 + s; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(I); return g;
}
function impostors(renderer, geos, map) {
  const W = 256, H = 512, rt = new THREE.WebGLRenderTarget(W * 3, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), sc = new THREE.Scene(), m = new THREE.Mesh(geos[0], new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: .25, side: THREE.DoubleSide })); sc.add(m);
  const c0 = new THREE.Color(), a0 = renderer.getClearAlpha(); renderer.getClearColor(c0); renderer.setRenderTarget(rt); renderer.setClearColor('#5b6f6a', 0); renderer.clear(); const auto = renderer.autoClear; renderer.autoClear = false;
  const out = SPEC.map(([, h, R], i) => { m.geometry = geos[i]; const hw = R * 1.3, cam = new THREE.OrthographicCamera(-hw, hw, h * 1.06, -.35, .1, 40); cam.position.z = 15; cam.updateMatrixWorld(); rt.viewport.set(i * W, 0, W, H); renderer.setRenderTarget(rt); renderer.render(sc, cam);
    const P = [], N = [], U = [], I = [], C = []; for (let k = 0; k < 3; k++) { const a = k * PI / 3, x = cos(a), z = sin(a), b = P.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { P.push(x * s * hw, t ? h * 1.06 : -.35, z * s * hw); const n = new THREE.Vector3(x * s * .8, .75, z * s * .8).normalize(); N.push(n.x, n.y, n.z); U.push((i + (s * .498 + .5)) / 3, t); C.push(1, 1, 1); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    const g = new THREE.BufferGeometry(); for (const [q, arr, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(q, new THREE.Float32BufferAttribute(arr, n)); g.setIndex(I); return g; });
  rt.viewport.set(0, 0, W * 3, H); renderer.autoClear = auto; renderer.setRenderTarget(null); renderer.setClearColor(c0, a0); return [out, rt.texture];
}
/* Christmas dressing: colours above 1 glow and twinkle. */
const BAUB = ['#b3101d', '#d9a52b', '#1f5fb8', '#c9d3dc', '#7a1f8c', '#b3101d'], GLOW = ['#ff3b2e', '#ffd05a', '#46e06a', '#4aa8ff', '#ffd05a', '#ff6ad5'];
function dressing([seed, h, R], far) {
  const r = rng(seed * 7 + 1), P = [], N = [], C = [], T = [], add = (g, x, y, z, c, ph) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); T.push(ph); } };
  const spot = (t, a, v) => { const len = R * (1 - t) ** .78 + .2, pitch = -.42 + t ** 1.5, q = cos(pitch) * len * v; return [cos(a) * q, h * (.05 + .91 * t ** .93) + sin(pitch) * len * v - .24 * len * v * v * (1 - t), sin(a) * q]; };
  const bulb = new THREE.OctahedronGeometry(far ? .095 : .05, 0), ball = far ? new THREE.OctahedronGeometry(.15, 0) : new THREE.IcosahedronGeometry(.115, 1); { const p = ball.attributes.position, n = ball.attributes.normal, v = new THREE.Vector3(); if (!far) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  const nl = far ? 26 : 72, nb = far ? 8 : 20; for (let k = 0; k < nl; k++) { const t = ((k + .5) / nl) ** 1.15 * .97, p = spot(t, k * (far ? .92 : .47), .88 + r() * .14); add(bulb, p[0], p[1] + .05, p[2], new THREE.Color(GLOW[k % 6]).multiplyScalar(3.2).addScalar(.02), r() * 6.3); }
  for (let k = 0; k < nb; k++) { const t = ((k + .6) / nb) * .86, p = spot(t, k * 2.4 + r() * .5, .9 + r() * .1); add(ball, p[0], p[1] - .13, p[2], new THREE.Color(BAUB[k % 6]), 0); }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = (i % 2 ? .15 : .36) * (far ? 1.25 : 1); i ? st.lineTo(cos(a) * q, sin(a) * q) : st.moveTo(cos(a) * q, sin(a) * q); } const sg = new THREE.ExtrudeGeometry(st, { depth: .05, bevelEnabled: false }); sg.translate(0, 0, -.025); add(sg, 0, h * 1.0 + .22, 0, new THREE.Color('#ffc53a').multiplyScalar(2.3), 0); const s2 = sg.clone().rotateY(PI / 2); add(s2, 0, h * 1.0 + .22, 0, new THREE.Color('#ffc53a').multiplyScalar(2.3), 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); return g;
}
export function dressMat(time) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .35, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; uniform float uT; varying float vTw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ip=0.;\n#ifdef USE_INSTANCING\nip=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;\n#endif\nvTw=aT>0.?.62+.38*sin(uT*2.6+aT+ip):1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTw;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat gl=step(1.01,max(vColor.r,max(vColor.g,vColor.b))); totalEmissiveRadiance+=vColor.rgb*gl*vTw*1.15; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),gl);'); };
  m.customProgramCacheKey = () => 'dress'; return m;
}
const leaf = o => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; m.customProgramCacheKey = () => 'leaf'; return m; };
export function forest(renderer) {
  const map = firAtlas(), g = SPEC.map(s => fir(...s)), [f, imp] = impostors(renderer, g, map);
  const geo = {}; g.forEach((q, i) => geo['tree' + i] = q); f.forEach((q, i) => geo['far' + i] = q); SPEC.forEach((q, i) => { geo['orn' + i] = dressing(q, false); geo['farl' + i] = dressing(q, true); }); for (const k in geo) geo[k].userData.shared = true;
  return { geo, near: leaf({ map, alphaTest: .3, alphaToCoverage: true }), far: leaf({ map: imp, alphaTest: .26, alphaToCoverage: true }) };
}
/* ---- lift pylons, chairs and huts ---- */
const col = (g, c) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); const n = q.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
export function resort(merge) {
  const cyl = (a, b, h, x, y, z, c, rx = 0, rz = 0) => col(new THREE.CylinderGeometry(a, b, h, 12).rotateX(rx).rotateZ(rz).translate(x, y, z), c), box = (w, h, d, x, y, z, c) => col(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const pylon = [cyl(.22, .36, 11.6, 0, 5.3, 0, '#7d868e'), box(5.4, .3, .34, 0, 11, 0, '#6b747c'), box(1.6, .5, 1.6, 0, -.05, 0, '#9a9c9c')]; for (const s of [-1, 1]) { pylon.push(box(.14, .16, 2, s * 2.5, 11.2, 0, '#2a2f35')); for (let k = -3; k <= 3; k++) pylon.push(cyl(.13, .13, .07, s * 2.5, 11.35, k * .3, '#1a1d21', 0, PI / 2)); } for (let k = 0; k < 14; k++) pylon.push(box(.34, .025, .025, 0, 1.4 + k * .65, .37, '#4b545c')); pylon.push(box(5.3, .1, .32, 0, 11.2, 0, '#eef4fa'));
  const chair = [cyl(.03, .03, 2, 0, -1, 0, '#4a525a'), cyl(.028, .028, 2, 0, -2, 0, '#4a525a', 0, PI / 2), box(1.95, .07, .5, 0, -2.75, -.05, '#23282e'), box(1.95, .55, .06, 0, -2.42, .22, '#23282e'), box(1.95, .06, .5, 0, -2.69, -.05, '#e8eff6')]; for (const s of [-1, 1]) chair.push(cyl(.025, .025, .85, s, -2.4, .2, '#4a525a'), cyl(.02, .02, .7, s * .95, -2.4, -.1, '#8c949b', PI / 2)); chair.push(cyl(.02, .02, 1.9, 0, -2.38, -.42, '#8c949b', 0, PI / 2));
  return { pylon: merge(pylon), chair: merge(chair) };
}
export function hut() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (x) => { const r = rng(6); for (let i = 0; i < 12; i++) { const b = 60 + r() * 34; x.fillStyle = `rgb(${b + 22},${b * .72 + 6 | 0},${b * .46 | 0})`; x.fillRect(0, i * 42.7, 512, 41); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(20,10,4,${r() * .24})`; x.fillRect(r() * 512, i * 42.7 + r() * 40, 30 + r() * 120, 1.2); } x.fillStyle = '#150d08'; x.fillRect(0, i * 42.7 + 40, 512, 3); } }), roughness: .9 }), snow = new THREE.MeshStandardMaterial({ color: '#eef4fb', roughness: .85 }), win = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.35, .5) }), dk = new THREE.MeshStandardMaterial({ color: '#2b1c12', roughness: .9 });
  const add = (q, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(6, 5, 7), wood, 0, 1.2, 0); const s = new THREE.Shape(); s.moveTo(-3, 0); s.lineTo(3, 0); s.lineTo(0, 2.5); const gb = new THREE.ExtrudeGeometry(s, { depth: 6.98, bevelEnabled: false }); const u = gb.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .16, u.getY(i) * .2); add(gb, wood, 0, 3.7, -3.49);
  for (const q of [-1, 1]) { add(new THREE.BoxGeometry(4.7, .16, 8.6), dk, q * 1.72, 4.72, 0, 0, 0, -q * .695); const c = new THREE.CapsuleGeometry(.26, 8.2, 6, 14); c.rotateX(PI / 2); const sl = new THREE.SphereGeometry(1, 30, 16); sl.scale(2.45, .42, 4.4); add(sl, snow, q * 1.72, 4.96, 0, 0, 0, -q * .695); add(new THREE.PlaneGeometry(1.1, 1.2), win, q * 1.55, 2, -3.53, 0, PI); add(new THREE.PlaneGeometry(1.3, 1.2), win, q * 3.02, 2, 0, 0, q * PI / 2); for (const e of [-.68, .68]) add(new THREE.BoxGeometry(.24, 1.4, .1), dk, q * 1.55 + e, 2, -3.54); }
  add(new THREE.BoxGeometry(.8, 2, .8), new THREE.MeshStandardMaterial({ color: '#6d6a68', roughness: .95 }), 1.5, 6, 1.5); add(new THREE.SphereGeometry(.56, 14, 8), snow, 1.5, 7, 1.5).scale.set(1, .4, 1); add(new THREE.BoxGeometry(1.1, 2.1, .1), dk, 0, 1.4, -3.53); return g;
}
