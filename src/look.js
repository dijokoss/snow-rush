import * as THREE from 'three';
import { merge, propGeos, makeNoise, clamp, rng } from './world.js';
import { dressMat, forest, resort, hut } from './trees.js';
import { woodT } from './tex.js';
const { sin, cos, PI, floor, abs, max, min, hypot } = Math;

export const ENVS = [
  { id: 'bluebird', name: 'Bluebird Peak', note: 'Clear sky, fast piste', grade: .345, trees: 1, lanterns: false, sun: [.62, .56, -.72], sunC: '#fff0d6', sunI: 3.5, hemi: ['#86b4ee', '#c2d4ea', 1.55], top: '#0d4ba6', mid: '#4c94dd', hor: '#c4dcf0', fog: '#bcd5ea', cloud: .5, cloudC: '#ffffff', flakes: 700, snow: '#f3f7fc', exposure: 1.5, wind: 2, swatch: 'linear-gradient(#1c62bd,#8fc1ec 55%,#f2f7fc 56%)' },
  { id: 'ember', name: 'Ember Ridge', note: 'Sunset, long shadows', grade: .36, trees: 1.25, lanterns: false, sun: [-.52, .27, -.8], sunC: '#ffc793', sunI: 3.9, hemi: ['#8fa8dc', '#b9bccb', 1.5], top: '#28508f', mid: '#8f9cc0', hor: '#ffd0a0', fog: '#e3c6b4', cloud: .62, cloudC: '#ffd2ae', flakes: 700, snow: '#f6f5fa', exposure: 1.4, wind: 3, swatch: 'linear-gradient(#34457f,#c9809a 40%,#ffc189 55%,#f6e6e2 56%)' },
  { id: 'aurora', name: 'Aurora Pass', note: 'Night run by lantern', grade: .35, trees: 1.1, lanterns: true, sun: [.45, .62, -.55], sunC: '#a9c6ff', sunI: 1.5, hemi: ['#3f62b0', '#34507e', 1.15], top: '#040a1f', mid: '#0b2346', hor: '#214b6e', fog: '#17375a', cloud: .16, cloudC: '#6f8fb8', flakes: 1300, snow: '#e6efff', exposure: 1.9, wind: 2, night: 1, swatch: 'linear-gradient(#050c24,#1f7f78 40%,#214b6e 55%,#b9cdf0 56%)' },
  { id: 'whiteout', name: 'Whiteout Basin', note: 'Storm, steep and icy', grade: .39, trees: .8, lanterns: true, sun: [.2, .8, -.5], sunC: '#dfe8f2', sunI: 1.5, hemi: ['#b9c9db', '#dbe4ee', 1.9], top: '#8b9fb6', mid: '#a9bacb', hor: '#cbd7e3', fog: '#c3d0dd', cloud: 1, cloudC: '#dbe3ec', flakes: 6000, snow: '#f2f6fb', exposure: 1.45, wind: 13, storm: 1, swatch: 'linear-gradient(#8b9fb6,#cbd7e3 55%,#f2f6fb 56%)' },
  { id: 'everest', name: 'Everest', note: '8,849 m, above the clouds', grade: .4, trees: 0, bare: 1, lanterns: false, sun: [-.5, .52, -.7], sunC: '#fff4e2', sunI: 4.3, hemi: ['#6f9fe6', '#c6d8ee', 1.35], top: '#03163f', mid: '#1c5cb0', hor: '#a5cbee', fog: '#d3e2f0', cloud: .22, cloudC: '#ffffff', flakes: 2400, snow: '#f5f8fd', exposure: 1.45, wind: 11, peakY: -420, rockC: '#4c4a4c', swatch: 'linear-gradient(#04194a,#2a6cc0 45%,#d3e2f0 55%,#f5f8fd 56%)' },
];

