import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/game.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2021', legalComments: 'none' });
const F = [['500', 'normal'], ['600', 'normal'], ['800', 'italic']].map(([w, s]) => `@font-face{font-family:"Barlow Condensed";font-weight:${w};font-style:${s};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-${s}.woff2`).toString('base64')}) format("woff2")}`).join('\n');
const h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => F).replace('/*JS*/', () => '/* Three.js (MIT, threejs.org) is bundled below, so the game runs offline. */\n' + r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync('index.html', h); console.log((h.length / 1e6).toFixed(2) + ' MB');
