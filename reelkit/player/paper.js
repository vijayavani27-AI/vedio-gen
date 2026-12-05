// paper.js — the paper-cutout drawing kit for reelkit scenes.
//
// Every helper returns an SVG string in a 1080 x 1400 scene space (the top
// of a 1080 x 1920 frame; the caption band sits below). Scenes are pure
// functions of time: (s) => svgString. No randomness without a seed, no
// Date.now(), no CSS animations — the renderer seeks to exact frames.

export const W = 1080, H = 1400;

// ---------------------------------------------------------------- palette
// Muted paper + felt. ONE accent (red) carries the protagonist / key object.
export const C = {
  paper: '#E8E3D9', paper2: '#DDD7CB', card: '#F5F2EB', bone: '#EFEBE2',
  sand: '#CFC7B8', stone: '#B4AEA4', grey: '#8F8A82', grey2: '#6E6962',
  charcoal: '#3B3835', night: '#2A2826', ink: '#1E1C1A',
  felt: '#7F9973', felt2: '#5E7A58', felt3: '#A3B596',
  teal: '#5F8783', teal2: '#3F6461', sky: '#C9CFCB', water: '#8FA3A6',
  red: '#C3352B', red2: '#8F2620', gold: '#C9A24C', gold2: '#9C7A2F',
  skin: '#A0978C', saffron: '#D08A3A', blue: '#56708A',
};

// ---------------------------------------------------------------- math
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
/** normalized progress of t through [a, b] (0 before, 1 after) */
export const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));
export const ease = {
  lin: p => p,
  in: p => p * p * p,
  out: p => 1 - Math.pow(1 - p, 3),
  inOut: p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  back: p => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
  // settles like a paper cutout dropped onto a table
  drop: p => p >= 1 ? 1 : 1 - Math.cos(p * Math.PI * 2.5) * Math.exp(-6 * p) * (1 - p),
};
/** cubic-bezier easing like CSS / Remotion Easing.bezier: bezier(.16,1,.3,1) = crisp "expo out" */
export function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, Cc = a => 3 * a;
  const at = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + Cc(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + Cc(a);
  return p => { if (p <= 0) return 0; if (p >= 1) return 1; let t = p;
    for (let i = 0; i < 8; i++) { const sl = slope(t, x1, x2); if (Math.abs(sl) < 1e-6) break; t -= (at(t, x1, x2) - p) / sl; }
    return at(clamp(t), y1, y2); };
}
ease.expo = bezier(0.16, 1, 0.3, 1);      // entrances: fast start, long soft landing
ease.snap = bezier(0.7, 0, 0.84, 0);      // exits: slow start, quick finish
ease.smooth = bezier(0.45, 0, 0.55, 1);   // moves / camera
/** damped spring 0 -> 1 over time (seconds since start), deterministic closed form.
 *  default (damping 26) = critically damped, no bounce, settles in ~0.5 s; damping 10-14 = bouncy pop. */
export function spring(t, { stiffness = 170, damping = 26, mass = 1 } = {}) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass));
  if (z < 0.999) { const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
  if (z <= 1.001) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const q = Math.sqrt(z * z - 1), r1 = w0 * (z - q), r2 = w0 * (z + q);
  return 1 - (r2 * Math.exp(-r1 * t) - r1 * Math.exp(-r2 * t)) / (r2 - r1);
}
/** eased progress through [a, b] */
export const ep = (t, a, b, fn = ease.inOut) => fn(seg(t, a, b));
/** seeded PRNG (mulberry32) — use for scatter so frames are deterministic */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
/** gentle hand-held sway, deterministic */
export const sway = (t, amp = 2, f = .5, ph = 0) => Math.sin((t * f + ph) * Math.PI * 2) * amp;
const n = v => +(+v).toFixed(2);

// ---------------------------------------------------------------- structure
/** group with transform. o=opacity, r=rotate deg (about ox,oy), s=scale (about ox,oy) */
export function g(content, { x = 0, y = 0, r = 0, s = 1, o = 1, ox = 0, oy = 0, f, clip, sx, sy } = {}) {
  const sX = sx ?? s, sY = sy ?? s;
  let tr = `translate(${n(x)} ${n(y)})`;
  if (r || sX !== 1 || sY !== 1) tr += ` translate(${n(ox)} ${n(oy)}) rotate(${n(r)}) scale(${n(sX)} ${n(sY)}) translate(${n(-ox)} ${n(-oy)})`;
  return `<g transform="${tr}"${o !== 1 ? ` opacity="${n(clamp(o))}"` : ''}${f ? ` filter="url(#${f})"` : ''}${clip ? ` clip-path="url(#${clip})"` : ''}>${content}</g>`;
}
/** paper cutout: hand-cut edge + felt grain + soft cast shadow. lift 0..2 */
export const cut = (content, lift = 1) => `<g filter="url(#${lift >= 2 ? 'cut2' : lift <= 0 ? 'cut0' : 'cut'})">${content}</g>`;
/** flat (no shadow) — for ground planes and painted backgrounds */
export const flat = content => `<g filter="url(#grain)">${content}</g>`;

