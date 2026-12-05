#!/usr/bin/env node
// reelkit render: timeline.json + scenes.js + voice.wav -> build/<slug>.mp4
//
//   node reelkit/render.mjs projects/<slug>              full render (1080x1920, 30fps)
//   node reelkit/render.mjs projects/<slug> --stills     one still per shot + contact sheet (fast QA)
//   node reelkit/render.mjs projects/<slug> --at 12.5    single frame -> build/frame.png
//   options: --fps 30  --workers 4  --from 10 --to 20 (partial)  --draft (540x960, fast)
//
// Footage reels ("style": {"background": "video"} + build/base.mp4 from reelkit/assemble.py):
// scenes.js + captions are rendered on a transparent page and composited over the footage.
//
// Each frame is produced by calling window.seek(t) in the player, so output is
// deterministic and frame-exact; nothing depends on wall-clock time.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rm, access, readdir } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

// KIT: the folder that holds reelkit/ (this repo, or the plugin root when installed as a plugin).
// WORK: the user's working folder, which holds projects/. Usually the same folder.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = process.cwd();
const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const projArg = args.find(a => !a.startsWith('--') && !/^[\d.]+$/.test(a));
if (!projArg) { console.error('usage: node reelkit/render.mjs projects/<slug> [--stills|--at T|--draft]'); process.exit(1); }
const projAbs = path.resolve(projArg), proj = path.relative(WORK, projAbs).split(path.sep).join('/');
if (proj.startsWith('..')) { console.error('run from a folder that contains the project (cd to the repo/workspace root)'); process.exit(1); }
const build = path.join(projAbs, 'build'), slug = path.basename(projAbs);
const fps = +flag('fps', 30), draft = !!flag('draft', false);
const workers = +flag('workers', Math.max(1, Math.min(6, os.cpus().length)));
const scale = draft ? 0.5 : +flag('scale', 1);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.wav': 'audio/wav' };
const server = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const base = p.startsWith('/reelkit/') ? ROOT : WORK, f = path.join(base, p);
    if (!f.startsWith(base)) throw 0;
    const body = await readFile(f);
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const script = JSON.parse(await readFile(path.join(projAbs, 'script.json'), 'utf8').catch(() => '{}'));
const baseVideo = path.join(build, 'base.mp4');
const overlay = script.style?.background === 'video';
if (overlay) await access(baseVideo).catch(() => { console.error(`style.background is "video" but ${baseVideo} is missing — run: python3 ${path.relative(WORK, path.join(ROOT, 'reelkit', 'assemble.py'))} ${proj}`); process.exit(1); });
const url = `http://127.0.0.1:${server.address().port}/reelkit/player/index.html?project=${encodeURIComponent(proj)}${overlay ? '&overlay=1' : ''}`;

const tl = JSON.parse(await readFile(path.join(build, 'timeline.json'), 'utf8').catch(() => { console.error(`missing ${build}/timeline.json — run: python3 reelkit/voice.py ${proj}`); process.exit(1); }));
const browser = await chromium.launch({ args: ['--disable-gpu', '--font-render-hinting=none', '--disable-lcd-text'] });

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: scale });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.ready === true || window.renderError, null, { timeout: 30000 });
  const err = await page.evaluate(() => window.renderError);
  if (err) { console.error('player error:\n' + err); await browser.close(); server.close(); process.exit(1); }
  return { page, errs };
}
const shotFrame = async (page, t, opts = {}) => {
  const ok = await page.evaluate(t => { try { return window.seek(t); } catch (e) { return String(e.stack || e); } }, t);
  if (ok !== true) throw new Error(`frame t=${t.toFixed(3)}: ${ok}`);
  if (overlay) {   // transparent PNG; stills are composited over the footage frame for QA
    const png = await page.screenshot({ type: 'png', omitBackground: true });
    if (!opts.path) return png;
    const tmp = opts.path + '.ov.png'; await writeFile(tmp, png);
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', t.toFixed(3), '-i', baseVideo, '-i', tmp, '-filter_complex', '[0:v]scale=1080:1920[b];[b][1:v]overlay=0:0', '-frames:v', '1', opts.path]);
    await rm(tmp); return;
  }
  return page.screenshot({ type: opts.type || 'jpeg', quality: opts.type === 'png' ? undefined : 93, path: opts.path });
};

