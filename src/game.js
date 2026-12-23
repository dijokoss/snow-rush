import * as THREE from 'three';
import { World, CH, clamp, lerp, smooth, MODE_LEN } from './world.js';
import { ENVS, makeMaterials, Sky, Flakes, Spray, Trail, Post } from './look.js';
import { SLEDS, CHARS, COLORS, PARTS, paintMat, waveFlag, makeSled, makeRider, animateRider } from './rider.js';
import { SLOTS, ITEMS as WEAR, dress, animateWear, thumb, snap, batch, TRAIL } from './wear.js';
import { Rivals, FIELD } from './rivals.js';
import { LEVELS, GOALS, goalText, goalMet, goalLost, goalLive } from './levels.js';
import { Hike, baseOf, TOP } from './hike.js';
import { DOORS, ORDER, doorOf, season } from './xmas.js';
import { Sound } from './audio.js';
const { sin, cos, abs, min, max, floor, sqrt, PI, exp, hypot, round, atan2 } = Math;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const START = 66, G = 21, UP = V(0, 1, 0);
const TOUCH = matchMedia('(pointer: coarse)').matches;

/* ---------- save ---------- */
const save = Object.assign({ coins: 0, best: {}, sleds: ['classic'], chars: ['scout'], sled: 'classic', char: 'scout', color: 0, env: 'bluebird', mode: 'endless', quality: 'auto', music: .5, sfx: .8, shake: true, fx: true, fps: false, ghost: {}, own: [], wear: {}, level: 'even', land: 'auto', xmas: true, cal: { year: 0, open: [] }, skill: 28, stars: [], lv: 0, cups: [0, 0, 0] }, (() => { try { return JSON.parse(localStorage.getItem('snowrush1')) || {}; } catch { return {}; } })());
if (!(save.v >= 2)) { save.v = 2; save.ghost = {}; for (const k in save.best) if (k.startsWith('trial')) delete save.best[k]; }
if (!(save.v >= 3)) { save.v = 3; save.level = 'even'; }
const ITEMS = [...WEAR, ...PARTS], itemById = (sl, id) => ITEMS.find(i => i.slot === sl && i.id === id);
if (!(save.v >= 4)) { save.color = [0, 1, 2, 4, 6, 8, 10, 15][save.color] ?? 0; save.v = 4; }
if (save.color >= COLORS.length) save.color = 0;
const persist = () => { try { localStorage.setItem('snowrush1', JSON.stringify(save)); } catch { } };

const MODES = {
  hike: { name: 'Summit Hike', sign: 'peak', note: 'Climb the mountain on foot, plant your flag, then ride it all the way down.', unit: 'time' },
  level: { name: 'Level', hidden: true, unit: 'level' },
  cup: { name: 'Winter Cup', sign: 'double', note: 'Three races against five rivals who ride as fast as you do.', unit: 'cup' },
  endless: { name: 'Endless Mountain', sign: 'circle', note: 'Two lives, no finish line. It gets thicker the further you go.', unit: 'pts' },
  trial: { name: 'Time Trial', sign: 'square', note: 'Same course every time. Race your own ghost to the line.', unit: 'time' },
  obstacle: { name: 'Obstacle Course', sign: 'diamond', note: 'Logs, ice walls and rolling snowballs. Every crash adds 3 seconds.', unit: 'time' },
  park: { name: 'Freestyle Park', sign: 'oval', note: 'Ninety seconds of kickers and rails. Mix up your tricks to score big.', unit: 'pts' },
};
const POINTS = [10, 8, 6, 5, 4, 3], PRIZE = [250, 150, 90, 50, 35, 25], ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const MEDALS = { hike: [155, 180, 215], trial: [66, 78, 98], obstacle: [62, 80, 105], endless: [20000, 9000, 3500], park: [25000, 12000, 4500] };
const fmtT = t => { const m = floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };
const fmtN = n => round(n).toLocaleString('en-US');

/* ---------- renderer ---------- */
const canvas = $('#gl');
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#nogl').hidden = false; throw e; }
renderer.toneMapping = THREE.AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .12, 6000); scene.fog = new THREE.Fog('#fff', 130, 1100);
const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#fff', 1), lamp = new THREE.SpotLight('#ffe2b8', 0, 95, .8, 1, 1.15);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target, hemi, lamp, lamp.target);
let hike, rivals, mats, sky, flakes, spray, trail, post, envTex, pmrem, world, snd = new Sound(), env;

/* ---------- quality ---------- */
const Q = { low: { pr: .8, shadow: 1024, view: 13, dens: .5, fl: .4, msaa: 0, fx: 0 }, medium: { pr: 1, shadow: 1536, view: 16, dens: .8, fl: .7, msaa: 2, fx: 1 }, high: { pr: 1.6, shadow: 2048, view: 19, dens: 1, fl: 1, msaa: 4, fx: 2 } };
let q = Q.high, scaleDyn = 1;
const qName = () => save.quality === 'auto' ? (TOUCH ? 'medium' : 'high') : save.quality;
function resize() {
  const w = innerWidth, h = innerHeight, pr = min(devicePixelRatio || 1, q.pr) * scaleDyn * (q.pr < 1 ? .85 : 1); renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const W = floor(w * pr), H = floor(h * pr); post.size(W, H, q.msaa); spray.u.res.value = H * .9; camera.aspect = w / h; camera.updateProjectionMatrix();
}
function applyQuality() { q = Q[qName()]; post.level = q.fx; scaleDyn = 1; sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } if (env) flakes.apply(env, q.fl); resize(); }

function applyEnv(id) {
  env = ENVS.find(e => e.id === id) || ENVS[0]; sky.apply(env);
  sun.color.set(env.sunC); sun.intensity = env.sunI; hemi.color.set(env.hemi[0]); hemi.groundColor.set(env.hemi[1]); hemi.intensity = env.hemi[2]; scene.fog.color.set(env.fog); scene.fog.near = env.storm ? 30 : 130; scene.fog.far = env.storm ? 420 : q.view * CH - 40; renderer.toneMappingExposure = env.exposure;
  mats.snow.color.set(env.snow); mats.snowDS.color.set(env.snow); mats.snow.userData.u.uSpark.value = mats.snowDS.userData.u.uSpark.value = env.storm ? .15 : env.night ? .5 : 1;
  for (const m of [mats.snow, mats.snowDS]) { m.userData.u.uGr.value = env.bare ? .12 : 1; m.userData.u.uRock.value.set(env.rockC || '#59606b'); }
  flakes.apply(env, q.fl); spray.u.col.value.set(env.night ? '#a8c0ea' : env.id === 'ember' ? '#ffeadd' : '#ffffff').multiplyScalar(env.night ? .8 : 1.7);
  lamp.visible = !!env.night || !!env.storm; S.lampI = env.night ? 170 : 60; trail.u.dark.value.set(env.night ? '#1d3563' : env.id === 'ember' ? '#8d7fae' : '#7398c6'); trail.u.lite.value.set(env.night ? '#6f8dc4' : '#ffffff');
  sky.group.position.set(0, 0, 0); const s = new THREE.Scene(); s.add(sky.group); if (envTex) envTex.dispose(); envTex = pmrem.fromScene(s, 0, 1, 6000); scene.add(sky.group);
  for (const k of ['ice', 'iceBlock', 'coin', 'box', 'railPaint', 'iceCave']) { mats[k].envMap = envTex.texture; mats[k].envMapIntensity = k === 'iceCave' ? .35 : 1; mats[k].needsUpdate = true; }
}

/* ---------- player ---------- */
const P = { x: 0, d: START, y: 0, v: V(), yaw: 0, st: 0, up: V(0, 1, 0), ground: true, air: 0, flip: 0, spin: 0, flipDir: 0, spinDir: 0, barrel: 0, rollDir: 0, whip: 0, whipDir: 0, tGrab: 0, tSup: 0, rig: new THREE.Group(), pivot: new THREE.Group(), boost: 0, inv: 0, kind: 'snow', squash: 0, roll: 0 };
P.rig.add(P.pivot); scene.add(P.rig); let sledM, rider, ghostM; const spec = () => SLEDS.find(s => s.id === (S.preview.sled || save.sled));
const S = { state: 'menu', tab: 'ride', mode: save.mode, time: 0, clock: 0, coins: 0, score: 0, tricks: 0, hits: 0, lives: 2, combo: 0, comboT: 0, topSpeed: 0, cp: null, cam: 0, preview: {}, pv: {}, slot: 'hat', cup: null, rec: [], count: 0, streak: 0, streakT: 0, bestAir: 0 };
const g0 = {}, g1 = {};
const trailGlow = () => { S.lampsOn = !!sledM.userData.lamps; };
function buildRig() {
  if (sledM) P.pivot.remove(sledM, rider.root); const sid = S.preview.sled || save.sled, cid = S.preview.char || save.char;
  const pt = { ...save.wear, ...S.pv }; sledM = makeSled(sid, COLORS[save.color], envTex.texture, pt); trailGlow(); const wear = { ...save.wear, ...S.pv }, pose = rider?.pose; rider = makeRider(cid, envTex.texture, wear.outfit); if (pose) rider.pose = pose; animateRider(rider, { steer: 0, tuck: 0, air: 0, brake: 0, crash: 0, speed: 0, time: S.clock }, .001); dress(rider, wear); batch(rider.root); batch(sledM); S.trail = TRAIL[wear.trail]?.[0] || null; rider.root.position.set(0, sledM.userData.seat, .3); P.pivot.add(sledM, rider.root); rider.root.rotation.set(0, 0, 0);
  sledM.position.y = -.7; rider.root.position.y -= .7; P.pivot.position.y = .7;
}
const surf = (x, d, y, o) => world.ground(x, d, y, o);

function newWorld(mode) {
  if (world) world.dispose(); const fixed = 1000 + ENVS.indexOf(env) * 77;
  world = new World(scene, mats, { level: mode === 'level' ? LEVELS[S.lv] : null, mode, env, seed: mode === 'trial' ? fixed : mode === 'cup' && S.cup ? S.cup.seeds[S.cup.i] : mode === 'level' ? LEVELS[S.lv].seed : (Math.random() * 1e9) | 0, viewChunks: env.storm ? min(q.view, 9) : q.view, density: q.dens });
  world.update(START, 99); trail.reset();
}
function place(d, sp = 0, x) {
  P.d = d; P.x = x ?? world.cx(d) + (world.tunnelAt(d, 8) ? 0 : world.lane(d)); P.yaw = Math.atan(world.cs(d)); surf(P.x, d, 1e9 * 0 + world.H(P.x, d) + 20, g0); surf(P.x, d, world.H(P.x, d) + (world.tunnelAt(d) ? 0 : 3), g0); P.y = g0.h; P.v.set(sin(P.yaw) * sp, 0, -cos(P.yaw) * sp); P.up.set(-g0.hx, 1, g0.hd).normalize();
  P.ground = true; P.air = P.flip = P.spin = P.flipDir = P.spinDir = P.barrel = P.rollDir = P.whip = P.whipDir = P.tGrab = P.tSup = P.boost = P.st = P.roll = 0; P.pivot.rotation.set(0, 0, 0); rider.root.rotation.set(0, 0, 0); rider.root.position.set(0, sledM.userData.seat - .7, .3); P.rig.visible = true; C.init = false; trail.last = null;
}