export const bg = (fill = C.paper) => `<rect x="-200" y="-200" width="${W + 400}" height="${H + 400}" fill="${fill}"/>`;
export const rect = (x, y, w, h, fill, { rx = 0, stroke, sw = 2, o } = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${o != null ? ` opacity="${o}"` : ''}/>`;
export const circle = (cx, cy, r, fill, { stroke, sw = 2, o } = {}) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.max(0, r))}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${o != null ? ` opacity="${o}"` : ''}/>`;
export const ellipse = (cx, cy, rx, ry, fill, rot = 0) =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${rot ? ` transform="rotate(${rot} ${n(cx)} ${n(cy)})"` : ''}/>`;
export const path = (d, fill, { stroke, sw = 2, o, cap = 'round' } = {}) =>
  `<path d="${d}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linecap="${cap}" stroke-linejoin="round"` : ''}${o != null ? ` opacity="${o}"` : ''}/>`;
export const poly = (pts, fill) => `<polygon points="${pts.map(p => p.map(n).join(',')).join(' ')}" fill="${fill}"/>`;
export const line = (x1, y1, x2, y2, stroke = C.ink, sw = 3, dash) =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
/** a path that draws itself on: p = 0..1 */
export const draw = (d, p, { stroke = C.ink, sw = 4, dash, o } = {}) => dash
  ? `<mask id="dm${hash(d)}"><path d="${d}" pathLength="1" stroke="#fff" stroke-width="${sw + 6}" fill="none" stroke-dasharray="1" stroke-dashoffset="${n(1 - clamp(p))}"/></mask><path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-dasharray="${dash}" stroke-linecap="round" mask="url(#dm${hash(d)})"${o != null ? ` opacity="${o}"` : ''}/>`
  : `<path d="${d}" pathLength="1" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="${n(1 - clamp(p))}"${o != null ? ` opacity="${o}"` : ''}/>`;
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
export const text = (str, x, y, { size = 40, fill = C.ink, anchor = 'middle', weight = 500, font = 'Plex', italic = false, ls = 0, o } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" font-family="${font}" font-size="${size}" font-weight="${weight}"${italic ? ' font-style="italic"' : ''} fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}"${o != null ? ` opacity="${o}"` : ''}>${esc(str)}</text>`;
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const image = (href, x, y, w, h, { fit = 'xMidYMid slice' } = {}) =>
  `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${fit}"/>`;

/** typewriter paper tag, like a museum label pinned onto the scene.
 *  p (0..1) animates it dropping in. vertical=true runs the text top-to-bottom. */
export function tag(str, x, y, { size = 44, rot = -2, p = 1, vertical = false, pin = true, fill = C.card, color = C.ink } = {}) {
  const cw = size * 0.6, pad = size * 0.55;
  const w = str.length * cw + pad * 2 + (pin ? size * .5 : 0), h = size * 1.55;
  const pp = ease.drop(clamp(p));
  const inner = rect(-w / 2, -h / 2, w, h, fill, { rx: 3 })
    + (pin ? circle(-w / 2 + pad * .75, 0, size * .09, C.grey) : '')
    + text(str, (pin ? size * .25 : 0), size * .34, { size, fill: color });
  return g(cut(inner, 2), { x, y: y - (1 - pp) * 40, r: (vertical ? 90 : 0) + rot * (2 - pp), o: seg(p, 0, .25), s: lerp(1.15, 1, pp) });
}
/** small museum-style credit card (bottom-right), e.g. "PAPER CUT · AFTER KALIGHAT STYLE" */
export const credit = (str, { x = W - 40, y = H - 40, size = 17 } = {}) => {
  const w = str.length * size * .6 + 28;
  return cut(rect(x - w, y - size * 2, w, size * 2, C.card, { rx: 2 }) + text(str, x - w + 14, y - size * .65, { size, anchor: 'start', fill: C.grey2, weight: 400 }), 1);
};

// ---------------------------------------------------------------- nature
export function mountain(x, y, w, h, { fill = C.felt, shade = true, snow = C.bone, snowP = .22 } = {}) {
  // x,y = base center
  const L = x - w / 2, R = x + w / 2, T = y - h;
  let s = path(`M${L} ${y} L${x - w * .03} ${T + 6} Q${x} ${T - 4} ${x + w * .03} ${T + 6} L${R} ${y} Z`, fill);
  if (shade) s += path(`M${x} ${T} L${x + w * .03} ${T + 6} L${R} ${y} L${x + w * .12} ${y} Z`, '#000', { o: .12 });
  if (snow) { const sh = h * snowP, sw = w * snowP / 2;
    s += path(`M${x - sw} ${T + sh} L${x - w * .03} ${T + 6} Q${x} ${T - 4} ${x + w * .03} ${T + 6} L${x + sw} ${T + sh} L${x + sw * .45} ${T + sh * .78} L${x + sw * .05} ${T + sh * 1.02} L${x - sw * .4} ${T + sh * .8} Z`, snow); }
  return s;
}
/** rolling ground/hills band from y to the bottom. seed varies the profile */
export function hills(y, fill = C.sand, { amp = 30, seed = 1, waves = 3, bottom = H + 200 } = {}) {
  const r = rng(seed), ph = r() * 6, ph2 = r() * 6; let d = `M-200 ${bottom} L-200 ${y}`;
  for (let i = 0; i <= 32; i++) { const xx = -200 + i * (W + 400) / 32, u = i / 32;
    d += ` L${n(xx)} ${n(y + Math.sin(u * waves * Math.PI + ph) * amp + Math.sin(u * waves * 2.3 * Math.PI + ph2) * amp * .35)}`; }
  return path(d + ` L${W + 200} ${bottom} Z`, fill);
}
export function stars(nStars = 60, { seed = 7, t = 0, x0 = 0, y0 = 0, w = W, h = H * .7, color = C.bone, size = 3 } = {}) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < nStars; i++) { const x = x0 + r() * w, y = y0 + r() * h, k = r(), tw = .55 + .45 * Math.sin(t * (1 + k * 2) + k * 10);
    s += k > .9 ? star4(x, y, size * 2.6, color, tw) : circle(x, y, size * (.5 + k), color, { o: n(tw) }); }
  return s;
}
const star4 = (x, y, r, fill, o = 1) => path(`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`, fill, { o: n(o) });
export const moon = (x, y, r, fill = C.bone, bgc = C.night) => circle(x, y, r, fill) + circle(x + r * .45, y - r * .2, r * .9, bgc);
export const sun = (x, y, r, fill = C.bone, rays = true) => circle(x, y, r, fill) + (rays ? Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return line(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, x + Math.cos(a) * r * .85, y + Math.sin(a) * r * .85, C.stone, 3); }).join('') : '');
export const cloud = (x, y, s = 1, fill = C.bone) => g(ellipse(0, 0, 90, 34, fill) + ellipse(-50, 8, 60, 26, fill) + ellipse(55, 6, 64, 28, fill) + ellipse(10, -22, 50, 30, fill), { x, y, s });
/** leafy stalk; p grows it 0..1 */
export function herb(x, y, s = 1, { fill = C.felt, p = 1, leaves = 4, seed = 1 } = {}) {
  const r = rng(seed), hgt = 180 * s * ease.out(clamp(p)); let o = path(`M0 0 Q${(r() - .5) * 20} ${-hgt / 2} 0 ${-hgt}`, 'none', { stroke: C.felt2, sw: 5 * s });
  for (let i = 0; i < leaves; i++) { const yy = -hgt * (.3 + i * .7 / leaves), side = i % 2 ? 1 : -1, lp = clamp(p * leaves - i);
    o += g(path(`M0 0 Q${18 * s} ${-26 * s} ${48 * s} ${-12 * s} Q${22 * s} ${6 * s} 0 0Z`, fill), { y: yy, sx: side * lp, sy: lp, r: side * -8 }); }
  return g(o + ellipse(0, -hgt, 12 * s * p, 18 * s * p, fill), { x, y });
}
export function tree(x, y, s = 1, { fill = C.felt, trunk = C.grey2 } = {}) {
  return g(rect(-10, -120, 20, 120, trunk, { rx: 6 }) + circle(0, -170, 80, fill) + circle(-55, -130, 55, fill) + circle(55, -125, 58, fill), { x, y, s });
}
export function palm(x, y, s = 1, { fill = C.charcoal } = {}) {
  let o = path(`M0 0 Q-10 -110 6 -230`, 'none', { stroke: fill, sw: 10 });
  for (let i = 0; i < 7; i++) { const a = -160 + i * 23; o += g(path(`M0 0 Q60 -16 130 8 Q60 0 0 4Z`, fill), { x: 6, y: -230, r: a }); }
  return g(o, { x, y, s });
}
export const water = (y, t = 0, fill = C.water, { x0 = -200, x1 = W + 200 } = {}) => {
  let d = `M${x0} ${H + 200} L${x0} ${y}`; const N = Math.ceil((x1 - x0) / 40);
  for (let i = 0; i <= N; i++) { const xx = x0 + i * (x1 - x0) / N; d += ` L${n(xx)} ${n(y + Math.sin(i * .9 + t * 2) * 8)}`; }
  return path(d + ` L${x1} ${H + 200}Z`, fill);
};

