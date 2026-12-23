import * as THREE from 'three';
import { headOf } from './people.js';
import { fabricN } from './tex.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI } = Math;
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .65, ...o });
const M = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };
const sph = (r, ...a) => new THREE.SphereGeometry(r, ...(a.length ? a : [20, 14])), cyl = (a, b, h, s = 24, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cone = (r, h, s = 24) => new THREE.ConeGeometry(r, h, s), tor = (r, t, arc = PI * 2) => new THREE.TorusGeometry(r, t, 10, 32, arc);
const dome = (k = .5) => new THREE.SphereGeometry(1.04, 26, 12, 0, PI * 2, 0, PI * k), D = THREE.DoubleSide;
const flat = (pts, depth) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); return g; };
const curve = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 8);
const star = (n, a, b) => Array.from({ length: n * 2 }, (_, i) => { const t = i / n * PI + PI / 2, r = i % 2 ? b : a; return [cos(t) * r, sin(t) * r]; });

/* Hats and face gear are modelled for a head of radius 1 at the origin, facing -z. */
const HAT = {
  party: g => { const c = cone(.62, 1.5); g.add(M(c, mat('#2f7fe6'), 0, 1.5, 0)); for (let i = 0; i < 10; i++) { const y = i / 10, a = i * 2.4, r = .62 * (1 - y) * .98; g.add(M(sph(.085, 8, 6), mat(['#ffd23c', '#ff5c8a', '#fff'][i % 3]), cos(a) * r, .8 + y * 1.4, sin(a) * r)); } g.add(M(sph(.2), mat('#ffd23c'), 0, 2.27, 0)); },
  cap: g => { const m = mat('#d9342b'); g.add(M(dome(.5), m, 0, .12, 0)); const b = cyl(.72, .72, .07); b.scale(1, 1, 1.05); g.add(M(b, m, 0, .2, -.86, .12)); g.add(M(sph(.09), mat('#fff'), 0, 1.17, 0)); g.add(M(cyl(.3, .3, .03), mat('#fff'), 0, .62, -.86, PI / 2 - .55)); },
  bunny: g => { g.add(M(tor(1.03, .07, PI), mat('#f5a3bd'), 0, .1, 0)); for (const s of [-1, 1]) { const e = sph(.26); e.scale(1, 3.2, .55); g.add(M(e, mat('#fbfbff'), s * .42, 1.7, .05, .12, 0, -s * .2)); const i = sph(.15); i.scale(1, 3.4, .5); g.add(M(i, mat('#f5a3bd'), s * .42, 1.68, -.06, .12, 0, -s * .2)); } },
  santa: g => { const r = mat('#cf2230'), w = mat('#fdfdff', { roughness: 1 }); g.add(M(dome(.5), r, 0, .15, 0)); g.add(M(curve([[0, .8, 0], [.1, 1.4, .15], [.5, 1.7, .4], [.95, 1.35, .65]], .3), r)); g.add(M(cone(.9, 1), r, .04, 1.2, .04, .1, 0, -.12)); g.add(M(tor(.98, .19), w, 0, .2, 0, PI / 2)); g.add(M(sph(.28), w, 1, 1.12, .7)); },
  phones: g => { const d = mat('#20262e'), c = mat('#ff5c12'); g.add(M(tor(1.12, .09, PI), d, 0, .05, 0)); for (const s of [-1, 1]) { g.add(M(cyl(.42, .42, .26), c, s * 1.08, -.05, 0, 0, 0, PI / 2)); g.add(M(cyl(.3, .3, .3), d, s * 1.1, -.05, 0, 0, 0, PI / 2)); } },
  cowboy: g => { const m = mat('#9b6a3c', { side: D }); const b = cyl(1.75, 1.75, .08, 40), p = b.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) ** 2.4 * .17); b.computeVertexNormals(); g.add(M(b, m, 0, .38, 0)); g.add(M(cyl(.72, .98, 1), m, 0, .85, 0)); g.add(M(cyl(.985, 1.0, .16), mat('#3a2415'), 0, .5, 0)); const c = sph(.72); c.scale(.9, .3, 1); g.add(M(c, m, 0, 1.35, 0)); },
  top: g => { const m = mat('#171c24', { roughness: .4 }); g.add(M(cyl(1.5, 1.5, .08, 36), m, 0, .42, 0)); g.add(M(cyl(1.0, .92, 1.6, 36), m, 0, 1.2, 0)); g.add(M(cyl(.945, .945, .26, 36), mat('#cf2230'), 0, .6, 0)); },
  viking: g => { const m = mat('#9aa6b4', { metalness: .8, roughness: .35 }), h = mat('#efe3c6'); g.add(M(dome(.5), m, 0, .1, 0)); g.add(M(tor(1.03, .1), mat('#a9752d', { metalness: .6 }), 0, .14, 0, PI / 2)); g.add(M(box(.14, 1, .1), mat('#a9752d', { metalness: .6 }), 0, .65, -.93, -.5)); for (const s of [-1, 1]) { g.add(M(curve([[s * .95, .45, 0], [s * 1.45, .6, 0], [s * 1.7, 1.1, 0]], .19), h)); g.add(M(cone(.19, .75, 12), h, s * 1.72, 1.42, 0, 0, 0, s * .04)); } },
  wizard: g => { const m = mat('#4334a8', { side: D }), y = mat('#ffd23c', { emissive: '#8a6200' }); g.add(M(cyl(1.7, 1.7, .07, 36), m, 0, .4, 0)); g.add(M(cone(1.0, 1.7), m, 0, 1.25, 0)); g.add(M(cone(.42, 1.1), m, .16, 2.2, .1, .15, 0, -.35)); for (let i = 0; i < 6; i++) { const a = i * 2.1 - 1.5, h = i / 6, s = M(flat(star(5, .2, .09), .05), y, sin(a) * (.97 - h * .75), .62 + h * 1.2, -cos(a) * (.97 - h * .75)); s.rotation.y = PI - a; g.add(s); } },
  prop: g => { ['#e23d2e', '#ffd23c', '#1f7fe0', '#2f9e62', '#ff8a1f', '#6b4fd8'].forEach((c, i) => g.add(M(new THREE.SphereGeometry(1.05, 8, 12, i * PI / 3, PI / 3 + .02, 0, PI / 2), mat(c), 0, .12, 0))); g.add(M(cyl(.05, .05, .35, 8), mat('#333'), 0, 1.3, 0)); const p = new THREE.Group(); p.position.y = 1.5; for (const s of [-1, 1]) { const b = sph(.3); b.scale(2.1, .12, .6); p.add(M(b, mat(s > 0 ? '#e23d2e' : '#1f7fe0'), s * .6, 0, 0, s * .3)); } g.add(p); g.userData.spin = p; },
  halo: g => { g.add(M(tor(.72, .085), new THREE.MeshStandardMaterial({ color: '#ffe07a', emissive: '#ffc23a', emissiveIntensity: 1.6 }), 0, 1.65, 0, PI / 2 - .12)); },
  crown: g => { const m = mat('#ffc02e', { metalness: .85, roughness: .25, emissive: '#7a4a00', emissiveIntensity: .5, side: D }); g.add(M(cyl(1.02, .96, .5, 32, true), m, 0, .72, 0)); g.add(M(tor(.97, .07), m, 0, .48, 0, PI / 2)); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; g.add(M(cone(.27, .55, 4), m, sin(a) * .98, 1.2, -cos(a) * .98)); g.add(M(sph(.1, 10, 8), mat(['#e02b4b', '#1f9fe0', '#2fbf72'][i % 3], { roughness: .15 }), sin(a) * 1.02, .72, -cos(a) * 1.02)); } },
};
const pair = (g, f) => { for (const s of [-1, 1]) f(s); }, arms = (g, m) => { for (const s of [-1, 1]) g.add(M(box(.05, .08, 1), m, s * .92, .08, -.5)); };
const FACE = {
  nose: g => g.add(M(sph(.27), mat('#ee2436', { roughness: .25 }), 0, -.18, -1.12)),
  shades: g => { const m = mat('#12161c', { roughness: .15 }); for (const s of [-1, 1]) g.add(M(box(.72, .42, .1), m, s * .42, .08, -1.06)); g.add(M(box(.3, .1, .1), m, 0, .2, -1.06)); arms(g, m); },
  round: g => { const m = mat('#c98b2b', { metalness: .8, roughness: .3 }), l = mat('#bfe3f5', { transparent: true, opacity: .35, roughness: .05 }); for (const s of [-1, 1]) { g.add(M(tor(.32, .05), m, s * .42, .08, -1.08)); g.add(M(new THREE.CircleGeometry(.31, 24), l, s * .42, .08, -1.09, 0, PI)); } g.add(M(box(.22, .06, .06), m, 0, .12, -1.08)); arms(g, m); },
  ski: g => { const a = sph(.82); a.scale(1, .5, .45); g.add(M(a, mat('#e9eef4'), 0, .1, -.78)); const b = sph(.74); b.scale(1, .44, .42); g.add(M(b, mat('#e85a9b', { metalness: .8, roughness: .1, emissive: '#5a1238' }), 0, .1, -.9)); g.add(M(tor(1.0, .1), mat('#6b4fd8'), 0, .1, 0, PI / 2)); },
  tash: g => { for (const s of [-1, 1]) { g.add(M(curve([[0, -.38, -1.12], [s * .28, -.46, -1.14], [s * .55, -.42, -1.02], [s * .74, -.2, -.96]], .1), mat('#3a2415'))); } },
  beard: g => { const m = mat('#d8752c', { roughness: 1 }); for (let i = 0; i < 26; i++) { const a = -1.15 + 2.3 * ((i * .618) % 1), v = (i / 26); g.add(M(sph(.24, 9, 7), m, sin(a) * (.92 - v * .3), -.42 - v * .75, -cos(a) * (.95 - v * .12))); } },
  hero: g => { const b = sph(.99, 30, 16, 0, PI * 2, PI * .36, PI * .2), m = mat('#7a1fd1'); g.add(M(b, m, 0, .05, -.12)); for (const s of [-1, 1]) { const e = sph(.19); e.scale(1.3, .75, .4); g.add(M(e, mat('#fff', { emissive: '#99a', emissiveIntensity: .5 }), s * .4, .1, -1.05)); g.add(M(box(.09, .7, .05), m, s * .16, -.12, 1.0, .35, 0, s * .4)); } },
  stars: g => { const m = mat('#ff4f9a', { roughness: .2 }); for (const s of [-1, 1]) g.add(M(flat(star(5, .52, .25), .08), m, s * .5, .08, -1.14)); g.add(M(box(.3, .08, .08), m, 0, .12, -1.1)); arms(g, m); },
};
/* Back gear sits on the rider's back: origin between the shoulder blades, outwards is +z. */
const BACK = {
  pack: g => { g.add(M(new THREE.CapsuleGeometry(.17, .22, 6, 16), mat('#2f9e62'), 0, -.06, .13)); g.add(M(box(.24, .16, .1), mat('#25804e'), 0, -.16, .29)); g.add(M(cyl(.07, .07, .42, 14), mat('#ffb23c'), 0, .22, .14, 0, 0, PI / 2)); for (const s of [-1, 1]) g.add(M(box(.045, .4, .02), mat('#1b222b'), s * .15, .03, -.45)); },
  fin: g => g.add(M(flat([[0, -.26], [.42, -.2], [.3, -.05], [.36, .26], [.12, .16], [0, .06]], .06).translate(0, 0, -.03).rotateY(-PI / 2), mat('#5b7f9e'), 0, 0, 0)),
  cape: g => { const p = new THREE.PlaneGeometry(.62, .95, 6, 10); p.translate(0, -.475, 0); const m = M(p, mat('#c8202f', { side: D }), 0, .22, .05); m.userData.keep = 1; g.add(m); g.add(M(tor(.17, .035), mat('#ffc02e', { metalness: .8, roughness: .3 }), 0, .23, -.22, PI / 2)); g.userData.cloth = m; g.userData.base = p.attributes.position.array.slice(); },
  shell: g => { const s = sph(.36); s.scale(1, 1.2, .55); g.add(M(s, mat('#3f7d3a'), 0, -.04, .06)); const r = M(tor(.36, .05), mat('#e6d08f'), 0, -.04, .06); r.scale.set(1, 1.2, 1); g.add(r); for (const [x, y] of [[0, 0], [.17, .12], [-.17, .12], [.17, -.16], [-.17, -.16], [0, .27], [0, -.3]]) { const h = sph(.1, 6, 5); h.scale(1, 1, .5); g.add(M(h, mat('#2c5a2a', { flatShading: true }), x, y - .04, .06 + .2 * Math.sqrt(Math.max(0, 1 - (x / .36) ** 2 - (y / .43) ** 2)))); } },
  guitar: g => { const q = new THREE.Group(), w = mat('#d9722a', { roughness: .25 }); q.add(M(cyl(.2, .2, .09), w, 0, -.18, 0, PI / 2)); q.add(M(cyl(.155, .155, .09), w, 0, .06, 0, PI / 2)); q.add(M(cyl(.07, .07, .1), mat('#1b120b'), 0, -.03, .01, PI / 2)); q.add(M(box(.055, .62, .04), mat('#3a2415'), 0, .42, .02)); q.add(M(box(.1, .15, .05), mat('#1b120b'), 0, .78, .02)); q.rotation.z = -.6; q.position.z = .1; g.add(q); },
  balloons: g => { ['#e23d2e', '#ffd23c', '#1f7fe0', '#2fbf72', '#e85a9b'].forEach((c, i) => { const x = (i - 2) * .2, y = .85 + (i % 2) * .26 + .1 * (i === 2), z = .3 + (i % 3) * .1, b = sph(.17); b.scale(1, 1.2, 1); g.add(M(b, mat(c, { roughness: .2 }), x, y, z)); g.add(M(curve([[0, -.1, .04], [x * .5, .35, z * .8], [x, y - .2, z]], .006), mat('#fff'))); }); },
  butterfly: g => { g.userData.flap = []; for (const s of [-1, 1]) { const w = new THREE.Group(); const a = sph(.34); a.scale(1, .8, .05); const b = sph(.23); b.scale(1, .95, .06); w.add(M(a, mat('#ff8a1f'), s * .34, .2, 0, 0, 0, s * .4)); w.add(M(b, mat('#ff5c8a'), s * .27, -.2, 0, 0, 0, -s * .3)); for (const [x, y, r, c] of [[.42, .26, .11, '#fff3c4'], [.28, -.22, .08, '#fff3c4'], [.55, .36, .05, '#1b222b'], [.36, -.32, .045, '#1b222b']]) { const d = sph(r, 12, 8); d.scale(1, 1, .3); w.add(M(d, mat(c), s * x, y, .012)); } w.position.z = .08; g.add(w); g.userData.flap.push([w, s]); } },
  jet: g => { const m = mat('#c9d2dc', { metalness: .8, roughness: .25 }); for (const s of [-1, 1]) { g.add(M(cyl(.115, .115, .42), m, s * .14, -.02, .13)); g.add(M(sph(.115), mat('#e23d2e'), s * .14, .19, .13)); g.add(M(cyl(.07, .12, .1), mat('#1b222b'), s * .14, -.28, .13)); const f = M(cone(.075, .34, 12).rotateX(PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.4, .3) }), s * .14, -.49, .13); f.castShadow = false; f.userData.keep = 1; g.add(f); (g.userData.fire ||= []).push(f); } g.add(M(box(.16, .1, .08), mat('#1b222b'), 0, .04, .13)); },
  angel: g => { g.userData.flap = []; const m = mat('#fdfdff', { roughness: .9 }), m2 = mat('#dfe9f5', { roughness: .9 }); for (const s of [-1, 1]) { const w = new THREE.Group(); for (let i = 0; i < 9; i++) { const f = sph(.1); f.scale(.55, 2.6 + i * .16, .3); w.add(M(f, i % 2 ? m : m2, s * (.13 + i * .068), .12 + .1 * sin(i / 8 * PI) - i * .004, .01 * (i % 2), 0, 0, s * (.16 + i * .1))); } w.add(M(curve([[0, .1, 0], [s * .3, .36, 0], [s * .72, .32, 0]], .06), m)); w.position.z = .08; g.add(w); g.userData.flap.push([w, s]); } },
};
const paint = draw => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 1); return t; };
const rr = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, 128, 128); }, wrapDot = (x, px, py, f) => { for (const a of [-128, 0, 128]) for (const b of [-128, 0, 128]) f(px + a, py + b); };
const OUTFIT = {
  midnight: { a: '#24345f', b: '#1a2648', c: '#11182c' }, forest: { a: '#2f7d4c', b: '#256640', c: '#3b2c1f' }, gum: { a: '#ff7ab2', b: '#ff9dc7', c: '#7a4fd0' },
  race: { a: '#ffffff', b: '#e23d2e', c: '#1b222b', d: x => { rr(x, '#f7f9fb'); x.fillStyle = '#e23d2e'; x.fillRect(16, 0, 16, 128); x.fillRect(80, 0, 16, 128); x.fillStyle = '#1b222b'; x.fillRect(38, 0, 6, 128); x.fillRect(102, 0, 6, 128); } },
  camo: { a: '#fff', b: '#fff', c: '#fff', all: 1, d: x => { rr(x, '#74804f'); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (const c of ['#4a5733', '#a29a6a', '#2e3622']) { x.fillStyle = c; for (let i = 0; i < 9; i++) { const px = R() * 128, py = R() * 128, w = 10 + R() * 16, h = 6 + R() * 9; wrapDot(x, px, py, (a, b) => { x.beginPath(); x.ellipse(a, b, w, h, px, 0, 7); x.fill(); }); } } } },
  candy: { a: '#fff', b: '#fff', c: '#fff', all: 1, d: x => { rr(x, '#fff'); x.strokeStyle = '#d6202f'; x.lineWidth = 16; for (let i = -4; i < 8; i++) { x.beginPath(); x.moveTo(i * 42.67, 0); x.lineTo(i * 42.67 + 128, 128); x.stroke(); } } },
  leopard: { a: '#fff', b: '#fff', c: '#33241a', d: x => { rr(x, '#e8b25a'); let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const px = R() * 128, py = R() * 128, r = 5 + R() * 4; wrapDot(x, px, py, (a, b) => { x.fillStyle = '#b87a2c'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.strokeStyle = '#33211a'; x.lineWidth = 3.4; x.beginPath(); x.arc(a, b, r, px, px + 2.3); x.stroke(); x.beginPath(); x.arc(a, b, r, px + 3, px + 5.2); x.stroke(); }); } } },
  galaxy: { a: '#fff', b: '#fff', c: '#1a1446', d: x => { rr(x, '#181040'); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const px = R() * 128, py = R() * 128; wrapDot(x, px, py, (a, b) => { const g = x.createRadialGradient(a, b, 0, a, b, 34); g.addColorStop(0, ['#b43fd6aa', '#2f7ff0aa', '#ff4f9a88'][i % 3]); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(a - 36, b - 36, 72, 72); }); } for (let i = 0; i < 90; i++) { x.fillStyle = '#fff'; const r = R() * 1.7; x.fillRect(R() * 128, R() * 128, r + .4, r + .4); } } },
  gold: { a: '#ffc02e', b: '#ffc02e', c: '#e6a41c', metal: 1 },
};
const hsl = h => { const c = new THREE.Color().setHSL(h % 1, 1, .5); return [c.r * 1.1, c.g * 1.1, c.b * 1.1]; };
const pick = a => a[Math.random() * a.length | 0];
export const TRAIL = {
  blue: [() => pick([[.08, .4, 1.2], [.2, .7, 1.3]]), 'linear-gradient(135deg,#8fd2ff,#1f7fe0)'], green: [() => pick([[.15, 1, .1], [.5, 1.2, .1]]), 'linear-gradient(135deg,#c6ff5a,#35b81f)'], pink: [() => pick([[1.2, .15, .5], [1.2, .4, .8]]), 'linear-gradient(135deg,#ffc0dc,#ff4f9a)'],
  fire: [() => pick([[1.6, .3, .02], [1.6, .75, .05], [1.3, .1, .02]]), 'linear-gradient(135deg,#ffd23c,#ff3d12)'], confetti: [() => pick([[1.3, .1, .15], [1.3, .9, .05], [.1, .4, 1.3], [.1, 1, .3], [1.2, .2, .8]]), 'conic-gradient(#e23d2e 0 20%,#ffd23c 0 40%,#1f7fe0 0 60%,#2fbf72 0 80%,#e85a9b 0)'],
  gold: [() => pick([[1.5, .85, .08], [1.6, 1.1, .3]]), 'linear-gradient(135deg,#fff0a8,#d98e0c)'], rainbow: [t => hsl(t * .55), 'linear-gradient(135deg,#ff4a4a,#ffd23c,#3ddc6a,#3aa2ff,#b04bff)'],
};
export const SLOTS = [['hat', 'Hats'], ['face', 'Face'], ['outfit', 'Outfits'], ['back', 'Back'], ['trail', 'Trails']];
const L = (slot, s) => s.split(',').map(q => { const [id, name, cost] = q.split(':'); return { id, slot, name, cost: +cost }; });
export const ITEMS = [
  ...L('hat', 'party:Party hat:20,cap:Red cap:30,bunny:Bunny ears:50,santa:Santa hat:60,phones:Headphones:70,cowboy:Cowboy hat:80,top:Top hat:100,viking:Viking:120,wizard:Wizard hat:140,prop:Propeller:160,halo:Halo:220,crown:Crown:400'),
  ...L('face', 'nose:Clown nose:20,shades:Shades:30,round:Round specs:40,ski:Pink goggles:50,tash:Moustache:60,beard:Big beard:70,hero:Hero mask:80,stars:Star glasses:90'),
  ...L('outfit', 'midnight:Midnight:40,forest:Forest:40,gum:Bubblegum:50,race:Race stripes:90,camo:Camo:100,candy:Candy cane:110,leopard:Leopard:150,galaxy:Galaxy:220,gold:Solid gold:500'),
  ...L('back', 'pack:Backpack:40,fin:Shark fin:70,cape:Red cape:90,shell:Turtle shell:110,guitar:Guitar:120,balloons:Balloons:130,butterfly:Butterfly:160,jet:Jetpack:200,angel:Angel wings:260'),
  ...L('trail', 'blue:Blue powder:40,pink:Pink powder:60,green:Slime:80,fire:Fire:120,confetti:Confetti:180,gold:Gold dust:200,rainbow:Rainbow:250'),
];
export const itemById = (slot, id) => ITEMS.find(i => i.slot === slot && i.id === id);
const texs = {};
export function outfit(id) { const o = OUTFIT[id]; if (!o) return null; if (o.d) texs[id] ||= paint(o.d); return { ...o, map: texs[id] || null }; }
export function build(slot, id) { const g = new THREE.Group(); ({ hat: HAT, face: FACE, back: BACK })[slot][id](g); return g; }

