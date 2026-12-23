import * as THREE from 'three';
import { flagLine, flagMat } from './flags.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const CH = 60;              // chunk length along the run (m)
const { sin, cos, abs, min, max, floor, sqrt, PI, exp, hypot } = Math;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeNoise(seed) {
  const r = rng(seed), p = new Uint8Array(512), a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  const gx = new Float64Array(256), gy = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const t = r() * PI * 2; gx[i] = cos(t); gy[i] = sin(t); }
  return (x, y) => {
    const xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1];
    const n0 = gx[a] * fx + gy[a] * fy, n1 = gx[b] * (fx - 1) + gy[b] * fy;
    const n2 = gx[c] * fx + gy[c] * (fy - 1), n3 = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    return 1.5 * lerp(lerp(n0, n1, u), lerp(n2, n3, u), v);
  };
}

/* ---------- segment tables: what each 60 m slice of mountain contains ---------- */
const TABLES = {
  endless:  [['ramp', 36], ['open', 9], ['trees', 18], ['tunnel', 9], ['ice', 11], ['piles', 9], ['boost', 8], ['rocks', 10], ['logs', 6]],
  trial:    [['boost', 20], ['ramp', 28], ['tunnel', 12], ['ice', 13], ['trees', 13], ['rocks', 8], ['piles', 6], ['open', 6]],
  hike:     [['ramp', 34], ['trees', 14], ['rocks', 9], ['ice', 10], ['tunnel', 9], ['piles', 8], ['boost', 10], ['open', 6], ['logs', 4]],
  cup:      [['boost', 18], ['ramp', 30], ['tunnel', 12], ['ice', 10], ['trees', 12], ['rocks', 7], ['piles', 6], ['open', 8], ['logs', 5]],
  obstacle: [['trees', 12], ['rocks', 13], ['logs', 18], ['walls', 18], ['balls', 18], ['ice', 8], ['tunnel', 6], ['ramp', 14]],
  park:     [['ramp', 60], ['box', 22], ['boost', 8], ['tunnel', 5]],
};
const LANDING = ['open', 'ice', 'piles', 'boost', 'open'];
export const MODE_LEN = { hike: 2580, cup: 1680, trial: 2400, obstacle: 1800 };
export const CP_EVERY = { hike: 600, cup: 480, endless: 600, trial: 480, obstacle: 360, park: 600 };

export function profile(kind, t) {
  if (kind === 'kick') return t * t;
  if (kind === 'box') return min(1, t / .14);
  return t < .4 ? smooth(0, .4, t) : t > .62 ? 1 - smooth(.62, 1, t) : 1;   // tabletop
}

export class World {
  constructor(scene, mats, opts) {
    Object.assign(this, { scene, mats, mode: opts.mode, env: opts.env, seed: opts.seed, viewChunks: opts.viewChunks, density: opts.density });
    const LV = opts.level; if (LV) this.mode = LV.kind; this.table = LV ? LV.table : TABLES[this.mode]; this.diffK = LV ? LV.diff : null; this.men = LV?.men || 1;
    this.n = makeNoise(this.seed);
    const r = rng(this.seed ^ 0x51ab);
    this.ph = Array.from({ length: 8 }, () => r() * PI * 2);
    this.len = LV ? LV.len : MODE_LEN[this.mode] || Infinity;
    this.plans = []; this.chunks = new Map(); this.pool = []; this.dirty = false;
    this.group = new THREE.Group(); scene.add(this.group);
    this.grade = this.env.grade; this.lift = r() < .5 ? -1 : 1; this.climbK = 0; if (this.mode === 'hike') { this.lift = 0; this.grade += .05; this.climbK = this.env.bare ? 13 : 8; if (this.env.bare) this.len += 300; } if (this.env.bare) this.lift = 0;
    // lateral grid: dense on the piste, stretching out to the surrounding mountainside
    const us = [0]; let s = 1.3, u = 0;
    while (u < 640) { u += s; us.push(u); if (u > 27) s *= 1.13; }
    this.us = [...us.slice(1).reverse().map(v => -v), ...us];
    this.buildInstancers();
  }
  dispose() {
    for (const c of this.chunks.values()) this.freeChunk(c, true);
    this.pool.forEach(g => g.dispose());
    for (const k in this.inst) { this.inst[k].dispose(); }
    this.scene.remove(this.group);
  }
  cx(d) {
    const k = smooth(20, 320, d), p = this.ph;
    return k * (52 * sin(d * .0043 + p[0]) + 17 * sin(d * .0101 + p[1])) - k * 0;
  }
  cs(d) { return (this.cx(d + 1) - this.cx(d - 1)) / 2; }
  halfW(d) { return (this.mode === 'park' ? 24 : 17.5) + 5 * this.n(d * .006, 7.7); }
  lane(d) { return this.halfW(d) * .75 * clamp(this.n(d * .013, 91.3) * 1.3, -1, 1) * smooth(40, 120, d); }
  base(d) {
    const p = this.ph, k = smooth(10, 160, d);
    if (this.mode === 'hike') return -this.grade * (d < 40 ? d * d / 80 : d - 20) + k * (5 * sin(d * .012 + p[2]) + 1.8 * sin(d * .034 + p[3]) + .7 * sin(d * .083 + p[4]));
    return -this.grade * d + k * (6 * sin(d * .012 + p[2]) + 2.2 * sin(d * .034 + p[3]) + .95 * sin(d * .083 + p[4]));
  }
  // lateral cross-section, u = offset from piste centre
  side(u, d, w, wl, wr) {
    const t = max(0, abs(u) - w), a = u < 0 ? wl : wr;
    let h = min(u * u, 900) * .0022;
    if (t > 0) {
      h += 2.4 * smooth(0, 11, t) + a * (1 - exp(-t * t / 3400));
      const x = this.cx(d) + u;
      h += this.n(x * .045, d * .045) * 2.6 * smooth(3, 30, t) + this.n(x * .016 + 40, d * .016) * 11 * smooth(20, 90, t);
      if (t > 110) { const r = 1 - abs(this.n(x * .0052 + 9, d * .0052)) * 1.7; h += r * r * 105 * smooth(110, 520, t) * (a > 0 ? 1 : .35); }
    }
    return h;
  }
  walls(d) { if (this.mode === 'hike') { const s = smooth(120, 760, d); return [lerp(-46, 6 + 40 * this.n(d * .0045, 21.1), s), lerp(-46, 6 + 40 * this.n(d * .0045, 63.9), s)]; } if (this.env.bare) return [-8 + 62 * this.n(d * .0045, 21.1), -8 + 62 * this.n(d * .0045, 63.9)]; return [6 + 40 * this.n(d * .0045, 21.1), 6 + 40 * this.n(d * .0045, 63.9)]; }
  H(x, d) {
    const [wl, wr] = this.walls(d);
    return this.base(d) + this.side(x - this.cx(d), d, this.halfW(d), wl, wr) + this.n(x * .07, d * .07) * .42 + this.n(x * .17 + 5, d * .17) * .1;
  }
  liftNear(x, d) { const u = x - this.cx(d); if (this.lift && abs(u - this.lift * (this.halfW(d) + 17)) < 5) return true; const i = floor(d / CH); return (i % 9 === 4 || i % 13 === 6) && Math.hypot(u + (this.lift || 1) * (this.halfW(d) + 24), d - i * CH - 30) < 9; }
  chunkAt(d) { return this.chunks.get(floor(d / CH)); }