/* ---------- input ---------- */
const K = {}, MAP = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'j', KeyQ: 'q', KeyE: 'e', KeyF: 'f', KeyG: 'g', KeyV: 'v', ShiftLeft: 'run', ShiftRight: 'run' };
function press(k) {
  if (K[k]) return; K[k] = true; if (S.state === 'hike' && k === 'j') P.jbuf = .14; if (S.state !== 'play') return;
  if (k === 'j') P.jbuf = .14;
  else if (!P.ground && P.air > .06) { if (k === 'w') P.flipDir = -1; if (k === 's') P.flipDir = 1; if (k === 'a') P.spinDir = 1; if (k === 'd') P.spinDir = -1; if (k === 'q') P.rollDir = 1; if (k === 'e') P.rollDir = -1; if (k === 'v') P.whipDir = 1; }
}
function release(k) { K[k] = false; if (k === 'w' || k === 's') P.flipDir = 0; if (k === 'a' || k === 'd') P.spinDir = 0; if (k === 'q' || k === 'e') P.rollDir = 0; if (k === 'v') P.whipDir = 0; }
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') { if (e.code !== 'Escape') return; }
  const k = MAP[e.code]; if (k && S.state !== 'menu' && S.state !== 'over') { e.preventDefault(); press(k); return; }
  if (e.repeat) return;
  if (e.code === 'KeyC' && ['play', 'crash', 'count', 'hike', 'summit'].includes(S.state)) toggleCam();
  else if (e.code === 'KeyR' && ['play', 'crash'].includes(S.state)) toCheckpoint();
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (['play', 'crash', 'count', 'hike', 'summit'].includes(S.state)) pause(); else if (S.state === 'pause') resume(); }
  else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { if (S.state === 'menu' && (S.tab === 'ride' || S.tab === 'levels')) go(); else if (S.state === 'over') startRun(); }
});
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) release(k); });
const clearKeys = () => { for (const k in K) release(k); };
addEventListener('blur', () => { clearKeys(); if (['play', 'hike'].includes(S.state)) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && ['play', 'hike'].includes(S.state)) pause(); });
const toggleCam = () => { S.cam ^= 1; C.init = false; toast(S.cam ? 'First person' : 'Chase camera'); };

