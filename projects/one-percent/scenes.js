// The 1% Rule — kinetic typography + live charts on the bold kit (full-bleed 1080x1920).
// Scene = (s) => svg. s.t seconds into shot, s.at('word') when a word is spoken.
// Object scenes: { draw, captions: false (on-screen text already says it), transition, camera }.
import { T, theme, backdrop, kinetic, slam, word, pill, lineChart, bars, icon, progress, ep, ease, clamp, g } from '/reelkit/player/bold.js';
theme('night');

const BG = (s, o = {}) => backdrop(s.time, { kind: 'glow', ...o });
const curve = r => Array.from({ length: 74 }, (_, i) => { const d = Math.min(365, i * 5); return [d, Math.pow(r, d)]; });
const axis = () => word('DAY 0', 110, 1262, { size: 40, font: 'Inter', fill: T.mute, anchor: 'start', upper: false })
  + word('DAY 365', 970, 1262, { size: 40, font: 'Inter', fill: T.mute, anchor: 'end', upper: false });
// "1.01" with a "365" exponent that pops in
const formula = (s, base, tBase, tExp, col) => {
  const a = clamp((s.t - tBase) / .25), b = clamp((s.t - tExp) / .25);
  return g(word(base, 520, 545, { size: 170, fill: col, anchor: 'end' }), { o: a, y: (1 - ease.expo(a)) * 30 })
    + g(word('365', 532, 445, { size: 84, fill: T.ink, anchor: 'start' }), { o: b, y: (1 - ease.expo(b)) * 30 });
};
// both bars at day `day`
const dayBars = (day, p) => {
  const up = Math.pow(1.01, day), down = Math.pow(0.99, day);
  return word(`DAY ${day}`, 540, 470, { size: 170 })
    + bars([{ label: '+1% a day', value: up, color: T.accent }, { label: '−1% a day', value: down, color: T.accent2 }], p,
      { y: 1180, h: 560, max: Math.max(1.25, up * 1.08), fmt: v => v < 10 ? v.toFixed(2) : v.toFixed(1), stagger: .15 });
};

export default {
  hook1: { captions: false, draw: s => BG(s)
    + kinetic(s, { text: 'Get 1%|one |percent better every day,', accent: ['1%'], y: 800, max: 210 })
    + icon('up', 540, 1210, 170, T.accent, { p: ep(s.t, s.at('better'), s.at('better') + .45, ease.expo), sw: 10 }) },

  hook2: { captions: false, draw: s => BG(s)
    + kinetic(s, { text: "and a year from now, you're not 1%|one |percent better.", accent: ['not'], accentStyle: 'marker', y: 860, max: 170 }) },

  slam37: { captions: false, transition: 'zoom', draw: s => {
    const t37 = s.at('thirty-seven'), flash = Math.max(0, 1 - (s.t - t37) / .35) * (s.t >= t37 ? 1 : 0);
    return BG(s, { glowO: .16 + .5 * flash })
      + kinetic(s, { text: "You're", y: 450, max: 110 })
      + slam('37×', 540, 820, s.t - t37, { max: 560, fill: T.accent })
      + kinetic(s, { text: '|thirty-seven times better.', y: 1150, max: 120 });
  } },

  growth: s => {
    const t1 = s.at('one'), tx = s.at('itself'), p = ep(s.t, s.at('multiplied'), s.at('thirty-seven') + .3, ease.smooth);
    return BG(s, { kind: 'grid' })
      + pill('THE MATH', 540, 300, { size: 40, o: clamp(s.t / .2) })
      + formula(s, '1.01', t1, tx, T.accent)
      + lineChart(curve(1.01), p, { x: 110, y: 660, w: 860, h: 520, yr: [0, 38], label: (q, d, v) => v.toFixed(1) + '×' })
      + axis();
  },

  decay: s => {
    const p = ep(s.t, s.at('same'), s.at('three') + .3, ease.smooth);
    return BG(s, { kind: 'grid', glow: T.accent2 })
      + pill('SLIP 1%', 540, 300, { size: 40, fill: T.accent2 })
      + formula(s, '0.99', s.at('slip'), s.at('math'), T.accent2)
      + lineChart(curve(0.99), p, { x: 110, y: 660, w: 860, h: 520, yr: [0, 1], color: T.accent2, label: (q, d, v) => v.toFixed(2) })
      + axis();
  },

  versus: { captions: false, transition: 'whip', draw: s => {
    const a = s.at('same'), b = s.at('opposite');
    const side = (t0, x, ic, txt, col) => s.t < t0 ? '' : g(icon(ic, x, 640, 230, col, { p: ep(s.t, t0, t0 + .4, ease.expo), sw: 12 })
      + word(txt, x, 960, { size: 170, fill: col }), { o: clamp((s.t - t0) / .12), y: (1 - ease.expo(clamp((s.t - t0) / .4))) * 40 });
    return BG(s) + side(a, 290, 'up', '+1%', T.accent) + side(b, 790, 'down', '−1%', T.accent2)
      + kinetic(s, { y: 1220, max: 104, maxLines: 2 });
  } },

  day1: s => BG(s) + dayBars(1, ep(s.t, .05, .8)),

  day365: { transition: 'cut', draw: s => {
    const k = ep(s.t, s.at('everybody'), s.at('sixty-five') + .35, ease.inOut);
    return BG(s) + dayBars(Math.max(1, Math.round(1 + 364 * k)), 1);
  } },

  ruleTitle: { captions: false, transition: 'zoom', draw: s => BG(s, { glowO: .24 })
    + kinetic(s, { text: "So here's |the", y: 640, max: 110 })
    + slam('The 1% rule', 540, 900, s.t - s.at('one'), { max: 200, fill: T.accent }) },

  rule1: { captions: false, draw: s => BG(s)
    + pill('RULE', 540, 520, { size: 40 })
    + kinetic(s, { accent: ['big', 'change.'], accentStyle: 'strike', accentColor: T.accent2, y: 860, max: 190 }) },

  rule2: { captions: false, draw: s => BG(s)
    + kinetic(s, { accent: ['tiny', 'again'], accentStyle: 'marker', y: 860, max: 170 }) },

  end: { captions: false, draw: s => BG(s)
    + kinetic(s, { accent: ['day', 'two.'], y: 720, max: 180 })
    + g(progress(2 / 365, { x: 140, y: 1050, w: 800, h: 18 })
      + word('day 2 of 365', 540, 1150, { size: 44, font: 'Inter', fill: T.mute, upper: false }), { o: ep(s.t, s.at('day'), s.at('day') + .3) }) },
};
