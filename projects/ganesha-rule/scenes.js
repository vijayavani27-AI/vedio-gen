// The Ganesha Rule — scenes. Every scene: (s) => svg string.
// s.t seconds into shot, s.d shot length, s.p progress 0..1, s.at('word') when a word is spoken.
import {
  W, H, C, g, cut, flat, bg, rect, circle, ellipse, path, line, draw, text, tag, credit,
  mountain, hills, stars, moon, cloud, herb, tree, water, figure, crowd, hand, peacock, mouse,
  fruit, doc, phone, card, book, signpost, clock, globe, temple, bigText, route, qpt,
  spiralPath, ring, seg, ep, ease, lerp, clamp, sway, rng, shade
} from '/reelkit/player/paper.js';

// ---- cast (consistent colours across the whole film)
const GANESHA = '#C4874A', KARTI = C.blue, SHIVA = '#7D8A93', PARVATI = '#A5705C', NARADA = C.charcoal;
const ganesha = (x, y, o = {}) => figure(x, y, { head: 'elephant', fill: GANESHA, crown: C.gold, ...o });
const karti = (x, y, o = {}) => figure(x, y, { fill: KARTI, crown: C.gold, extra: 'spear', ...o });
const shiva = (x, y, o = {}) => figure(x, y, { fill: SHIVA, pose: 'sit', extra: 'trident', ...o });
const parvati = (x, y, o = {}) => figure(x, y, { fill: PARVATI, pose: 'sit', crown: C.gold, ...o });
const pop = (content, p, x, y, from = .4) => g(g(content, { s: lerp(from, 1, ease.back(clamp(p))) }), { x, y, o: seg(p, 0, .15) });
const ground = (y = 1080, fill = C.sand, seed = 2) => cut(hills(y, fill, { amp: 14, seed }), 0);
/** typewriter card: lines revealed character by character over p */
function typeCard(lines, x, y, p, { w = 820, size = 44, fill = C.card, color = C.ink, rot = -1.5, lh = 1.5 } = {}) {
  const total = lines.join('').length; let shown = Math.floor(total * clamp(p)), body = '';
  lines.forEach((ln, i) => { const k = Math.max(0, Math.min(ln.length, shown)); shown -= ln.length;
    body += text(ln.slice(0, k), -w / 2 + 50, -((lines.length - 1) * size * lh) / 2 + i * size * lh + size * .35, { size, anchor: 'start', fill: color }); });
  const h = lines.length * size * lh + 90;
  return g(cut(rect(-w / 2, -h / 2, w, h, fill, { rx: 4 }), 2) + body, { x, y, r: rot });
}
const orbit = (cx, cy, rx, ry, p, o = {}) => draw(ring(cx, cy, rx, ry), p, { stroke: o.stroke || C.ink, sw: o.sw || 5, dash: o.dash || '18 16' });
const onEllipse = (cx, cy, rx, ry, a) => [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];

