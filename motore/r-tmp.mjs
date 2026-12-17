import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync } from 'node:fs';
const video = JSON.parse(readFileSync('/tmp/campionario.json'));
const serveUrl = await bundle({ entryPoint: '/home/claude/fb.vid/motore/src/index.ts' });
const comp = await selectComposition({ serveUrl, id: 'Documentario', inputProps: { video }, browserExecutable: '/usr/bin/google-chrome' });
let t = 0; const out = [];
for (const s of video.scene) { out.push(Math.round((t + s.durata * 0.7) * 30)); t += s.durata - 0.4; }
for (const [k, f] of out.entries()) await renderStill({ composition: comp, serveUrl, inputProps: { video }, frame: f, output: `/tmp/cp_${k}.jpg`, imageFormat: 'jpeg', scale: 0.5, browserExecutable: '/usr/bin/google-chrome' });
console.log('ok');
