import * as THREE from 'three';
import { clamp, CH, smooth } from './world.js';
import { flagLine, flagMat } from './flags.js';
import { fabricN } from './tex.js';
const { sin, cos, abs, max, min, PI, exp, hypot, atan2, floor, sqrt } = Math;
export const TOP = 32, baseOf = env => env.bare ? 752 : 452;                 // distance marks of base camp and the summit
const damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), M = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; return o; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
function flask(big) { const g = new THREE.Group(), s = std(big ? '#e39a12' : '#b8261b', { roughness: .35 }), m = std('#c9d1d8', { metalness: .9, roughness: .25 }); g.add(M(new THREE.CylinderGeometry(.16, .16, .5, 24), s)); g.add(M(new THREE.CylinderGeometry(.165, .165, .05, 24), m, 0, -.24)); g.add(M(new THREE.CylinderGeometry(.12, .16, .08, 24), m, 0, .29)); g.add(M(new THREE.CylinderGeometry(.13, .13, .18, 24), m, 0, .42)); return g; }
function tent(c) { const g = new THREE.Group(), tri = (w, h) => { const q = new THREE.Shape(); q.moveTo(-w, 0); q.quadraticCurveTo(-w * .42, h * .5, 0, h); q.quadraticCurveTo(w * .42, h * .5, w, 0); return q; }; const e = new THREE.ExtrudeGeometry(tri(1.35, 1.75), { depth: 2.9, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 14 }); e.translate(0, 0, -1.45); g.add(M(e, std(c, { roughness: .85, normalMap: fabricN() }))); g.add(M(new THREE.ShapeGeometry(tri(.62, 1.25), 12), std('#1a1f25', { roughness: 1 }), 0, .02, 1.49)); g.add(M(new THREE.CylinderGeometry(.025, .025, 3.2, 8), std('#c9d1d8', { metalness: .8, roughness: .3 }), 0, 1.78, 0, PI / 2)); const sn = new THREE.SphereGeometry(1, 20, 10); sn.scale(.34, .12, 1.4); g.add(M(sn, std('#eef4fb', { roughness: .9 }), 0, 1.74, 0)); g.children.forEach(o => o.position.y -= .28); return g; }
export class Hike {
  constructor(scene) { this.scene = scene; this.on = false; }
  clear() { if (this.g) { this.scene.remove(this.g); this.g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); this.g = null; } this.on = false; }
  start(w, mats, P, sled) {
    const BASE = this.base = baseOf(w.env), big = this.big = !!w.env.bare; this.next = 5; this.marks = big ? [[.52, 'The Balcony, 8,400 m'], [.938, 'Hillary Step, 8,790 m']] : []; this.clear(); this.on = true; this.w = w; const g = this.g = new THREE.Group(); this.scene.add(g); Object.assign(this, { stam: 100, tired: false, vy: 0, air: false, walk: 0, amt: 0, down: 0, next: 5, balls: [], sd: BASE + 2.2, sx: w.cx(BASE), pull: 0, fs: 0, t: 0, cocoa: 0 });
    const put = (o, u, d, s = 1, ry = 0) => { const x = w.cx(d) + u; o.position.set(x, w.H(x, d), -d); o.scale.setScalar(s); o.rotation.y = ry; g.add(o); return o; };
    put(tent('#e0701a'), -9, BASE + 1, 1, 2.2); put(tent('#1d66bd'), -12.5, BASE - 5, 1, 1.5); put(tent('#e3b01c'), 11, BASE - 2, 1, -1.8);
    this.flasks = (big ? [670, 580, 490, 400, 310, 220, 130] : [400, 325, 250, 180, 115]).map((d, i) => { const o = put(flask(big), clamp(w.lane(d) + (i % 2 ? 3 : -3), -11, 11), d); o.position.y += .9; return { o, d, got: false }; });
    this.bm = Array.from({ length: 9 }, () => { const m = M(mats.geo.ball, mats.snowPlain); m.visible = false; g.add(m); return m; });
    if (big) { put(tent('#e3b01c'), 13, 372, 1, -1.6); put(tent('#b8261b'), -13, 366, 1, 1.4); const A = [w.cx(TOP - 3) + 2.4, 0, -(TOP - 3)]; A[1] = w.H(A[0], TOP - 3) + 3.1; for (const [u, d] of [[-9, 26], [11, 40], [3, 12]]) { const x = w.cx(d) + u, B = [x, w.H(x, d) + .2, -d], m = new THREE.Mesh(flagLine([0, 0, 0], [B[0] - A[0], B[1] - A[1], B[2] - A[2]], .5, .55, .3, u), flagMat()); m.position.set(...A); m.castShadow = true; g.add(m); } }
    // summit: cairn, pole and a flag that rises when you get there
    const x = w.cx(TOP - 3) + 2.4, y = w.H(x, TOP - 3); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .75 - i * .07, o = M(mats.geo.rock, mats.rock, x + cos(a) * r * .6, y + i * .13, -(TOP - 3) + sin(a) * r * .6, i, i * 2, 0); o.scale.setScalar(.46 - i * .028); g.add(o); }
    g.add(M(new THREE.CylinderGeometry(.03, .045, 3.4, 12), std('#cfd6dc', { metalness: .8, roughness: .3 }), x, y + 1.95, -(TOP - 3))); const fg = new THREE.PlaneGeometry(1.5, .95, 14, 5); fg.translate(.75, 0, 0); this.flag = M(fg, std('#ff5c12', { side: THREE.DoubleSide }), x, y + 1.6, -(TOP - 3)); this.fb = fg.attributes.position.array.slice(); this.fy = y; this.raise = 0; g.add(this.flag);
    this.rope = M(new THREE.CylinderGeometry(.012, .012, 1, 6), std('#e6d7b0')); g.add(this.rope);
  }
  spawn(P, dt) { this.next -= dt; if (this.next > 0 || P.d < 105) return; const k = 1 - (P.d - 100) / (this.base - 102); this.next = 3.1 - 1.3 * k + Math.random() * 1.2; if (this.balls.length > 7) return; const d = P.d - 72, c = this.w.cx(d), hw = this.w.halfW(d) - 2, near = Math.random() < .6, x = c + clamp((near ? P.x - this.w.cx(P.d) + (Math.random() - .5) * 5 : (Math.random() * 2 - 1) * hw), -hw, hw); this.balls.push({ d, u: x - c, vu: (Math.random() - .5) * 2, v: 9 + Math.random() * 3 + k * 3, r: Math.random() < .55 ? .5 + Math.random() * .16 : .95 + Math.random() * .45, a: 0, hop: 0, vh: 0, m: this.bm.find(m => !m.visible) }); const b = this.balls.at(-1); if (!b.m) this.balls.pop(); else b.m.visible = true; }
  step(dt, P, K, touch, ev) {
    const w = this.w; this.t += dt; const run = (K.run || (touch && K.s)) && !this.tired && this.stam > 0, go = (K.w || run) && this.down <= 0; this.cocoa = max(0, this.cocoa - dt);
    const tgt = (K.d ? 1 : 0) - (K.a ? 1 : 0); P.st = damp(P.st, tgt, 9, dt); const up = PI + Math.atan(w.cs(P.d)) ; P.yaw += P.st * 2.3 * dt; let rel = atan2(sin(P.yaw - up), cos(P.yaw - up)); if (abs(P.st) < .15) rel *= exp(-1.8 * dt); { const u0 = P.x - w.cx(P.d), edge = w.halfW(P.d) + 1 - abs(u0), out = Math.sign(u0) * -Math.sign(rel) > 0; rel = clamp(rel, -1.1, 1.1); if (edge < 1.5 && out) rel = clamp(rel, -.35, .35); } P.yaw = PI + clamp(up + rel - PI, -1.15, 1.15);
    const deep = clamp((abs(P.x - w.cx(P.d)) - w.halfW(P.d)) / 6, 0, 1), want = this.down > 0 ? 0 : go ? (run ? 8.6 : 5.2) * (1 - .4 * deep) * (this.cocoa > 0 ? 1.12 : 1) * (this.tired ? .72 : 1) : 0; this.v = damp(this.v || 0, want, 7, dt);
    if (go && run && !(this.cocoa > 0)) { this.stam -= (this.big ? 24 : 21) * dt; if (this.stam <= 0) { this.stam = 0; this.tired = true; ev.msg('Out of breath'); } } else this.stam = min(100, this.stam + (go ? 9 : 24) * dt); if (this.tired && this.stam > 30) this.tired = false;
    let vx = sin(P.yaw) * this.v, vd = cos(P.yaw) * this.v;
    if (this.down > 0) { this.down -= dt; const s = 8 * clamp(this.down / 1.1, 0, 1); vd += s; vx += this.push * s * .3; }
    P.x += vx * dt; P.d += vd * dt; P.d = min(P.d, this.base + 6);
    const u = P.x - w.cx(P.d), lim = w.halfW(P.d) + 1; if (abs(u) > lim) P.x -= (abs(u) - lim) * Math.sign(u);
    const o = w.ground(P.x, P.d, P.y + 1.2, this.o ||= {}); if (P.jbuf > 0 && !this.air && this.down <= 0) { P.jbuf = 0; this.air = true; this.vy = 7.2; ev.jump(); } P.jbuf = max(0, (P.jbuf || 0) - dt);
    if (this.air) { this.vy -= 21 * dt; P.y += this.vy * dt; if (P.y <= o.h && this.vy < 0) { this.air = false; P.y = o.h; ev.land(); } } else P.y = damp(P.y, o.h, 22, dt);
    P.v.set(vx, 0, -vd); P.ground = !this.air;
    for (const dd of [-3, 3]) { const c = w.chunkAt(max(0, P.d + dd)); if (c) for (const q of c.cols) { if (q.box || q.t === 'ball') continue; const ax = P.x - q.x, ad = P.d - q.d, l = hypot(ax, ad), R = q.r + .32; if (l < R && P.y < q.y + q.h && l > .001) { P.x += ax / l * (R - l); P.d += ad / l * (R - l); /* slip round it instead of stopping dead */ if (ad > 0) P.x += (abs(P.st) > .15 ? -Math.sign(P.st) : abs(ax) > .02 ? Math.sign(ax) : 1) * this.v * .9 * dt; } } }
    if (!this.air && this.v > .5) { this.walk += this.v * dt * (run ? 1.75 : 2.05); const s = floor(this.walk / PI); if (s !== this.fs) { this.fs = s; ev.foot(run); } } this.amt = damp(this.amt, clamp(this.v / 5, 0, 1.35), 8, dt); this.run = damp(this.run || 0, run && go ? 1 : 0, 6, dt);
    // sled follows on its rope
    const ax = this.sx - P.x, ad = this.sd - P.d, l = hypot(ax, ad), L = 2.35; if (l > L) { this.sx = P.x + ax / l * L; this.sd = P.d + ad / l * L; } else if (l < 1.7) { this.sd = P.d + 1.7; }
    this.spawn(P, dt);
    for (const b of this.balls) { b.d += b.v * dt; b.u += b.vu * dt; const hw = w.halfW(b.d); if (abs(b.u) > hw) b.vu *= -1; b.a += b.v / b.r * dt; b.vh -= 20 * dt; b.hop += b.vh * dt; if (b.hop < 0) { b.hop = 0; b.vh = b.r < .7 && Math.random() < .3 ? 2 + Math.random() * 1.5 : 0; } const x = w.cx(b.d) + b.u, y = w.H(x, b.d) + b.r * .92 + b.hop; b.x = x; b.m.position.set(x, y, -b.d); b.m.scale.setScalar(b.r); b.m.rotation.set(b.a, b.u, 0);
      if (Math.random() < 9 * dt) ev.puff(x, y - b.r * .7, -b.d, b.r); if (this.down <= 0 && this.safe <= 0 && hypot(x - P.x, b.d - P.d) < b.r + .3 && P.y < y + b.r * .8 && P.y + 1.8 > y - b.r) { this.down = 1.15; this.safe = 2.2; this.push = Math.sign(P.x - x) || 1; this.stam = max(0, this.stam - 15); b.d += 400; ev.hit(); } }
    this.safe = max(0, (this.safe || 0) - dt); this.balls = this.balls.filter(b => { if (b.d > P.d + 24) { b.m.visible = false; return false; } return true; });
    for (const f of this.flasks) if (!f.got && hypot(f.o.position.x - P.x, f.d - P.d) < 1.35) { f.got = true; f.o.visible = false; this.stam = 100; this.tired = false; this.cocoa = 5; ev.drink(); }
    const pr = this.progress(P); if (this.marks.length && pr > this.marks[0][0]) ev.mark(this.marks.shift()[1]); return P.d <= TOP;
  }
  progress(P) { return clamp((this.base - P.d) / (this.base - TOP), 0, 1); }
  altitude(P) { return 7906 + 943 * this.progress(P); }   // South Col to the summit
  // world-space figure and rope
  draw(dt, t, P, rig, pivot, sled, R, summit) {
    for (const f of this.flasks) f.o.rotation.y = t * 1.6; if (summit) this.raise = damp(this.raise, 1, 2.2, dt); { const A = this.flag.geometry.attributes.position, b = this.fb; for (let i = 0; i < A.count; i++) { const x = b[i * 3]; A.setXYZ(i, x, b[i * 3 + 1] - x * .06, sin(t * 7 - x * 5) * .11 * x); } A.needsUpdate = true; this.flag.geometry.computeVertexNormals(); this.flag.position.y = this.fy + 1.35 + 1.75 * this.raise; }
    rig.position.set(P.x, P.y, -P.d); rig.quaternion.setFromAxisAngle(UP, -P.yaw); pivot.rotation.set(0, 0, 0); pivot.position.y = .7; const dn = clamp(this.down / 1.15, 0, 1), fall = sin(dn * PI) ; R.root.rotation.set(fall * 1.25, 0, 0); R.root.position.set(0, R.leg - .77 - fall * .55 + abs(sin(this.walk)) * .045 * this.amt - this.run * .03, 0);
    const w = this.w, y = w.H(this.sx, this.sd), sl = (w.H(this.sx, this.sd - .7) - w.H(this.sx, this.sd + .7)) / 1.4; rig.updateMatrixWorld(true); V.set(this.sx, y, -this.sd); pivot.worldToLocal(V); sled.position.copy(V); sled.rotation.set(Math.atan(sl), 0, 0); sled.rotation.y = P.yaw - atan2(P.x - this.sx, P.d - this.sd); sled.rotation.order = 'YXZ';
    pose(R, this, t, summit, dn); rig.updateMatrixWorld(true); const h = R.arms[1]; A1.set(0, -.27, 0); h.e.localToWorld(A1); B1.set(0, .42, -.85); sled.localToWorld(B1); this.rope.position.copy(A1).lerp(B1, .5); C1.copy(B1).sub(A1); this.rope.scale.y = C1.length(); this.rope.quaternion.setFromUnitVectors(UP, C1.normalize()); this.rope.visible = !summit;
  }
}
const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), A1 = new THREE.Vector3(), B1 = new THREE.Vector3(), C1 = new THREE.Vector3();
function pose(R, h, t, summit, dn) {
  const a = h.walk, k = h.amt, br = sin(t * 2.2) * .012, cheer = summit ? 1 : 0, sw = .52 + .16 * h.run; R.body.rotation.set(0, 0, 0); R.body.position.set(0, 0, 0);
  R.torso.rotation.set(-(.2 + .16 * h.run) * min(1, k + .35) * (1 - cheer) + br + (h.tired ? -.2 : 0), sin(a) * .09 * k, 0); R.torso.position.set(0, .05, 0); R.head.rotation.set(.12 * (1 - cheer), -sin(a) * .06 * k, 0);
  for (const { l, k: kn, s } of R.legs) { const p = a + (s > 0 ? 0 : PI), sn = sin(p), cs = cos(p); l.rotation.set((sn * sw + .16) * k + (h.air ? .5 : 0) + dn * 1.1, 0, s * .04); kn.rotation.set(-(max(0, cs) * .95 + .1) * k - (h.air ? .7 : 0) - dn * .8, 0, 0); }
  const [L, Rr] = R.arms, sn = sin(a); L.a.rotation.set((sn * .55 + .1) * k + cheer * 2.7 + dn * 1.5, 0, -.12 - cheer * .35); L.e.rotation.set(.45 + .35 * h.run - cheer * .3, 0, 0); Rr.a.rotation.set(cheer ? 2.7 : -.62 - sn * .07 * k, 0, cheer ? .45 : .14); Rr.e.rotation.set(cheer ? .1 : .16, 0, 0);
  if (R.scarf) { const A = R.scarf.geometry.attributes.position, b = R.scarfB; for (let i = 0; i < A.count; i++) { const y = -b[i * 3 + 1]; A.setXYZ(i, b[i * 3] + sin(t * 5 - y * 6) * .06 * y, -y * .93, .02 + y * .22 + sin(t * 6 - y * 8) * .05 * y); } A.needsUpdate = true; }
}