function noiseTex(size = 512) {
  // tileable height field; rg = slope, b = fine sparkle, a = height
  const h = new Float32Array(size * size), nn = makeNoise(77), r = rng(4);
  const per = (x, y, f) => { const a = x / size, b = y / size, q = (u, v) => nn(u * f, v * f); return q(a, b) * (1 - a) * (1 - b) + q(a - 1, b) * a * (1 - b) + q(a, b - 1) * (1 - a) * b + q(a - 1, b - 1) * a * b; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = per(x, y, 4) + .5 * per(x, y, 9.3) + .28 * per(x, y, 21) + .16 * per(x, y, 47) + .1 * per(x, y, 97);
  const d = new Uint8Array(size * size * 4), H = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = (y * size + x) * 4; d[o] = clamp(128 + (H(x + 1, y) - H(x - 1, y)) * 1050, 0, 255); d[o + 1] = clamp(128 + (H(x, y + 1) - H(x, y - 1)) * 1050, 0, 255); d[o + 2] = r() * 255; d[o + 3] = clamp(128 + H(x, y) * 95, 0, 255); }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function label(text, bg, fg, checker) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 128);
  if (checker) for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { if (i > 7 && i < 24) continue; x.fillStyle = (i + j) % 2 ? '#11161c' : '#fff'; x.fillRect(i * 32, j * 32, 32, 32); }
  x.fillStyle = fg; x.font = 'italic 800 104px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .7 });
}

