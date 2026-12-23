import { makeRider } from './people.js';
export { makeRider };
export { SLEDS, COLORS, PARTS, makeSled, waveFlag, paintMat } from './sleds.js';
const { sin } = Math;
export const CHARS = [
  { id: 'scout', name: 'Scout', cost: 0 }, { id: 'vega', name: 'Vega', cost: 100 }, { id: 'runa', name: 'Runa', cost: 120 }, { id: 'pip', name: 'Pip', cost: 180 }, { id: 'ace', name: 'Ace', cost: 240 },
  { id: 'moss', name: 'Moss', cost: 320 }, { id: 'bruin', name: 'Bruin', cost: 380 }, { id: 'juno', name: 'Juno', cost: 500 }, { id: 'volt', name: 'Volt', cost: 650 }, { id: 'nick', name: 'Santa Nick', cost: 0 },
];

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// s: {steer,tuck,air,brake,crash,speed,time,trick,cheer}
export function animateRider(R, s, dt) {
  const p = R.pose; p.lean = damp(p.lean, s.steer, 9, dt); p.tuck = damp(p.tuck, s.tuck, 6, dt); p.air = damp(p.air, s.air, 8, dt); p.brake = damp(p.brake, s.brake, 9, dt); p.crash = damp(p.crash, s.crash, 12, dt); p.cheer = damp(p.cheer || 0, s.cheer || 0, 6, dt); p.trick = damp(p.trick || 0, s.trick || 0, 10, dt);
  for (const k of ['sup', 'grab', 'whip']) p[k] = damp(p[k] || 0, s[k] || 0, k === 'whip' ? 16 : 11, dt); const { sup, grab, whip } = p;
  R.body.rotation.x = -1.32 * sup; R.body.position.set(0, .5 * sup + .42 * whip, .22 * sup);
  const jit = sin(s.time * 31) * .012 * Math.min(1, s.speed / 30) * (1 - p.air), br = sin(s.time * 2.1) * .012, tk = Math.max(p.tuck, p.trick);
  R.torso.rotation.set(.12 * (1 - sup) - .75 * grab - .62 * tk * (1 - sup) + .34 * p.brake + .1 * p.air + jit + br, p.lean * .18, -p.lean * .36); R.torso.position.set(p.lean * .05, .02 + jit, .1);
  R.head.rotation.set(-.12 + .85 * sup + .5 * grab + .5 * tk - .28 * p.brake - .1 * p.air, -p.lean * .32, p.lean * .22);
  for (const { a, e, s: q } of R.arms) {
    const mix = (v, su, gr, wh) => v * (1 - Math.max(sup, grab, whip * (1 - sup))) + su * sup + gr * grab * (1 - sup) + wh * whip * (1 - Math.max(sup, grab));
    const up = Math.max(p.air * (1 - p.trick) * (q < 0 ? 1 : .15), p.cheer), fl = p.crash * sin(s.time * 19 + q);
    a.rotation.set(mix(1.22 + .5 * tk - .1 * p.brake + 1.35 * up + fl * 1.2, 2.45, q > 0 ? 1.75 : 2.9, 2.5), 0, mix(q * (.12 + .5 * up) + fl * .8 - p.lean * .12 * q, q * .1, q > 0 ? -.15 : -.7, q * .75)); e.rotation.set((.14 + .1 * tk) - .1 * up + .2 * p.brake + Math.abs(fl) * .6, 0, q * -.18);
  }
  const mix2 = (v, su) => v * (1 - sup) + su * sup;
  for (const { l, k, s: q } of R.legs) {
    const fl = p.crash * sin(s.time * 16 + q * 2), kick = p.air * .12 * sin(s.time * 7 + q); const br2 = p.brake;
    l.rotation.set(mix2(2.03 - .1 * br2 + .22 * p.trick + kick + fl * .8, .02 + .12 * sin(s.time * 9 + q)), 0, q * (.1 + .3 * br2 + .12 * Math.max(0, p.lean * q))); k.rotation.set(mix2(-.8 + .55 * br2 - .45 * p.trick - Math.abs(fl) * .7 + kick, -.08), 0, 0);
  }
  if (R.scarf) { const A = R.scarf.geometry.attributes.position, b = R.scarfB, w = Math.min(1, s.speed / 14); for (let i = 0; i < A.count; i++) { const y = -b[i * 3 + 1], t = y; A.setXYZ(i, b[i * 3] + sin(s.time * 9 - t * 7) * .1 * t * w - p.lean * .25 * t * t, -y * (1 - w * .82) + sin(s.time * 13 - t * 9) * .09 * t * w, y * w * .95 + .02); } A.needsUpdate = true; R.scarf.geometry.computeVertexNormals(); }
}