// ---------------------------------------------------------------- people
/** paper-doll figure. (x,y) = feet. h = height in px.
 *  pose: stand | walk | namaste | raise | point | sit | lie
 *  head: plain | elephant | crown (gods) ; extra: 'spear' | 'trident' | 'veena' | 'book'
 *  t drives walk cycles. face: 1 right, -1 left. garment: dhoti colour (false = none) */
export function figure(x, y, { h = 320, fill = C.charcoal, pose = 'stand', t = 0, face = 1, head = 'plain', headFill, crown, extra, skin, garment } = {}) {
  const u = h / 10, hf = headFill || skin || fill; let o = '';
  const walk = pose === 'walk' ? Math.sin(t * Math.PI * 2 * 1.6) : 0;
  if (pose === 'sit') {
    o += ellipse(0, -u * .9, u * 2.6, u * .95, garment || shade(fill, -.22)) + rect(-u * 1.3, -u * 5.6, u * 2.6, u * 4.6, fill, { rx: u });
    o += armL(u, fill, 'lap') + armR(u, fill, 'lap');
    o += headShape(0, -u * 6.6, u, hf, head, crown, face);
  } else if (pose === 'lie') {
    o += rect(-u * 5, -u * 1.6, u * 8.5, u * 1.6, fill, { rx: u * .8 }) + circle(u * 4.6, -u * 1, u * .95, hf);
  } else {
    const leg = (dx, ang) => g(rect(-u * .45, 0, u * .9, u * 4.4, fill, { rx: u * .45 }), { x: dx, y: -u * 4.4, r: ang, ox: 0, oy: 0 });
    o += leg(-u * .55, walk * 22) + leg(u * .55, -walk * 22);
    o += rect(-u * 1.3, -u * 8, u * 2.6, u * 3.9, fill, { rx: u });
    if (garment !== false) o += path(`M${-u * 1.32} ${-u * 5.1} L${u * 1.32} ${-u * 5.1} L${u * 1.55} ${-u * 3.1} Q0 ${-u * 2.7} ${-u * 1.55} ${-u * 3.1}Z`, garment || shade(fill, -.22));
    o += armL(u, fill, pose, walk) + armR(u, fill, pose, walk);
    o += headShape(0, -u * 9, u, hf, head, crown, face);
  }
  if (extra === 'spear') o += line(u * 1.9, -u * 1, u * 2.2, -u * 11.5, C.grey2, u * .22) + path(`M${u * 2.2} ${-u * 12.6} l${u * .45} ${u * 1.2} l${-u * .9} 0z`, C.gold);
  if (extra === 'trident') o += line(u * 1.9, -u * 1, u * 1.9, -u * 11.5, C.grey2, u * .22) + path(`M${u * 1.1} ${-u * 12.4} q0 ${u * .9} ${u * .8} ${u * .9} l0 ${-u * 1.4} l0 ${u * 1.4} q${u * .8} 0 ${u * .8} ${-u * .9}`, 'none', { stroke: C.grey2, sw: u * .22 });
  if (extra === 'veena') o += g(line(-u * 2, 0, u * 2.4, 0, C.gold2, u * .25) + circle(-u * 2, 0, u * .7, C.gold2) + circle(u * 2.4, 0, u * .55, C.gold2), { y: -u * 6.4, r: -35 });
  if (extra === 'book') o += rect(-u * .9, -u * 6.7, u * 1.8, u * 1.3, C.card);
  return g(o, { x, y, sx: face, sy: 1 });
}
function armL(u, fill, pose, walk = 0) {
  if (pose === 'namaste') return path(`M${-u * 1.1} ${-u * 7.6} L${-u * .1} ${-u * 6.1} L${-u * .05} ${-u * 7.4}`, 'none', { stroke: fill, sw: u * .8 });
  if (pose === 'raise') return g(rect(-u * .4, -u * 4, u * .8, u * 4, fill, { rx: u * .4 }), { x: -u * 1.15, y: -u * 7.6, r: -20 });
  if (pose === 'lap') return path(`M${-u * 1.1} ${-u * 5.2} Q${-u * 1.8} ${-u * 2.6} ${-u * .2} ${-u * 2}`, 'none', { stroke: fill, sw: u * .8 });
  return g(rect(-u * .4, 0, u * .8, u * 3.6, fill, { rx: u * .4 }), { x: -u * 1.15, y: -u * 7.6, r: 8 - walk * 18 });
}
function armR(u, fill, pose, walk = 0) {
  if (pose === 'namaste') return path(`M${u * 1.1} ${-u * 7.6} L${u * .1} ${-u * 6.1} L${u * .05} ${-u * 7.4}`, 'none', { stroke: fill, sw: u * .8 });
  if (pose === 'raise') return g(rect(-u * .4, -u * 4, u * .8, u * 4, fill, { rx: u * .4 }), { x: u * 1.15, y: -u * 7.6, r: 20 });
  if (pose === 'point') return g(rect(-u * .4, -u * 3.8, u * .8, u * 3.8, fill, { rx: u * .4 }), { x: u * 1.15, y: -u * 7.6, r: 70 });
  if (pose === 'lap') return path(`M${u * 1.1} ${-u * 5.2} Q${u * 1.8} ${-u * 2.6} ${u * .2} ${-u * 2}`, 'none', { stroke: fill, sw: u * .8 });
  return g(rect(-u * .4, 0, u * .8, u * 3.6, fill, { rx: u * .4 }), { x: u * 1.15, y: -u * 7.6, r: -8 + walk * 18 });
}
function headShape(x, y, u, fill, kind, crown, face) {
  let o = '';
  if (kind === 'elephant') {
    o += ellipse(x - u * .9, y + u * .1, u * .85, u * 1.1, shade(fill, -.12)) + ellipse(x + u * .9, y + u * .1, u * .85, u * 1.1, shade(fill, -.12));
    o += circle(x, y, u * 1.05, fill);
    o += path(`M${x + u * .15} ${y + u * .5} Q${x + u * .55} ${y + u * 2} ${x + u * 1.25} ${y + u * 2.1} Q${x + u * 1.45} ${y + u * 1.85} ${x + u * 1.2} ${y + u * 1.75} Q${x + u * .75} ${y + u * 1.6} ${x + u * .55} ${y + u * .45}Z`, fill);
    o += path(`M${x + u * .55} ${y + u * .75} q${u * .35} ${u * .2} ${u * .55} ${u * .05}`, 'none', { stroke: C.bone, sw: u * .22 });
    o += circle(x + u * .45, y - u * .15, u * .1, C.ink);
  } else {
    o += circle(x, y, u * .95, fill);
  }
  if (crown || kind === 'crown') o += path(`M${x - u * .75} ${y - u * .55} L${x - u * .8} ${y - u * 1.6} L${x - u * .35} ${y - u * 1.15} L${x} ${y - u * 1.85} L${x + u * .35} ${y - u * 1.15} L${x + u * .8} ${y - u * 1.6} L${x + u * .75} ${y - u * .55}Z`, crown === true || !crown ? C.gold : crown);
  return o;
}
/** lighten (amt>0) or darken (amt<0) a hex color */
export function shade(hex, amt) {
  const v = parseInt(hex.slice(1), 16); let r = v >> 16, gg = (v >> 8) & 255, b = v & 255;
  const f = c => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  return '#' + [f(r), f(gg), f(b)].map(c => clamp(c, 0, 255).toString(16).padStart(2, '0')).join('');
}
/** a row/grid of small figures (crowds, "everyone else") */
export function crowd(x, y, { cols = 8, rows = 2, gap = 70, h = 140, fill = C.grey, seed = 3, t = 0, pose = 'stand' } = {}) {
  const r = rng(seed); let o = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const hh = h * (.88 + r() * .24), xx = x + (i - (cols - 1) / 2) * gap + (j % 2) * gap / 2 + (r() - .5) * 12;
    o += figure(xx, y + j * h * .35, { h: hh * (1 - j * .1), fill: j ? shade(fill, -.15 * j) : fill, pose, t: t + r(), face: r() > .5 ? 1 : -1 });
  }
  return o;
}
/** an arm reaching in from outside the frame (the "hand of the narrator") */
export function hand(x, y, angle = 0, { len = 600, fill = C.grey, cuff = C.charcoal } = {}) {
  return g(rect(-len, -32, len, 64, fill, { rx: 30 }) + rect(-len * .55, -36, 70, 72, cuff, { rx: 8 }) + ellipse(6, 0, 48, 38, fill) + rect(20, -36, 52, 22, fill, { rx: 11 }), { x, y, r: angle });
}