export function makeMaterials(renderer) {
  const FO = forest(renderer), RS = resort(merge);
  const tex = noiseTex(), time = { value: 0 };
  const patchSnow = (m) => {
    m.userData.u = { uTex: { value: tex }, uRock: { value: new THREE.Color('#59606b') }, uSpark: { value: 1 }, uGr: { value: 1 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP; varying vec2 vAP; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAP=aP;\n#ifdef USE_INSTANCING\nvWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(instanceMatrix)*normal);\n#else\nvWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal);\n#endif\n');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAP; varying vec3 vWP; varying vec3 vWN; uniform sampler2D uTex; uniform vec3 uRock; uniform float uSpark, uGr; float gRock=0.; float gTrk=0.;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 tA=texture2D(uTex,vWP.xz*.031), tB=texture2D(uTex,vWP.xz*.23), tC=texture2D(uTex,vWP.xz*.0061);
          gRock=smoothstep(.80,.66,abs(vWN.y)+(tA.a-.5)*.42+(tC.a-.5)*.22)*smoothstep(26.,70.,vAP.y);
          diffuseColor.rgb=mix(diffuseColor.rgb*(.955+.09*tC.a),uRock*(.55+.9*tA.a),gRock);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float dist=length(vViewPosition); float near=1.-smoothstep(10.,90.,dist), off=smoothstep(-1.,6.,vAP.y);
            vec4 tD=texture2D(uTex,vWP.xz*1.13+.31);
            vec2 g=(tA.rg-.5)*(.34+off*.4+gRock*1.6)+(tB.rg-.5)*(.24+off*.34+gRock*.7)*near+(tD.rg-.5)*.3*(1.-smoothstep(3.,26.,dist));
            // wind ripples off the piste
            float wr=vWP.x*1.9+vWP.z*3.1+(tB.a-.5)*5.+(tA.a-.5)*14.; g+=vec2(.5,.85)*cos(wr)*.10*off*smoothstep(.42,.62,tC.a)*(1.-smoothstep(20.,70.,dist));
            float groom=(1.-smoothstep(-3.,1.5,vAP.y))*uGr, cf=1.-smoothstep(9.,55.,dist), cw=fwidth(vAP.x)*17.;
            float worn=smoothstep(.36,.62,tB.a*.5+tA.a*.5);
            g.x+=groom*cf*(.08+.13*worn)*sin(vAP.x*17.)*clamp(1.4-cw,0.,1.);
            // seams between groomer passes
            float sm=abs(mod(vAP.x+2.7,5.4)-2.7); g.x+=groom*.2*(1.-smoothstep(0.,.13,sm))*sign(mod(vAP.x+2.7,5.4)-2.7)*(1.-smoothstep(25.,80.,dist));
            // earlier skiers: pairs of carved lines
            float tk=0.; for(int i=0;i<4;i++){ float fi=float(i); float cx=sin(vWP.z*(.055+.013*fi)+fi*2.1)*(3.+fi)+sin(vWP.z*.017+fi*4.)*4.+(fi-1.5)*3.6; float q=vAP.x-cx; float a=abs(abs(q)-.13); float w=.045+fwidth(q)*.7; float ln=(1.-smoothstep(w*.4,w,a))*clamp(.05/w*1.3,0.,1.); tk+=ln; g.x+=ln*sign(abs(q)-.13)*sign(q)*.55; }
            gTrk=tk*groom*(1.-smoothstep(20.,90.,dist)); g.x*=1.;
            normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)).xyz); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float dist=length(vViewPosition); vec3 V=normalize(vViewPosition);
            diffuseColor.rgb*=1.; vec4 sp=texture2D(uTex,vWP.xz*1.35+V.xy*.3);
            float s=smoothstep(.988,1.,sp.b)*(1.-smoothstep(5.,30.,dist))*(1.-gRock);
            totalEmissiveRadiance+=vec3(1.,.98,.94)*s*2.2*uSpark; }`)
        .replace('#include <opaque_fragment>', `outgoingLight*=1.-.28*gTrk;
          #if NUM_DIR_LIGHTS > 0
          { vec3 L=directionalLights[0].direction, V=normalize(vViewPosition); float fw=pow(max(dot(-V,L),0.),3.); float gl=pow(1.-max(dot(normal,V),0.),3.); outgoingLight+=directionalLights[0].color*diffuseColor.rgb*(1.-gRock)*(.035*fw+.05*gl*fw); }
          #endif
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'snow2'; return m;
  };
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    time, tex, geo: { ...propGeos(), ...FO.geo, ...RS },
    snow: patchSnow(std({ color: '#f3f7fc', roughness: .86 })),
    snowDS: patchSnow(std({ color: '#f3f7fc', roughness: .86, side: THREE.DoubleSide })),
    snowRamp: patchSnow(std({ color: '#d3e6fa', roughness: .8, side: THREE.DoubleSide })),
    snowPlain: std({ color: '#eef5fc', roughness: .8 }),
    tree: FO.near, dress: dressMat(time), treeFar: FO.far, cable: std({ color: '#1d2126', roughness: .5 }), hut: hut(), vcol: std({ vertexColors: true, roughness: .75 }),
    rock: (() => { const m = std({ vertexColors: true, roughness: .95 }); m.onBeforeCompile = s => { s.uniforms.uTex = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp; varying vec3 vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position; vRn=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp; varying vec3 vRn; uniform sampler2D uTex;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 ra=abs(vRn); vec2 rp=ra.x>ra.y&&ra.x>ra.z?vRp.yz:(ra.y>ra.z?vRp.xz:vRp.xy); vec4 r1=texture2D(uTex,rp*.33),r2=texture2D(uTex,rp*1.3); diffuseColor.rgb*=.55+.6*r1.a+.35*(r2.a-.5);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vec3((r1.rg-.5)*1.1+(r2.rg-.5)*.8,0.));'); }; m.customProgramCacheKey = () => 'rock'; return m; })(),
    iceBlock: std({ color: '#a9d8ee', roughness: .16, metalness: 0, emissive: '#0d3a55', emissiveIntensity: .5 }),
    serac: std({ vertexColors: true, roughness: .34, emissive: '#0b2f45', emissiveIntensity: .35 }),
    iceCave: std({ color: '#6fa9c9', roughness: .3, side: THREE.DoubleSide, flatShading: true, emissive: '#1f5878', emissiveIntensity: .55 }),
    ice: std({ color: '#86bcd8', roughness: .07, metalness: .12, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }),
    paint: std({ color: '#1f63d6', roughness: .8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    box: std({ color: '#ff6a1f', roughness: .35, side: THREE.DoubleSide }), railPaint: std({ color: '#e9f1f8', metalness: .8, roughness: .25, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    flag: std({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, .8) }), lantern: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, 1.1) }),
    coin: std({ color: '#ffc02e', metalness: .85, roughness: .24, emissive: '#c97800', emissiveIntensity: .55 }),
    gate: std({ color: '#ff6a1f', roughness: .55 }), gateFinish: std({ color: '#1a2230', roughness: .55 }),
    lblCP: label('CHECKPOINT', '#ff6a1f', '#fff'), lblStart: label('SNOW RUSH', '#ff6a1f', '#fff'), lblFinish: label('FINISH', '#1a2230', '#fff', true),
    boost: new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: time }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: '#include <common>\n#include <fog_pars_vertex>\nattribute vec2 aP; varying vec2 v; void main(){ v=aP; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition; vFogDepth=-mvPosition.z; }',
      fragmentShader: '#include <common>\n#include <fog_pars_fragment>\nuniform float t; varying vec2 v; void main(){ float c=fract(v.y*3.+abs(v.x-.5)*1.5-t*1.6); float a=smoothstep(.0,.06,c)*smoothstep(.55,.48,c); float e=smoothstep(0.,.05,v.x)*smoothstep(1.,.95,v.x); gl_FragColor=vec4(mix(vec3(.9,.10,.0),vec3(1.25,.26,.0),a),(a*.7+.3)*e);\n#include <fog_fragment>\n}',
    }),
  };
  return M;
}