/* ---------- physics ---------- */
const n = V(), f = V(), r = V(), t1 = V(), t2 = V();
function step(dt) {
  const sp0 = P.v.length(), s = spec(), tgt = (K.d ? 1 : 0) - (K.a ? 1 : 0); P.st = damp(P.st, P.ground || (!P.spinDir) ? tgt : 0, 9, dt); P.boost = max(0, P.boost - dt); P.inv = max(0, P.inv - dt); P.jbuf = max(0, (P.jbuf || 0) - dt);
  const top = s.top;
  if (P.ground) {
    surf(P.x, P.d, P.y, g0); P.kind = g0.kind; n.set(-g0.hx, 1, g0.hd).normalize();
    const ice = P.kind === 'ice', sm = min(1, sp0 / 6);
    P.yaw += P.st * (2.3 - 1.05 * min(1, sp0 / 42)) * (.3 + .7 * sm) * s.turn * (ice ? .75 : 1) * (K.s ? 1.35 : 1) * dt;
    const tang = Math.atan(world.cs(P.d)); if (abs(P.st) < .15) P.yaw += (tang - P.yaw) * .55 * dt; const rel = P.yaw - tang; if (abs(rel) > 1.25) P.yaw -= (rel - Math.sign(rel) * 1.25) * 6 * dt;
    f.set(sin(P.yaw), 0, -cos(P.yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n);
    P.v.addScaledVector(n, -P.v.dot(n)); P.v.x += G * n.y * n.x * dt; P.v.y += (G * n.y * n.y - G) * dt; P.v.z += G * n.y * n.z * dt;
    let vf = P.v.dot(f), vl = P.v.dot(r); const tuck = K.w && !K.s;
    let acc = 0; if (tuck) acc += 3.2 + 7 * max(0, 1 - sp0 / 14); if (P.boost > 0) acc += 11; acc -= max(0, sp0 - 40 * top) * 1.7; if (P.kind === 'boost') { if (P.boost < .5) { snd.boost(); popup('Boost', 0); } P.boost = 1.5; }
    const kd = (tuck ? .0089 : .011) / (top * top) * (P.boost > 0 ? .8 : 1) * (ice ? .82 : 1); acc -= kd * vf * abs(vf) + .3 * Math.sign(vf); if (P.kind === 'pile') acc -= .02 * vf * vf + 2; 
    if (K.s) acc -= min(17, abs(vf) * 6) * Math.sign(vf) * (ice ? .35 : 1);
    vf += acc * dt; const grip = (ice ? .55 : K.s ? 2.4 : 4.4) * s.grip, l0 = abs(vl); vl *= exp(-grip * dt); vf += (l0 - abs(vl)) * (ice ? .3 : .62) * Math.sign(vf || 1); P.slip = vl;
    P.v.copy(f).multiplyScalar(vf).addScaledVector(r, vl); P.air = 0; P.coy = .1;
    if (P.kind === 'box') { P.grind = (P.grind || 0) + dt; S.rail += dt; if (P.grind > .15) addTrick(130 * dt, null); } else if (P.grind) { if (P.grind > .35) popup('Rail slide', P.grind * 130 | 0); P.grind = 0; }
    if (g0.feat && g0.kind === 'pile' && !g0.feat.hit && sp0 > 9) { g0.feat.hit = true; snd.smash(); shake(.18); spray.burst(P.x, P.y + .4, -P.d, 46, 7, .4, P.v.x * .6, P.v.z * .6); }
  } else {
    P.v.y -= G * (K.j && P.v.y > 0 ? .86 : 1) * dt; P.air += dt; P.coy = max(0, (P.coy || 0) - dt); if (!P.spinDir) { P.v.x += P.st * 7 * dt; } const dr = exp(-.012 * dt); P.v.x *= dr; P.v.z *= dr; const hv = hypot(P.v.x, P.v.z), mx = 47 * top; if (hv > mx) { const k = 1 - (1 - mx / hv) * min(1, dt * 3); P.v.x *= k; P.v.z *= k; }
    if (P.boost > 0) P.v.z -= 5 * dt;
    const near = !S.manual && P.v.y < 0 && P.y - (g1.h ?? P.y) < -P.v.y * .34, rot = 7.3 * s.pop ** .3 * (near ? 1.45 : 1), set = (k, dir) => { if (dir && !near) P[k] += dir * rot * dt; else if (S.manual && abs(P[k] - round(P[k] / (2 * PI)) * 2 * PI) > .35) { /* manual: it stays where you leave it */ } else { const g = round(P[k] / (2 * PI)) * 2 * PI, e = g - P[k]; P[k] += clamp(e, -rot * dt, rot * dt); } }; set('flip', P.flipDir); set('spin', P.spinDir); set('barrel', P.rollDir); set('whip', P.whipDir); if (K.g) P.tSup += dt; else if (K.f) P.tGrab += dt;
    if (abs(P.st) > .1 && !P.spinDir) P.yaw += P.st * .5 * dt;
  }
  if (P.jbuf > 0 && P.coy > 0) { P.jbuf = 0; P.coy = 0; if (P.ground) P.v.addScaledVector(P.up, 3 * s.pop); P.v.y = max(P.v.y, P.ground ? P.v.y : 0) + 5.4 * s.pop; launch(); snd.jump(); spray.burst(P.x, P.y + .1, -P.d, 16, 3, .22, P.v.x * .5, P.v.z * .5); }

  // integrate
  const wasG = P.ground, k0 = P.kind, inT = world.tunnelAt(P.d);
  P.x += P.v.x * dt; P.y += P.v.y * dt; P.d += -P.v.z * dt; tunnelWalls(inT); surf(P.x, P.d, P.y, g1);
  if (g1.block && !P.inv) { const b = g1.block, sd = Math.sign(g1.bdx) || 1; if (abs(g1.bdx) > b.w / 2 - .8 || true) { P.x += sd * 2.4 * dt * 10; if (P.v.x * sd < 2) P.v.x = sd * 3; P.v.z *= .985; } }
  const h = g1.h;
  if (wasG && P.ground) {
    const gap = P.y - h, onRamp = k0 === 'kick' || k0 === 'table' || k0 === 'box' || k0 === 'roof';
    let off = gap > .35;
    if (!off && !onRamp && g1.kind !== 'kick') { const q = .09, vx = P.v.x * q, vd = -P.v.z * q, a = (world.H(P.x + vx, P.d + vd) - 2 * world.H(P.x, P.d) + world.H(P.x - vx, P.d - vd)) / (q * q); if (a < -G * 1.15 && sp0 > 15) off = true; }
    if (off) { if (k0 === 'kick') { P.v.y += 3.3 + sp0 * .035; snd.jump(); spray.burst(P.x, P.y, -P.d, 22, 4, .25, P.v.x * .6, P.v.z * .6); } launch(); }
    else { P.y = h; n.set(-g1.hx, 1, g1.hd).normalize(); }
  } else if (P.y <= h && (P.v.y < 0 || P.air > .05)) land(h);
  if (P.y < h) P.y = h;
  // off-piste limits
  const u = P.x - world.cx(P.d), lim = world.halfW(P.d) + 48; if (abs(u) > lim) { P.v.x -= Math.sign(u) * min(26, (abs(u) - lim) * 1.3) * dt; if (abs(u) > lim + 55) { popup('Back to the piste', 0); respawn(P.d); } }
  collide();
}
function launch() { P.ground = false; P.air = 0; P.flipDir = P.spinDir = P.rollDir = P.whipDir = P.tGrab = P.tSup = 0; P.y0 = P.y; }
function land(h) {
  n.set(-g1.hx, 1, g1.hd).normalize(); const vn = P.v.dot(n), hit = -vn; P.y = h; P.ground = true; P.kind = g1.kind; P.v.addScaledVector(n, -vn);
  const TW = 2 * PI, gf = round(P.flip / TW), gs = round(P.spin / TW), ef = abs(P.flip - gf * TW), es = abs(P.spin - gs * TW), air = P.air, gr = round(P.barrel / TW), er = abs(P.barrel - gr * TW), gw = abs(round(P.whip / TW)), ew = abs(P.whip - round(P.whip / TW) * TW), gt = P.tGrab, st = P.tSup;
  if (ef > 1.4 || es > 1.75 || er > 1.4) { crash('Missed the landing'); return; }
  P.flip = P.flip - gf * TW; P.spin = P.spin - gs * TW; P.barrel -= gr * TW; P.whip -= round(P.whip / TW) * TW; P.flipDir = P.spinDir = P.rollDir = P.whipDir = P.tGrab = P.tSup = 0; P.squash = min(1, hit / 16);
  if (air > .3) { snd.land(min(1, hit / 18)); shake(min(.5, hit / 40)); spray.burst(P.x, P.y + .15, -P.d, 14 + min(50, hit * 3) | 0, 3 + hit * .25, .34, P.v.x * .55, P.v.z * .55); }
  const sk = ef > .6 || es > .75 || er > .6 || ew > 1 || (K.g && st > .25);
  if (air > .7) {
    const F = abs(gf), Sn = abs(gs), R = abs(gr), X = n => ['', 'Double ', 'Triple ', 'Quad '][min(3, n - 1)], nm = []; let pts = air * 110; S.bestAir = max(S.bestAir, air);
    // rotations: mixed axes earn their own names
    if (F && Sn && R) nm.push('Avalanche ' + Sn * 360); else if (F && Sn) nm.push(X(F) + 'Cork ' + Sn * 360); else if (F && R) nm.push(X(F) + 'Rodeo'); else if (R && Sn) nm.push('Corkscrew ' + Sn * 360);
    else if (F) nm.push(X(F) + (gf > 0 ? 'Backflip' : 'Frontflip')); else if (R) nm.push(X(R) + 'Barrel roll'); else if (Sn) nm.push('Spin ' + Sn * 360);
    if (gw) nm.push(X(gw) + 'Sled whip'); if (st > .25) nm.push('Superman'); if (gt > .25) nm.push('Nose grab');
    pts += 550 * F ** 1.4 + 500 * R ** 1.4 + 320 * Sn ** 1.35 + 480 * gw ** 1.4 + (st > .25 ? 250 + 420 * st : 0) + (gt > .25 ? 150 + 300 * gt : 0);
    const kinds = !!F + !!Sn + !!R + !!gw + (st > .25) + (gt > .25); pts *= 1 + .3 * max(0, kinds - 1);
    let label = nm.join(' + ');
    if (kinds) { const fresh = !S.seen[label]; S.seen[label] = 1; if (fresh) pts *= 1.25; S.landed++; S.combo++; S.maxCombo = max(S.maxCombo, S.combo); S.comboT = 8; if (!sk) P.boost = max(P.boost, .7); snd.trick(min(2, kinds)); S.cheer = 1; const m = S.combo; pts *= (sk ? .5 : 1) * min(m, 8); if (!S.bestTrick || pts > S.bestTrick[1]) S.bestTrick = [label, pts]; addTrick(pts, label + (sk ? ' (sketchy)' : '') + (m > 1 ? `  x${min(m, 8)}` : '')); if (fresh) popup('New trick', 0); }
    else addTrick(pts, air > 1.9 ? 'Huge air' : 'Clean air');
  }
  P.air = 0; if (sk) P.v.multiplyScalar(.82);
}
function addTrick(p, name) { S.tricks += p; if (name) popup(name, p); }
function tunnelWalls(was) {
  const T = world.tunnelAt(P.d); if (!T) return; const cx = world.cx(P.d), dx = P.x - cx, hc = world.H(cx, P.d), roof = hc + T.Ho * sqrt(max(0, 1 - (dx / T.Ro) ** 2)); if (P.y > roof - 1.3) return;
  const lim = T.R - 1.15, sd = Math.sign(dx);
  if (abs(dx) <= lim + (was ? 9 : 1.9)) {
    if (abs(dx) > lim) { const c = sd * world.cs(P.d) * -P.v.z, vn = P.v.x * sd - c; P.x = cx + sd * lim; if (vn > 0) { P.v.x -= sd * vn * 1.35; if (vn > 3) { snd.smash(); shake(.2); P.v.multiplyScalar(.93); } } }
    const ceil = hc + T.Hi * sqrt(max(.05, 1 - (dx / T.R) ** 2)) - 1.7; if (P.y > ceil) { P.y = ceil; P.v.y = min(P.v.y, 0); }
  } else if (abs(dx) < T.Ro + .6) { if (!was && P.d - T.d0 < 1.6 && !P.inv && abs(dx) < T.Ro - .2) { crash('Clipped the tunnel mouth'); return; } P.x = cx + sd * (T.Ro + .6); if (P.v.x * sd < 0) P.v.x *= -.3; }
}
function collide() {
  if (S.state !== 'play') return; const i = floor(P.d / CH);
  for (const c of [world.chunks.get(floor((P.d - 4) / CH)), world.chunks.get(floor((P.d + 4) / CH))]) {
    if (!c) continue;
    for (const o of c.cols) {
      const dd = P.d - o.d; if (dd > 5 || dd < -5) continue; let nx, nd, pen; const R = .45;
      if (o.box) { const qx = clamp(P.x, o.x - o.hw, o.x + o.hw), qd = clamp(P.d, o.d - o.hd, o.d + o.hd), ax = P.x - qx, ad = P.d - qd, l = hypot(ax, ad); if (l > R) continue; if (l < 1e-4) { nx = 0; nd = -1; } else { nx = ax / l; nd = ad / l; } pen = R - l; }
      else { const ax = P.x - o.x, l = hypot(ax, dd); if (l > o.r + R) { if (o.t !== 'post' && !o.near && l < o.r + 2.1 && dd > 0 && P.v.length() > 20 && P.y < o.y + o.h) { o.near = true; S.tricks += 40; popup('Close call', 40); } continue; } nx = ax / (l || 1); nd = dd / (l || 1); pen = o.r + R - l; }
      if (P.y > o.y + o.h || P.inv > 0) continue;
      const vd = -P.v.z, vn = P.v.x * nx + vd * nd, sp = hypot(P.v.x, vd); if (o.t === 'ball' || (vn < -11 && -vn / sp > .58)) { crash({ tree: 'Hugged a pine', rock: 'Found a rock', log: 'Jump the logs', wall: 'Hit the ice wall', ball: 'Flattened by a snowball', post: 'Hit the gate' }[o.t]); return; }
      P.x += nx * pen; P.d += nd * pen; if (vn < 0) { P.v.x -= 1.4 * vn * nx; P.v.z += 1.4 * vn * nd; if (vn < -2) { P.v.multiplyScalar(.8); shake(.25); snd.smash(); spray.burst(P.x, P.y + .6, -P.d, 18, 4, .3, P.v.x * .4, P.v.z * .4); } }
    }
    for (const m of c.snowmen) if (!m.dead && hypot(P.x - m.x, P.d - m.d) < 1.35 && P.y < m.y + 2.6) { m.dead = true; S.smash++; S.tricks += 75; popup('Snowman smash', 75); snd.smash(); shake(.22); P.v.multiplyScalar(.94); spray.burst(m.x, m.y + 1.2, -m.d, 70, 7, .5, P.v.x * .6, P.v.z * .6); }
  }
}
function pickups() {
  for (const c of [world.chunks.get(floor((P.d - 3) / CH)), world.chunks.get(floor((P.d + 3) / CH)), world.chunks.get(floor(P.d / CH) - 1)]) if (c) for (const k of c.coins) if (!k.got && abs(k.d - P.d) < 2.1 && abs(k.x - P.x) < 2 && abs(k.y - P.y - .7) < 2.3) {
    k.got = true; S.coins++; S.streak = S.streakT > 0 ? S.streak + 1 : 0; S.streakT = 1.2; snd.coin(S.streak); for (let i = 0; i < 9; i++) spray.emit(k.x, k.y, -k.d, P.v.x * .7 + rnd(-3, 3), rnd(0, 5) + P.v.y * .5, P.v.z * .7 + rnd(-3, 3), .45, .1, 1, 6, [1.6, .95, .2]); bump('#hCoins');
  }
  const c = world.chunkAt(P.d), g = c && c.gate; if (g && !g.done && P.d > g.d) {
    g.done = true; if (g.finish) return finish(true); snd.check(); S.cp = { d: g.d + 2 }; S.splits.push(S.time); let msg = 'Checkpoint'; if (S.mode === 'endless') { S.tricks += 200;  } const b = S.mode === 'trial' && save.best[key()]?.splits?.[S.splits.length - 1]; if (b) { const df = S.time - b; msg = `${df <= 0 ? '−' : '+'}${abs(df).toFixed(2)}`; banner(msg, df <= 0 ? 'good' : 'bad'); } else banner(msg); post.u.flash.value = .12;
  }
}
/* ---------- crash / respawn ---------- */
const T = { v: V(), w: V() };
function crash(why) {
  if (S.state !== 'play' || P.inv > 0) return; S.state = 'crash'; S.crashT = 0; S.hits++; S.combo = 0; snd.crash(); shake(.9); popup(why, 0, 'bad'); spray.burst(P.x, P.y + .8, -P.d, 110, 9, .55, P.v.x * .35, P.v.z * .35);
  const sp = P.v.length(); T.v.set(P.v.x * .55 + rnd(-2, 2), 5 + sp * .16, P.v.z * .55); T.w.set(-rnd(5, 9), rnd(-3, 3), rnd(-4, 4)); T.p = V(P.x, P.y + 1, -P.d); T.r = V(); P.v.multiplyScalar(-.12); P.v.y = 4; P.ground = false; P.flipDir = P.spinDir = 0; S.sw = rnd(-5, 5);
  if (S.mode === 'endless') { S.lives--; } if (S.mode === 'obstacle') { S.time += 3; }
}
function crashStep(dt) {
  S.crashT += dt; const gnd = (x, z) => world.H(x, -z); T.v.y -= G * dt; T.p.addScaledVector(T.v, dt); const h = gnd(T.p.x, T.p.z) + .4; if (T.p.y < h) { T.p.y = h; if (T.v.y < -3) spray.burst(T.p.x, h, T.p.z, 14, 4, .35, T.v.x * .4, T.v.z * .4); T.v.y = abs(T.v.y) * .35; T.v.x *= .8; T.v.z *= .8; T.w.multiplyScalar(.72); } T.r.addScaledVector(T.w, dt);
  P.v.y -= G * dt; P.x += P.v.x * dt; P.d -= P.v.z * dt; P.y += P.v.y * dt; const h2 = world.H(P.x, P.d); if (P.y < h2) { P.y = h2; P.v.set(P.v.x * .6, abs(P.v.y) * .3, P.v.z * .6); S.sw *= .6; } P.roll += S.sw * dt;
  if (S.crashT > 1.45) { if (S.mode === 'endless' && S.lives <= 0) return finish(false); respawn(P.d + 3); }
}
function respawn(d) { P.roll = 0; const T = world.tunnelAt(d, 4); place(T ? max(START, T.d0 - 5) : d, 13); P.inv = 3.2; S.state = 'play'; for (const k of 'wsad') if (K[k]) { } }
function toCheckpoint() { if (S.mode === 'obstacle' && S.state === 'play') S.time += 3; const d = S.cp ? S.cp.d : START; world.update(d, 99); place(d, 6); P.inv = 1.5; S.state = 'play'; S.combo = 0; banner('From checkpoint'); }

/* ---------- run flow ---------- */
const key = () => S.mode === 'trial' || S.mode === 'hike' || S.mode === 'obstacle' ? S.mode + ':' + env.id : S.mode;
const score = () => S.mode === 'park' ? S.tricks + S.coins * 10 : max(0, S.far - START) + S.coins * 10 + S.tricks;
function resetRun() { Object.assign(S, { time: 0, coins: 0, tricks: 0, hits: 0, lives: 2, seen: {}, landed: 0, smash: 0, rail: 0, maxCombo: 0, after: 0, placeNow: 1, bestTrick: null, combo: 0, comboT: 0, topSpeed: 0, cp: null, rec: [], recT: 0, splits: [], far: START, cheer: 0, bestAir: 0, streak: 0, streakT: 0 }); }
function startRun() {
  S.preview = {}; S.pv = {}; if (S.mode === 'cup') { if (!S.cup || S.cup.over) { const i = ENVS.findIndex(e => e.id === save.env); S.cup = { i: 0, pts: {}, envs: [0, 1, 2].map(k => ENVS[(i + k) % ENVS.length].id), seeds: [0, 1, 2].map(() => (Math.random() * 1e9) | 0) }; } if (env.id !== S.cup.envs[S.cup.i]) applyEnv(S.cup.envs[S.cup.i]); } else { S.cup = null; const e = S.mode === 'level' ? LEVELS[S.lv].env : save.env; if (env.id !== e) applyEnv(e); } snd.start(); S.manual = save.land === 'manual'; $('#x2').hidden = !S.manual; $('#hintLand').textContent = S.manual ? 'Manual landing: get the sled upright yourself before you touch down. Press the opposite key to turn back.' : 'Hold, mix them, and auto landing levels you out.'; if (S.mode !== 'level') save.mode = S.mode; persist(); const LV = S.mode === 'level' ? LEVELS[S.lv] : null; S.race = S.mode === 'cup' || !!LV?.rivals; buildRig(); newWorld(S.mode); resetRun(); place(START, 0, S.race ? world.cx(START) - 1.6 : undefined); P.done = null; rivals.clear(); if (S.race) rivals.start(world, LV ? 'even' : save.level, START, world.len - 20, save.skill, LV?.rivals, LV?.pace); if (S.cup) banner(`Race ${S.cup.i + 1} of 3`); if (LV) banner(LV.name); last_.goals = ''; hike.clear(); $('#hud').dataset.phase = ''; P.inv = 0; S.state = 'count'; S.count = 2.4; S.beep = 3; clearKeys(); if (TOUCH) K.w = true; show('hud'); $('#hud').dataset.mode = S.mode; $('#hBest').textContent = bestText(); $('#popups').innerHTML = ''; $('#hint').classList.add('on'); S.hintT = 14;
  if (ghostM) { scene.remove(ghostM); ghostM = null; } S.gh = S.mode === 'trial' && save.ghost[env.id]; if (S.gh) { ghostM = new THREE.Group(); const a = makeSled(save.best[key()]?.sled || 'classic', '#8fd0ff', null), b = makeRider('scout', null); b.root.position.set(0, .36, .3); animateRider(b, { steer: 0, tuck: 1, air: 0, brake: 0, crash: 0, speed: 20, time: 0 }, 9); ghostM.add(a, b.root); const gm = new THREE.MeshBasicMaterial({ color: '#7cc4ff', transparent: true, opacity: .26, depthWrite: false }); ghostM.traverse(o => { if (o.isMesh) { o.material = gm; o.castShadow = false; } }); scene.add(ghostM); }
  if (S.mode === 'hike') { const BASE = baseOf(env); place(BASE, 0, world.cx(BASE)); P.yaw = Math.PI; S.state = 'hike'; S.climb = 0; world.update(BASE, 99, true); hike.start(world, mats, P, sledM); C.init = false; $('#hud').dataset.phase = 'hike'; banner(env.bare ? 'Everest' : 'Climb to the summit'); $('#stam span').textContent = env.bare ? 'Oxygen' : 'Stamina'; $('#hintHike').textContent = env.bare ? 'Running burns oxygen. Orange bottles fill it up.' : 'Running burns stamina. Cocoa flasks fill it up.'; }
  hud(true);
}
const pay = n => n * (S.manual ? 2 : 1), x2 = () => S.manual ? ', doubled for manual landing' : '';
const learn = () => { const v = clamp((world.len - 20 - START) / S.time, 18, 46); save.skill = +(save.raced ? save.skill * .45 + v * .55 : v).toFixed(2); save.raced = true; };
const bestText = () => { if (S.mode === 'level') return ''; if (S.mode === 'cup') return save.cups[0] ? `${save.cups[0]} ${save.cups[0] > 1 ? 'wins' : 'win'}` : '–'; const b = save.best[key()]; return !b ? '–' : MODES[S.mode].unit === 'time' ? fmtT(b.v) : fmtN(b.v); };
function finish(won) {
  if (S.state === 'over') return; if (S.mode === 'level') return finishLevel(); if (S.mode === 'cup') return finishCup(); S.state = 'over'; clearKeys(); if (S.mode === 'trial') learn(); const M = S.mode, timed = MODES[M].unit === 'time', high = M === 'hike' && env.bare, val = timed ? S.time : score(), old = save.best[key()], rec = won && (!old || (timed ? val < old.v : val > old.v)) || (!timed && (!old || val > old.v));
  let earn = S.coins; const md = high ? MEDALS[M].map(x => x + 75) : MEDALS[M], md_i = !won && timed ? -1 : timed ? md.findIndex(x => val <= x) : md.findIndex(x => val >= x), bonus = md_i >= 0 ? [60, 35, 15][md_i] : 0; earn = pay(earn + bonus); save.coins += earn;
  if (rec) { save.best[key()] = { v: val, splits: S.splits.concat(S.time), sled: save.sled }; if (M === 'trial') save.ghost[env.id] = S.rec; } persist(); won ? snd.finish() : snd.tone(200, .6, 'triangle', .2, 0, 90);
  $('#rTitle').textContent = M === 'endless' ? 'Wiped out' : M === 'park' ? 'Session over' : 'Finish'; $('#rMode').textContent = `${MODES[M].name}, ${env.name}`; $('#rVal').textContent = timed ? fmtT(val) : fmtN(val); $('#rUnit').textContent = timed ? (S.hits && M === 'obstacle' ? `including ${S.hits * 3} s of penalties` : 'final time') : 'points';
  $('#rRec').hidden = !rec; $('#rMedal').className = 'medal m' + md_i; $('#rMedal').textContent = ['Gold', 'Silver', 'Bronze'][md_i] || 'No medal'; const nx = md_i === 0 ? '' : md[md_i < 0 ? 2 : md_i - 1]; $('#rNext').textContent = nx === '' ? 'Top tier. Nothing left to prove.' : `${['Gold', 'Silver', 'Bronze'][md_i < 0 ? 2 : md_i - 1]} at ${timed ? fmtT(nx) : fmtN(nx)}`;
  $('#rStats').innerHTML = [['Distance', fmtN(S.far - START) + ' m'], ['Top speed', round(S.topSpeed * 3.6) + ' km/h'], ['Trick points', fmtN(S.tricks)], ['Longest air', S.bestAir.toFixed(1) + ' s'], ['Tricks landed', S.landed], ['Different tricks', Object.keys(S.seen).length], ['Crashes', S.hits], ['Coins', '+' + earn + (bonus ? ` (${pay(bonus)} medal)` : '') + (S.manual ? ' x2' : '')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('#rBest').hidden = !S.bestTrick; if (S.bestTrick) $('#rBest').textContent = `Best trick: ${S.bestTrick[0]}, ${fmtN(S.bestTrick[1])}`;
  setTimeout(() => S.state === 'over' && show('over'), won ? 900 : 300);
}
const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1), opened = i => i === 0 || !!(save.stars[i - 1] & 1), STAR = on => `<svg viewBox="0 0 24 24" class="st ${on ? 'on' : ''}"><path d="m12 2 3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.4 3.7 1.6-7.1L1.800 9.400 9 8.600z"/></svg>`;
function finishLevel() {
  const L = LEVELS[S.lv]; S.placeNow = S.race ? rivals.place(P) : 1; S.state = 'over'; clearKeys(); P.done = S.time; if (L.kind !== 'park') learn();
  const got = L.goals.map(g => goalMet(S, g, true)), old = save.stars[S.lv] || 0; let now = old; got.forEach((g, i) => { if (g) now |= 1 << i; }); const fresh = bits(now) - bits(old), earn = pay(S.coins + fresh * 20), pass = got[0]; save.stars[S.lv] = now; save.coins += earn; if (pass && S.lv === save.lv && S.lv < LEVELS.length - 1) save.lv = S.lv + 1; persist(); pass ? snd.finish() : snd.tone(200, .6, 'triangle', .2, 0, 90);
  $('#lTitle').textContent = pass ? 'Level cleared' : 'Not this time'; $('#lSub').textContent = `Level ${S.lv + 1}, ${L.name}. ${fmtT(S.time)}`; $('#lStars').innerHTML = got.map(STAR).join(''); $('#lGoals').innerHTML = L.goals.map((g, i) => `<li class="${got[i] ? 'ok' : ''}">${STAR(got[i])}<span>${goalText(g)}</span></li>`).join('');
  $('#lEarn').textContent = `+${fmtN(earn)} coins` + (fresh ? `, ${pay(fresh * 20)} for new stars` : '') + x2(); const nx = pass && S.lv < LEVELS.length - 1; $('#lNext').hidden = !nx; if (nx) $('#lNext').textContent = `Level ${S.lv + 2}: ${LEVELS[S.lv + 1].name}`; $('#lAgain').className = nx ? 'alt' : 'big'; if (pass && S.lv === LEVELS.length - 1) $('#lSub').textContent += '. You finished every level!';
  banner(pass ? 'Cleared' : 'Finish', pass ? 'good' : ''); setTimeout(() => S.state === 'over' && show('lvl'), 1200);
}
function pickLevel(i) { if (!opened(i)) return; save.lv = i; persist(); const e = LEVELS[i].env; if (env.id !== e) { applyEnv(e); buildRig(); newWorld(save.mode); place(START); } refresh(); }
function finishCup() {
  S.state = 'over'; clearKeys(); P.done = S.time; learn(); const c = S.cup, all = [{ name: 'You', me: true, t: S.time }, ...rivals.list.map(r => ({ name: r.f.name, t: r.time ?? S.time + (rivals.fin - r.d) / max(16, r.base * .945) }))].sort((a, b) => a.t - b.t);
  all.forEach((a, i) => { a.got = POINTS[i]; c.pts[a.name] = (c.pts[a.name] || 0) + a.got; a.pts = c.pts[a.name]; a.pos = i; }); const me = all.find(a => a.me), last = c.i === 2; let earn = S.coins; const table = [...all].sort((a, b) => b.pts - a.pts || a.t - b.t), rank = table.indexOf(table.find(a => a.me)); if (last) { c.over = true; earn += PRIZE[rank]; if (rank < 3) save.cups[rank]++; } earn = pay(earn); save.coins += earn; persist(); me.pos < 3 ? snd.finish() : snd.check();
  $('#cTitle').textContent = last ? (rank === 0 ? 'Cup winner' : `${ORD[rank]} in the cup`) : `${ORD[me.pos]} place`; $('#cSub').textContent = `${last ? 'Final race' : `Race ${c.i + 1} of 3`}, ${env.name}. ${last ? `You finished this one ${ORD[me.pos]}.` : ''}`;
  $('#cTable').innerHTML = '<tr><th></th><th>Racer</th><th>Time</th><th>Race</th><th>Total</th></tr>' + table.map((a, i) => `<tr class="${a.me ? 'me' : ''}"><td>${i + 1}</td><td>${a.name}</td><td>${fmtT(a.t)}</td><td>+${a.got}</td><td>${a.pts}</td></tr>`).join('');
  $('#cEarn').textContent = `+${fmtN(earn)} coins` + (last ? `, including a ${pay(PRIZE[rank])} coin prize` : '') + x2(); if (!last) c.i++; $('#cNext').textContent = last ? 'New cup' : `Next: ${ENVS.find(e => e.id === c.envs[c.i]).name}`; $('#cCup').className.baseVal = last && rank < 3 ? 'm' + rank : 'none';
  banner(ORD[me.pos], me.pos < 3 ? 'good' : ''); setTimeout(() => S.state === 'over' && show('cup'), 1300);
}
function pause() { S.prev = S.state; S.state = 'pause'; show('pause'); clearKeys(); $('#pMode').textContent = S.mode === 'level' ? `Level ${S.lv + 1}, ${LEVELS[S.lv].name}` : `${MODES[S.mode].name}, ${env.name}`; }
function resume() { S.state = S.prev; show('hud'); if (TOUCH) K.w = true; last = performance.now(); }
function quit() { if (S.state !== 'over') { save.coins += pay(S.coins); persist(); } if (ghostM) { scene.remove(ghostM); ghostM = null; } toMenu(); }
const hikeEv = {
  msg: t => popup(env.bare ? 'Out of oxygen' : t, 0), jump: () => snd.jump(), land: () => { snd.land(.2); spray.burst(P.x, P.y + .1, -P.d, 10, 2.5, .2); }, foot: run => { snd.hiss(.09, run ? 1500 : 1100, run ? .2 : .14, 'lowpass'); spray.burst(P.x, P.y + .06, -P.d, run ? 5 : 2, 1.6, .13); },
  puff: (x, y, z, r) => spray.emit(x, y, z, rnd(-1, 1), rnd(1, 2.4), rnd(-1, 1), .7, .2 + r * .2, .6), drink: () => { snd.trick(1); popup(env.bare ? 'Fresh oxygen' : 'Hot cocoa', 0); }, mark: t => { banner(t); snd.check(); }, hit: () => { S.hits++; snd.crash(); shake(.6); popup('Bowled over', 0, 'bad'); spray.burst(P.x, P.y + .9, -P.d, 80, 7, .45); },
};
function hikeTick(dt) {
  S.time += dt; const N = max(1, Math.ceil(dt * 90)); let top = false; for (let i = 0; i < N && !top; i++) top = hike.step(dt / N, P, K, TOUCH, hikeEv); pickups(); S.streakT -= dt; if (S.hintT > 0 && (S.hintT -= dt) <= 0) $('#hint').classList.remove('on');
  if (top) { S.state = 'summit'; S.sumT = 0; S.coins += 30; snd.finish(); banner('Summit!', 'good'); popup('Summit bonus, 30 coins', 0); hike.v = 0; }
}
function summitTick(dt) {
  S.sumT += dt; { const gx = hike.flag.position.x - 2.1, gap = S.sumT <= dt * 1.5 ? (S.gap = max(5.5, abs(gx - P.x) / 1.7)) : S.gap, dx = clamp(gx - P.x, -gap * dt, gap * dt), far = abs(gx - P.x) > .15; P.x += dx; P.y = world.H(P.x, P.d); hike.walk += abs(dx) * 2; hike.amt = damp(hike.amt, far ? .9 : 0, 7, dt); } P.v.set(0, 0, 0); if (S.sumT < 4) return;
  sledM.position.set(0, -.7, 0); sledM.rotation.set(0, 0, 0); hike.on = false; hike.rope.visible = false; hike.bm.forEach(m => m.visible = false); const x = P.x; place(TOP + 5, 0, x); S.state = 'count'; S.count = 2.4; S.beep = 3; $('#hud').dataset.phase = ''; $('#hint').classList.add('on'); S.hintT = 9; trail.reset();
}
function hikeCam(dt, time) {
  if (camera.view?.enabled) camera.clearViewOffset(); if (!C.init) { C.yaw = P.yaw; C.init = true; C.yo = P.y; } C.yo = damp(C.yo, P.y, 9, dt); C.sh = max(0, C.sh - dt * 1.7); const sh = C.sh ** 2; let a = Math.PI + Math.atan(world.cs(P.d)) + (P.yaw - Math.PI - Math.atan(world.cs(P.d))) * .45, R = 4.6, up = 1.75;
  C.yaw = damp(C.yaw, a, 5, dt); let yw = C.yaw; const k = S.state === 'summit' ? smooth(.2, 3.4, S.sumT) : 0; yw += k * Math.PI * 1.02; R += k * 1.9; up += k * .5; const fx = sin(yw), fz = -cos(yw), x = P.x - fx * R, d = P.d + fz * R; let y = C.yo + up - (S.state === 'hike' ? .55 : .55 * (1 - k)); y = max(y, world.H(x, max(0, d)) + .75);
  camera.position.set(x + sin(time * 41) * sh * .3, y + sin(time * 53) * sh * .3, -d); t2.set(P.x + fx * 6, C.yo + 1.35 + (1 - k) * env.grade * 6.2 + k * .15, -P.d + fz * 6); camera.up.copy(UP); camera.lookAt(t2); C.fov = damp(C.fov, 60 + hike.run * 5, 3, dt); camera.fov = C.fov + (innerWidth < innerHeight ? 8 : 0); camera.updateProjectionMatrix();
}
function toMenu() { hike.clear(); const wasLv = S.mode === 'level'; S.mode = save.mode; S.race = false; S.state = 'menu'; S.preview = {}; S.pv = {}; S.cup = null; P.done = null; rivals.clear(); if (env.id !== save.env) applyEnv(save.env); buildRig(); clearKeys(); newWorld(S.mode); resetRun(); place(START); show('menu'); tab(wasLv ? 'levels' : 'ride'); }

/* ---------- camera ---------- */
const C = { init: false, yaw: 0, sl: 0, fov: 62, roll: 0, sh: 0, pos: V(), look: V(), dist: 6 };
const shake = a => { if (save.shake) C.sh = min(1, C.sh + a); };
function cam(dt, time) {
  C.sh = max(0, C.sh - dt * 1.7); const sp = P.v.length(), sh = C.sh * C.sh;
  if (S.state === 'menu') {
    const shop = S.tab === 'shop', gar = S.tab === 'garage' || S.tab === 'calendar' || shop, wide = innerWidth > innerHeight, a = shop ? ({ back: 2.55, trail: 2.3, outfit: .5 }[S.slot] ?? .28) + sin(time * .5) * .3 : gar ? time * .45 : -.62 + sin(time * .12) * .22, R = S.tab === 'garage' && S.gslot === 'char' ? 3.3 : shop ? ({ hat: 2.7, face: 2.5, trail: 4.6 }[S.slot] || 3.3) : gar ? 4.1 : 6.4; const ax = cos(a) * 1, px = P.x + sin(a) * R, pd = P.d + cos(a) * R; t1.set(px, max(world.H(px, pd) + .55, P.y + (gar ? 1.45 : 1.15)), -pd); if (!C.init) { C.pos.copy(t1); C.init = true; } C.pos.lerp(t1, 1 - exp(-4 * dt)); camera.position.copy(C.pos);
    t2.set(P.x, P.y + (shop && S.slot !== 'trail' ? 1.12 : .85), -P.d); camera.up.copy(UP); camera.lookAt(t2); if (wide) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * .19, 0, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .27, innerWidth, innerHeight); C.fov = damp(C.fov, wide ? 44 : 58, 4, dt); camera.fov = C.fov; camera.updateProjectionMatrix(); return;
  }
  if (camera.view?.enabled) camera.clearViewOffset();
  const crashing = S.state === 'crash', px = crashing ? T.p.x : P.x, py = crashing ? min(T.p.y, P.y + 6) - .4 : P.y, pz = crashing ? T.p.z : -P.d, vh = hypot(P.v.x, P.v.z), vy = vh > 3 && !crashing ? atan2(P.v.x, -P.v.z) : P.yaw;
  if (S.cam === 1 && !crashing && S.state !== 'over') {
    P.rig.updateMatrixWorld(); t1.set(0, 1.34 - .7 + (sledM.userData.seat - .36) - (K.w && P.ground ? .1 : 0), .1); P.pivot.localToWorld(t1); camera.position.copy(t1); P.pivot.getWorldQuaternion(camera.quaternion); camera.rotateX(-.1); camera.rotateY(-P.st * .12); C.fov = damp(C.fov, 76 + min(1, sp / 45) * 20 + (P.boost > 0 ? 6 : 0), 4, dt);
    if (sh) camera.rotateZ(sin(time * 47) * sh * .06); C.init = false;
  } else {
    const slope = P.ground ? clamp(P.v.y / max(vh, 4), -.8, .5) : clamp(P.v.y / max(vh, 8), -.75, .1); if (!C.init) { C.yaw = vy; C.sl = -env.grade; C.pos.set(px, py, pz); C.dist = 6; C.init = true; }
    const dy = atan2(sin(vy - C.yaw), cos(vy - C.yaw)); C.yaw += dy * (1 - exp(-(P.ground ? 5.2 : 2.4) * dt)); C.sl = damp(C.sl, slope, P.ground ? 3.6 : 1.5, dt); const big = !P.ground && P.air > .5; C.dist = damp(C.dist, 4.5 + min(1, sp / 45) * 1.1 + (big ? 1.9 : 0) + (crashing ? 2 : 0) - (P.boost > 0 ? .9 : 0), 2.6, dt);
    const fx = sin(C.yaw), fz = -cos(C.yaw), ds = C.dist; C.yo = damp(C.yo ?? py, py, 16, dt); if (abs(C.yo - py) > 1.2) C.yo = py + Math.sign(C.yo - py) * 1.2; const yy = C.yo;
    let cx = px - fx * ds, cz = pz - fz * ds, cy = yy - C.sl * ds + 1.7 + (big ? .5 : 0); const cd = -cz; cy = max(cy, world.H(cx, cd) + .9);
    const Tn = world.tunnelAt(cd, 1.5); if (Tn) { const c0 = world.cx(cd), hc = world.H(c0, cd), dx = cx - c0; if (py < hc + Tn.Hi && abs(dx) < Tn.Ro) { cx = c0 + clamp(dx, -Tn.R + 1.6, Tn.R - 1.6); const xx = (cx - c0) / Tn.R; cy = min(cy, hc + Tn.Hi * sqrt(max(.1, 1 - xx * xx)) - 1.1); } }
    camera.position.set(cx + sin(time * 41) * sh * .35, cy + sin(time * 53 + 1) * sh * .35 + (save.shake ? sin(time * 37) * .012 * min(1, sp / 40) * (P.ground ? 1 : 0) : 0), cz); t2.set(px + fx * 5.5, yy + C.sl * 4.2 + 1.25, pz + fz * 5.5); C.roll = damp(C.roll, P.ground ? -P.st * .085 * min(1, sp / 20) : 0, 4, dt); camera.up.set(0, 1, 0); camera.lookAt(t2); camera.rotateZ(C.roll);
    C.fov = damp(C.fov, 60 + min(1.1, sp / 45) ** 1.4 * 25 + (P.boost > 0 ? 9 : 0), 3.2, dt);
  }
  camera.fov = C.fov + (innerWidth < innerHeight ? 8 : 0); camera.updateProjectionMatrix();
}

/* ---------- visuals for the rider ---------- */
const mB = new THREE.Matrix4(), bx = V(), by = V(), bz = V(), sunB = [V(), V()];
function rig(dt, time) {
  const sp = P.v.length(), onG = P.ground; if (S.state !== 'crash') { if (onG) { surf(P.x, P.d, P.y, g0); t1.set(-g0.hx, 1, g0.hd).normalize(); P.up.lerp(t1, 1 - exp(-16 * dt)).normalize(); } else { t1.set(0, 1, 0); t1.z -= clamp(-P.v.y / max(12, hypot(P.v.x, P.v.z)), -.35, .5) * .9; P.up.lerp(t1.normalize(), 1 - exp(-2.2 * dt)).normalize(); } }
  bz.set(-sin(P.yaw), 0, cos(P.yaw)); by.copy(P.up); bz.addScaledVector(by, -bz.dot(by)).normalize(); bx.crossVectors(by, bz); mB.makeBasis(bx, by, bz); P.rig.quaternion.setFromRotationMatrix(mB); P.rig.position.set(P.x, P.y, -P.d);
  P.squash = damp(P.squash, 0, 9, dt); if (P.ground) { P.flip = damp(P.flip, 0, 14, dt); P.spin = damp(P.spin, 0, 14, dt); P.barrel = damp(P.barrel, 0, 14, dt); P.whip = damp(P.whip, 0, 14, dt); } sledM.rotation.y = P.whip;
  P.pivot.rotation.order = 'YXZ'; P.pivot.rotation.set(P.flip + (S.state === 'crash' ? P.roll * .3 : 0), P.spin - P.st * .13 * (onG ? 1 : 0) + (S.state === 'crash' ? P.roll : 0), P.barrel - P.st * .2 * min(1, sp / 12) + (S.state === 'crash' ? P.roll * .8 : 0)); P.pivot.position.y = .7;
  S.cheer = max(0, (S.cheer || 0) - dt * .9); const spin = !onG && (P.flipDir || P.spinDir || P.rollDir || P.whipDir || abs(P.flip) > .3 || abs(P.barrel) > .3 || abs(P.whip) > .3) ? 1 : 0; const airT = !onG && S.state === 'play';
  animateRider(rider, { steer: P.st, tuck: K.w && onG && !K.s ? 1 : 0, air: !onG && P.air > .18 ? 1 : 0, brake: K.s && onG ? 1 : 0, crash: S.state === 'crash' ? 1 : 0, trick: spin, sup: airT && K.g ? 1 : 0, grab: airT && K.f && !K.g ? 1 : 0, whip: airT ? min(1, abs(sin(P.whip / 2)) * 2) : 0, cheer: (S.state === 'over' && !S.lost) || S.cheer > .3 ? 1 : 0, speed: sp, time }, dt);
  const seat = sledM.userData.seat - .7; if (S.state === 'crash') { rider.root.rotation.set(T.r.x, T.r.y, T.r.z); t1.copy(T.p); P.rig.updateMatrixWorld(); P.pivot.worldToLocal(t1); rider.root.position.copy(t1); P.pivot.getWorldQuaternion(_q1).invert(); _e1.set(T.r.x, T.r.y, T.r.z); rider.root.quaternion.setFromEuler(_e1).premultiply(_q1); } else rider.root.position.set(P.st * .04, seat - P.squash * .13 * (onG ? 1 : 0), .3);
  sledM.scale.y = 1; if (sledM.userData.flames) for (const m of sledM.userData.flames) { const k = S.state === 'menu' ? .25 : (P.boost > 0 ? 1.7 : K.w ? .8 : .35); m.scale.set(1, 1, k * (.85 + .3 * Math.random())); }
  P.rig.visible = !(P.inv > 0 && S.state === 'play' && sin(time * 26) < -.35); const fp = S.cam === 1 && ['play', 'count'].includes(S.state); rider.head.visible = !fp; if (rider.scarf) rider.scarf.visible = !fp; rider.torso.children.forEach(o => { if (o.isMesh && o !== rider.scarf || o.isGroup && o !== rider.head && !rider.arms.some(a => a.a === o)) o.visible = !fp; });
  // spray + trail
  if (S.state === 'play' && onG && P.kind !== 'box') {
    const ice = P.kind === 'ice', carve = min(1, abs(P.slip || 0) / 5 + (K.s ? .8 : 0) + abs(P.st) * .35), rate = (sp / 40) * ((S.trail ? 1.6 : .5) + carve * 5.5) * (ice ? .25 : 1) * 60 * dt; let c = rate; while (c > Math.random()) { c--; const s = abs(P.slip || 0) > .8 ? Math.sign(-P.slip) * -1 : (Math.random() < .5 ? -1 : 1), k = rnd(.25, .4) * s, b = rnd(.2, .9); spray.emit(P.x + bx.x * k + bz.x * b, P.y + .08, -P.d + bx.z * k + bz.z * b, P.v.x * .45 + bx.x * s * rnd(1, 3 + carve * 5), rnd(1, 2.2 + carve * 3.4), P.v.z * .45 + bx.z * s * rnd(1, 3), rnd(.35, .95), rnd(.1, .2 + carve * .22), .5 + carve * .3, 9, S.trail ? S.trail(S.clock) : undefined); }
    trail.add(P.x + bz.x * .5, P.y + .09, -P.d + bz.z * .5, bx.x, bx.y, bx.z, ice ? .25 : .85);
  } else if (S.state === 'play') trail.add(P.x, P.y + .05, -P.d, bx.x, bx.y, bx.z, 0);
}
const RU = { v: V(), x: V(), z: V(), m: new THREE.Matrix4() };
const _q1 = new THREE.Quaternion(), _e1 = new THREE.Euler();
function ghost() { if (!ghostM) return; const g = S.gh, i = S.time / .1, a = floor(i) * 4; if (a + 7 >= g.length) { ghostM.visible = false; return; } const t = i - floor(i), L = k => lerp(g[a + k], g[a + 4 + k], t), x = L(0), y = L(1), d = L(2); ghostM.position.set(x, y, -d); ghostM.rotation.set(-Math.atan(env.grade) * .8, -L(3), 0, 'YXZ'); ghostM.visible = hypot(x - P.x, d - P.d) > 2.2; }
function lights() {
  const u = sky.u.sunDir.value; t1.set(P.x, P.y, -P.d); if (S.state !== 'menu') t1.set(P.x + sin(C.yaw) * 30, P.y - 10, -P.d - cos(C.yaw) * 30); const tx = 124 / q.shadow; sunB[0].crossVectors(UP, u).normalize(); sunB[1].crossVectors(u, sunB[0]); const a = t1.dot(sunB[0]), b = t1.dot(sunB[1]); t1.addScaledVector(sunB[0], round(a / tx) * tx - a).addScaledVector(sunB[1], round(b / tx) * tx - b);
  sun.target.position.copy(t1); sun.position.copy(t1).addScaledVector(u, 210); sun.target.updateMatrixWorld(); if (lamp.visible) { lamp.intensity = S.lampI * (S.lampsOn ? 1.8 : 1); lamp.position.set(P.x + sin(P.yaw) * 1.3, P.y + 1.9, -P.d - cos(P.yaw) * 1.3); lamp.target.position.set(P.x + sin(P.yaw) * 18, P.y - 6, -P.d - cos(P.yaw) * 18); lamp.target.updateMatrixWorld(); }
  sky.group.position.copy(camera.position); const s = post.u.sun.value; t2.copy(camera.position).addScaledVector(u, 1000).project(camera); const vis = t2.z < 1 && abs(t2.x) < 1.6 && abs(t2.y) < 1.6 && !world.tunnelAt(-camera.position.z); s.set(t2.x * .5 + .5, t2.y * .5 + .5, damp(s.z, vis && !env.storm ? (env.night ? .12 : 1) : 0, 8, .016)); post.u.sunC.value.set(env.sunC);
}

/* ---------- HUD ---------- */
let popN = 0; const last_ = {}; const txt = (s, v) => { if (last_[s] !== v) { last_[s] = v; $(s).textContent = v; } };
function popup(name, pts, cls = '') { const e = document.createElement('div'); e.className = 'pop ' + cls; e.innerHTML = `<b></b>${pts >= 1 ? `<i>+${fmtN(pts)}</i>` : ''}`; e.firstChild.textContent = name; const p = $('#popups'); p.prepend(e); while (p.children.length > 4) p.lastChild.remove(); setTimeout(() => e.remove(), 1900); }
function banner(t, cls = '') { const b = $('#banner'); b.className = ''; void b.offsetWidth; b.textContent = t; b.className = 'on ' + cls; }
const toast = t => banner(t); const bump = s => { const e = $(s).parentElement; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
function hud(force) {
  const sp = P.v.length() * 3.6; txt('#hSpeed', round(sp)); $('#arc').style.strokeDashoffset = 100 - min(100, sp / 200 * 100); $('#arc').classList.toggle('hot', P.boost > 0);
  txt('#hDist', fmtN(max(0, S.far - START))); txt('#hCoins', S.coins); txt('#hScore', fmtN(score()));
  if (S.race) { const p = S.placeNow = rivals.place(P); txt('#hPos', ORD[p - 1]); $('#dots').innerHTML = rivals.list.map(r => `<u style="left:${clamp((r.d - START) / (rivals.fin - START), 0, 1) * 100}%;background:${r.f.color}"></u>`).join(''); } else $('#dots').textContent = '';
  if (S.state === 'hike' || S.state === 'summit') { txt('#hDist', fmtN(env.bare ? hike.altitude(P) : max(0, P.d - TOP))); $('#stam i').style.transform = `scaleX(${hike.stam / 100})`; $('#stam').classList.toggle('low', hike.tired); $('#stam').classList.toggle('hot', hike.cocoa > 0); } txt('#dUnit', S.state === 'hike' || S.state === 'summit' ? env.bare ? 'm altitude' : 'm to the summit' : 'm');
  const M = S.mode; if (M !== 'endless') { const t = M === 'park' ? max(0, 90 - S.time) : S.time; txt('#hTime', fmtT(t)); $('#hTime').classList.toggle('low', M === 'park' && t < 10); } if (M === 'endless') { const l = 'L' + S.lives; if (last_.lives !== l || force) { last_.lives = l; $('#hLives').innerHTML = [0, 1].map(i => `<svg viewBox="0 0 24 24" class="${i < S.lives ? 'on' : ''}"><path d="M12 21 3.5 12.2a5.3 5.3 0 0 1 7.6-7.4l.9.9.9-.9a5.3 5.3 0 0 1 7.6 7.4z"/></svg>`).join(''); $('#hLives').setAttribute('aria-label', S.lives + ' lives left'); } }
  if (S.mode === 'level' && LEVELS[S.lv]) { const h = LEVELS[S.lv].goals.map(g => { const ok = goalMet(S, g, false), no = goalLost(S, g); return `<li class="${ok ? 'ok' : no ? 'no' : ''}">${STAR(ok)}<span>${goalText(g)}</span><em>${no ? '' : goalLive(S, g)}</em></li>`; }).join(''); if (h !== last_.goals) { last_.goals = h; $('#hGoals').innerHTML = h; } }
  if (world.len < 1e9) { const k = clamp((P.d - START) / (world.len - 20 - START), 0, 1) * 0 + (S.state === 'hike' || S.state === 'summit' ? hike.progress(P) : clamp((P.d - START) / (world.len - 20 - START), 0, 1)); $('#prog i').style.transform = `scaleX(${k})`; if (S.gh) { const a = min(S.gh.length - 4, floor(S.time / .1) * 4); $('#prog b').style.left = clamp((S.gh[a + 2] - START) / (world.len - 20 - START), 0, 1) * 100 + '%'; $('#prog b').hidden = false; } else $('#prog b').hidden = true; }
  if (TOUCH) $('#air').classList.toggle('on', !P.ground && S.state === 'play');
  const cb = S.combo > 1 && S.comboT > 0; $('#combo').classList.toggle('on', cb); if (cb) { txt('#combo span', `Combo x${S.combo}`); $('#combo i').style.transform = `scaleX(${S.comboT / 7})`; }
}

/* ---------- screens ---------- */
function show(id) { for (const s of ['menu', 'hud', 'pause', 'over', 'cup', 'lvl']) $('#' + s).classList.toggle('on', s === id || (s === 'hud' && id === 'pause')); if (id === 'pause' || id === 'over' || id === 'cup' || id === 'lvl') $$(`#${id} button`).find(b => !b.hidden).focus({ preventScroll: true }); }
function tab(t) { S.tab = t; { const e = t === 'levels' ? LEVELS[save.lv].env : save.env; if (S.state === 'menu' && env.id !== e) { applyEnv(e); buildRig(); newWorld(save.mode); place(START); } } if ((t !== 'garage' && (S.preview.sled || S.preview.char)) || (Object.keys(S.pv).length)) { S.preview = {}; S.pv = {}; buildRig(); } $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== t); refresh(); }
const sign = s => `<svg viewBox="0 0 32 32" class="sign ${s}" aria-hidden="true">${{ circle: '<circle cx="16" cy="16" r="12"/>', square: '<rect x="4.5" y="4.5" width="23" height="23" rx="2"/>', diamond: '<rect x="7" y="7" width="18" height="18" rx="1.5" transform="rotate(45 16 16)"/>', double: '<rect x="3.5" y="9.5" width="13" height="13" rx="1" transform="rotate(45 10 16)"/><rect x="15.5" y="9.5" width="13" height="13" rx="1" transform="rotate(45 22 16)"/>', peak: '<path d="M2 27 13 6l5 9 3-4 9 16z"/>', oval: '<ellipse cx="16" cy="16" rx="14.5" ry="9"/>' }[s]}</svg>`;
const swatch = i => { const c = COLORS[save.color]; return { gilded: 'linear-gradient(150deg,#fff0b8,#e0a62c 45%,#8a5a0c 55%,#ffd977)', satin: `radial-gradient(circle at 35% 30%,#ffffff66,transparent 60%),${c}`, matte: c, metal: `linear-gradient(135deg,#ffffffaa,transparent 40%,#0006 60%,#fff6),${c}`, carbon: 'repeating-linear-gradient(45deg,#15181c 0 5px,#3b4048 5px 10px)', chrome: 'linear-gradient(170deg,#fff,#8fa3b5 45%,#26313b 52%,#dfe8ef)' }[i.id]; };
function partThumb(i) { if (i.slot === 'finish') return null; if (i.slot === 'pattern') return snap(renderer, 'p-' + i.id, () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), null); m.material = paintMat('#b8261b', envTex.texture, { pattern: i.id }); m.material.map = m.material.map.clone(); m.material.map.repeat.set(3, 1.6); g.add(m); return g; }, -1); return snap(renderer, 'x-' + i.id, () => makeSled('classic', '#b8261b', envTex.texture, { extra: i.id }), -1, i.id === 'flag' ? [3, 1, 3.4] : [2.6, 1.8, 3.2]); }
function wares(sl, none) {
  const cur = sl in S.pv ? S.pv[sl] : save.wear[sl] || null; return `<button role="radio" aria-checked="${!cur}" data-item=""><i class="${sl === 'finish' ? '' : 'no'}" ${sl === 'finish' ? `style="background:radial-gradient(circle at 32% 26%,#fff 0 8%,transparent 22%),${COLORS[save.color]}"` : ''}></i><b>${none}</b><small>${!save.wear[sl] ? 'In use' : sl === 'finish' ? 'Owned' : 'Take off'}</small></button>` + ITEMS.filter(i => i.slot === sl).map(i => { const own = save.own.includes(sl + ':' + i.id), eq = save.wear[sl] === i.id, im = PARTS.includes(i) ? partThumb(i) : thumb(renderer, i); return `<button role="radio" aria-checked="${cur === i.id}" data-item="${i.id}">${im ? `<img src="${im}" alt="">` : `<i style="background:${i.slot === 'trail' ? TRAIL[i.id][1] : swatch(i)}"></i>`}<b>${i.name}</b><small>${eq ? 'In use' : own ? 'Owned' : `<svg class="c" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5"/></svg>${i.cost}`}</small></button>`.replace(/<svg class="c".*?<\/svg>0(?=<)/, doorOf(i.slot, i.id) ? `Door ${doorOf(i.slot, i.id)}` : '$&'); }).join('');
}
/* ---------- Christmas calendar ---------- */
const now = () => window.SR?.date || new Date(), cal = () => { const q = season(now()); if (save.cal.year !== q.year && q.upto) { save.cal = { year: q.year, open: [] }; persist(); } return { ...q, open: save.cal.year === q.year ? save.cal.open : [] }; };
const owns = ([k, id]) => k === 'sled' || k === 'char' ? save[k + 's'].includes(id) : save.own.includes(k + ':' + id), wearing = ([k, id]) => (k === 'sled' || k === 'char' ? save[k] : save.wear[k]) === id;
function giftImg([k, id]) { if (k === 'char') return snap(renderer, 'c-' + id, () => { const r = makeRider(id, envTex.texture); animateRider(r, { steer: 0, tuck: 0, air: 0, brake: 0, crash: 0, speed: 0, time: 1 }, 9); return r.root; }, -1, [1.3, .5, 4.2], 1.6); if (k === 'sled') return snap(renderer, 's-' + id, () => makeSled(id, '#b8261b', envTex.texture), -1, [2.6, 1.8, 3.2]); const i = itemById(k, id); return PARTS.includes(i) ? partThumb(i) : thumb(renderer, i); }
const giftPic = d => { if (!Array.isArray(d)) return '<i class="gc"><svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5"/></svg></i>'; const im = giftImg(d); return im ? `<img src="${im}" alt="">` : `<i class="gs" style="background:${d[0] === 'trail' ? TRAIL[d[1]][1] : swatch({ id: d[1] })}"></i>`; };
function openDoor(n) {
  const c = cal(); S.day = n; if (n <= c.upto && !c.open.includes(n)) { save.cal.open.push(n); const g = DOORS[n - 1]; S.dayNote = ''; if (Array.isArray(g)) { if (owns(g)) { save.coins += 60; S.dayNote = 'You already have this one, so here are 60 coins.'; } else { const [k, id] = g; k === 'sled' || k === 'char' ? save[k + 's'].push(id) : save.own.push(k + ':' + id); } } else save.coins += g; persist(); snd.start(); snd.jingle(); S.fresh = n; S.cheer = 1.8; for (let i = 0; i < 90; i++) spray.emit(P.x + rnd(-1, 1), P.y + 1.6, -P.d + rnd(-1, 1), rnd(-3, 3), rnd(2, 6), rnd(-3, 3), rnd(.9, 1.8), .09, 1, 5, TRAIL.xmas[0]()); } else S.dayNote = '';
  refresh(); S.fresh = 0; $(`[data-day="${n}"]`)?.focus({ preventScroll: true }); $('.panel:not([hidden])').scrollTop = 0;
}
function calendar() {
  const c = cal(), n = S.day, g = n && DOORS[n - 1], isOpen = c.open.includes(n), left = Array.from({ length: c.upto }, (_, i) => i + 1).filter(d => !c.open.includes(d)).length;
  $('#calHead').innerHTML = isOpen ? `<div class="gp">${giftPic(g)}</div><div><b>${Array.isArray(g) ? g[2] : g + ' coins'}</b><p>${S.dayNote || (Array.isArray(g) ? `Door ${n}. It's yours to keep.` : `Door ${n}. Added to your coins.`)}</p>${Array.isArray(g) ? `<button class="wearit" data-equip="${n}" ${wearing(g) ? 'disabled' : ''}>${wearing(g) ? 'In use' : { sled: 'Ride it', char: 'Play as Santa', pattern: 'Put it on the sled', finish: 'Put it on the sled', extra: 'Put it on the sled' }[g[0]] || 'Wear it'}</button>` : ''}</div>` : `<div><b>${n > c.upto ? `Door ${n} is still shut` : left ? `${left} ${left === 1 ? 'door is' : 'doors are'} ready to open` : c.upto ? 'All caught up' : 'Opens 1 December'}</b><p>${n > c.upto ? `It opens on ${n} December.` : left ? 'Pick any glowing door. There is a present behind each one.' : c.upto === 25 ? 'You opened every door. Merry Christmas!' : c.upto ? 'Come back tomorrow for the next one.' : 'A new present every day until Christmas.'}</p></div>`;
  $('#doors').innerHTML = ORDER.map((d, i) => { const o = c.open.includes(d), r = !o && d <= c.upto; return `<button data-day="${d}" class="door t${i % 4} ${o ? 'open' : r ? 'ready' : 'shut'} ${S.fresh === d ? 'pop1' : ''} ${d === n ? 'sel' : ''}" aria-label="Door ${d}, ${o ? 'opened' : r ? 'ready to open' : 'opens ' + d + ' December'}">${o ? giftPic(DOORS[d - 1]) : ''}<b>${d}</b></button>`; }).join('');
}
function refresh() {
  { const c = cal(), k = c.upto - c.open.length; $('#calN').hidden = k <= 0; $('#calN').textContent = k; $('#calBtn').setAttribute('aria-selected', S.tab === 'calendar'); if (S.tab === 'calendar') calendar(); }
  $('#wallet').textContent = fmtN(save.coins); $('#go').textContent = S.tab === 'levels' ? `Play level ${save.lv + 1}` : 'Play';
  if (S.tab === 'levels') {
    const L = LEVELS[save.lv], b = save.stars[save.lv] || 0; $('#lvHead').innerHTML = `<b>${save.lv + 1}. ${L.name}</b><ul class="goals">${L.goals.map((g, i) => `<li class="${b >> i & 1 ? 'ok' : ''}">${STAR(b >> i & 1)}<span>${goalText(g)}${i ? '' : ' <em>to pass</em>'}</span></li>`).join('')}</ul>`;
    $('#lvMap').innerHTML = `<p class="tot">${STAR(1)} ${save.stars.reduce((a, n) => a + bits(n || 0), 0)} of ${LEVELS.length * 3}</p>` + ENVS.map(e => `<h2>${e.name}</h2><div class="lvs">${LEVELS.map((l, i) => l.env !== e.id ? '' : `<button role="radio" aria-checked="${i === save.lv}" aria-label="Level ${i + 1}, ${l.name}${opened(i) ? '' : ', locked'}" data-lv="${i}" ${opened(i) ? '' : 'disabled'}><b>${opened(i) ? i + 1 : '<svg class="lk" viewBox="0 0 24 24"><path d="M6 10V8a6 6 0 0 1 12 0v2h2v12H4V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>'}</b><span>${[0, 1, 2].map(k => STAR((save.stars[i] || 0) >> k & 1)).join('')}</span></button>`).join('')}</div>`).join('');
  }
  $('#modes').innerHTML = Object.entries(MODES).filter(([, m]) => !m.hidden).map(([k, m]) => { const o = S.mode; S.mode = k; const b = save.best[key()] || (k === 'cup' && save.cups[0]) ? bestText() : ''; S.mode = o; return `<button role="radio" aria-checked="${k === S.mode}" data-mode="${k}">${sign(m.sign)}<span><b>${m.name}</b><small>${m.note}</small></span><em>${b}</em></button>`; }).join('');
  $('#envs').innerHTML = ENVS.map(e => `<button role="radio" aria-checked="${e.id === env.id}" data-env="${e.id}"><i style="background:${e.swatch}"></i><b>${e.name}</b><small>${e.note}</small></button>`).join('');
  $('#land').hidden = S.tab !== 'ride' && S.tab !== 'levels'; $$('[data-land]').forEach(b => b.setAttribute('aria-checked', b.dataset.land === save.land)); $('#rlv').hidden = S.mode !== 'cup'; $$('[data-level]').forEach(b => b.setAttribute('aria-checked', b.dataset.level === save.level));
  if (S.tab === 'shop') {
    if (!SLOTS.some(q => q[0] === S.slot)) S.slot = 'hat'; $('#slots').innerHTML = SLOTS.map(([k, n]) => `<button role="tab" aria-selected="${k === S.slot}" data-slot="${k}">${n}</button>`).join(''); $('#wares').innerHTML = wares(S.slot, 'None');
  }
  const item = (kind, it, im) => { const own = save[kind + 's'].includes(it.id), eq = save[kind] === it.id, pv = (S.preview[kind] || save[kind]) === it.id; return `<button role="radio" aria-checked="${pv}" data-${kind}="${it.id}"><img src="${im}" alt=""><b>${it.name}</b><small>${eq ? 'Equipped' : own ? 'Owned' : `<svg class="c" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5"/></svg>${it.cost}`}</small></button>`.replace(/<svg class="c".*?<\/svg>0(?=<)/, doorOf(kind, it.id) ? `Door ${doorOf(kind, it.id)}` : '$&'); };
  if (S.tab === 'garage') {
    const G = S.gslot ||= 'char'; $('#gslots').innerHTML = [['char', 'Riders'], ['sled', 'Sleds'], ['paint', 'Paint'], ['pattern', 'Patterns'], ['extra', 'Extras']].map(([k, n]) => `<button role="tab" aria-selected="${k === G}" data-gslot="${k}">${n}</button>`).join(''); $$('[data-g]').forEach(p => p.hidden = p.dataset.g !== (G === 'pattern' || G === 'extra' ? 'parts' : G));
    if (G === 'char') $('#chars').innerHTML = CHARS.map(c => item('char', c, snap(renderer, 'c-' + c.id, () => { const r = makeRider(c.id, envTex.texture); animateRider(r, { steer: 0, tuck: 0, air: 0, brake: 0, crash: 0, speed: 0, time: 1 }, 9); return r.root; }, -1, [1.3, .5, 4.2], c.id === 'pip' ? 1.3 : 1.6))).join('');
    if (G === 'sled') $('#sleds').innerHTML = SLEDS.map(c => item('sled', c, snap(renderer, 's-' + c.id, () => makeSled(c.id, '#b8261b', envTex.texture), -1, [2.6, 1.8, 3.2]))).join('');
    if (G !== 'char' && G !== 'sled') { const sl = S.slot; $(G === 'paint' ? '#fin' : '#parts').innerHTML = wares(sl, G === 'paint' ? 'Gloss' : 'None'); }
  }
  $('#colors').innerHTML = COLORS.map((c, i) => `<button role="radio" aria-checked="${i === save.color}" aria-label="Colour ${i + 1}" data-color="${i}" style="--c:${c}"></button>`).join('');
  const s = SLEDS.find(x => x.id === (S.preview.sled || save.sled)); $('#sledNote').textContent = s.note; $('#bars').innerHTML = ['Speed', 'Grip', 'Air'].map((l, i) => `<div><span>${l}</span><i style="--v:${s.bars[i]}"></i></div>`).join('');
  let buy = ['char', 'sled'].map(k => [k, S.preview[k]]).filter(([k, id]) => id && !save[k + 's'].includes(id)).map(([k, id]) => [k, (k === 'char' ? CHARS : SLEDS).find(x => x.id === id)])[0], wId = S.pv[S.slot], wIt = (S.tab === 'shop' || S.tab === 'garage') && wId && !save.own.includes(S.slot + ':' + wId) ? ['wear', itemById(S.slot, wId)] : null, B = $('#buy'); if (wIt) buy = wIt; B.hidden = !buy; B._b = null; if (buy) { const ok = save.coins >= buy[1].cost; B.disabled = !ok; B.textContent = ok ? `Unlock ${buy[1].name} for ${buy[1].cost}` : `${buy[1].cost - save.coins} more coins for ${buy[1].name}`; B._b = buy; const dn = doorOf(buy[0] === 'wear' ? buy[1].slot : buy[0], buy[1].id); if (dn) { B.disabled = true; B.textContent = `Behind calendar door ${dn}`; } }
}
const go = () => { if (S.tab === 'levels') { S.mode = 'level'; S.lv = save.lv; } else S.mode = save.mode; startRun(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; snd.click(); const D = b.dataset;
  if (D.tab) { if (D.tab !== S.tab) { tab(D.tab); $(`[data-tab="${D.tab}"]`).focus(); } }
  else if (D.mode) { S.mode = D.mode; save.mode = D.mode; persist(); refresh(); $(`[data-mode="${D.mode}"]`).focus(); }
  else if (D.env) { if (D.env !== env.id) { save.env = D.env; persist(); applyEnv(D.env); buildRig(); newWorld(S.mode); place(START); } refresh(); $(`[data-env="${D.env}"]`).focus(); }
  else if (D.lv) { pickLevel(+D.lv); $(`[data-lv="${D.lv}"]`).focus({ preventScroll: true }); $('.panel:not([hidden])').scrollTop = 0; }
  else if (D.land) { save.land = D.land; persist(); refresh(); }
  else if (D.level) { save.level = D.level; persist(); refresh(); }
  else if (D.day) openDoor(+D.day);
  else if (D.equip) { const [k, id] = DOORS[D.equip - 1]; if (k === 'sled' || k === 'char') save[k] = id; else save.wear[k] = id; persist(); S.cheer = 1.8; buildRig(); refresh(); }
  else if (D.gslot) { S.gslot = D.gslot; S.slot = { paint: 'finish', pattern: 'pattern', extra: 'extra' }[D.gslot] || S.slot; refresh(); $('.panel:not([hidden])').scrollTop = 0; $(`[data-gslot="${D.gslot}"]`).focus(); }
  else if (D.slot) { S.slot = D.slot; refresh(); $('.panel:not([hidden])').scrollTop = 0; $(`[data-slot="${D.slot}"]`).focus(); }
  else if ('item' in D) { const id = D.item, sl = S.slot; if (!id || save.own.includes(sl + ':' + id)) { if (id) save.wear[sl] = id; else delete save.wear[sl]; delete S.pv[sl]; persist(); } else S.pv[sl] = id; buildRig(); refresh(); $(`.panel:not([hidden]) [data-item="${id}"]`)?.focus({ preventScroll: true }); }
  else if (D.char || D.sled) { const k = D.char ? 'char' : 'sled', id = D[k]; if (save[k + 's'].includes(id)) { save[k] = id; delete S.preview[k]; persist(); } else { S.preview = { ...S.preview, [k]: id }; } buildRig(); refresh(); $(`[data-${k}="${id}"]`).focus(); }
  else if (D.color) { save.color = +D.color; persist(); buildRig(); refresh(); $(`[data-color="${D.color}"]`).focus(); }
  else if (b.id === 'buy' && b._b) { const [k, it] = b._b; if (save.coins >= it.cost) { save.coins -= it.cost; if (k === 'wear') { save.own.push(it.slot + ':' + it.id); save.wear[it.slot] = it.id; delete S.pv[it.slot]; } else { save[k + 's'].push(it.id); save[k] = it.id; delete S.preview[k]; } persist(); snd.start(); snd.finish(); S.cheer = 1.8; buildRig(); refresh(); } }
  else switch (b.dataset.act) { case 'play': go(); break; case 'again': startRun(); break; case 'nextlv': S.lv++; startRun(); break; case 'resume': resume(); break; case 'cp': resume(); if (S.state === 'count') break; toCheckpoint(); break; case 'next': startRun(); break; case 'restart': if (S.state !== 'over') save.coins += pay(S.coins); startRun(); break; case 'menu': quit(); break; case 'pause': if (['play', 'crash', 'count', 'hike', 'summit'].includes(S.state)) pause(); break; case 'cam': toggleCam(); break; }
  if (S.state !== 'menu') b.blur();
});
// settings are bound to every control with data-set
$$('[data-set]').forEach(i => { const k = i.dataset.set, sync = () => $$(`[data-set="${k}"]`).forEach(o => o.type === 'checkbox' ? o.checked = save[k] : o.value = save[k]); sync(); i.addEventListener('input', () => { save[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; persist(); sync(); if (k === 'xmas') { mats.xmas = save.xmas; world.flushInstances(); } if (k === 'quality') { applyQuality(); scene.fog.far = env.storm ? 420 : q.view * CH - 40; if (S.state === 'menu') { newWorld(S.mode); place(START); } else { world.viewChunks = env.storm ? min(q.view, 9) : q.view; } } snd.vS = save.sfx; snd.vM = save.music; snd.vol(); $('#fps').hidden = !save.fps; }); });
if (TOUCH) { document.body.classList.add('touch'); $$('[data-key]').forEach(b => { const k = b.dataset.key, dn = e => { e.preventDefault(); if (k === 's' || k === 'w') release('w'); press(k); b.classList.add('dn'); }, up = e => { e.preventDefault(); release(k); if (k === 's' || k === 'w') K.w = true; b.classList.remove('dn'); }; b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, up); b.addEventListener('contextmenu', e => e.preventDefault()); }); }

/* ---------- loop ---------- */
let last = performance.now(), fAcc = 0, fN = 0, good = 0, scaleCap = 1;
function tick(dt) {
  if (S.state === 'pause') { snd.drive(0, 0, 0, false, false); return false; }
  S.clock += dt; mats.time.value = S.clock; const st = S.state;
  if (st === 'count') { S.count -= dt; const b = Math.ceil(S.count / .8); if (b !== S.beep) { S.beep = b; if (b > 0) { banner(String(b)); snd.beep(false); } } if (S.count <= 0) { S.state = 'play'; banner('Go', 'good'); snd.beep(true); P.v.set(sin(P.yaw) * 7, 0, -cos(P.yaw) * 7); } }
  if (S.state === 'hike') hikeTick(dt); else if (S.state === 'summit') summitTick(dt);
  if (S.state === 'play') {
    S.time += dt; const N = max(1, Math.ceil(dt * 120)), h = dt / N; for (let i = 0; i < N && S.state === 'play'; i++) step(h); if (S.race) { for (let i = 0; i < N; i++) rivals.step(h, S.time, P, true, spray); const b = S.state === 'play' && rivals.touch(P, dt); if (b) { snd.smash(); shake(.15); if (!S.bumpT || S.clock - S.bumpT > 2) popup(`Bumped ${b.f.name}`, 0); S.bumpT = S.clock; } } if (S.state === 'play') pickups();
    S.far = max(S.far, P.d); S.topSpeed = max(S.topSpeed, P.v.length()); S.streakT -= dt; if (P.ground && (S.comboT -= dt) <= 0) S.combo = 0; S.recT -= dt; if (S.mode === 'trial') while (S.rec.length / 4 <= S.time / .1) S.rec.push(+P.x.toFixed(2), +P.y.toFixed(2), +P.d.toFixed(2), +P.yaw.toFixed(2)); if (S.mode === 'park' && S.time >= 90 && P.ground) finish(true);
    if (S.hintT > 0 && (S.hintT -= dt) <= 0) $('#hint').classList.remove('on');
  } else if (S.state === 'crash') { if (S.mode !== 'endless') S.time += dt; const N = Math.ceil(dt * 120); if (S.race) for (let i = 0; i < N; i++) rivals.step(dt / N, S.time, P, true, spray); for (let i = 0; i < N && S.state === 'crash'; i++) crashStep(dt / N); }
  else if (S.state === 'over') { if (S.race) { const N = Math.ceil(dt * 120); S.after += dt; for (let i = 0; i < N; i++) rivals.step(dt / N, S.time + S.after, P, true, spray); } P.v.multiplyScalar(exp(-1.1 * dt)); if (P.v.length() > .4) { P.x += P.v.x * dt; P.d -= P.v.z * dt; } P.st = damp(P.st, 0, 5, dt); if (S.lives > 0 || S.mode !== 'endless') { P.y = max(world.H(P.x, P.d), P.y - 6 * dt); P.ground = P.y - world.H(P.x, P.d) < .1; } }
  if (st === 'count' && S.race) rivals.step(.0001, 0, P, false, spray);
  const hk = S.state === 'hike' || S.state === 'summit'; world.update(P.d, 1, hk); world.tick(S.clock, hk ? P.d - 330 : P.d); if (hk) { P.rig.visible = true; rider.head.visible = true; if (rider.scarf) rider.scarf.visible = true; rider.torso.children.forEach(o => o.visible = true); hike.draw(dt, S.clock, P, P.rig, P.pivot, sledM, rider, S.state === 'summit'); } else rig(dt, S.clock); waveFlag(sledM, S.clock, S.state === 'menu' ? 5 : P.v.length()); animateWear(rider, S.clock, S.state === 'menu' ? 6 : P.v.length(), dt); if (hk) hikeCam(dt, S.clock); else cam(dt, S.clock); if (S.race) rivals.draw(dt, S.clock, camera, RU);
  if (S.state === 'menu' && S.tab === 'shop' && S.slot === 'trail' && S.trail) for (let i = 0; i < 3; i++) { const s = Math.random() < .5 ? -1 : 1; spray.emit(P.x + s * .4, P.y + .15, -P.d + .7, s * rnd(.5, 2), rnd(1.5, 4), rnd(1, 4), rnd(.6, 1.1), rnd(.12, .3), .8, 6, S.trail(S.clock)); } ghost(); lights();
  t1.copy(P.v); if (S.state === 'menu') t1.set(0, 0, 0); flakes.tick(dt, camera.position, t1); flakes.u.op.value = damp(flakes.u.op.value, world.tunnelAt(-camera.position.z) ? .06 : .85, 9, dt); spray.tick(dt); const sp = P.v.length(), fx = save.fx && ['play', 'count'].includes(S.state) ? 1 : 0;
  post.u.blur.value = damp(post.u.blur.value, fx * (smooth(24, 56, sp) * .042 + (P.boost > 0 ? .03 : 0)), 5, dt); post.u.vig.value = .28 + fx * smooth(24, 50, sp) * .3; post.u.flash.value = max(0, post.u.flash.value - dt * .5);
  if (S.state !== 'menu' && S.state !== 'over') hud(); snd.drive(sp, P.ground ? 1 : 0, min(1, abs(P.slip || 0) / 6 + (K.s ? .7 : 0)), P.kind === 'ice', ['play', 'count'].includes(S.state)); snd.music(S.state === 'play' ? .15 + min(1, sp / 42) * .75 : .1); return true;
}
function draw() { post.u.time.value = S.clock; post.render(scene, camera); }
function loop(now) {
  requestAnimationFrame(loop); if (window.__hold) { last = now; return; } const raw = now - last; last = now; const go = tick(clamp(raw / 1000, .001, .05)); if (go || S.redraw !== innerWidth + ':' + innerHeight) { draw(); S.redraw = innerWidth + ':' + innerHeight; }
  if (raw < 250) { fAcc += raw; if (++fN >= 50) { const ms = fAcc / fN; if (save.fps) txt('#fps', round(1000 / ms) + ' fps'); if (save.quality === 'auto' && S.state === 'play') { if (ms > 19.5 && scaleDyn > .5) { scaleCap = scaleDyn * .95; if (scaleDyn < .8 && post.level > 1) post.level = 1; scaleDyn = max(.5, scaleDyn * .86); good = 0; resize(); } else if (ms < 17.4 && scaleDyn < scaleCap && ++good > 8) { good = 0; scaleDyn = min(scaleCap, scaleDyn * 1.08); resize(); } } fAcc = fN = 0; } }
}
async function boot() {
  try { await Promise.all(['800 italic 40px "Barlow Condensed"', '600 20px "Barlow Condensed"', '500 20px "Barlow Condensed"'].map(f => document.fonts.load(f))); } catch { }
  mats = makeMaterials(renderer); mats.xmas = save.xmas; rivals = new Rivals(scene); hike = new Hike(scene); pmrem = new THREE.PMREMGenerator(renderer); sky = new Sky(mats); flakes = new Flakes(); spray = new Spray(); trail = new Trail(); post = new Post(renderer); scene.add(sky.group, flakes.mesh, spray.mesh, trail.mesh);
  q = Q[qName()]; if (!MODES[save.mode]) S.mode = save.mode = 'endless'; applyEnv(save.env); applyQuality(); buildRig(); snd.vS = save.sfx; snd.vM = save.music; $('#fps').hidden = !save.fps; toMenu(); addEventListener('resize', resize); $('#load').classList.add('off');
  if (location.hash === '#debug') window.SR = { cal, hike, baseOf, TOP, post, sky, get mats() { return mats; }, sun, hemi, LEVELS, rivals, S, P, K, C, save, get world() { return world; }, scene, camera, renderer, tick, draw, startRun, place, applyEnv, newWorld, press, release, tab, buildRig, toMenu, Q, applyQuality, resize, finish, persist, refresh, START, get env() { return env; } };
  requestAnimationFrame(loop);
}
boot();