export default {
  // 1 — "Two brothers were told to race around the entire world,"
  hookRace: s => {
    const p = ep(s.t, .2, s.d - .1, ease.inOut), a = -Math.PI / 2 + p * Math.PI * 2;
    const [px, py] = onEllipse(540, 680, 420, 420, a);
    return bg(C.night) + stars(70, { t: s.t, h: H }) +
      cut(globe(540, 680, 300, { t: s.t * .4 }), 2) +
      orbit(540, 680, 420, 420, p, { stroke: C.stone, sw: 4 }) +
      g(peacock(0, 0, .32, { t: s.t, face: 1 }), { x: px, y: py, r: a * 57 + 90 }) +
      tag('2 brothers', 540, 190, { p: seg(s.t, .3, .9) }) +
      tag('1 lap of the world', 540, 1220, { p: seg(s.t, s.at('world') - .2, s.at('world') + .4), rot: 1.5 });
  },
  // 2 — "and the one who won never left the room."
  hookRoom: s => {
    const fp = seg(s.t, s.at('room') - .1, s.at('room') + .5);
    return bg(C.bone) + rect(0, 1000, W, 400, C.sand) + cut(rect(90, 260, 240, 420, C.paper2, { rx: 4 }), 0) + cut(rect(745, 300, 220, 300, C.stone, { rx: 6 }), 0) +
      cut(rect(120, 300, 180, 380, C.charcoal, { rx: 90 }), 0) + // doorway
      cut(ganesha(540, 1080, { h: 470, pose: 'sit' }), 1) +
      pop(cut(fruit(0, 0, 44), 2), fp, 640, 860) +
      tag('never left', 540, 1230, { p: seg(s.t, s.at('never') - .1, s.at('never') + .4), rot: -2 });
  },
  // 3 — "And honestly, I think it's the smartest move in the whole story."
  hookSmart: s => {
    const c = k => draw(ring(540, 650, 175 + k * 10, 165 - k * 6), ep(s.t, s.at('smartest') - .3 + k * .35, s.at('smartest') + .2 + k * .35), { stroke: C.red, sw: 6 });
    return bg(C.night) + pop(cut(fruit(0, 0, 110), 2), seg(s.t, 0, .6), 540, 650) + g(c(0) + c(1) + c(2), { r: -8, ox: 540, oy: 650 }) +
      tag('the smartest move', 540, 1060, { p: seg(s.t, s.at('smartest') - .1, s.at('smartest') + .4) });
  },
  // 4 — "Here's the version most of us grew up with. Narada arrives at Kailash"
  kailash: s => {
    const nt = s.at('Narada'), walk = ep(s.t, nt - .4, s.d, ease.out);
    return bg(C.night) + stars(80, { t: s.t, h: 800 }) + moon(860, 220, 46) +
      cut(mountain(260, 1060, 760, 560, { fill: C.grey }), 0) + cut(mountain(640, 1060, 900, 760, { fill: C.stone, snowP: .3 }), 1) +
      cut(hills(1040, C.charcoal, { amp: 12, seed: 5 }), 0) +
      cut(figure(lerp(-120, 300, walk), 1150, { h: 300, fill: NARADA, pose: walk < 1 ? 'walk' : 'stand', t: s.t, extra: 'veena', skin: C.grey2 }), 1) +
      tag('Narada', 300, 760, { p: seg(s.t, nt, nt + .5), rot: -3 }) +
      tag('Kailash', 640, 210, { p: seg(s.t, s.at('Kailash'), s.at('Kailash') + .5), rot: 2 });
  },
  // 5/6 — "carrying a single fruit, the fruit of knowledge, and he offers it to Shiva."
  fruitReveal: { camera: { to: 1.08, origin: [540, 640] }, draw: s => {
    const reach = ep(s.t, 0, 1.0, ease.out), give = ep(s.t, s.at('Shiva') - .6, s.at('Shiva') + .3);
    const fx = lerp(lerp(-80, 470, reach), 560, give);
    return bg(C.paper) +
      cut(hand(fx - 70, 640, 0, { fill: C.grey2, cuff: NARADA }), 1) +
      g(cut(hand(0, 0, 0, { fill: SHIVA, cuff: C.charcoal }), 1), { x: lerp(1400, 700, give), y: 700, sx: -1, sy: 1 }) +
      cut(fruit(fx, 600, 70), 2) +
      tag('the fruit of knowledge', 540, 300, { p: seg(s.t, s.at('knowledge') - .4, s.at('knowledge') + .2) }) +
      tag('Shiva', 820, 950, { p: seg(s.t, s.at('Shiva') - .1, s.at('Shiva') + .4), rot: 3 });
  } },
  // 7 — "Both sons want it. Ganesha and Kartikeya."
  twoSons: s => {
    const look = sway(s.t, 6, .6);
    return bg(C.paper) + ground(1100) + pop(cut(fruit(0, 0, 56), 2), seg(s.t, 0, .5), 540, 330 + look) +
      cut(ganesha(300, 1120, { h: 520 }), 1) + cut(karti(780, 1120, { h: 560, face: -1 }), 1) +
      tag('Ganesha', 300, 1230, { p: seg(s.t, s.at('Ganesha') - .1, s.at('Ganesha') + .4), rot: -3 }) +
      tag('Kartikeya', 780, 1230, { p: seg(s.t, s.at('Kartikeya') - .1, s.at('Kartikeya') + .4), rot: 2 });
  },
  // 8 — "So Shiva and Parvati set a contest."
  contest: s => bg(C.bone) + rect(0, 1000, W, 400, C.sand) +
    cut(rect(370, 860, 340, 70, C.stone, { rx: 6 }), 0) +
    cut(shiva(330, 1010, { h: 470 }), 1) + cut(parvati(750, 1010, { h: 430, face: -1 }), 1) +
    cut(fruit(540, 800 + sway(s.t, 5, .5), 46), 2) +
    tag('Shiva', 330, 1160, { p: seg(s.t, s.at('Shiva') - .1, s.at('Shiva') + .4) }) +
    tag('Parvati', 750, 1160, { p: seg(s.t, s.at('Parvati') - .1, s.at('Parvati') + .4), rot: 2 }) +
    tag('a contest', 540, 300, { p: seg(s.t, s.at('contest') - .2, s.at('contest') + .3), size: 50 }),
  // 9 — "Whoever goes around the whole world and comes back first gets the fruit."
  rules: s => {
    const p = ep(s.t, s.at('around') - .2, s.at('back') + .2);
    return bg(C.paper) + cut(globe(540, 640, 270, { t: s.t * .3 }), 1) + orbit(540, 640, 400, 400, p, { stroke: C.ink }) +
      g(cut(line(0, 0, 0, -110, C.ink, 6) + path('M0 -110 L70 -92 L0 -74Z', C.red), 1), { x: 540, y: 250 }) +
      pop(cut(fruit(0, 0, 40), 2), seg(s.t, s.at('fruit') - .2, s.at('fruit') + .3), 640, 190) +
      tag('first one back wins', 540, 1190, { p: seg(s.t, s.at('first') - .2, s.at('first') + .3) });
  },
  // 10 — "Kartikeya doesn't even wait. He jumps on his peacock and he's gone."
  peacockGo: s => {
    const go = ep(s.t, s.at('gone') - .7, s.at('gone') + .25, ease.in);
    const x = lerp(560, 1500, go), y = lerp(1020, 150, go);
    return bg(C.bone) + ground(1060, C.sand, 4) + cut(mountain(200, 1080, 500, 300, { fill: C.stone }), 0) +
      Array.from({ length: 5 }, (_, i) => line(x - 220 - i * 60, y - 120 + i * 30, x - 380 - i * 90, y - 60 + i * 44, C.stone, 5)).join('').repeat(go > .05 ? 1 : 0) +
      g(cut(peacock(0, 0, .9, { t: s.t }), 1) + cut(karti(-10, -120, { h: 280, pose: 'point' }), 1), { x, y, r: -go * 25 }) +
      tag("doesn't wait", 300, 280, { p: seg(s.t, .1, .6), rot: -3 });
  },
  // 11 — "Over oceans, over mountains, over forests."
  flight: { camera: false, draw: s => {
    // the world scrolls under him: ocean -> mountains -> forest, timed to the words
    const keys = [[0, 0], [s.at('mountains'), 750], [s.at('forests'), 1750], [s.d, 2250]];
    let pan = 0; for (let i = 1; i < keys.length; i++) if (s.t >= keys[i - 1][0]) pan = lerp(keys[i - 1][1], keys[i][1], ease.inOut(seg(s.t, keys[i - 1][0], keys[i][0])));
    let land = water(1000, s.t, C.water, { x0: -400, x1: 1300 }) + cut(path('M950 1400 Q1000 1030 1150 1000 L4200 1000 L4200 1400Z', C.sand), 0);
    for (let k = 0; k < 4; k++) land += cut(mountain(1100 + k * 260, 1060, 520, 420 + (k % 2) * 180, { fill: k % 2 ? C.stone : C.grey }), 0);
    for (let k = 0; k < 11; k++) land += cut(tree(2050 + k * 110 + (k % 2) * 30, 1080 + (k % 3) * 25, .8 + (k % 3) * .14, { fill: k % 2 ? C.felt : C.felt2 }), 0);
    return bg(C.sky) + g(cloud(300, 260) + cloud(900, 190, .8) + cloud(1500, 300) + cloud(2200, 220, .9) + cloud(2900, 280), { x: -pan * .45 }) +
      g(land, { x: -pan }) +
      g(cut(peacock(0, 0, .7, { t: s.t * 2 }), 1) + cut(karti(-10, -95, { h: 220, pose: 'point' }), 1), { x: 470, y: 520 + sway(s.t, 14, .7), r: -6 }) +
      tag('oceans', 230, 1240, { p: seg(s.t, s.at('oceans') - .1, s.at('oceans') + .3), rot: -2 }) +
      tag('mountains', 540, 1240, { p: seg(s.t, s.at('mountains') - .1, s.at('mountains') + .3), rot: 1 }) +
      tag('forests', 850, 1240, { p: seg(s.t, s.at('forests') - .1, s.at('forests') + .3), rot: -1 });
  } },
  // 12 — "Ganesha's vehicle is a mouse."
  mouse: { camera: { to: 1.12, origin: [540, 900] }, draw: s =>
    bg(C.paper) + ground(1000) + cut(mouse(540, 1010, 1.6, { t: s.t * .3 }), 1) +
    tag('vehicle: one mouse', 540, 560, { p: seg(s.t, s.at('mouse') - .2, s.at('mouse') + .3) }) },
  // 13 — "He was never going to win that race."
  mouseLose: s => {
    const lane = (y, label) => cut(rect(80, y, 920, 120, C.bone, { rx: 6 }), 0) + text(label, 110, y + 76, { size: 30, anchor: 'start', fill: C.grey2 });
    const pk = ep(s.t, 0, 1.4, ease.out), ms = s.t * 18;
    return bg(C.paper2) + lane(420, '') + lane(700, '') + line(220, 380, 220, 860, C.ink, 4, '10 10') + line(930, 380, 930, 860, C.red, 6) +
      g(cut(peacock(0, 0, .3, { t: s.t }), 1), { x: lerp(260, 900, pk), y: 520 }) +
      g(cut(mouse(0, 0, .55, { t: s.t }), 1), { x: 250 + ms, y: 800 }) +
      tag('never going to win', 540, 1100, { p: seg(s.t, s.at('never') - .1, s.at('never') + .4) });
  },
  // 14 — "So he doesn't run it."
  doesntRun: s => {
    const step = ep(s.t, s.at("doesn't") - .1, s.at('it') + .2);
    return bg(C.paper) + ground(1080) + cut(rect(80, 1060, 920, 14, C.bone), 0) + text('START', 540, 1150, { size: 40, fill: C.grey2 }) +
      cut(ganesha(lerp(540, 420, step), 1060, { h: 460, face: step > .5 ? -1 : 1, pose: step > 0 && step < 1 ? 'walk' : 'stand', t: s.t }), 1) +
      cut(mouse(720, 1062, .8, { face: -1 }), 1) +
      tag("doesn't run it", 540, 300, { p: seg(s.t, s.at('run') - .2, s.at('run') + .3), rot: -2 });
  },
  // 15/16 — "He folds his hands and walks slowly around his parents. / Once. Twice. Three times."
  circleParents: { camera: { from: 1.0, to: 1.04 }, draw: s => {
    const a0 = s.at('walks'), k1 = s.at('Once') + .2, k2 = s.at('Twice') + .2, k3 = s.at('Three') + .6;
    let laps = s.t < a0 ? 0 : s.t < k1 ? seg(s.t, a0, k1) : s.t < k2 ? 1 + seg(s.t, k1, k2) : 2 + seg(s.t, k2, k3);
    laps = Math.min(laps, 3);
    const a = Math.PI / 2 + laps * Math.PI * 2, [gx, gy] = onEllipse(545, 950, 360, 130, a);
    const sc = lerp(.78, 1.08, (gy - 820) / 260), behind = gy < 950;
    const gan = cut(ganesha(gx, gy, { h: 300 * sc, pose: s.t < a0 ? 'namaste' : 'namaste', face: Math.sin(a) > 0 ? -1 : 1 }), 1);
    const parents = cut(shiva(450, 960, { h: 360 }), 1) + cut(parvati(640, 960, { h: 330, face: -1 }), 1);
    const trail = draw(`M545 1080 A360 130 0 0 1 545 820 A360 130 0 0 1 545 1080`, Math.min(1, laps), { stroke: C.red, sw: 4, dash: '12 12' });
    const counts = ['1', '2', '3'].map((n, i) => tag(n, 330 + i * 210, 330, { p: seg(s.t, [k1, k2, k3][i] - .3, [k1, k2, k3][i] + .1), size: 70, rot: [-4, 2, -1][i], pin: false })).join('');
    return bg(C.paper) + rect(0, 760, W, 640, C.sand) + trail + (behind ? gan + parents : parents + gan) + counts;
  } },
  // 17 — "And he says, you two are my whole world."
  myWorld: s => {
    const wp = ep(s.t, s.at('world') - .6, s.at('world') + .3, ease.out);
    return bg(C.paper) + rect(0, 1000, W, 400, C.sand) + g(cut(globe(540, 640, 400, { t: s.t * .2 }), 0), { o: wp, s: lerp(.7, 1, wp), ox: 540, oy: 640 }) +
      cut(shiva(440, 1040, { h: 380 }), 1) + cut(parvati(640, 1040, { h: 350, face: -1 }), 1) +
      cut(ganesha(820, 1240, { h: 330, pose: 'namaste', face: -1 }), 1) +
      tag('my whole world', 540, 230, { p: seg(s.t, s.at('whole') - .2, s.at('whole') + .3) });
  },
  // 18 — "By the time Kartikeya lands back at Kailash,"
  returns: s => {
    const l = ep(s.t, 0, s.at('Kailash') + .3, ease.out);
    return bg(C.night) + stars(60, { t: s.t, h: 700, seed: 11 }) + cut(mountain(540, 1150, 1000, 700, { fill: C.stone, snowP: .28 }), 1) +
      g(cut(peacock(0, 0, .55, { t: s.t, face: -1 }), 1) + cut(karti(0, -80, { h: 190, face: -1 }), 1), { x: lerp(1250, 640, l), y: lerp(120, 450, l) }) +
      tag('Kailash', 300, 1180, { p: seg(s.t, s.at('Kailash') - .1, s.at('Kailash') + .4), rot: -2 });
  },
  // 19 — "the fruit is already in Ganesha's hand."
  fruitHand: { camera: { to: 1.1, origin: [420, 700] }, draw: s =>
    bg(C.paper) + ground(1100) + cut(karti(880, 1120, { h: 300, face: -1, pose: 'stand' }), 1) +
    cut(ganesha(380, 1140, { h: 640 }), 1) +
    pop(cut(fruit(0, 0, 50), 2), seg(s.t, s.at('already') - .3, s.at('already') + .2), 520, 830) +
    tag('already', 520, 300, { p: seg(s.t, s.at('already') - .1, s.at('already') + .4), rot: 2 }) },
  // 20 — "Now, we usually tell this as a story about devotion,"
  devotion: s => {
    const fl = 1 + Math.sin(s.t * 13) * .06 + Math.sin(s.t * 7) * .05;
    return bg(C.night) + cut(path('M380 900 Q540 1010 700 900 L660 960 Q540 1010 420 960Z', C.gold2), 1) +
      g(path('M0 0 Q-34 -60 0 -150 Q34 -60 0 0Z', C.saffron) + path('M0 -10 Q-16 -50 0 -100 Q16 -50 0 -10Z', C.bone), { x: 540, y: 905, sy: fl, s: 1 }) +
      circle(540, 840, 260, C.saffron, { o: .07 }) +
      tag('a story about devotion', 540, 300, { p: seg(s.t, s.at('devotion') - .3, s.at('devotion') + .2) });
  },
  // 21 — "but look at what he actually did."
  lookDecision: s => {
    const mx = lerp(260, 680, ep(s.t, 0, s.d)), my = 760 + sway(s.t, 20, .4);
    return bg(C.paper) + draw(ring(540, 960, 300, 110), 1, { stroke: C.red, sw: 4, dash: '12 12' }) +
      cut(shiva(470, 980, { h: 230 }), 1) + cut(parvati(600, 980, { h: 210, face: -1 }), 1) + cut(ganesha(250, 1020, { h: 200, pose: 'namaste' }), 1) +
      cut(circle(mx, my, 150, '#fff', { o: .18 }) + circle(mx, my, 150, 'none', { stroke: C.ink, sw: 14 }) + g(rect(-14, 0, 28, 170, C.ink, { rx: 12 }), { x: mx + 106, y: my + 106, r: -45 }), 2) +
      tag('look', 540, 300, { p: seg(s.t, s.at('look') - .1, s.at('look') + .3) });
  },
  // 22 — "He didn't try harder. He reread the question."
  reread: { camera: { to: 1.08, origin: [540, 620] }, draw: s => {
    const ul = ep(s.t, s.at('reread') - .1, s.at('question') + .2);
    const strike = ep(s.t, s.at('harder') - .2, s.at('harder') + .3);
    return bg(C.paper2) + typeCard(['WHOEVER GOES AROUND', 'THE WHOLE WORLD', 'AND COMES BACK FIRST', 'GETS THE FRUIT.'], 540, 620, ep(s.t, 0, 1.2, ease.lin), { size: 50 }) +
      g(draw('M-310 0 L170 0', ul, { stroke: C.red, sw: 9 }) + draw('M-320 14 L180 10', ul, { stroke: C.red, sw: 4 }), { x: 540, y: 590, r: -1.5, ox: 0, oy: 0 }) +
      tag('try harder', 300, 1100, { p: seg(s.t, s.at('try') - .1, s.at('try') + .3), rot: -4 }) + draw('M170 1110 L440 1090', strike, { stroke: C.red, sw: 8 }) +
      tag('= ?', 860, 520, { p: seg(s.t, s.at('question') - .1, s.at('question') + .4), pin: false, color: C.red });
  } },
  // 23 — "And I think a lot of adult life is a peacock race."
  modernRace: s => {
    const runners = [0, 1, 2, 3].map(i => cut(figure(((s.t * 260 + i * 290) % 1400) - 160, 1050 + (i % 2) * 40, { h: 300, fill: [C.charcoal, C.grey2, C.charcoal, C.grey][i], pose: 'walk', t: s.t * 2 + i * .3 }), 1)).join('');
    return bg(C.bone) + rect(0, 1000, W, 400, C.stone) + [0, 1, 2].map(i => rect(0, 1030 + i * 50, W, 4, C.bone)).join('') +
      runners + g(cut(peacock(0, 0, .35, { t: s.t }), 1), { x: 820, y: 360, o: seg(s.t, s.at('peacock') - .2, s.at('peacock') + .2) }) +
      tag('adult life', 540, 220, { p: seg(s.t, s.at('adult') - .1, s.at('adult') + .4), rot: -2 });
  },
  // 24 — "More hours. More certificates. One more course."
  pileUp: s => {
    const d = (w, k) => ease.drop(seg(s.t, s.at(w, k) - .15, s.at(w, k) + .45));
    const c1 = d('hours'), c2 = d('certificates'), c3 = d('course');
    return bg(C.paper) + rect(0, 1080, W, 320, C.sand) +
      g(cut(clock(0, 0, 130, { t: s.t * 3, speed: 3 }), 2), { x: 300, y: lerp(-300, 760, c1), o: seg(c1, 0, .1) }) +
      [0, 1, 2, 3].map(i => g(cut(doc(0, 0, { w: 260, h: 190, lines: 3, rot: [-6, 4, -2, 7][i] }), 1), { x: 700 + (i % 2) * 20, y: lerp(-300 - i * 80, 1000 - i * 60, c2), o: seg(c2, 0, .1) })).join('') +
      g(cut(book(0, 0, { s: 1.1 }), 2), { x: 540, y: lerp(-300, 560, c3), o: seg(c3, 0, .1), r: -4 }) +
      tag('more', 300, 300, { p: c1, rot: -3 }) + tag('more', 720, 300, { p: c2, rot: 2 }) + tag('one more', 540, 210, { p: c3 });
  },
  // 25 — "We run as fast as we can around someone else's idea of the world,"
  treadmill: s => {
    const a = s.t * 1.2;
    return bg(C.paper2) + cut(globe(540, 800, 330, { t: s.t * 1.6, land: C.stone, sea: C.bone }), 1) +
      g(cut(figure(0, 0, { h: 210, fill: C.charcoal, pose: 'walk', t: s.t * 3 }), 1), { x: 540, y: 470, r: Math.sin(a * 2) * 3 }) +
      [0, 1, 2].map(i => g(doc(0, 0, { w: 110, h: 140, lines: 3, head: false }), { x: 540 + Math.cos(a + i * 2.1) * 480, y: 800 + Math.sin(a + i * 2.1) * 480, r: (a + i) * 40 })).join('') +
      tag("someone else's idea", 540, 1260, { p: seg(s.t, s.at("else's") - .2, s.at("else's") + .3), rot: -1 });
  },
  // 26 — "and we never ask the people at the finish line what they actually want."
  finishLine: s => {
    const ask = seg(s.t, s.at('want') - .5, s.at('want') + .2);
    return bg(C.paper) + ground(1060) + crowd(700, 1060, { cols: 4, rows: 1, gap: 110, h: 280, fill: C.grey2, seed: 5 }) +
      cut(line(470, 1060, 470, 600, C.ink, 8) + line(930, 1060, 930, 600, C.ink, 8) + path('M470 640 Q700 690 930 640', 'none', { stroke: C.red, sw: 8 }), 1) +
      cut(figure(lerp(-100, 240, ep(s.t, 0, 1.6, ease.out)), 1070, { h: 280, fill: C.charcoal, pose: 'walk', t: s.t * 2 }), 1) +
      tag('finish line', 700, 520, { p: seg(s.t, s.at('finish') - .2, s.at('finish') + .3), rot: 2 }) +
      tag('what do you actually want?', 540, 260, { p: ask, size: 36 });
  },
  // 27 — "So here's the Ganesha rule."
  ruleTitle: { camera: { to: 1.05 }, draw: s =>
    bg(C.night) + pop(cut(fruit(0, 0, 90), 2), seg(s.t, 0, .5), 540, 520) +
    tag('THE GANESHA RULE', 540, 820, { p: seg(s.t, s.at('Ganesha') - .2, s.at('Ganesha') + .3), size: 52, rot: -1.5 }) },
  // 28 — "Before you try to outrun everyone, reread the question."
  ruleOne: s => {
    const ul = ep(s.t, s.at('reread') - .1, s.at('question') + .3);
    return bg(C.paper) + text('1', 140, 260, { size: 150, fill: C.red, weight: 500 }) +
      typeCard(['reread the question'], 540, 640, ep(s.t, .2, s.at('question') + .2, ease.lin), { size: 52, w: 800 }) +
      draw('M190 690 L870 680', ul, { stroke: C.red, sw: 7 }) +
      g(cut(peacock(0, 0, .3, { t: s.t }), 1), { x: lerp(200, 1300, ep(s.t, 0, s.at('everyone') + .4, ease.in)), y: 1050, o: 1 - seg(s.t, s.at('reread'), s.at('reread') + .3) });
  },
  // 29 — "Ask what the finish line really is,"
  ruleTwo: s => bg(C.paper) + text('2', 140, 260, { size: 150, fill: C.red }) +
    typeCard(['what is the finish line,', 'really?'], 540, 520, ep(s.t, 0, s.atEnd('is'), ease.lin), { size: 50, w: 820 }) +
    cut(line(380, 1150, 380, 850, C.ink, 7) + line(700, 1150, 700, 850, C.ink, 7) + path('M380 880 Q540 920 700 880', 'none', { stroke: C.red, sw: 7 }), 1) +
    g(cut(circle(0, 0, 90, '#fff', { o: .2 }) + circle(0, 0, 90, 'none', { stroke: C.ink, sw: 10 }) + g(rect(-10, 0, 20, 110, C.ink, { rx: 9 }), { x: 64, y: 64, r: -45 }), 2), { x: 540 + sway(s.t, 30, .4), y: 900 }),
  // 30 — "and check if there's a shorter circle you're allowed to walk."
  ruleThree: s => {
    const big = ep(s.t, 0, s.at('shorter')), small = ep(s.t, s.at('circle') - .2, s.at('walk') + .2);
    return bg(C.paper) + text('3', 140, 260, { size: 150, fill: C.red }) +
      cut(globe(540, 780, 220, { t: s.t * .3, land: C.stone, sea: C.bone }), 0) +
      orbit(540, 780, 380, 380, big, { stroke: C.grey, sw: 4 }) +
      draw(ring(540, 780, 90), small, { stroke: C.red, sw: 8 }) + cut(figure(540, 810, { h: 110, fill: C.charcoal }), 1) +
      tag('the shorter circle', 540, 1250, { p: seg(s.t, s.at('shorter') - .1, s.at('shorter') + .4), rot: -2 });
  },
  // 31 — "Kartikeya flew around the entire world."
  endFlew: s => {
    const p = ep(s.t, .1, s.d), a = -Math.PI / 2 + p * Math.PI * 2, [px, py] = onEllipse(540, 680, 420, 420, a);
    return bg(C.night) + stars(70, { t: s.t, h: H }) + cut(globe(540, 680, 300, { t: s.t * .4 }), 2) +
      orbit(540, 680, 420, 420, p, { stroke: C.stone, sw: 4 }) + g(peacock(0, 0, .32, { t: s.t }), { x: px, y: py, r: a * 57 + 90 }) +
      tag('the entire world', 540, 1220, { p: seg(s.t, s.at('entire') - .1, s.at('entire') + .4) });
  },
  // 32 — "Ganesha walked three small circles."
  endWalked: s => {
    const c = k => draw(ring(540, 930, 260 + k * 24, 100 + k * 16), ep(s.t, .1 + k * .55, .7 + k * .55), { stroke: C.red, sw: 6 });
    return bg(C.paper) + rect(0, 900, W, 500, C.sand) + c(0) + c(1) + c(2) +
      cut(shiva(460, 960, { h: 300 }), 1) + cut(parvati(620, 960, { h: 280, face: -1 }), 1) +
      tag('three small circles', 540, 300, { p: seg(s.t, s.at('three') - .1, s.at('three') + .4), rot: 2 });
  },
  // 33 — "Same race. Different question."
  endCard: { camera: { to: 1.04 }, draw: s =>
    bg(C.night) + pop(cut(fruit(0, 0, 70), 2), seg(s.t, 0, .4), 540, 480) +
    tag('same race.', 540, 760, { p: seg(s.t, s.at('Same') - .1, s.at('Same') + .3), size: 50, rot: -2 }) +
    tag('different question.', 540, 900, { p: seg(s.t, s.at('Different') - .1, s.at('Different') + .3), size: 50, rot: 1.5 }) },
};