/* ---------- sky dome and distant range ---------- */
export class Sky {
  constructor(M) {
    this.group = new THREE.Group();
    this.u = { sunDir: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, cloudC: { value: new THREE.Color() }, cloud: { value: .5 }, night: { value: 0 }, storm: { value: 0 }, t: M.time, tex: { value: M.tex }, snowC: { value: new THREE.Color() } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4800, 48, 32), new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir,sunC,top,mid,hor,fogC,cloudC; uniform float cloud,night,storm,t; uniform sampler2D tex;
      float fb(vec2 p){ return texture2D(tex,p).a*.52+texture2D(tex,p*2.13+.17).a*.27+texture2D(tex,p*4.7+.4).a*.14+texture2D(tex,p*9.9).a*.07; }
      void main(){ vec3 v=normalize(d); float y=v.y; float s=max(dot(v,sunDir),0.);
        vec3 c=mix(hor,mid,smoothstep(.0,.26,y)); c=mix(c,top,smoothstep(.16,.75,y)); c=mix(fogC,c,smoothstep(-.03,.07,y));
        c+=sunC*(pow(s,7.)*.13+pow(s,60.)*.28+pow(s,900.)*2.2)*(1.-storm*.85)*(1.-night*.6);
        c+=sunC*smoothstep(.9992,.99985,s)*(night>.5?5.:26.)*(1.-storm);
        if(night>.5&&y>0.){ vec2 q=v.xz/(abs(y)+.35); vec4 st=texture2D(tex,q*1.1); float st2=smoothstep(.988,1.,st.b)*step(.45,texture2D(tex,q*3.).a); c+=vec3(.8,.9,1.)*st2*1.1*smoothstep(.02,.2,y);
          vec2 w=v.xz/(y+.22); float b=texture2D(tex,vec2(w.x*.05+t*.0016,w.y*.045)).a+.35*texture2D(tex,vec2(w.x*.17-t*.003,w.y*.06)).a; float band=smoothstep(.09,.0,abs(b-.72)); float ray=.55+.9*texture2D(tex,vec2(w.x*.9+t*.004,w.y*.05)).a;
          c+=mix(vec3(.05,.95,.5),vec3(.42,.2,.95),smoothstep(.18,.62,y))*band*ray*smoothstep(.05,.2,y)*smoothstep(1.,.45,y)*.62; }
        if(y>.0){ vec2 p=v.xz/(y+.16)*.085+vec2(t*.0009,t*.0004); float n=fb(p); float k=smoothstep(.62-cloud*.22,.86-cloud*.18,n)*smoothstep(.02,.16,y);
          float lit=clamp(.72+(n-fb(p+sunDir.xz*.014))*5.5,.35,1.25); vec3 cc=mix(cloudC*vec3(.66,.73,.86),cloudC,lit)*(1.+pow(s,10.)*.5); c=mix(c,cc,k*.88); }
        gl_FragColor=vec4(c,1.); }`,
    }));
    dome.frustumCulled = false; dome.renderOrder = -10; this.dome = dome; this.group.add(dome);

    // ring of peaks
    const nA = 900, rings = 30, pos = [], nn = makeNoise(31), idx = [];
    const ridge = (x, y) => { let a = 1, f = 1, s = 0, w = 1; for (let o = 0; o < 6; o++) { let n = 1 - abs(nn(x * f + o * 7, y * f)) * 1.55; n = max(n, 0); n *= (.35 + .65 * n) * w; w = clamp(n * 1.8, 0, 1); s += n * a; f *= 2.05; a *= .5; } return s; };
    for (let r = 0; r <= rings; r++) for (let a = 0; a <= nA; a++) {
      const th = a / nA * PI * 2, q = r / rings, R = 2300 + q * 2300, x = sin(th) * R, z = cos(th) * R, env = sin(min(1, q * 1.25) * PI) ** .7;
      const big = .55 + .65 * (nn(cos(th) * 1.7 + 4, sin(th) * 1.7) + .5); const h = -520 + env * ridge(x * .00082 + 3, z * .00082) * 640 * big;
      pos.push(x, h, z); if (r < rings && a < nA) { const o = r * (nA + 1) + a; idx.push(o, o + 1, o + nA + 1, o + 1, o + nA + 2, o + nA + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.peaks = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 n,p; void main(){ n=normal; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 n,p; uniform vec3 sunDir,sunC,top,mid,fogC,snowC; uniform float night,storm; uniform sampler2D tex;
      void main(){ vec3 N=normalize(n); if(N.y<0.)N=-N; vec4 a=texture2D(tex,p.xz*.0011+p.y*.0007), b=texture2D(tex,p.xz*.0052+p.y*.003); vec4 e=texture2D(tex,p.xz*.019+p.y*.011); N=normalize(N+vec3(a.r-.5,0.,a.g-.5)*1.3+vec3(b.r-.5,0.,b.g-.5)*1.2+vec3(e.r-.5,0.,e.g-.5)*.7);
        float rock=smoothstep(.72,.58,N.y+(b.a-.5)*.5+(e.a-.5)*.3); vec3 alb=mix(snowC,vec3(.13,.14,.17)*(.7+.7*e.a),rock); float l=max(dot(N,sunDir),0.);
        vec3 c=alb*(sunC*l*(night>.5?.42:1.1)+mix(mid,top,.35)*(.62+.3*N.y)); float dd=length(p.xz);
        float hz=clamp(.30+.32*smoothstep(1900.,4300.,dd)+storm*.42,0.,.97); hz=mix(1.,hz,smoothstep(-300.,150.,p.y)); gl_FragColor=vec4(mix(c,fogC,hz),1.); }`,
    }));
    this.peaks.frustumCulled = false; this.peaks.renderOrder = -9; this.group.add(this.peaks);
  }
  apply(E) {
    this.peaks.position.y = E.peakY || 0; const u = this.u; u.sunDir.value.set(...E.sun).normalize(); u.sunC.value.set(E.sunC); for (const k of ['top', 'mid', 'hor', 'cloudC']) u[k].value.set(E[k]); u.fogC.value.set(E.fog); u.cloud.value = E.cloud; u.night.value = E.night || 0; u.storm.value = E.storm || 0; u.snowC.value.set(E.snow);
    if (E.night) u.sunC.value.multiplyScalar(.8);
  }
}

