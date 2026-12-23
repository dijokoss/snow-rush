import * as THREE from 'three';
import { CH, clamp } from './world.js';
import { makeSled, makeRider, animateRider } from './rider.js';
import { dress, animateWear, compact } from './wear.js';
const { sin, cos, abs, min, max, floor, PI, atan2, exp, round } = Math;
export const FIELD = [
  { name: 'Nell', char: 'vega', sled: 'dart', color: '#17a39a', wear: { back: 'butterfly' }, k: 1 },
  { name: 'Otto', char: 'bruin', sled: 'sleigh', color: '#6b4fd8', wear: { hat: 'viking' }, k: .8 },
  { name: 'Suki', char: 'pip', sled: 'classic', color: '#f6c51f', wear: { hat: 'crown' }, k: .55 },
  { name: 'Bruno', char: 'ace', sled: 'bob', color: '#181c21', wear: { back: 'pack' }, k: .3 },
  { name: 'Kit', char: 'juno', sled: 'comet', color: '#e85a9b', wear: { back: 'jet' }, k: .05 },
];
const EDGE = { easy: .92, even: 1, hard: 1.045 }, G = 21, TW = PI * 2;
function tag(name) { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d'); x.font = '600 50px "Barlow Condensed",sans-serif'; const w = x.measureText(name).width + 36; x.fillStyle = '#0f1c2bd0'; x.beginPath(); x.roundRect(128 - w / 2, 4, w, 62, 10); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 128, 37); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false })); s.scale.set(2.5, .7, 1); return s; }
export class Rivals {
  constructor(scene) { this.scene = scene; this.list = []; this.o = {}; }
  clear() { for (const r of this.list) { this.scene.remove(r.g, r.tag); r.g.traverse(o => o.geometry && o.geometry.dispose()); r.tag.material.map.dispose(); r.tag.material.dispose(); } this.list = []; }
  start(world, level, d0, fin, skill, names, k0 = 1) {
    this.clear(); this.w = world; this.fin = fin; this.d0 = d0; this.skill = skill; this.edge = (EDGE[level] || 1) * k0;
    // everyone rides at your pace, a touch faster or slower; who is on form changes every race
    const F = names ? FIELD.filter(f => names.includes(f.name)) : FIELD, slots = F.length === 1 ? [1.6] : F.length === 2 ? [-4.8, 1.6] : [-8, -4.8, 1.6, 4.8, 8], form = F.map((_, i) => F.length < 2 ? 0 : (i / (F.length - 1) - .5) * 2).sort(() => Math.random() - .5);
    F.forEach((f, i) => {
      const g = new THREE.Group(), piv = new THREE.Group(), sl = makeSled(f.sled, f.color, null), rd = makeRider(f.char, null, f.wear.outfit, true); dress(rd, f.wear);
      compact(sl, sl.userData.flames || []); const cloth = rd.scarf ? [rd.scarf] : []; for (const w of rd.wear) if (w.userData.fire) cloth.push(...w.userData.fire); compact(rd.root, cloth);
      sl.position.y = -.7; rd.root.position.set(0, sl.userData.seat - .7, .3); piv.position.y = .7; piv.add(sl, rd.root); g.add(piv); this.scene.add(g); const tg = tag(f.name); this.scene.add(tg);
      const u = slots[i], x = world.cx(d0) + u; this.list.push({ f, g, piv, rd, tag: tg, base: 1 + form[i] * .03 + (Math.random() - .5) * .02, boost: 0, d: d0, x, y: world.H(x, d0), v: 0, vx: 0, vy: 0, off: (i - (F.length - 1) / 2) * .95, ph: i * 2.1, st: 0, air: 0, ground: true, flip: 0, trick: 0, fall: 0, time: null, up: new THREE.Vector3(0, 1, 0), seg: 1, bump: 0 });
    });
  }
  step(dt, t, P, live, spray) {
    const w = this.w, o = this.o, live2 = clamp((t - 6) / 14, 0, 1) * .75, mine = t > 6 ? (P.d - this.d0) / t : this.skill;
    if (!P.done) this.pace = (this.skill * (1 - live2) + clamp(mine, 16, 46) * live2) * this.edge;
    for (const r of this.list) {
      const done = r.time !== null, tn = w.tunnelAt(r.d + 10, 10);
      let want = done ? 9 : r.base * this.pace / .915 * (1 + .05 * sin(t * .5 + r.ph)); if (!done && !P.done) want *= 1 - clamp((r.d - P.d) / 110, -1, 1) * .17; if (r.boost > 0) { r.boost -= dt; want += 5; }
      const seg = floor(r.d / CH); if (live && seg !== r.seg) { r.seg = seg; if (!done && r.ground && seg > 2 && Math.random() < .035) { r.fall = 1.5; spray.burst(r.x, r.y + .5, -r.d, 40, 7, .45); } }
      if (r.fall > 0) { r.fall -= dt; want = 9; }
      if (live) r.v += clamp(want - r.v, -14 * dt, (r.v < 22 ? 11.5 : 6) * dt); else r.v = 0;
      // steer for the open lane, a little to one side of the others
      const la = r.d + 6 + r.v * .4, hw = w.halfW(la) - 2; let tu = tn ? clamp(w.lane(la) * .4 + r.off, -4.5, 4.5) : clamp(w.lane(la) + r.off, -hw, hw); if (!live) tu = r.x - w.cx(r.d);
      const u = r.x - w.cx(r.d), slope = w.cs(r.d), wantVu = clamp((tu - u) * 1.5, -9, 9); r.vu = (r.vu || 0) + (wantVu - (r.vu || 0)) * (1 - exp(-(r.ground ? 5 : 1) * dt)); r.st += (clamp(r.vu / 7, -1, 1) - r.st) * (1 - exp(-6 * dt)); r.bump *= exp(-3 * dt);
      const vd = r.v * .945, yo = r.y; r.d += vd * dt; r.x += (r.vu * min(1, r.v / 8) + slope * vd + r.bump) * dt;
      if (!done && r.d >= this.fin) r.time = t;
      if (r.ground) {
        w.ground(r.x, r.d, r.y + .8, o); const log = live && !done && w.chunkAt(r.d)?.cols.some(c => c.t === 'log' && c.d > r.d && c.d - r.d < r.v * .3);
        if (r.y - o.h > .4 || log) { r.ground = false; r.air = 0; r.vy = log ? (r.vyG || 0) + 7 : (r.vyG || 0) + 2.5; r.trick = r.vy > 5 && Math.random() < .55 ? (Math.random() < .5 ? 1 : 2) : 0; r.flip = 0; r.y += r.vy * dt; }
        else { if (o.kind === 'boost') r.boost = 1; r.vyG = dt > 0 ? (o.h - yo) / dt : 0; r.y = o.h; }
      } else {
        r.air += dt; r.vy -= G * dt; r.y += r.vy * dt; w.ground(r.x, r.d, r.y, o); if (r.trick && r.air > .15) r.flip = min(TW, r.flip + 6.6 * dt);
        if (r.y <= o.h) { r.y = o.h; r.ground = true; r.vyG = 0; r.trick = 0; r.flip = 0; if (r.air > .5) spray.burst(r.x, r.y + .1, -r.d, 14, 5, .3, 0, -r.v * .5); }
      }
      if (r.ground && live && r.v > 8 && abs(r.d - P.d) < 60 && Math.random() < 26 * dt) spray.emit(r.x, r.y + .1, -r.d + .5, r.vu * .4 + (Math.random() - .5) * 3, 1.5 + Math.random() * 2, -r.v * .4, .7, .22, .55);
      this.o.hx ??= 0; r.nx = -o.hx; r.nz = o.hd;
    }
    // rivals give each other room
    for (const a of this.list) for (const b of this.list) if (a !== b && abs(a.d - b.d) < 2 && abs(a.x - b.x) < 1.5) a.x += (a.x > b.x || (a.x === b.x && a.ph > b.ph) ? 1 : -1) * 2 * dt;
  }
  touch(P, dt) { for (const r of this.list) { const dx = P.x - r.x, dd = P.d - r.d; if (abs(dx) < 1.15 && abs(dd) < 1.7 && abs(P.y - r.y) < 1.2) { const s = dx >= 0 ? 1 : -1, first = abs(r.bump) < 1; P.x += s * (1.15 - abs(dx)) * .5; P.v.x += s * 2.2 * (first ? 1 : 0); r.bump = -s * 5; if (first) return r; } } return null; }
  draw(dt, t, cam, U) {
    for (const r of this.list) {
      const dist = Math.hypot(r.x - cam.position.x, r.d + cam.position.z); r.g.visible = dist < 420; r.tag.visible = dist < 110 && dist > 4;
      if (r.ground) { U.v.set(r.nx, 1, r.nz).normalize(); r.up.lerp(U.v, 1 - exp(-12 * dt)).normalize(); }
      const yaw = atan2(this.w.cs(r.d) * r.v + r.vu, max(4, r.v)); U.z.set(-sin(yaw), 0, cos(yaw)).addScaledVector(r.up, -(-sin(yaw) * r.up.x + cos(yaw) * r.up.z)).normalize(); U.x.crossVectors(r.up, U.z); U.m.makeBasis(U.x, r.up, U.z); r.g.quaternion.setFromRotationMatrix(U.m); r.g.position.set(r.x, r.y, -r.d);
      const f = r.fall > 0 ? r.fall / 1.5 : 0; r.piv.rotation.set(r.trick === 1 ? r.flip : 0, r.trick === 2 ? r.flip : f ? (1 - f) * TW * 2 : 0, -r.st * .2);
      if (dist < 90) { animateRider(r.rd, { steer: r.st, tuck: r.ground && r.v > 12 && !f ? 1 : 0, air: r.ground ? 0 : 1, brake: 0, crash: f ? 1 : 0, trick: r.trick ? 1 : 0, cheer: r.time !== null ? 1 : 0, speed: r.v, time: t + r.ph }, dt); animateWear(r.rd, t, r.v, dt); }
      r.tag.position.set(r.x, r.y + 2.35, -r.d); const k = 1 + dist * .022; r.tag.scale.set(1.9 * k, .53 * k, 1);
    }
  }
  place(P) { return 1 + this.list.filter(r => r.time !== null ? !P.done || r.time < P.done : r.d > P.d).length; }
}
