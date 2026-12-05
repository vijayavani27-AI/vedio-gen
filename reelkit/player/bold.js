// bold.js — the full-bleed "bold" kit: kinetic typography, counters, charts, icons.
//
// For reels with "style": {"layout": "full"} (scene = whole 1080 x 1920 frame).
// Same contract as paper.js: every helper returns an SVG string, scenes are
// pure functions of time, no randomness without a seed.
//
// Safe zones on Instagram / TikTok / Shorts: keep text inside x 60..960 and
// y 250..1500 (top has the account bar, bottom has caption + buttons, the
// right edge has like/comment icons). Pop captions sit at y ~1300 by default.
import { clamp, lerp, seg, ease, ep, rng, sway, bezier, spring, g, rect, circle, path, line, draw, esc, mark, typeOn, countUp } from './paper.js';
export { clamp, lerp, seg, ease, ep, rng, sway, bezier, spring, g, rect, circle, path, line, draw, esc, mark, typeOn, countUp };

export const W = 1080, H = 1920;
const n = v => +(+v).toFixed(2);

// ---------------------------------------------------------------- themes
// One background family, one ink, ONE loud accent (+ a second for "bad"/contrast).
export const THEMES = {
  night: { bg: '#101014', bg2: '#1C1C23', ink: '#F5F2EA', mute: '#7F7D88', line: '#2E2E38', accent: '#FFD23F', accent2: '#FF5A4E', good: '#3DDC97' },
  cream: { bg: '#F2EDE3', bg2: '#E6DFD1', ink: '#151412', mute: '#8A8378', line: '#D3CBBB', accent: '#FF4D2E', accent2: '#2F5BEA', good: '#1E9E62' },
  ocean: { bg: '#0B1F33', bg2: '#12304D', ink: '#EAF4FF', mute: '#7D96AD', line: '#1F4466', accent: '#5CE1E6', accent2: '#FF7A59', good: '#7CF29C' },
  ember: { bg: '#1A0F0C', bg2: '#2A1813', ink: '#FFF1E6', mute: '#A08779', line: '#3B241C', accent: '#FF8A3D', accent2: '#FFD23F', good: '#9BE564' },
  mint:  { bg: '#E9F5EF', bg2: '#D5EBDF', ink: '#0F2A1E', mute: '#6E8C7E', line: '#BFD9CB', accent: '#00A86B', accent2: '#FF5A4E', good: '#00A86B' },
};
export let T = { ...THEMES.night };
/** pick a theme for the whole reel: theme('cream') or theme({ ...THEMES.night, accent: '#7CF' }) */
export const theme = x => (T = { ...(typeof x === 'string' ? THEMES[x] : x) });

// ---------------------------------------------------------------- text measurement
const FONTS = { Anton: [400, 1.0], Inter: [800, 1.0], Plex: [500, 1.0] };
let ctx;
/** width in px of str at size (browser canvas, same fonts as the frame) */
export function measure(str, { size = 100, font = 'Anton', weight } = {}) {
  ctx = ctx || document.createElement('canvas').getContext('2d');
  ctx.font = `${weight ?? FONTS[font]?.[0] ?? 400} ${size}px ${font}`;
  return ctx.measureText(String(str)).width;
}
/** largest font size <= max at which str fits in maxW */
export const fit = (str, maxW, { max = 220, min = 40, font = 'Anton', weight } = {}) =>
  clamp(Math.floor(max * Math.min(1, maxW / Math.max(1, measure(str, { size: max, font, weight })))), min, max);

/** plain display text. upper=true uppercases; stroke adds a dark outline for text over busy art */
export function word(str, x, y, { size = 120, font = 'Anton', weight, fill = T.ink, anchor = 'middle', upper = font === 'Anton', ls = 0, o, stroke } = {}) {
  const s = upper ? String(str).toUpperCase() : String(str), w = weight ?? FONTS[font]?.[0] ?? 400;
  return `<text x="${n(x)}" y="${n(y)}" font-family="${font}" font-size="${n(size)}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}"${stroke ? ` stroke="${stroke}" stroke-width="${n(size * .1)}" paint-order="stroke" stroke-linejoin="round"` : ''}${o != null ? ` opacity="${n(clamp(o))}"` : ''}>${esc(s)}</text>`;
}