// ---------------------------------------------------------------- animals & vehicles
export function peacock(x, y, s = 1, { t = 0, fan = 1, face = 1 } = {}) {
  let o = '';
  const fanN = 11, fr = 230 * fan;
  for (let i = 0; i < fanN; i++) { const a = (-160 + i * 140 / (fanN - 1)) * Math.PI / 180, fx = Math.cos(a) * fr, fy = Math.sin(a) * fr * .8;
    o += path(`M-40 -60 Q${n(fx * .5)} ${n(fy * .5 - 60)} ${n(fx - 40)} ${n(fy - 60)}`, 'none', { stroke: C.teal2, sw: 10 * fan }) + ellipse(fx - 40, fy - 60, 26 * fan, 34 * fan, C.teal, a * 57 + 90) + circle(fx - 40, fy - 60, 10 * fan, C.gold); }
  o += path('M-120 -40 Q-60 -110 40 -80 Q90 -70 80 -30 Q40 10 -60 0 Z', C.blue);
  o += path('M40 -80 Q60 -160 70 -190 Q78 -205 92 -196 Q100 -170 80 -70 Z', C.blue) + circle(84, -196, 16, C.blue) + path('M98 -200 l26 6 l-26 6z', C.gold2);
  o += line(-10, -4, -20, 60, C.gold2, 6) + line(20, -6, 26, 60, C.gold2, 6);
  for (let i = 0; i < 5; i++) o += line(78 - i * 3, -212, 70 - i * 6 + 10, -240 - i * 2, C.teal2, 3);
  return g(o, { x, y: y + sway(t, 4, .8), s, sx: s * face, sy: s });
}
export function mouse(x, y, s = 1, { fill = C.grey, t = 0, face = 1 } = {}) {
  const hop = Math.abs(Math.sin(t * Math.PI * 3)) * 8;
  return g(path('M-70 -10 Q-130 -30 -150 10', 'none', { stroke: fill, sw: 5 }) + ellipse(0, -30, 70, 40, fill) + ellipse(60, -45, 34, 26, fill) + circle(42, -72, 20, shade(fill, -.15)) + circle(78, -50, 4, C.ink) + circle(94, -40, 6, C.charcoal), { x, y: y - hop, sx: s * face, sy: s });
}
export function chariot(x, y, s = 1, { fill = C.red, t = 0, flag = true } = {}) {
  const spin = t * 200;
  let wheel = circle(0, 0, 60, 'none', { stroke: fill, sw: 12 }) + circle(0, 0, 12, fill);
  for (let i = 0; i < 8; i++) wheel += line(0, 0, Math.cos(i * Math.PI / 4) * 56, Math.sin(i * Math.PI / 4) * 56, fill, 7);
  return g(path('M-120 -40 L90 -40 Q110 -110 60 -120 L-60 -120 Z', fill) + line(-120, -50, -230, -20, fill, 8) + (flag ? line(60, -120, 60, -230, C.ink, 5) + path('M60 -230 L120 -212 L60 -194Z', fill) : '') + g(wheel, { r: spin }), { x, y, s });
}
export function fruit(x, y, r = 40, { fill = C.red, leaf = C.felt2, rot = -12 } = {}) {
  return g(path(`M0 ${-r} C${r * 1.1} ${-r} ${r * 1.15} ${r * .9} ${r * .1} ${r} C${-r * .9} ${r * 1.05} ${-r * 1.05} ${-r * .2} 0 ${-r}Z`, fill) + path(`M${r * .05} ${-r * .55} q${r * .35} ${r * .5} ${r * .05} ${r * 1.1}`, 'none', { stroke: '#fff', sw: r * .1, o: .25 }) + path(`M0 ${-r} q${r * .5} ${-r * .55} ${r * 1.05} ${-r * .25} q${-r * .55} ${r * .35} ${-r * 1.05} ${r * .25}z`, leaf) + line(0, -r, -r * .1, -r * 1.35, C.felt2, r * .1), { x, y, r: rot });
}