export function dress(R, w = {}) {
  const [rh, yh, rf, yf] = headOf(R.id), cut = (root, tag) => { const l = []; root.traverse(o => { if (o.userData.tag === tag) l.push(o); }); l.forEach(o => o.removeFromParent()); };
  R.wear = [];
  if (w.hat) { cut(R.head, 'hat'); const g = build('hat', w.hat); g.scale.setScalar(rh); g.position.y = yh; R.head.add(g); R.wear.push(g); }
  if (w.face) { cut(R.head, 'face'); const g = build('face', w.face); g.scale.setScalar(rf); g.position.y = yf; R.head.add(g); R.wear.push(g); }
  if (w.back) { cut(R.torso, 'back');  const g = build('back', w.back); g.position.set(0, .4, { human: .15, pip: .2, beast: .27, juno: .19, volt: .17 }[R.type]); R.torso.add(g); R.wear.push(g); if (R.scarf) { R.scarf.removeFromParent(); R.scarf = null; } }
}
export function animateWear(R, t, sp, dt) {
  for (const g of R.wear || []) { const u = g.userData, k = Math.min(1, sp / 14);
    if (u.spin) u.spin.rotation.y += dt * (3 + sp * 1.2);
    if (u.flap) for (const [w, s] of u.flap) w.rotation.y = -s * (.35 + .3 * sin(t * (4 + k * 9)));
    if (u.fire) for (const f of u.fire) f.scale.y = .5 + k * .9 + Math.random() * .4;
    if (u.cloth) { const A = u.cloth.geometry.attributes.position, b = u.base; for (let i = 0; i < A.count; i++) { const q = -b[i * 3 + 1], x = b[i * 3]; A.setXYZ(i, x * (1 + q * .25), -q * (1 - k * .72) + sin(t * 12 - q * 8 + x * 3) * .07 * q * k, q * (.12 + k * .85) + sin(t * 9 - q * 6) * .03 * q); } A.needsUpdate = true; u.cloth.geometry.computeVertexNormals(); }
  }
}
/* Fold every group's own meshes into one vertex-coloured mesh, so a field of rivals stays cheap to draw. */
const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: D });
export function compact(root, skip = []) {
  const groups = []; root.traverse(o => { if (o.isGroup) groups.push(o); });
  for (const g of groups) {
    const ms = g.children.filter(o => o.isMesh && !skip.includes(o) && !o.userData.keep && !o.material.transparent && !(Array.isArray(o.material))), gs = []; if (ms.length < 1) continue;
    for (const m of ms) { m.updateMatrix(); let q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); const vc = q.attributes.color && m.material.vertexColors ? q.attributes.color : null; for (const k in q.attributes) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k); if (!vm.normalMap) { vm.normalMap = fabricN(); vm.normalScale.set(.6, .6); } q.applyMatrix4(m.matrix); const n = q.attributes.position.count, c = new Float32Array(n * 3), C = m.material.color; for (let i = 0; i < n; i++) { c[i * 3] = Math.min(1.5, C.r) * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = Math.min(1.5, C.g) * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = Math.min(1.5, C.b) * (vc ? vc.getZ(i) : 1); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); gs.push(q); m.removeFromParent(); m.geometry.dispose(); }
    const o = new THREE.Mesh(mergeGeometries(gs), vm); o.castShadow = o.receiveShadow = true; g.add(o);
  }
}
/* Shop thumbnails, drawn once with the game's own renderer. */
const thumbs = {};
export function thumb(renderer, it) {
  const key = it.slot + it.id; if (thumbs[key]) return thumbs[key]; if (it.slot === 'trail') return null;
  let g; if (it.slot === 'outfit') { const o = outfit(it.id), m = c => mat(c, { map: o.map, metalness: o.metal ? .5 : 0, roughness: o.metal ? .3 : .7, normalMap: fabricN() }); g = new THREE.Group(); g.add(M(new THREE.CapsuleGeometry(.25, .34, 6, 18), m(o.a), 0, 0, 0)); for (const s of [-1, 1]) { g.add(M(new THREE.CapsuleGeometry(.08, .34, 6, 12), m(o.b), s * .35, -.02, 0, 0, 0, s * .28)); g.add(M(new THREE.CapsuleGeometry(.1, .3, 6, 12), o.all ? m(o.c) : mat(o.c), s * .13, -.52, 0)); } } else g = build(it.slot, it.id);
  return snap(renderer, key, g, it.slot === 'back' ? 1 : -1);
}
export function snap(renderer, key, g, z, view = [1.5, 1.1, 4.3], zoom = 1) {
  if (thumbs[key]) return thumbs[key]; if (typeof g === 'function') g = g();
  const S = 112, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 50); sc.add(new THREE.HemisphereLight('#fff', '#b8c8dc', 2.2)); const d = new THREE.DirectionalLight('#fff', 2.8); sc.add(d);
  sc.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 / zoom; cam.position.set(c.x + z * r * view[0], c.y + r * view[1], c.z + z * r * view[2]); cam.lookAt(c); d.position.copy(cam.position).add(new THREE.Vector3(-2, 4, 0));
  const rt = new THREE.WebGLRenderTarget(S * 2, S * 2, { samples: 4 }), px = new Uint8Array(S * S * 16), cc = new THREE.Color(), al = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, S * 2, S * 2, px); renderer.setRenderTarget(null); renderer.setClearColor(cc, al); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const x = cv.getContext('2d'), im = x.createImageData(S * 2, S * 2), W = S * 2; for (let y = 0; y < W; y++) for (let i = 0; i < W; i++) { const a = ((W - 1 - y) * W + i) * 4, o = (y * W + i) * 4, k = px[a + 3] / 255 || 1; for (let q = 0; q < 3; q++) im.data[o + q] = 255 * Math.min(1, px[a + q] / 255 / k) ** (1 / 2.2); im.data[o + 3] = px[a + 3]; } x.putImageData(im, 0, 0);
  g.traverse(o => o.geometry && o.geometry.dispose()); return thumbs[key] = cv.toDataURL();
}

/* Same idea for the player, but materials and textures stay: join only what shares a material. */
export function batch(root) {
  const groups = []; root.traverse(o => { if (o.isGroup) groups.push(o); });
  for (const g of groups) { const by = new Map(); for (const o of g.children) if (o.isMesh && !o.userData.keep && !o.userData.tag && !o.material.transparent && !o.children.length) { const k = o.material.uuid + o.castShadow; by.has(k) ? by.get(k).push(o) : by.set(k, [o]); }
    for (const ms of by.values()) { if (ms.length < 2) continue; const vc = ms[0].material.vertexColors, gs = ms.map(m => { m.updateMatrix(); const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k) && !(vc && k === 'color')) q.deleteAttribute(k); return q.applyMatrix4(m.matrix); }), o = new THREE.Mesh(mergeGeometries(gs), ms[0].material); o.castShadow = ms[0].castShadow; o.receiveShadow = true; ms.forEach(m => { m.removeFromParent(); m.geometry.dispose(); }); g.add(o); } }
}