/* ---------- falling snow, stretched into streaks by speed ---------- */
export class Flakes {
  constructor(maxN = 6000) {
    const g = new THREE.InstancedBufferGeometry(), r = rng(8), s = new Float32Array(maxN * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < maxN * 4; i++) s[i] = r(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4));
    this.u = { off: { value: new THREE.Vector3() }, rel: { value: new THREE.Vector3() }, box: { value: 46 }, shut: { value: .012 }, col: { value: new THREE.Color() }, op: { value: .9 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform vec3 off,rel; uniform float box,shut; varying vec2 q; varying float al;
      void main(){ vec3 p=mod(seed.xyz*box+off,box)-box*.5; vec4 a=viewMatrix*vec4(cameraPosition+p,1.); vec3 vv=(viewMatrix*vec4(rel,0.)).xyz; vec4 b=a+vec4(vv*shut,0.);
        float d=-a.z; if(d<1.1||-b.z<.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec2 sa=a.xy/-a.z, sb=b.xy/-b.z, dir=sb-sa; float L=length(dir); dir=L>1e-5?dir/L:vec2(0.,1.); float sz=(.018+.028*seed.w)*(.7+.3*min(d,4.));
        vec2 n=vec2(-dir.y,dir.x); vec4 m=mix(a,b,position.y); m.xy+=n*position.x*sz+dir*(position.y*2.-1.)*sz; gl_Position=projectionMatrix*m; q=vec2(position.x,position.y*2.-1.);
        al=smoothstep(box*.5,box*.28,length(p))*smoothstep(1.1,3.5,d)/(1.+L*2.2); }`,
      fragmentShader: 'varying vec2 q; varying float al; uniform vec3 col; uniform float op; void main(){ float a=(1.-q.x*q.x)*(1.-q.y*q.y*q.y*q.y)*al*op; if(a<.01) discard; gl_FragColor=vec4(col,a); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.g = g; this.wind = new THREE.Vector3(); this.acc = new THREE.Vector3();
  }
  apply(E, k) { this.g.instanceCount = floor(E.flakes * k); this.wind.set(E.wind * .7, -2.2 - (E.storm ? 4 : 0), E.wind * .5); this.u.col.value.set(E.night ? '#b8ccee' : '#ffffff').multiplyScalar(E.night ? .8 : 1.15); this.u.op.value = E.storm ? .8 : .9; }
  tick(dt, cam, vel) {
    const B = this.u.box.value; this.acc.addScaledVector(this.wind, dt); const o = this.u.off.value, m = v => ((v % B) + B) % B;
    o.set(m(this.acc.x - cam.x), m(this.acc.y - cam.y), m(this.acc.z - cam.z)); this.u.rel.value.copy(this.wind).sub(vel); this.u.shut.value = .010 + min(.016, vel.length() * .0003);
  }
}

/* ---------- snow spray ---------- */
export class Spray {
  constructor(N = 1600) {
    this.N = N; this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.a = new Float32Array(N * 4); this.k = new Float32Array(N); this.head = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage)); this.kc = new Float32Array(N * 3).fill(1); g.setAttribute('c', new THREE.BufferAttribute(this.kc, 3));
    this.u = { col: { value: new THREE.Color() }, res: { value: 900 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 a; attribute vec3 c; uniform float res; varying float al; varying vec3 vc; void main(){ vec4 m=viewMatrix*vec4(position,1.); float t=clamp(a.x/max(a.y,.001),0.,1.); al=a.x>0.?pow(t,1.3)*a.w*smoothstep(.4,2.,-m.z):0.; vc=c; gl_Position=projectionMatrix*m; gl_PointSize=min(a.z*(1.+(1.-t)*1.9)*res/max(-m.z,.3),190.); if(al<=0.) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: 'uniform vec3 col; varying float al; varying vec3 vc; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float s=(1.-r); gl_FragColor=vec4(col*vc*(.86+.2*(-q.y)),s*s*al); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  emit(x, y, z, vx, vy, vz, life, size, alpha = .7, grav = 9, c) {
    const i = this.head = (this.head + 1) % this.N, a = this.a; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); a[i * 4] = a[i * 4 + 1] = life; a[i * 4 + 2] = size; a[i * 4 + 3] = alpha; this.k[i] = grav;
    if (c) this.kc.set(c, i * 3); else this.kc.fill(1, i * 3, i * 3 + 3); this.cd = true;
  }
  burst(x, y, z, n, sp, size, vx = 0, vz = 0, c, grav) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * sp; this.emit(x, y, z, vx + cos(a) * r, Math.random() * sp * .9 + 1, vz + sin(a) * r, .5 + Math.random() * .8, size * (.5 + Math.random()), .8, grav ?? 9, c); } }
  tick(dt) {
    const { p, v, a, k, N } = this, dr = Math.exp(-1.8 * dt);
    for (let i = 0; i < N; i++) if (a[i * 4] > 0) { a[i * 4] -= dt; const o = i * 3; v[o + 1] -= k[i] * dt; v[o] *= dr; v[o + 1] *= dr; v[o + 2] *= dr; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; }
    const g = this.mesh.geometry.attributes; g.position.needsUpdate = g.a.needsUpdate = true; if (this.cd) { g.c.needsUpdate = true; this.cd = false; }
  }
}

/* ---------- carved trail behind the sled ---------- */
export class Trail {
  constructor(N = 700) {
    this.N = N; this.n = 0; this.pos = new Float32Array(N * 6); this.dat = new Float32Array(N * 6); const idx = new Uint32Array((N - 1) * 6);
    for (let i = 0; i < N - 1; i++) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('q', new THREE.BufferAttribute(this.dat, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), dark: { value: new THREE.Color('#6f94c4') }, lite: { value: new THREE.Color('#ffffff') } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -12,
      vertexShader: '#include <common>\n#include <fog_pars_vertex>\nattribute vec3 q; varying vec3 v; varying float vd; void main(){ v=q; vec4 mvPosition=viewMatrix*vec4(position,1.); vd=-mvPosition.z; gl_Position=projectionMatrix*mvPosition; vFogDepth=-mvPosition.z; }',
      fragmentShader: '#include <common>\n#include <fog_pars_fragment>\nuniform vec3 dark,lite; varying vec3 v; varying float vd; void main(){ float x=v.x; float g=smoothstep(.13,.05,abs(abs(x)-.62)); float r=smoothstep(.1,.02,abs(abs(x)-.82)); float m=smoothstep(.62,.3,abs(x))*.22; float a=(g*.85+m*1.3)*v.y; float b=r*.55*v.y; gl_FragColor=vec4(mix(dark,lite,b/max(a+b,.001)),max(a,b)*smoothstep(150.,60.,vd));\n#include <fog_fragment>\n}',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.reset();
  }
  reset() { this.n = 0; this.g.setDrawRange(0, 0); this.last = null; }
  add(x, y, z, rx, ry, rz, a) {
    if (this.last && hypot(x - this.last[0], z - this.last[1]) < .5) return; this.last = [x, z];
    const { pos, dat, N } = this; if (this.n >= N) { const cut = 160; pos.copyWithin(0, cut * 6); dat.copyWithin(0, cut * 6); this.n -= cut; }
    const o = this.n * 6, w = .52; pos.set([x - rx * w, y - ry * w, z - rz * w, x + rx * w, y + ry * w, z + rz * w], o); dat.set([-1, a, 0, 1, a, 0], o); this.n++;
    this.g.setDrawRange(0, max(0, this.n - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.q.needsUpdate = true;
  }
}

/* ---------- lens and film: ambient occlusion, bloom, sun shafts, tone map ---------- */
const FS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.level = 2; this.samples = 4;
    const T = () => ({ value: null }), sm = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    this.u = { t: T(), dep: T(), ao: T(), b1: T(), b2: T(), sh: T(), aoOn: { value: 1 }, blOn: { value: 1 }, blur: { value: 0 }, vig: { value: .3 }, flash: { value: 0 }, sun: { value: new THREE.Vector3(.5, .5, 0) }, sunC: { value: new THREE.Color() }, asp: { value: 1 }, px: { value: new THREE.Vector2() }, time: { value: 0 }, grain: { value: .03 }, warm: { value: new THREE.Color(1, 1, 1) } };
    this.mAO = sm({ dep: T(), pi: { value: new THREE.Matrix4() }, p: { value: new THREE.Matrix4() }, asp: { value: 1 } }, `varying vec2 v; uniform sampler2D dep; uniform mat4 pi,p; uniform float asp;
      vec3 P(vec2 u){ vec4 q=pi*vec4(u*2.-1.,texture2D(dep,u).r*2.-1.,1.); return q.xyz/q.w; }
      void main(){ vec3 c=P(v); float z=-c.z; if(z>120.){ gl_FragColor=vec4(1.,z,0.,1.); return; } vec3 n=normalize(cross(dFdx(c),dFdy(c))); float R=.95; float rs=R*p[1][1]*.5/z; rs=min(rs,.16); float a0=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283; float o=0.;
        for(int i=0;i<11;i++){ float k=(float(i)+.6)/11.; float a=a0+float(i)*2.4; vec3 q=P(v+vec2(cos(a)/asp,sin(a))*rs*k)-c; float d=length(q); o+=max(0.,dot(q,n)/(d+1e-3)-.16-z*.0016)*(1.-smoothstep(R*.5,R*1.7,d)); }
        gl_FragColor=vec4(mix(clamp(1.-o/11.*2.3,0.,1.),1.,smoothstep(60.,120.,z)),z,0.,1.); }`);
    this.mDown = sm({ t: T(), px: { value: new THREE.Vector2() }, th: { value: 1 }, ex: { value: 1 } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float th,ex; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*px; vec3 s=min(texture2D(t,v+o).rgb*ex,vec3(14.)); if(th>0.){ float l=max(s.r,max(s.g,s.b)); s*=max(0.,l-th)/max(l,1e-3); } c+=s; } gl_FragColor=vec4(c*.25,1.); }');
    this.mBlur = sm({ t: T(), d: { value: new THREE.Vector2() } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.1964; c+=(texture2D(t,v+d*1.411).rgb+texture2D(t,v-d*1.411).rgb)*.2969; c+=(texture2D(t,v+d*3.294).rgb+texture2D(t,v-d*3.294).rgb)*.0945; c+=(texture2D(t,v+d*5.176).rgb+texture2D(t,v-d*5.176).rgb)*.0104; gl_FragColor=vec4(c,1.); }');
    this.mShaft = sm({ dep: T(), sun: this.u.sun, asp: this.u.asp }, 'varying vec2 v; uniform sampler2D dep; uniform vec3 sun; uniform float asp; void main(){ vec2 s=(sun.xy-v)/20.*.9; float a=0.,w=1.; float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec2 u=v+s*j; for(int i=0;i<20;i++){ u+=s; float k=step(.99999,texture2D(dep,clamp(u,0.,1.)).r); vec2 q=(u-sun.xy)*vec2(asp,1.); a+=k*w*exp(-dot(q,q)*9.); w*=.95; } gl_FragColor=vec4(vec3(a/14.*sun.z),1.); }');
    this.mOut = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: FS, fragmentShader: `varying vec2 v; uniform sampler2D t,dep,ao,b1,b2,sh; uniform float aoOn,blOn,blur,vig,flash,asp,time,grain; uniform vec3 sun,sunC,warm; uniform vec2 px;
      void main(){ vec2 c=v-vec2(.5,.47); float r2=dot(c,c); vec3 s=texture2D(t,v).rgb;
        if(blur>.002){ float k=blur*smoothstep(.03,.38,r2); vec3 a=s; float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int i=1;i<8;i++){ a+=texture2D(t,v-c*k*(float(i)-j)/7.).rgb; } s=a/8.; }
        if(aoOn>.5){ vec4 m=texture2D(ao,v); float w=1.,o=m.r; for(int i=0;i<8;i++){ vec2 q=vec2(i==0||i==3||i==5?-1.:(i==1||i==6?0.:1.),i<3?-1.:(i<5?0.:1.)); vec4 g=texture2D(ao,v+q*px*2.2); float e=exp(-abs(g.g-m.g)*2.5); o+=g.r*e; w+=e; } o/=w; s*=mix(vec3(.30,.40,.56),vec3(1.),o); }
        if(blOn>.5){ s+=texture2D(b1,v).rgb*.055+texture2D(b2,v).rgb*.075; s+=sunC*texture2D(sh,v).r*.34; }
        if(sun.z>.01){ vec2 q=(v-sun.xy)*vec2(asp,1.); float d=length(q); s+=sunC*sun.z*(.06/(1.+d*d*30.)+.02/(1.+d*9.)); }
        s*=warm; s*=1.-vig*smoothstep(.12,.62,r2); s+=flash;
        gl_FragColor=vec4(max(s,0.),1.);
        #include <tonemapping_fragment>
        vec3 e=gl_FragColor.rgb; float y=dot(e,vec3(.2126,.7152,.0722)); e=mix(vec3(y),e,1.32); e=pow(max(e,0.),vec3(1.16))*1.07; gl_FragColor.rgb=e;
        #include <colorspace_fragment>
        float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor.rgb+=n*grain*(1.-.6*gl_FragColor.g);
      }` });
    this.size(4, 4, 4);
  }
  size(w, h, samples) {
    for (const k of ['rt', 'ao', 'q1', 'q1b', 'q2', 'q2b', 'sh']) this[k]?.dispose(); const H = THREE.HalfFloatType, mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(max(1, a | 0), max(1, b | 0), { type: H, depthBuffer: false, ...o }); this.samples = samples;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: H, samples }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.ao = mk(w / 2, h / 2); this.q1 = mk(w / 4, h / 4); this.q1b = mk(w / 4, h / 4); this.q2 = mk(w / 16, h / 16); this.q2b = mk(w / 16, h / 16); this.sh = mk(w / 4, h / 4);
    const u = this.u; u.t.value = this.rt.texture; u.dep.value = this.mAO.uniforms.dep.value = this.mShaft.uniforms.dep.value = this.rt.depthTexture; u.ao.value = this.ao.texture; u.b1.value = this.q1.texture; u.b2.value = this.q2.texture; u.sh.value = this.sh.texture; u.asp.value = this.mAO.uniforms.asp.value = w / h; u.px.value.set(1 / w, 1 / h); this.w = w; this.h = h;
  }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r, u = this.u; r.setRenderTarget(this.rt); r.render(scene, cam); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; u.aoOn.value = this.level > 1 ? 1 : 0; u.blOn.value = this.level > 0 ? 1 : 0;
    if (this.level > 1) { this.mAO.uniforms.pi.value.copy(cam.projectionMatrixInverse); this.mAO.uniforms.p.value.copy(cam.projectionMatrix); this.pass(this.mAO, this.ao); }
    if (this.level > 0) { const D = this.mDown.uniforms, B = this.mBlur.uniforms; D.ex.value = r.toneMappingExposure; D.t.value = this.rt.texture; D.px.value.set(1 / this.w, 1 / this.h); D.th.value = 2.1; this.pass(this.mDown, this.q1); B.t.value = this.q1.texture; B.d.value.set(4 / this.w, 0); this.pass(this.mBlur, this.q1b); B.t.value = this.q1b.texture; B.d.value.set(0, 4 / this.h); this.pass(this.mBlur, this.q1);
      D.ex.value = 1; D.t.value = this.q1.texture; D.px.value.set(4 / this.w, 4 / this.h); D.th.value = 0; this.pass(this.mDown, this.q2); B.t.value = this.q2.texture; B.d.value.set(16 / this.w, 0); this.pass(this.mBlur, this.q2b); B.t.value = this.q2b.texture; B.d.value.set(0, 16 / this.h); this.pass(this.mBlur, this.q2); this.pass(this.mShaft, this.sh); }
    this.pass(this.mOut, null); r.shadowMap.autoUpdate = au;
  }
}