// ---------------------------------------------------------------- kinetic typography
const norm = w => w.toLowerCase().replace(/[^\p{L}\p{N}\p{M}']/gu, '');
/** Match the words of `text` to spoken word times in the shot (s.words), in order.
 *  A token "shown|spoken" displays `shown` when `spoken` is said: "37×|thirty-seven", "1%|one".
 *  "|percent" (empty shown) consumes a spoken word without drawing anything. */
export function timeWords(s, text) {
  const spoken = s.words || [];
  if (!text) return spoken.map(x => ({ w: x.w, t: x.s, e: x.e }));
  const out = []; let j = 0, last = 0;
  for (const tok of String(text).split(/\s+/).filter(Boolean)) {
    const [shown, said = shown] = tok.includes('|') ? tok.split('|') : [tok];
    let k = j; while (k < spoken.length && norm(spoken[k].w) !== norm(said)) k++;
    let w;
    if (k < spoken.length && norm(said)) { w = { w: shown, t: spoken[k].s, e: spoken[k].e }; last = spoken[k].s; j = k + 1; }
    else w = { w: shown, t: last + (out.length ? 0.06 : 0), e: last + .3 };   // not spoken: appear with the previous word
    if (shown) out.push(w);
  }
  return out;
}

/**
 * Words appear exactly when spoken, wrapped into an auto-sized block.
 *   kinetic(s)                                  -> the shot's own spoken words
 *   kinetic(s, { text: 'Get 1% better', accent: ['1%'], y: 800 })
 * opts: x, y (block centre), maxW, maxLines, max/min size, font, upper, lineH, align,
 *   enter 'pop'|'rise'|'slide'|'type'|'blur', accent [words], accentStyle 'color'|'marker'|'underline'|'circle',
 *   color, accentColor, active (spoken word glows), from (seconds offset), exit (seconds: fade the block out from here),
 *   stroke (outline colour — use over footage, e.g. 'rgba(0,0,0,.85)')
 */
export function kinetic(s, o = {}) {
  const { x = 540, y = 900, maxW = 900, maxLines = 4, max = 190, min = 64, font = 'Anton', weight, upper = font === 'Anton',
    lineH = 1.02, align = 'center', enter = 'pop', accent = [], accentStyle = 'color', color = T.ink, accentColor = T.accent,
    active = false, from = 0, exit, markColor, stroke } = o;
  const ws = timeWords(s, o.text).map(w => ({ ...w, t: w.t + from, txt: upper ? w.w.toUpperCase() : w.w }));
  if (!ws.length) return '';
  const acc = new Set(accent.map(norm));
  // biggest size that wraps into <= maxLines
  let size = max, lines;
  for (; size >= min; size -= 4) {
    lines = []; let cur = [], cw = 0; const sp = measure(' ', { size, font, weight });
    for (const w of ws) { const ww = measure(w.txt, { size, font, weight });
      if (cur.length && cw + sp + ww > maxW) { lines.push({ ws: cur, w: cw }); cur = []; cw = 0; }
      cw += (cur.length ? sp : 0) + ww; cur.push({ ...w, ww }); }
    lines.push({ ws: cur, w: cw });
    if (lines.length <= maxLines && lines.every(l => l.w <= maxW)) break;
  }
  const lh = size * lineH, top = y - (lines.length * lh) / 2 + size * .82, sp = measure(' ', { size, font, weight });
  const fade = exit != null ? 1 - ep(s.t, exit, exit + .25) : 1;
  let under = '', over = '';
  lines.forEach((L, li) => {
    let cx = align === 'left' ? x - maxW / 2 : align === 'right' ? x + maxW / 2 - L.w : x - L.w / 2;
    const by = top + li * lh;
    for (const w of L.ws) {
      const dt = s.t - w.t, isAcc = acc.has(norm(w.w));
      if (dt >= -0.001) {
        let k = 1, tx = 0, ty = 0, sc = 1, op = 1;
        if (enter === 'pop') { k = spring(dt, { damping: 13 }); sc = .55 + .45 * k; op = clamp(dt / .06); }
        else if (enter === 'rise') { k = ease.expo(clamp(dt / .35)); ty = (1 - k) * size * .5; op = clamp(dt / .12); }
        else if (enter === 'slide') { k = ease.expo(clamp(dt / .35)); tx = (1 - k) * -80; op = clamp(dt / .12); }
        else if (enter === 'blur') { k = ease.expo(clamp(dt / .3)); sc = 1.25 - .25 * k; op = k; }
        const on = active && s.t >= w.t && s.t < w.e + .05;
        const fill = !isAcc ? color : accentStyle === 'marker' ? (o.markText || T.bg) : accentStyle === 'color' ? accentColor : color;
        const ox = cx + w.ww / 2, oy = by - size * .35;
        if (isAcc && accentStyle !== 'color') under += mark(cx, by - size * .82, w.ww, size * .9, clamp((dt - .05) / .35),
          { kind: accentStyle, color: markColor || accentColor, sw: Math.max(6, size * .07) });
        over += g(`<text x="${n(cx + w.ww / 2)}" y="${n(by)}" font-family="${font}" font-size="${size}" font-weight="${weight ?? FONTS[font]?.[0] ?? 400}" fill="${fill}" text-anchor="middle"${stroke ? ` stroke="${stroke}" stroke-width="${n(size * .1)}" paint-order="stroke" stroke-linejoin="round"` : ''}>${esc(w.txt)}</text>`,
          { x: tx, y: ty, s: sc * (on ? 1.06 : 1), ox, oy, o: op });
      }
      cx += w.ww + sp;
    }
  });
  // markers go under the text, circles/underlines over it
  const behind = accentStyle === 'marker' ? under : '', front = accentStyle === 'marker' ? '' : under;
  return g(behind + over + front, { o: fade });
}

/** one huge word or number that slams in (scale from 1.4 with a spring). t = seconds since it appears */
export function slam(str, x, y, t, { size, maxW = 940, font = 'Anton', fill = T.ink, upper = true, max = 420 } = {}) {
  if (t < 0) return '';
  const s = upper ? String(str).toUpperCase() : String(str), sz = size ?? fit(s, maxW, { max, font });
  const k = spring(t, { damping: 15, stiffness: 260 });
  return g(word(s, x, y + sz * .35, { size: sz, font, fill, upper: false }), { s: 1.4 - .4 * k, ox: x, oy: y, o: clamp(t / .05) });
}

// ---------------------------------------------------------------- backgrounds
let gid = 0;
/** full-frame background. kind: 'plain' | 'glow' (soft drifting light) | 'grid' | 'dots' | 'split' (top/bottom halves) */
export function backdrop(t = 0, { kind = 'glow', c1 = T.bg, c2 = T.bg2, glow = T.accent, glowO = .16 } = {}) {
  let out = `<rect x="-300" y="-300" width="${W + 600}" height="${H + 600}" fill="${c1}"/>`;
  if (kind === 'glow') {
    const id = 'bg' + (gid++ % 9999), gx = 540 + Math.sin(t * .35) * 220, gy = 760 + Math.cos(t * .27) * 260;
    out += `<radialGradient id="${id}" cx="${n(gx)}" cy="${n(gy)}" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${glow}" stop-opacity="${glowO}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`
      + `<rect x="-300" y="-300" width="${W + 600}" height="${H + 600}" fill="url(#${id})"/>`;
  } else if (kind === 'grid') {
    let d = ''; const off = (t * 12) % 90;
    for (let x = -90; x <= W + 90; x += 90) d += `M${n(x + off)} -100V${H + 100}`;
    for (let y = -90; y <= H + 90; y += 90) d += `M-100 ${n(y + off)}H${W + 100}`;
    out += `<path d="${d}" stroke="${c2}" stroke-width="2" fill="none"/>`;
  } else if (kind === 'dots') {
    let d = ''; for (let y = 30; y < H; y += 60) for (let x = 30; x < W; x += 60) d += `M${x} ${y}h.01`;
    out += `<path d="${d}" stroke="${c2}" stroke-width="7" stroke-linecap="round"/>`;
  } else if (kind === 'split') out += rect(-300, H / 2, W + 600, H, c2);
  return out;
}

// ---------------------------------------------------------------- small parts
/** rounded label chip */
export function pill(str, x, y, { size = 44, fill = T.accent, color = T.bg, font = 'Inter', pad = 26, anchor = 'middle', o } = {}) {
  const w = measure(str, { size, font }) + pad * 2, h = size * 1.55, x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return g(rect(x0, y - h / 2, w, h, fill, { rx: h / 2 }) + word(str, x0 + w / 2, y + size * .36, { size, font, fill: color, upper: false }), { o: o ?? 1 });
}
/** countdown / list row: big accent number + text. p = entrance 0..1 */
export function listRow(num, str, x, y, p, { size = 84, numColor = T.accent, color = T.ink, maxW = 760 } = {}) {
  if (p <= 0) return '';
  const k = ease.expo(clamp(p)), sz = Math.min(size, fit(str, maxW, { max: size, font: 'Inter' }));
  return g(word(String(num), x, y + size * .38, { size: size * 1.5, fill: numColor, anchor: 'middle' })
    + word(str, x + size * .9, y + sz * .36, { size: sz, font: 'Inter', fill: color, anchor: 'start', upper: false }), { x: (1 - k) * -60, o: clamp(p * 3) });
}
/** progress bar (e.g. "3 of 5" or the reel's own progress) */
export const progress = (p, { x = 90, y = 230, w = 900, h = 14, fill = T.accent, track = T.line } = {}) =>
  rect(x, y, w, h, track, { rx: h / 2 }) + rect(x, y, Math.max(h, w * clamp(p)), h, fill, { rx: h / 2 });
/** before/after or myth/truth split. p reveals the right side */
export function versus(left, right, p, { y = 700, colL = T.accent2, colR = T.good, labL = 'MYTH', labR = 'TRUTH', size = 70 } = {}) {
  const k = ease.expo(clamp(p));
  const side = (lab, txt, cx, col, o) => g(pill(lab, cx, y - 140, { fill: col, color: T.bg, size: 40 })
    + kineticStatic(txt, cx, y + 40, { maxW: 430, size, color: T.ink }), { o });
  return side(labL, left, 285, colL, 1) + line(540, y - 220, 540, y - 220 + 640 * k, T.line, 6) + side(labR, right, 795, colR, k);
}
/** static wrapped text block (no timing) */
export function kineticStatic(str, x, y, { maxW = 900, size = 90, font = 'Inter', weight, color = T.ink, lineH = 1.15, upper = false } = {}) {
  const words = String(upper ? str.toUpperCase() : str).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && measure(t, { size, font, weight }) > maxW) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const top = y - (lines.length - 1) * size * lineH / 2 + size * .35;
  return lines.map((l, i) => word(l, x, top + i * size * lineH, { size, font, weight, fill: color, upper: false })).join('');
}

// ---------------------------------------------------------------- charts (draw on as p goes 0 -> 1)
/** vertical bars. data: [{label, value, color?}], values count up with the bar */
export function bars(data, p, { x = 120, y = 1250, w = 840, h = 700, max, gap = .28, color = T.accent, fmt = v => countUp(0, v, 1), labelSize = 44, valueSize = 64, stagger = .12 } = {}) {
  const M = max ?? Math.max(...data.map(d => d.value)), bw = w / data.length, inner = bw * (1 - gap);
  let out = line(x - 10, y, x + w + 10, y, T.mute, 4);
  data.forEach((d, i) => {
    const pp = ease.expo(clamp((p - i * stagger) / Math.max(.2, 1 - stagger * (data.length - 1)))), bh = h * (d.value / M) * pp;
    const bx = x + i * bw + (bw - inner) / 2;
    out += rect(bx, y - bh, inner, bh, d.color || color, { rx: 14 });
    out += word(d.label, bx + inner / 2, y + labelSize * 1.4, { size: labelSize, font: 'Inter', fill: T.mute, upper: false });
    if (pp > .02) out += word(fmt(d.value * pp), bx + inner / 2, y - bh - 24, { size: valueSize, fill: T.ink });
  });
  return out;
}
/** line chart from data points [[x, y], ...]; draws on with a glowing head dot. returns svg */
export function lineChart(pts, p, { x = 110, y = 500, w = 860, h = 700, xr, yr, color = T.accent, sw = 12, area = true, grid = true, dot = true, label } = {}) {
  const X = xr || [Math.min(...pts.map(q => q[0])), Math.max(...pts.map(q => q[0]))];
  const Y = yr || [Math.min(0, ...pts.map(q => q[1])), Math.max(...pts.map(q => q[1]))];
  const P = pts.map(([a, b]) => [x + (a - X[0]) / (X[1] - X[0]) * w, y + h - (b - Y[0]) / (Y[1] - Y[0]) * h]);
  // cut the polyline at fraction p of its length
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const target = L.at(-1) * clamp(p), vis = [P[0]];
  for (let i = 1; i < P.length; i++) { if (L[i] <= target) vis.push(P[i]); else { const f = (target - L[i - 1]) / (L[i] - L[i - 1]); vis.push([lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]); break; } }
  const d = 'M' + vis.map(q => q.map(n).join(' ')).join(' L'), head = vis.at(-1);
  let out = '';
  if (grid) for (let i = 0; i <= 4; i++) out += line(x, y + h * i / 4, x + w, y + h * i / 4, T.line, 3);
  if (area && vis.length > 1) out += `<path d="${d} L${n(head[0])} ${y + h} L${n(P[0][0])} ${y + h}Z" fill="${color}" opacity=".16"/>`;
  out += path(d, 'none', { stroke: color, sw });
  if (dot && p > 0) out += circle(head[0], head[1], sw * 2.6, color, { o: .25 }) + circle(head[0], head[1], sw * 1.3, color);
  if (label && p > .02) {   // label(p, dataX, dataY) gets the live value under the head dot
    const dx = X[0] + (head[0] - x) / w * (X[1] - X[0]), dy = Y[0] + (y + h - head[1]) / h * (Y[1] - Y[0]);
    out += word(typeof label === 'function' ? label(p, dx, dy) : label, head[0] - 26, head[1] - 46, { size: 72, fill: T.ink, anchor: 'end' });
  }
  return out;
}
/** donut / ring meter: frac 0..1 of the ring is filled as p goes 0 -> 1 */
export function donut(frac, p, { cx = 540, cy = 820, r = 300, sw = 70, color = T.accent, track = T.line, label, labelSize = 150 } = {}) {
  const f = clamp(frac * ease.expo(clamp(p)));
  const arc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" pathLength="1" stroke-dasharray="${n(f)} 1" transform="rotate(-90 ${cx} ${cy})"/>`;
  return circle(cx, cy, r, 'none', { stroke: track, sw }) + (f > .001 ? arc : '')
    + (label != null ? word(typeof label === 'function' ? label(p) : label, cx, cy + labelSize * .36, { size: labelSize, fill: T.ink }) : '');
}

// ---------------------------------------------------------------- icons (stroke glyphs, 100-unit box)
const ICONS = {
  check: 'M18 52 L42 76 L84 26', cross: 'M24 24 L76 76 M76 24 L24 76', arrow: 'M14 50 H84 M58 24 L86 50 L58 76',
  up: 'M50 86 V16 M22 44 L50 14 L78 44', down: 'M50 14 V84 M22 56 L50 86 L78 56', plus: 'M50 16 V84 M16 50 H84', minus: 'M16 50 H84',
  heart: 'M50 84 C10 56 8 30 26 20 C38 13 48 20 50 30 C52 20 62 13 74 20 C92 30 90 56 50 84Z',
  star: 'M50 10 L61 38 L91 39 L67 58 L76 88 L50 70 L24 88 L33 58 L9 39 L39 38Z', bolt: 'M58 8 L22 56 H48 L40 92 L78 42 H52Z',
  clock: 'M50 12 A38 38 0 1 1 49.9 12 M50 28 V50 L66 60', coin: 'M50 12 A38 38 0 1 1 49.9 12 M50 28 V72 M38 38 H58 A8 8 0 0 1 58 52 H42 A8 8 0 0 0 42 66 H62',
  person: 'M50 14 A14 14 0 1 1 49.9 14 M22 88 C22 62 34 52 50 52 C66 52 78 62 78 88', bulb: 'M36 66 C20 54 22 18 50 16 C78 18 80 54 64 66 V76 H36Z M40 86 H60',
  warning: 'M50 12 L90 84 H10Z M50 40 V60 M50 70 V72', phone: 'M32 8 H68 A6 6 0 0 1 74 14 V86 A6 6 0 0 1 68 92 H32 A6 6 0 0 1 26 86 V14 A6 6 0 0 1 32 8Z M44 80 H56',
  book: 'M50 24 C38 16 22 16 12 20 V82 C22 78 38 78 50 86 C62 78 78 78 88 82 V20 C78 16 62 16 50 24Z M50 24 V86',
  fire: 'M50 90 C26 90 18 70 24 54 C28 44 36 40 36 26 C48 32 54 42 52 54 C58 50 62 44 62 36 C76 48 82 62 78 74 C74 84 64 90 50 90Z',
  brain: 'M48 18 C36 10 20 20 24 34 C12 38 12 56 24 60 C20 74 36 84 48 76 Z M52 18 C64 10 80 20 76 34 C88 38 88 56 76 60 C80 74 64 84 52 76 Z',
};
/** icon(name, cx, cy, size, color, {fill, sw, p}) — p < 1 draws the stroke on */
export function icon(name, cx, cy, size = 120, color = T.ink, { fill = false, sw = 8, p = 1 } = {}) {
  const d = ICONS[name]; if (!d) throw new Error('bold.js: no icon ' + name + ' (have: ' + Object.keys(ICONS).join(', ') + ')');
  const body = fill ? `<path d="${d}" fill="${color}" opacity="${n(clamp(p))}"/>` : draw(d, p, { stroke: color, sw });
  return g(body, { x: cx - size / 2, y: cy - size / 2, s: size / 100, ox: 0, oy: 0 });
}
export const ICON_NAMES = Object.keys(ICONS);