  /* analytic surface under the sled */
  ground(x, d, y, o) {
    let h = this.H(x, d);
    o.hx = this.H(x + .5, d) - this.H(x - .5, d); o.hd = this.H(x, d + .5) - this.H(x, d - .5);
    o.kind = 'snow'; o.block = null; o.feat = null;
    const c = this.chunkAt(d);
    if (c) for (const f of c.solids) {
      if (f.k === 'ramp') {
        const t = (d - f.d) / f.len, dx = x - f.x - f.s * (d - f.d);
        if (t < 0 || t > 1 || abs(dx) > f.w / 2) continue;
        const p = profile(f.kind, t) * f.h;
        if (y > h + p - 1.1) { h += p; o.hd += (profile(f.kind, min(1, t + .01)) - profile(f.kind, max(0, t - .01))) * f.h / (.02 * f.len); o.kind = f.kind; o.feat = f; }
        else { o.block = f; o.bdx = dx; }
      } else if (f.k === 'pile') {
        const dx = x - f.x, dd = d - f.d, q = (dx * dx + dd * dd) / (f.r * f.r);
        if (q < 1) { const m = 1 - q; h += f.h * m * m; const g = -4 * f.h * m / (f.r * f.r); o.hx += g * dx; o.hd += g * dd; o.kind = 'pile'; o.feat = f; }
      } else if (f.k === 'ice') {
        const dx = (x - f.x) / f.rx, dd = (d - f.d) / f.rd;
        if (dx * dx + dd * dd < .9 && o.kind === 'snow') o.kind = 'ice';
      } else if (f.k === 'boost') {
        if (abs(x - f.x - f.s * (d - f.d)) < 2.4 && abs(d - f.d) < 5) o.kind = 'boost';
      }
    }
    if (c && c.tunnel) {
      const f = c.tunnel;
      if (d > f.d0 && d < f.d1) {
        const cx = this.cx(d), dx = x - cx;
        if (abs(dx) < f.Ro) {
          const hc = this.H(cx, d), roof = hc + f.Ho * sqrt(max(0, 1 - (dx / f.Ro) ** 2));
          if (y > roof - 1.3 && roof > h) {
            h = roof; o.hx = -f.Ho * dx / (f.Ro * f.Ro) / max(.25, sqrt(max(.01, 1 - (dx / f.Ro) ** 2))); o.kind = 'roof'; o.hd = this.H(cx, d + .5) - this.H(cx, d - .5);
          }
        }
      }
    }
    o.h = h; return o;
  }
  tunnelAt(d, pad = 0) { const c = this.chunkAt(d), f = c && c.tunnel; return f && d > f.d0 - pad && d < f.d1 + pad ? f : null; }

  /* ---------- layout planning ---------- */
  plan(i) {
    while (this.plans.length <= i) {
      const k = this.plans.length, d = k * CH, r = rng(this.seed * 31 + k * 7919);
      let t;
      if (k < 2) t = 'open';
      else if (this.mode === 'hike' && k < this.climbK) t = ['trees', 'rocks', 'piles', 'open'][floor(r() * 4)];
      else if (d >= this.len - CH) t = 'finish';
      else if (this.mode === 'endless' && k === 2) t = 'ramp';
      else {
        const prev = this.plans[k - 1];
        const roll = () => { const T = this.table; let s = r() * T.reduce((a, b) => a + b[1], 0); for (const [n, w] of T) if ((s -= w) <= 0) return n; return 'open'; };
        if (prev === 'ramp') t = LANDING[floor(r() * LANDING.length)];
        else { t = roll(); if (t === prev) t = roll(); if (t === 'tunnel' && prev === 'tunnel') t = 'ice'; }
      }
      this.plans.push(t);
    }
    return this.plans[i];
  }
  isCP(i) { const d = i * CH; return i > 0 && i >= this.climbK && d < this.len && d % CP_EVERY[this.mode] === 0; }