try {
  await mkdir(build, { recursive: true });
  if (flag('at', null) !== null) {
    const { page, errs } = await openPage();
    const out = path.join(build, 'frame.png');
    await shotFrame(page, +flag('at'), { type: 'png', path: out });
    console.log(out); if (errs.length) console.log('console:\n' + [...new Set(errs)].join('\n'));
  } else if (flag('stills', false)) {
    const { page, errs } = await openPage();
    const dir = path.join(build, 'stills'); await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
    const k = +flag('k', 0.6);
    for (const [i, s] of tl.shots.entries()) {
      const t = s.start + (s.end - s.start) * k;
      await shotFrame(page, t, { type: 'jpeg', path: path.join(dir, `${String(i).padStart(2, '0')}_${s.scene}.jpg`) });
    }
    const cols = 6, rows = Math.ceil(tl.shots.length / cols);
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-pattern_type', 'glob', '-i', path.join(dir, '*.jpg'), '-vf', `scale=270:-1,tile=${cols}x${rows}:padding=6:color=0x111111`, '-frames:v', '1', path.join(build, 'contact.jpg')]);
    console.log(`stills -> ${dir}\ncontact sheet -> ${path.join(build, 'contact.jpg')}`);
    if (errs.length) console.log('console:\n' + [...new Set(errs)].join('\n'));
  } else if (flag('remux', false)) {
    // audio-only change (mastering, music, sfx): keep the rendered picture, rebuild the sound
    const video = path.join(build, `${slug}.mp4`), mix = path.join(build, 'mix.wav'), tmp = path.join(build, `${slug}.remux.mp4`);
    await access(video).catch(() => { throw new Error(`no ${video} yet — run a full render first`); });
    const aArgs = [path.join(ROOT, 'reelkit', 'audio.py'), projAbs];
    if (flag('no-bed', false)) aArgs.push('--no-bed');
    if (flag('no-sfx', false)) aArgs.push('--no-sfx');
    if (spawnSync('python3', aArgs, { stdio: 'inherit' }).status) throw new Error('audio mix failed');
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', video, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', tmp], { stdio: 'inherit' });
    if (r.status) throw new Error('remux failed');
    await rm(video); await (await import('node:fs/promises')).rename(tmp, video);
    console.log(`video (new audio) -> ${video}`);
  } else {
    const t0 = +flag('from', 0), t1 = Math.min(+flag('to', tl.duration), tl.duration);
    const f0 = Math.round(t0 * fps), f1 = Math.round(t1 * fps), N = f1 - f0;
    const per = Math.ceil(N / workers), segs = [];
    const segDir = path.join(build, 'segments'); await rm(segDir, { recursive: true, force: true }); await mkdir(segDir, { recursive: true });
    let done = 0; const start = Date.now();
    const tick = setInterval(() => { const el = (Date.now() - start) / 1000; process.stdout.write(`\r  frames ${done}/${N}  ${(done / el).toFixed(1)} fps  eta ${Math.max(0, (N - done) / Math.max(done / el, .1)).toFixed(0)}s   `); }, 1000);
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const a = f0 + w * per, b = Math.min(f1, a + per); if (a >= b) return;
      const out = path.join(segDir, `seg_${String(w).padStart(2, '0')}.mp4`); segs[w] = out;
      const { page } = await openPage();
      const input = overlay
        ? ['-ss', (a / fps).toFixed(4), '-t', ((b - a) / fps).toFixed(4), '-i', baseVideo, '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
           '-filter_complex', `[0:v]fps=${fps},scale=1080:1920,setsar=1[b];[1:v]scale=1080:1920:flags=lanczos[o];[b][o]overlay=0:0:eof_action=pass`]
        : ['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1080:1920:flags=lanczos'];
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', ...input, '-frames:v', String(b - a), '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'medium', '-crf', draft ? '26' : String(flag('crf', 22)), '-pix_fmt', 'yuv420p', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = new Promise((res, rej) => ff.on('close', c => c ? rej(new Error('ffmpeg exited ' + c)) : res()));
      for (let f = a; f < b; f++) {
        const buf = await shotFrame(page, f / fps);
        if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        done++;
      }
      ff.stdin.end(); await closed; await page.close();
    }));
    clearInterval(tick); process.stdout.write(`\r  frames ${N}/${N} in ${((Date.now() - start) / 1000).toFixed(0)}s            \n`);

    // audio: mastered voice + music bed (generated or music.*) + paper SFX, -14 LUFS (reelkit/audio.py)
    const mix = path.join(build, 'mix.wav');
    const aArgs = [path.join(ROOT, 'reelkit', 'audio.py'), projAbs, '--from', String(t0), '--to', String(t1)];
    if (flag('no-bed', false)) aArgs.push('--no-bed');
    if (flag('no-sfx', false)) aArgs.push('--no-sfx');
    const ar = spawnSync('python3', aArgs, { stdio: 'inherit' });
    if (ar.status) throw new Error('audio mix failed');
    const list = path.join(segDir, 'list.txt');
    await writeFile(list, segs.filter(Boolean).map(s => `file '${s}'`).join('\n'));
    const outName = flag('out', null) || (draft ? `${slug}_draft.mp4` : (t0 || t1 < tl.duration ? `${slug}_${t0}-${t1}.mp4` : `${slug}.mp4`));
    const out = path.join(build, outName);
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
    if (r.status) throw new Error('final mux failed');
    await rm(segDir, { recursive: true, force: true });
    console.log(`video -> ${out}`);
  }
} finally {
  await browser.close(); server.close();
}