// ---------------------------------------------------------------- objects (modern-life metaphors)
export function doc(x, y, { w = 240, h = 310, rot = 0, lines = 7, sig = 0, fill = C.card, head = true, s = 1 } = {}) {
  let o = rect(-w / 2, -h / 2, w, h, fill, { rx: 3 });
  if (head) o += rect(-w / 2 + 28, -h / 2 + 30, w * .45, 14, C.charcoal);
  for (let i = 0; i < lines; i++) o += rect(-w / 2 + 28, -h / 2 + 68 + i * (h - 120) / lines, (w - 56) * (i === lines - 1 ? .6 : 1), 6, C.stone);
  if (sig) o += draw(`M${-w / 2 + 40} ${h / 2 - 40} q20 -30 34 -4 q14 22 26 -10 q10 -26 22 4 q10 22 30 -6 q8 -12 24 0`, sig, { stroke: C.ink, sw: 3 });
  return g(o, { x, y, r: rot, s });
}
export function phone(x, y, { s = 1, rot = 0, fill = C.charcoal, screen = '#4A4744', glow = 0 } = {}) {
  return g(rect(-60, -120, 120, 240, fill, { rx: 18 }) + rect(-50, -104, 100, 196, screen, { rx: 8 }) + (glow ? rect(-50, -104, 100, 196, C.bone, { rx: 8, o: glow * .5 }) : '') + rect(-16, 100, 32, 6, C.grey2, { rx: 3 }), { x, y, r: rot, s });
}
export function card(x, y, { s = 1, rot = 0, fill = C.charcoal, stripe = C.gold } = {}) {
  return g(rect(-110, -70, 220, 140, fill, { rx: 12 }) + rect(-80, -30, 46, 34, stripe, { rx: 5 }) + rect(-80, 30, 160, 8, C.grey, { rx: 4 }), { x, y, r: rot, s });
}
export function book(x, y, { s = 1, rot = 0, fill = C.card, open = true } = {}) {
  return g(open ? path('M-120 -70 Q-60 -86 0 -64 Q60 -86 120 -70 L120 70 Q60 54 0 76 Q-60 54 -120 70Z', fill) + line(0, -64, 0, 76, C.stone, 3) + [0, 1, 2, 3, 4].map(i => line(-100, -40 + i * 22, -20, -40 + i * 22, C.stone, 4) + line(20, -40 + i * 22, 100, -40 + i * 22, C.stone, 4)).join('') : rect(-80, -110, 160, 220, fill, { rx: 6 }), { x, y, r: rot, s });
}
export function signpost(x, y, { s = 1, dir = 1, fill = C.grey2 } = {}) {
  return g(rect(-9, -300, 18, 300, fill) + path(`M0 -290 L${150 * dir} -290 L${178 * dir} -262 L${150 * dir} -234 L0 -234Z`, fill), { x, y, s });
}
export function clock(x, y, r = 90, { t = 0, speed = 1, fill = C.card } = {}) {
  const a1 = t * speed * 30, a2 = t * speed * 360;
  return g(circle(0, 0, r, fill) + Array.from({ length: 12 }, (_, i) => g(rect(-2, -r + 8, 4, 14, C.grey2), { r: i * 30 })).join('') + g(rect(-4, -r * .5, 8, r * .5, C.ink, { rx: 4 }), { r: a1 }) + g(rect(-2.5, -r * .78, 5, r * .78, C.red, { rx: 3 }), { r: a2 }) + circle(0, 0, 7, C.ink), { x, y });
}
/** a ring of discs (a formation / a crowd seen from above). p = 0..1 how many are placed */
export function discRing(cx, cy, r, count, { p = 1, size = 22, fill = C.grey, seed = 2, start = 0 } = {}) {
  const rr = rng(seed); let o = '';
  for (let i = 0; i < count; i++) { const k = i / count; if (k > p) break; const a = start + k * Math.PI * 2, j = (rr() - .5) * 6;
    o += circle(cx + Math.cos(a) * (r + j), cy + Math.sin(a) * (r + j), size, fill) + circle(cx + Math.cos(a) * (r + j), cy + Math.sin(a) * (r + j), size * .45, shade(fill, .25)); }
  return o;
}
/** closed ellipse path starting at the top, clockwise — use with draw() for rings/orbits */
export const ring = (cx, cy, rx, ry = rx) => `M${n(cx)} ${n(cy - ry)} A${n(rx)} ${n(ry)} 0 0 1 ${n(cx)} ${n(cy + ry)} A${n(rx)} ${n(ry)} 0 0 1 ${n(cx)} ${n(cy - ry)}`;
/** an Archimedean spiral path string (for drawing with draw()) */
export function spiralPath(cx, cy, r0, r1, turns = 3, steps = 240) {
  let d = '';
  for (let i = 0; i <= steps; i++) { const k = i / steps, a = k * turns * Math.PI * 2, r = lerp(r0, r1, k); d += (i ? ' L' : 'M') + n(cx + Math.cos(a) * r) + ' ' + n(cy + Math.sin(a) * r); }
  return d;
}
/** paper globe; t spins the continents */
export function globe(cx, cy, r, { t = 0, id = 'gl', sea = C.water, land = C.felt } = {}) {
  const off = (t * 120) % (r * 4);
  let lands = '';
  for (let k = -1; k <= 1; k++) { const bx = cx - r * 2 + off + k * r * 4;
    lands += path(`M${bx} ${cy - r * .5} q${r * .5} ${-r * .3} ${r * .8} ${r * .1} q${r * .1} ${r * .4} ${-r * .2} ${r * .7} q${-r * .4} ${r * .2} ${-r * .6} ${-r * .3}z`, land)
      + path(`M${bx + r * 1.6} ${cy - r * .2} q${r * .4} ${-r * .5} ${r * .9} ${-r * .2} q${r * .3} ${r * .5} ${-r * .1} ${r * .9} q${-r * .5} ${r * .1} ${-r * .8} ${-r * .7}z`, land)
      + path(`M${bx + r * .4} ${cy + r * .4} q${r * .3} 0 ${r * .5} ${r * .3} q-${r * .1} ${r * .3} ${-r * .4} ${r * .2}z`, land); }
  return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` + circle(cx, cy, r, sea) + `<g clip-path="url(#${id})">${lands}${circle(cx + r * .35, cy + r * .1, r * 1.05, '#000', { o: .12 })}</g>`;
}
/** a temple / palace silhouette */
export function temple(x, y, s = 1, { fill = C.stone } = {}) {
  return g(rect(-160, -120, 320, 120, fill) + path('M-110 -120 L-110 -200 L-70 -260 L-30 -200 L-30 -120Z', fill) + path('M30 -120 L30 -200 L70 -260 L110 -200 L110 -120Z', fill) + path('M-50 -120 L-50 -240 L0 -330 L50 -240 L50 -120Z', shade(fill, -.08)) + rect(-24, -70, 48, 70, C.charcoal, { rx: 24 }) + line(0, -330, 0, -380, C.ink, 4) + path('M0 -380 L40 -368 L0 -356Z', C.red), { x, y, s });
}

// ---------------------------------------------------------------- composition helpers
/** pin a whole scene to a dark or light "table" with a big centered number/word */
export const bigText = (str, x, y, { size = 160, fill = C.ink, p = 1 } = {}) =>
  g(text(str, 0, size * .35, { size, fill, weight: 500 }), { x, y, o: seg(p, 0, .3), s: lerp(1.1, 1, ease.out(clamp(p))), ox: 0, oy: 0 });
/** dashed travel path that draws on (flight paths, routes) */
export const route = (d, p, { stroke = C.bone, sw = 4 } = {}) => draw(d, p, { stroke, sw, dash: '14 14' });
/** point along a quadratic bezier (for moving things along a curve) */
export function qpt(x0, y0, cx, cy, x1, y1, p) {
  const a = (1 - p) * (1 - p), b = 2 * (1 - p) * p, c = p * p;
  return [a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1];
}

// ---------------------------------------------------------------- highlights (word-synced emphasis)
/** Emphasise a box (x, y, w, h — usually a word or line of text) as it is spoken, p = 0..1.
 *  kind: 'marker' (highlighter sweep, draw BEFORE the text), 'underline', 'circle', 'strike', 'box'. */
export function mark(x, y, w, h, p, { kind = 'marker', color = C.red, sw = 8, o = 1, seed = 3 } = {}) {
  p = clamp(p); if (p <= 0) return '';
  const r = rng(seed), j = (a = 6) => (r() - .5) * a;
  if (kind === 'marker') {
    const ww = w * ease.expo(p) + 16;
    return `<path d="M${n(x - 8)} ${n(y + h * .12 + j(4))} L${n(x - 8 + ww)} ${n(y + h * .08 + j(4))} L${n(x - 8 + ww + j(6))} ${n(y + h * .95 + j(4))} L${n(x - 10)} ${n(y + h + j(4))}Z" fill="${color}" opacity="${o * .85}"/>`;
  }
  if (kind === 'underline') return draw(`M${n(x - 6)} ${n(y + h + 10)} Q${n(x + w / 2)} ${n(y + h + 4 + j(10))} ${n(x + w + 8)} ${n(y + h + 8 + j(6))}`, ease.expo(p), { stroke: color, sw, o });
  if (kind === 'strike') return draw(`M${n(x - 10)} ${n(y + h * .55 + j(8))} L${n(x + w + 10)} ${n(y + h * .45 + j(8))}`, ease.expo(p), { stroke: color, sw, o });
  if (kind === 'box') return draw(`M${n(x - 14)} ${n(y - 10)} H${n(x + w + 14)} V${n(y + h + 12)} H${n(x - 14)}Z`, ease.expo(p), { stroke: color, sw, o });
  // circle: a hand-drawn loop that overshoots its start, like a pen
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 34, ry = h / 2 + 26, pts = [];
  for (let i = 0; i <= 40; i++) { const a = -2.2 + i / 40 * Math.PI * 2.15, k = 1 + .05 * Math.sin(i * .9 + seed);
    pts.push(`${n(cx + Math.cos(a) * rx * k)} ${n(cy + Math.sin(a) * ry * k)}`); }
  return draw('M' + pts.join(' L'), ease.inOut(p), { stroke: color, sw, o });
}
/** typewriter reveal: the first round(len * p) characters */
export const typeOn = (str, p) => String(str).slice(0, Math.round(String(str).length * clamp(p)));
/** counter that ticks from a to b with ease-out; dec decimals; group thousands */
export function countUp(a, b, p, { dec = 0, fn = ease.out, sep = ',' } = {}) {
  const v = lerp(a, b, fn(clamp(p))), s = v.toFixed(dec), [i, f] = s.split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (f ? '.' + f : '');
}