  /* ---------- instanced props ---------- */
  buildInstancers() {
    const M = this.mats, D = this.density;
    const def = {
      ...Object.fromEntries([0, 1, 2].flatMap(i => [['orn' + i, [M.geo['orn' + i], M.dress, 700]], ['farl' + i, [M.geo['farl' + i], M.dress, 900]]])),
      tree0: [M.geo.tree0, M.tree, 700], tree1: [M.geo.tree1, M.tree, 700], tree2: [M.geo.tree2, M.tree, 500],
      far0: [M.geo.far0, M.treeFar, 900], far1: [M.geo.far1, M.treeFar, 900], far2: [M.geo.far2, M.treeFar, 900], mound: [M.geo.mound, M.snow, 700], pylon: [M.geo.pylon, M.vcol, 24], chair: [M.geo.chair, M.vcol, 80],
      rock: [M.geo.rock, M.rock, 400], snowman: [M.geo.snowman, M.vcol, 40], log: [M.geo.log, M.vcol, 60], block: [M.geo.block, M.iceBlock, 300], serac: [M.geo.serac, M.serac, 90],
      pole: [M.geo.pole, M.vcol, 260], lantern: [M.geo.lantern, M.lantern, 160], ring: [M.geo.ring, M.glow, 60], coin: [M.geo.coin, M.coin, 400], ball: [M.geo.ball, M.snowPlain, 40],
    };
    this.inst = {};
    for (const k in def) {
      const [g, m, cap] = def[k], im = new THREE.InstancedMesh(g, m, cap);
      im.count = 0; im.frustumCulled = false; im.castShadow = !['lantern', 'ring', 'far0', 'far1', 'far2'].includes(k) && !/^(orn|farl)/.test(k); im.receiveShadow = !['lantern', 'ring', 'coin'].includes(k);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.cap = cap; this.inst[k] = im; this.group.add(im);
    }
  }
  flushInstances() {
    const cs = [...this.chunks.values()].sort((a, b) => a.i - b.i);
    for (const k in this.inst) {
      if (k === 'coin' || k === 'ball' || k === 'snowman' || k === 'chair') continue;
      const im = this.inst[k], dr = /^(orn|farl)/.test(k), tr = k.startsWith('tree') || k.startsWith('orn'), fr = k.startsWith('far'), src0 = fr || dr ? 'tree' + k.at(-1) : k; if (dr) { im.visible = this.mats.xmas !== false; if (!im.visible) { im.count = 0; continue; } } let n = 0;
      for (const c of cs) { if (((tr || k === 'mound') && abs(c.i - this.cur) > 2) || (fr && abs(c.i - this.cur) <= 2)) continue; const a = c.mats[src0]; if (!a) continue; const room = (im.userData.cap - n) * 16; if (room <= 0) break; const src = a.length > room ? a.slice(0, room) : a; im.instanceMatrix.array.set(src, n * 16); n += src.length / 16; }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
  }
  tick(time, viewD) {
    // animated instances: coins, rolling snowballs, snowmen
    let nc = 0, nb = 0, ns = 0; const co = this.inst.coin, ba = this.inst.ball, sm = this.inst.snowman, m = _m;
    for (const c of this.chunks.values()) {
      if ((c.i + 1) * CH < viewD - 15 || c.i * CH > viewD + 420) continue;
      for (const k of c.coins) if (!k.got && nc < co.userData.cap) {
        const a = time * 3.2 + k.d * .25, s = 1; m.makeRotationY(a); m.setPosition(k.x, k.y + sin(time * 2.4 + k.d * .3) * .1, -k.d); co.setMatrixAt(nc++, m);
      }
      for (const b of c.balls) if (nb < ba.userData.cap) {
        b.x = b.cx + b.amp * sin(time * b.w + b.ph); b.y = this.H(b.x, b.d) + b.r * .9; b.col.x = b.x;
        m.makeRotationZ(-(b.x - b.cx) / b.r); m.scale(_v.set(b.r, b.r, b.r)); m.setPosition(b.x, b.y, -b.d); ba.setMatrixAt(nb++, m);
      }
      for (const s of c.snowmen) if (!s.dead && ns < sm.userData.cap) { m.makeRotationY(s.ry); m.setPosition(s.x, s.y, -s.d); sm.setMatrixAt(ns++, m); }
    }
    let nh = 0; const ch = this.inst.chair; if (this.lift) for (const c of this.chunks.values()) { if (c.i < 1 || c.i > this.cur + 7) continue; for (let k = 0; k < 4; k++) for (const s of [-1, 1]) if (nh < ch.userData.cap) { const f = (k / 4 + s * time * 2.6 / CH + 100) % 1, p = c.cable(f, s); m.makeRotationZ(sin(time * .9 + k + c.i) * .03); if (s > 0) m.premultiply(_r180); m.setPosition(p[0], p[1], p[2]); ch.setMatrixAt(nh++, m); } } ch.count = nh; ch.instanceMatrix.needsUpdate = true;
    co.count = nc; ba.count = nb; sm.count = ns; co.instanceMatrix.needsUpdate = ba.instanceMatrix.needsUpdate = sm.instanceMatrix.needsUpdate = true;
  }
  update(d, budget = 1, climb = false) {
    const a = climb ? 0 : max(0, floor((d - 45) / CH)), b = climb ? max(floor(d / CH) + 4, this.viewChunks - floor(d / CH)) : floor(d / CH) + this.viewChunks; let ch = this.cur !== floor(d / CH); this.cur = floor(d / CH);
    for (const [i, c] of this.chunks) if (i < a || i > b) { this.freeChunk(c); this.chunks.delete(i); ch = true; }
    for (let i = a; i <= b && budget > 0; i++) if (!this.chunks.has(i)) { this.chunks.set(i, this.buildChunk(i)); budget--; ch = true; }
    if (ch) this.flushInstances();
  }
  freeChunk(c, full) {
    this.group.remove(c.mesh); if (full) c.mesh.geometry.dispose(); else this.pool.push(c.mesh.geometry);
    for (const m of c.extra) { this.group.remove(m); m.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
  }

  /* ---------- terrain mesh ---------- */
  terrainMesh(i) {
    const us = this.us, nx = us.length, nz = CH / 2 + 1, d0 = i * CH, y0 = this.base(d0);
    let g = this.pool.pop();
    if (!g) {
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nx * nz * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nx * nz * 3), 3));
      g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(nx * nz * 2), 2));
      const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
      for (let r = 0; r < nz - 1; r++) for (let c = 0; c < nx - 1; c++) { const a = r * nx + c; idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + nx; idx[q++] = a + 1; idx[q++] = a + nx + 1; idx[q++] = a + nx; }
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aP.array;
    const hh = new Float64Array(nx * (nz + 2)), C = [], W = [];
    for (let r = -1; r <= nz; r++) {
      const d = d0 + r * 2, c = this.cx(d), w = this.halfW(d), b = this.base(d), [wl, wr] = this.walls(d); C[r + 1] = c; W[r + 1] = w;
      for (let k = 0; k < nx; k++) { const u = us[k], x = c + u; hh[(r + 1) * nx + k] = b + this.side(u, d, w, wl, wr) + this.n(x * .07, d * .07) * .42 + this.n(x * .17 + 5, d * .17) * .1; }
    }
    for (let r = 0; r < nz; r++) {
      const d = d0 + r * 2, slopeC = (C[r + 2] - C[r]) / 4;
      for (let k = 0; k < nx; k++) {
        const o = (r + 1) * nx + k, v = r * nx + k, ka = max(0, k - 1), kb = min(nx - 1, k + 1);
        const hx = (hh[(r + 1) * nx + kb] - hh[(r + 1) * nx + ka]) / (us[kb] - us[ka]);
        const hd = (hh[o + nx] - hh[o - nx]) / 4 - hx * slopeC, l = 1 / hypot(hx, 1, hd);
        P[v * 3] = C[r + 1] + us[k]; P[v * 3 + 1] = hh[o] - y0; P[v * 3 + 2] = -(d - d0);
        N[v * 3] = -hx * l; N[v * 3 + 1] = l; N[v * 3 + 2] = hd * l;
        A[v * 2] = us[k]; A[v * 2 + 1] = abs(us[k]) - W[r + 1];
      }
    }
    for (const k in g.attributes) g.attributes[k].needsUpdate = true;
    const m = new THREE.Mesh(g, this.mats.snow); m.position.set(0, y0, -d0); m.receiveShadow = true; m.frustumCulled = false; m.castShadow = false;
    return m;
  }

  /* ---------- one 60 m slice ---------- */
  buildChunk(i) {
    const c = { i, solids: [], cols: [], coins: [], balls: [], snowmen: [], extra: [], mats: {}, tunnel: null, gate: null };
    c.mesh = this.terrainMesh(i); this.group.add(c.mesh);
    const r = rng(this.seed * 131 + i * 104729), d0 = i * CH, type = this.plan(i), prev = i ? this.plan(i - 1) : 'open';
    const diff = this.diffK !== null ? this.diffK * (.6 + .4 * d0 / this.len) : this.mode === 'hike' ? .1 + .35 * d0 / this.len : this.mode === 'cup' ? .25 + .3 * d0 / this.len : this.mode === 'obstacle' ? .2 + .5 * d0 / this.len : this.mode === 'park' ? 0 : clamp(d0 / 6000, 0, 1);
    const arrs = {};
    const put = (k, x, y, d, ry, sx, sy, sz, rx = 0, rz = 0) => { _e.set(rx, ry, rz); _q.setFromEuler(_e); _m.compose(_v.set(x, y, -d), _q, _s.set(sx, sy ?? sx, sz ?? sx)); (arrs[k] ||= []).push(..._m.elements); };
    const at = (d, u) => this.cx(d) + u;
    const coin = (x, y, d) => c.coins.push({ x, y, d, got: false });
    const lineCoins = (a, n, gap = 3.2) => { for (let k = 0; k < n; k++) { const d = a + k * gap, x = at(d, this.lane(d)); coin(x, this.H(x, d) + 1, d); } };
    const tree = (x, d, s, on) => { if (this.env.bare) { if (on) rock(x, d, .8 + r() * .8); return; }
      const v = 'tree' + floor(r() * 3), y = this.H(x, d); if (d < d0 + CH) put('mound', x, y - .12 * s, d, r() * 6, s * (1 + r() * .5), s * (.7 + r() * .5), s * (1 + r() * .5)); put(v, x, y - .25, d, r() * 6.3, s * (.9 + r() * .25), s, s * (.9 + r() * .25), (r() - .5) * .07, (r() - .5) * .07);
      if (on) c.cols.push({ t: 'tree', x, d, r: .26 * s + .1, h: 6 * s, y });
    };
    const rock = (x, d, s) => { const y = this.H(x, d); put('rock', x, y + s * .12, d, r() * 6.3, s, s * (.7 + r() * .4), s * (.8 + r() * .4), r() * .4, r() * .4); c.cols.push({ t: 'rock', x, d, r: s * .72, h: s * .75, y }); };
    // random point on the piste that leaves the safe lane open
    const spot = (a, b, clear) => { for (let q = 0; q < 14; q++) { const d = d0 + lerp(a, b, r()), w = this.halfW(d) - 1, u = (r() * 2 - 1) * w; if (abs(u - this.lane(d)) > clear) return [at(d, u), d]; } return null; };
    const ramp = (kind, u, a, len, w, h) => {
      const d = d0 + a, f = { k: 'ramp', kind, d, x: at(d, u), s: this.cs(d + len / 2), len, w, h }; c.solids.push(f); this.rampMesh(c, f); return f;
    };
    const pile = (x, d, R, h) => { const f = { k: 'pile', x, d, r: R, h, hit: false }; c.solids.push(f); this.patchMesh(c, f); };
    const arcCoins = (f, n = 6, v = 31) => {
      const de = f.d + f.len, x0 = f.x + f.s * f.len, sl = (this.H(x0, de) - this.H(x0, de - 2)) / 2 + 2 * f.h / f.len, y0 = this.H(x0, de) + f.h;
      const vd = v / sqrt(1 + sl * sl + f.s * f.s), vy = vd * sl + 2;
      for (let k = 1; k <= n; k++) { const t = k * .2, d = de + vd * t; const y = y0 + vy * t - 10.5 * t * t + 1; const x = x0 + f.s * vd * t; coin(x, max(y, this.H(x, d) + 1), d); }
    };

    if (this.isCP(i) || (type === 'finish' && d0 === this.len - CH + 0)) this.gateMesh(c, type === 'finish' ? this.len - 20 : d0 + 4, type === 'finish');
    if (i === 0 && this.mode !== 'hike') this.gateMesh(c, 14, false, true);

    switch (type) {
      case 'ramp': {
        const big = this.mode === 'park', a = 14 + r() * 6, L = this.lane(d0 + a);
        if (big) {
          const k = floor(r() * 3), sg = r() < .5 ? 1 : -1;
          if (k === 0) { arcCoins(ramp('kick', L * .4, a, 24, 11, 7), 7, 34); }
          else if (k === 1) { arcCoins(ramp('kick', L * .3 - 9, a, 15, 6, 3.4), 5); arcCoins(ramp('kick', L * .3 + 6, a, 21, 8, 5.8), 6, 33); }
          else { ramp('table', L * .3 + 8 * sg, a, 26, 7, 2.6); arcCoins(ramp('kick', L * .3 - 6 * sg, a, 18, 7, 4.6), 6, 32); }
        } else {
          const h = 2.9 + r() * 2.1 + diff, f = ramp('kick', L, a, 12 + h * 1.6, 7.5, h); arcCoins(f, 6);
          if (r() < .35) ramp('table', L + (L > 0 ? -12 : 12), a + 2, 22, 5.5, 1.9);
        }
        break;
      }
      case 'box': { const L = this.lane(d0 + 20) * .5; for (const s of [-1, 1]) { const f = ramp('box', L + s * 5.5, 12 + (s + 1) * 5, 30, 3, 1.1); for (let k = 0; k < 6; k++) { const d = f.d + 6 + k * 4, x = f.x + f.s * (d - f.d); coin(x, this.H(x, d) + 2.1, d); } } break; }
      case 'trees': { const n = 3 + floor(diff * 6); for (let k = 0; k < n; k++) { const s = spot(4, 56, 5.8 - diff); if (s) tree(s[0], s[1], .8 + r() * .5, true); } lineCoins(d0 + 12, 9); break; }
      case 'rocks': { const n = 3 + floor(diff * 6); for (let k = 0; k < n; k++) { const s = spot(4, 56, 5.8 - diff); if (s) rock(s[0], s[1], .9 + r() * 1.1); } lineCoins(d0 + 10, 7, 4); break; }
      case 'tunnel': this.tunnelMesh(c, put, d0 + 7, d0 + 53); for (let k = 0; k < 10; k++) { const d = d0 + 12 + k * 4, x = at(d, 4 * sin(k * .8)); coin(x, this.H(x, d) + 1, d); } break;
      case 'ice': {
        for (let k = 0; k < 2; k++) { const d = d0 + 17 + k * 26, u = this.lane(d) * .6 + (r() - .5) * 8, f = { k: 'ice', d, x: at(d, u), rx: 7 + r() * 5, rd: 9 + r() * 3 }; c.solids.push(f); this.patchMesh(c, f); }
        if (diff > .15) for (let k = 0; k < 2 + diff * 4; k++) { const s = spot(8, 56, 5); if (s) rock(s[0], s[1], .8 + r() * .6); } lineCoins(d0 + 14, 8, 4); break;
      }
      case 'piles': for (let k = 0; k < 6; k++) { const d = d0 + 7 + r() * 46, w = this.halfW(d) - 3; pile(at(d, (r() * 2 - 1) * w), d, 2.6 + r() * 1.8, .8 + r() * .8); } lineCoins(d0 + 12, 6, 4); break;
      case 'boost': { for (let k = 0; k < 2; k++) { const d = d0 + 14 + k * 28, f = { k: 'boost', d, x: at(d, this.lane(d)), s: this.cs(d) }; c.solids.push(f); this.patchMesh(c, f); } lineCoins(d0 + 21, 5, 3); break; }
      case 'logs': {
        const n = this.mode === 'obstacle' ? 2 : 1;
        for (let k = 0; k < n; k++) { const d = d0 + 18 + k * 27, L = this.lane(d); for (let q = -1; q <= 1; q++) { const x = at(d, L + q * 7.2), y = this.H(x, d), sl = this.H(x + 3, d) - this.H(x - 3, d); put('log', x, y + .32, d, 0, 1, 1, 1, 0, Math.atan2(sl, 6)); c.cols.push({ t: 'log', box: true, x, d, hw: 3.4, hd: .42, h: .72, y }); } const x = at(d, L); for (let q = -2; q <= 2; q++) coin(x, this.H(x, d + q * 2.6) + 2.3 - abs(q) * .45, d + q * 2.6); }
        break;
      }
      case 'walls': for (let k = 0; k < 2; k++) {
        const d = d0 + 16 + k * 28, w = this.halfW(d), gapU = this.lane(d) + (k ? -1 : 1) * 1.6, gap = 6.8 - diff;
        for (let u = -w; u <= w; u += 2.05) if (abs(u - gapU) > gap) { const x = at(d, u), y = this.H(x, d), hh = 1.9 + r() * .7; put('block', x, y - .2, d, (r() - .5) * .12, 1, hh, 1); c.cols.push({ t: 'wall', box: true, x, d, hw: 1, hd: .6, h: hh - .2, y }); }
        const x = at(d, gapU); for (let q = -1; q <= 1; q++) coin(x, this.H(x, d + q * 3) + 1, d + q * 3);
      } break;
      case 'balls': for (let k = 0; k < 2; k++) {
        const d = d0 + 14 + k * 28, b = { d, cx: at(d, 0), amp: this.halfW(d) - 2, w: (.45 + diff * .35) * (r() < .5 ? 1 : -1), ph: r() * 6.3, r: 1.6 + r() * .5 };
        b.col = { t: 'ball', x: b.cx, d, r: b.r, h: b.r * 1.8, y: this.H(b.cx, d) }; c.balls.push(b); c.cols.push(b.col);
      } lineCoins(d0 + 20, 8, 3.2); break;
      case 'open': if (i > 0) { lineCoins(d0 + 14, 9); if (prev !== 'ramp' && r() < .6 * (1 + diff)) for (let k = 0; k < 2 + diff * 3; k++) { const s = spot(10, 54, 5); if (s) tree(s[0], s[1], .9 + r() * .4, true); } } break;
    }
    if (i > 1 && ['open', 'piles', 'trees', 'boost'].includes(type) && (prev !== 'ramp' || this.men > 1)) for (let k = 0; k < this.men; k++) if (r() < .5 || this.men > 1) { const s = spot(6, 54, this.men > 1 ? 1.5 : 3); if (s) c.snowmen.push({ x: s[0], d: s[1], y: this.H(s[0], s[1]), ry: r() * 6.3, dead: false }); }

    // off-piste forest, thinning with distance, denser in groves
    const nt = floor(58 * this.env.trees * this.density);
    for (let k = 0; k < nt; k++) {
      const d = d0 + r() * CH, w = this.halfW(d), t = 2.5 + 150 * r() ** 1.9, sg = r() < .5 ? -1 : 1, x = at(d, sg * (w + t));
      if (this.n(x * .02 + 70, d * .02) < -.22 - (t < 12 ? .1 : 0)) continue;
      if (this.liftNear(x, d)) continue; tree(x, d, .95 + r() * .85 + smooth(10, 70, t) * .55, t < 75);
    }
    for (let k = 0; k < (this.env.bare ? 13 : 5); k++) { const d = d0 + r() * CH, x = at(d, (r() < .5 ? -1 : 1) * (this.halfW(d) + 4 + r() * 70)); rock(x, d, 1 + r() * (this.env.bare ? 3.6 : 2.4)); }
    if (this.env.bare) {
      // leaning towers of blue ice, and prayer flags along the route
      for (let k = 0; k < 3; k++) { const d = d0 + r() * CH, sg = r() < .5 ? -1 : 1, x = at(d, sg * (this.halfW(d) + 9 + r() * 40)), h = 3 + r() * 5, y = this.H(x, d); put('serac', x, y - .8, d, r() * 6, 1.4 + r() * 1.3, h, 1.4 + r() * 1.3, (r() - .5) * .22, (r() - .5) * .22); c.cols.push({ t: 'rock', x, d, r: 1.5, h, y }); }
      const line = (A, B, sag, sz) => { const m = new THREE.Mesh(flagLine([0, 0, 0], [B[0] - A[0], B[1] - A[1], B[2] - A[2]], sag, sz * 1.85, sz, i), flagMat()); m.position.set(...A); m.castShadow = true; this.group.add(m); c.extra.push(m); }, tip = (d, u, h) => { const x = at(d, u); return [x, this.H(x, d) + h, -d]; };
      if (i % 2 === 0) { const s = i % 4 ? 1 : -1, w = d => s * (this.halfW(d) + 1.6), a = d0 + 6, b = d0 + 34; for (const d of [a, b]) { const p = tip(d, w(d), 0); put('pole', p[0], p[1] - .2, d, 0, 1.3, 1.35, 1.3); } line(tip(a, w(a), 2.8), tip(b, w(b), 2.8), .9, .5); }
      if (i % 5 === 3 && type !== 'tunnel') { const d = d0 + 57, w = this.halfW(d) + 2.5; for (const s of [-1, 1]) { const p = tip(d, s * w, 0); put('pole', p[0], p[1] - .3, d, 0, 2.4, 4.6, 2.4); c.cols.push({ t: 'post', x: p[0], d, r: .25, h: 10, y: p[1] }); } line(tip(d, -w, 10.2), tip(d, w, 10.2), 2.2, .85); }
    }
    if (this.lift && i > 0) {
      const lx = d => at(d, this.lift * (this.halfW(d) + 17)), top = d => { const x = lx(d); return [x, this.H(x, d) + 11.4, -d]; }, A = top(d0), B = top(d0 + CH); put('pylon', A[0], A[1] - 11.4, d0, -Math.atan(this.cs(d0)), 1); c.cols.push({ t: 'post', x: A[0], d: d0, r: .5, h: 11, y: A[1] - 11.4 });
      c.cable = (f, s) => [lerp(A[0], B[0], f) + s * 2.5, lerp(A[1], B[1], f) - 1.9 * 4 * f * (1 - f), lerp(A[2], B[2], f)]; const q = []; for (const s of [-1, 1]) q.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, k) => { const p = c.cable(k / 10, s); return new THREE.Vector3(p[0] - A[0], p[1] - A[1], p[2] - A[2]); })), 20, .035, 4)); for (const g of q) { const m = new THREE.Mesh(g, this.mats.cable); m.position.set(A[0], A[1], A[2]); this.group.add(m); c.extra.push(m); }
    }
    if (!this.env.bare && (i % 9 === 4 && !this.env.storm || i % 13 === 6)) { const d = d0 + 30, sg = -(this.lift || 1), x = at(d, sg * (this.halfW(d) + 24)), h = this.mats.hut.clone(); h.position.set(x, this.H(x, d) + .4, -d); h.rotation.y = sg > 0 ? 1.2 : -1.2; h.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; }); this.group.add(h); c.extra.push(h); c.cols.push({ t: 'hut', x, d, r: 4.4, h: 6, y: this.H(x, d) }); }
    // piste edge markers
    for (let k = 0; k < 2; k++) for (const s of [-1, 1]) {
      const d = d0 + 8 + k * 30, x = at(d, s * (this.halfW(d) + .6)), y = this.H(x, d); put('pole', x, y - .2, d, 0, 1);
      if (this.env.lanterns) put('lantern', x, y + 2.05, d, 0, 1);
    }
    for (const k in arrs) c.mats[k] = new Float32Array(arrs[k]);
    return c;
  }

  addMesh(c, geo, mat, ox, oy, od, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(ox, oy, -od); m.castShadow = cast; m.receiveShadow = true; this.group.add(m); c.extra.push(m); return m; }

  rampMesh(c, f) {
    const oy = this.H(f.x, f.d), b = new Grid(f.x, oy, f.d), n = 18, nx = 6;
    const X = (u, t) => f.x + f.s * t * f.len + (u - .5) * f.w, Y = (u, t, top) => { const d = f.d + t * f.len, x = X(u, t), h = this.H(x, d); return top ? h + profile(f.kind, t) * f.h + .04 : h - .6; };
    const D = t => f.d + t * f.len;
    const tt = v => f.kind === 'box' ? (v < .3 ? v / .3 * .14 : .14 + (v - .3) / .7 * .86) : v;
    b.grid(nx, n, (u, v) => [X(u, tt(v)), Y(u, tt(v), true), D(tt(v))], u => [(u - .5) * f.w, -3]);
    b.grid(1, n, (u, v) => [X(0, tt(v)), Y(0, tt(v), u > .5), D(tt(v))]);
    b.grid(1, n, (u, v) => [X(1, tt(v)), Y(1, tt(v), u < .5), D(tt(v))]);
    b.grid(nx, 1, (u, v) => [X(u, 1), Y(u, 1, v < .5), D(1)]);
    this.addMesh(c, b.build(), f.kind === 'box' ? this.mats.box : this.mats.snowRamp, f.x, oy, f.d);
    // painted course lines + lip flags
    const p = new Grid(f.x, oy, f.d), line = (t0, t1) => p.grid(8, 2, (u, v) => { const t = lerp(t0, t1, v); return [X(u, t), Y(u, t, true) + .035, D(t)]; });
    if (f.kind === 'kick') { line(1 - .5 / f.len, 1); line(1 - 1.6 / f.len, 1 - 1.2 / f.len); line(.45, .45 + .35 / f.len); }
    else if (f.kind === 'table') { line(.38, .4); line(.62, .64); }
    for (const s of [0, 1]) p.grid(1, n, (u, v) => { const t = tt(v); return [X(s ? 1 - u * .16 / f.w : u * .16 / f.w, t), Y(s, t, true) + .035, D(t)]; });
    this.addMesh(c, p.build(), f.kind === 'box' ? this.mats.railPaint : this.mats.paint, f.x, oy, f.d, false);
    if (f.kind === 'kick') for (const s of [-1, 1]) {
      const x = f.x + f.s * f.len + s * (f.w / 2 - .15), y = this.H(x, f.d + f.len) + f.h; const m = this.addMesh(c, this.mats.geo.flag, this.mats.flag, x, y - .1, f.d + f.len - .3); m.scale.x = s;
    }
  }
  patchMesh(c, f) {
    const oy = this.H(f.x, f.d), b = new Grid(f.x, oy, f.d);
    if (f.k === 'boost') {
      b.grid(6, 10, (u, v) => { const d = f.d - 5 + v * 10, x = f.x + f.s * (d - f.d) + (u - .5) * 4.8; return [x, this.H(x, d) + .09, d]; }, (u, v) => [u, v]);
      this.addMesh(c, b.build(), this.mats.boost, f.x, oy, f.d, false); return;
    }
    const ice = f.k === 'ice', rx = ice ? f.rx : f.r, rd = ice ? f.rd : f.r;
    b.grid(28, 9, (u, v) => { const a = u * PI * 2, w = ice ? v * (1 + .1 * sin(a * 3 + f.d) + .06 * sin(a * 7 + f.x)) : v, x = f.x + cos(a) * rx * w, d = f.d + sin(a) * rd * w; const q = v * v, m = 1 - q; return [x, this.H(x, d) + (ice ? .07 - .05 * v : f.h * m * m - .02 * v), d]; }, (u, v) => ice ? [u, v] : [40, 20]);
    this.addMesh(c, b.build(), ice ? this.mats.ice : this.mats.snowDS, f.x, oy, f.d, !ice);
  }
  tunnelMesh(c, put, d0, d1) {
    const f = c.tunnel = { d0, d1, R: 8.4, Hi: 7.2, Ro: 10.2, Ho: 9 }, oy = this.H(this.cx(d0), d0), ox = this.cx(d0), nd = 20, nu = 26;
    const pt = (R, H, a, d, amp) => { const k = 1 + amp * this.n(a * 2.2 + d0, d * .3); if (abs(a) > PI / 2) { return [this.cx(d) + Math.sign(a) * R, this.H(this.cx(d) + Math.sign(a) * R, d) - 2.5, d]; } return [this.cx(d) + sin(a) * R * k, this.H(this.cx(d), d) + cos(a) * H * k, d]; };
    const ang = u => { const q = u * nu; return q < .5 ? -2 : q > nu - .5 ? 2 : lerp(-PI / 2, PI / 2, (q - 1) / (nu - 2)); };
    const o = new Grid(ox, oy, d0); o.grid(nu, nd, (u, v) => pt(f.Ro, f.Ho, ang(u), lerp(d0, d1, v), .05), () => [40, 20]);
    this.addMesh(c, o.build(), this.mats.snowDS, ox, oy, d0);
    const n = new Grid(ox, oy, d0); n.grid(nu, nd, (u, v) => pt(f.R, f.Hi, ang(u), lerp(d0, d1, v), .1));
    this.addMesh(c, n.build(), this.mats.iceCave, ox, oy, d0, false);
    const e = new Grid(ox, oy, d0);
    for (const s of [0, 1]) { const d = s ? d1 : d0; e.grid(nu, 2, (u, v) => { const A = pt(f.R, f.Hi, ang(u), d, .1), B = pt(f.Ro, f.Ho, ang(u), d, .05), bul = sin(v * PI) * .9 * (s ? 1 : -1); return [lerp(A[0], B[0], v), lerp(A[1], B[1], v), d + bul]; }, () => [40, 20]); }
    this.addMesh(c, e.build(), this.mats.snowDS, ox, oy, d0);
    for (let k = 0; k < 5; k++) { const d = lerp(d0 + 1.5, d1 - 1.5, k / 4); put('ring', this.cx(d), this.H(this.cx(d), d), d, 0, f.R - .55, f.Hi - .55, 1); }
  }
  gateMesh(c, d, finish, start) {
    const w = this.halfW(d) * .72, x = this.cx(d), y = this.H(x, d), M = this.mats, g = new THREE.Group();
    const yl = this.H(x - w, d) - y, yr = this.H(x + w, d) - y, top = 7.2;
    const mat = finish ? M.gateFinish : M.gate;
    for (const [s, yy] of [[-1, yl], [1, yr]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, top - yy + 1, 14), mat); m.position.set(s * w, (top + yy - 1) / 2, 0); m.castShadow = true; g.add(m); c.cols.push({ t: 'post', x: x + s * w, d, r: .6, h: 9, y: y + yy }); }
    const bn = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 1.1, 2, .5), mat); bn.position.y = top; bn.castShadow = true; g.add(bn);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.75), finish ? M.lblFinish : start ? M.lblStart : M.lblCP); lab.position.set(0, top, .27); g.add(lab);
    g.position.set(x, y, -d); g.rotation.y = -Math.atan(this.cs(d)); this.group.add(g); c.extra.push(g);
    if (!start) c.gate = { d, finish, done: false };
    if (finish) for (let k = -9; k < 9; k++) for (let q = 0; q < 1; q++) { }
  }
}
const _r180 = new THREE.Matrix4().makeRotationY(Math.PI), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/* small helper: builds patches in world space, stored relative to an origin */
export class Grid {
  constructor(ox, oy, od) { this.o = [ox, oy, od]; this.p = []; this.a = []; this.i = []; }
  grid(nu, nv, fn, ap = () => [0, 5]) {
    const b = this.p.length / 3, [ox, oy, od] = this.o;
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = fn(u / nu, v / nv), a = ap(u / nu, v / nv); this.p.push(q[0] - ox, q[1] - oy, -(q[2] - od)); this.a.push(a[0], a[1]); }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b + v * (nu + 1) + u; this.i.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.a, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.a, 2));
    g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}

/* ---------- prop geometry ---------- */
const C = (h) => new THREE.Color(h);
export function tint(g, color) { const c = C(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const merge = list => { const L = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (q.attributes.uv) q.deleteAttribute('uv'); return q; }); return mergeGeometries(L); };

export function propGeos() {
  const ball = (r, x, y, z, c, d = 14) => tint(new THREE.SphereGeometry(r, d, d * .7 | 0).translate(x, y, z), c);
  const cyl = (a, b, h, x, y, z, c, rx = 0, rz = 0, s = 10) => tint(new THREE.CylinderGeometry(a, b, h, s).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
  const rock = mergeVertices(new THREE.IcosahedronGeometry(1, 6).deleteAttribute('uv').deleteAttribute('normal')), p = rock.attributes.position, nn = makeNoise(5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .8 + .42 * nn(x * 1.3 + y, z * 1.3 - y * .7) - .2 * abs(nn(x * 2.7 + 3 + y * 1.9, z * 2.7 + y * 1.1)) + .1 * nn(x * 6 + 3, z * 6 + y * 6); p.setXYZ(i, x * k * 1.15, y * k * .85, z * k); }
  rock.computeVertexNormals(); { const c = new Float32Array(p.count * 3), a = C('#6b727d'), b = C('#f4f8fd'), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { t.copy(a).multiplyScalar(.75 + .5 * nn(p.getX(i) * 5, p.getZ(i) * 5 + p.getY(i) * 3) + .1).lerp(b, smooth(.45, .72, rock.attributes.normal.getY(i) + nn(p.getX(i) * 3, p.getZ(i) * 3) * .3)); c.set([t.r, t.g, t.b], i * 3); } rock.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const logBody = cyl(.36, .36, 6.8, 0, 0, 0, '#5a3f2c', 0, PI / 2, 12), logSnow = tint(new THREE.CylinderGeometry(.3, .3, 6.6, 10, 1).rotateZ(PI / 2).scale(1, .55, .95).translate(0, .27, 0), '#f5faff');
  const caps = [-1, 1].map(s => cyl(.33, .33, .04, s * 3.41, 0, 0, '#c89b68', 0, PI / 2, 12));
  const coin = new THREE.CylinderGeometry(.52, .52, .12, 26).rotateX(PI / 2), rim = new THREE.TorusGeometry(.52, .07, 8, 26), star = new THREE.CylinderGeometry(.26, .26, .17, 6).rotateX(PI / 2);
  const flag = merge([cyl(.035, .035, 2, 0, 1, 0, '#20262e'), tint(new THREE.BoxGeometry(.7, .95, .03).translate(.38, 1.5, 0), '#ff6a1f')]);
  const block = new THREE.BoxGeometry(2, 1, 1.15, 3, 2, 2).translate(0, .5, 0);
  const ring = new THREE.TorusGeometry(1, .011, 5, 40, PI);
  const g = {
    rock,
    snowman: merge([ball(.75, 0, .6, 0, '#f6faff'), ball(.54, 0, 1.55, 0, '#f6faff'), ball(.38, 0, 2.25, 0, '#f6faff'), cyl(.0, .07, .5, 0, 2.25, .55, '#ff7a1f', PI / 2), ball(.05, -.13, 2.36, .34, '#14181d', 6), ball(.05, .13, 2.36, .34, '#14181d', 6), cyl(.3, .3, .42, 0, 2.72, 0, '#1d2530'), cyl(.48, .48, .05, 0, 2.52, 0, '#1d2530'), cyl(.42, .42, .16, 0, 1.96, 0, '#c22f3a'), cyl(.03, .03, 1, .85, 1.75, 0, '#4a3527', 0, -.9), cyl(.03, .03, 1, -.85, 1.75, 0, '#4a3527', 0, .9)]),
    log: merge([logBody, logSnow, ...caps]), block, flag,
    pole: merge([cyl(.045, .045, 2.3, 0, 1.15, 0, '#1c232c'), cyl(.05, .05, .5, 0, 1.75, 0, '#ff6a1f'), ball(.075, 0, 2.32, 0, '#f6faff', 8)]),
    lantern: new THREE.SphereGeometry(.17, 10, 8), ring, coin: merge([coin, rim, star]), ball: mergeVertices(new THREE.IcosahedronGeometry(1, 7).deleteAttribute('uv').deleteAttribute('normal')),
  };
  const bp = g.ball.attributes.position; for (let i = 0; i < bp.count; i++) { const k = 1 + .09 * nn(bp.getX(i) * 2.5 + bp.getY(i) * 2, bp.getZ(i) * 2.5) + .03 * nn(bp.getX(i) * 7 + bp.getY(i) * 5, bp.getZ(i) * 7); bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k); } g.ball.computeVertexNormals();
  { // serac: a cracked, tapering tower of glacier ice with a snow cap
    const q = mergeVertices(new THREE.BoxGeometry(2, 1, 2, 9, 14, 9).deleteAttribute('uv').deleteAttribute('normal')), n = q.attributes.position, c = new Float32Array(n.count * 3), hi = C('#f4f8fd'), a = C('#8fc4de'), b = C('#3f86ad'), t = new THREE.Color();
    for (let i = 0; i < n.count; i++) { let x = n.getX(i), y = n.getY(i) + .5, z = n.getZ(i); const l = hypot(x, z) || 1, rr = min(l, 1.12) / l, tp = 1 - .5 * y ** 1.3, w = .72 + .5 * nn(x * 1.1 + 3, z * 1.1 + y * 2.2) + .22 * abs(nn(x * 2.6, y * 7 + z * 2.6)); x *= rr * tp * w * 1.25; z *= rr * tp * w * 1.25; if (y > .9) y += .22 * nn(x * 2.3, z * 2.3) - .1 * hypot(x, z); n.setXYZ(i, x, y, z); }
    q.computeVertexNormals(); for (let i = 0; i < n.count; i++) { const y = n.getY(i); t.copy(b).lerp(a, clamp(.35 + y * .5 + .5 * nn(n.getX(i) * 2 + 9, y * 9), 0, 1)).lerp(hi, max(smooth(.35, .7, q.attributes.normal.getY(i)), .35 * smooth(.2, 0, y))); c.set([t.r, t.g, t.b], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); const f = q.toNonIndexed(); f.computeVertexNormals(); g.serac = f; }
  { const q = new THREE.SphereGeometry(1, 22, 9, 0, PI * 2, 0, PI * .5), n = q.attributes.position; q.scale(1, .42, 1); for (let i = 0; i < n.count; i++) { const k = 1 + .22 * nn(n.getX(i) * 2, n.getZ(i) * 2); n.setXYZ(i, n.getX(i) * k, n.getY(i) * k, n.getZ(i) * k); } q.computeVertexNormals(); q.setAttribute('aP', new THREE.Float32BufferAttribute(Array.from({ length: n.count * 2 }, (_, i) => i % 2 ? 12 : 40), 2)); g.mound = q; }
  for (const k in g) g[k].userData.shared = true;
  return g;
}
export { makeNoise };
