---
name: reel-scenes
description: Art-direct and animate the paper-cutout scenes for a story-reel project (projects/<slug>/scenes.js) — shot ideas per beat, palette and accent rules, the paper.js drawing kit (figures, deities, mountains, globes, tags, documents, phones), word-synced motion with s.at(), camera moves, and the stills QA loop. Use when writing or fixing scenes, when a shot looks wrong/empty/cluttered, when adding new props or characters to the kit, or when the user asks for a different visual style.
---

# Reel scenes — paper-cutout animation in code

Each scene is a **pure function of time** returning SVG for the 1080×1400 scene area. The
player wraps it with the paper grain, vignette, slow camera push and caption band; the
renderer seeks frame by frame, so never use `Date.now()`, CSS animation or unseeded random.

```js
// projects/<slug>/scenes.js
import { C, g, cut, bg, rect, circle, path, line, draw, ring, text, tag, figure, mountain,
         hills, stars, moon, globe, fruit, peacock, doc, phone, seg, ep, ease, lerp, sway } from '/reelkit/player/paper.js';

export default {
  kailash: s => bg(C.night) + stars(80, { t: s.t }) +
    cut(mountain(540, 1060, 900, 760, { fill: C.stone }), 1) +
    tag('Kailash', 540, 220, { p: seg(s.t, s.at('Kailash'), s.at('Kailash') + .5) }),
  // object form: per-scene camera (default push-in 1.00 -> 1.06 about the centre)
  fruitReveal: { camera: { from: 1, to: 1.1, origin: [540, 640] }, draw: s => '...' },
  flight: { camera: false, draw: s => '...' },   // static camera (scene pans itself)
};
```

`s` gives: `t` (seconds into the shot), `d` (shot length), `p` (t/d), `at(word, k=0)` (when
the k-th occurrence of a word starts, relative to the shot; punctuation and case ignored),
`atEnd(word)`, `cues` (beat starts in the shot), `data` (beat `data`), `total`.
**Sync motion to speech with `s.at()`**: a tag drops when its word is spoken, a circle
finishes drawing on the stressed word, an object falls on "certificates".

## Art direction

* **Paper on a table.** Everything is a flat cutout with a soft cast shadow: wrap shapes in
  `cut(svg, lift)` (lift 0 = lying flat, 1 = normal, 2 = raised: tags, hero props).
  Grounds and skies can be plain `bg()`/`hills()`. No gradients, no outlines, no gloss.
* **Palette** (`C`): paper/bone/sand/stone/grey/charcoal/night + felt greens + teal/blue for
  sky and water. **One red accent** (`C.red`) = the hero's token (Abhimanyu's chariot,
  Lakshman's herb, Ganesha's fruit). Red appears in nearly every shot, small, and nowhere
  else except emphasis marks (an underline, a finish line, the rule number).
* **Cast colours stay fixed** for the whole film. Define them once at the top
  (`const GANESHA = '#C4874A'`) and make helpers (`ganesha(x, y, opts)`).
* **One idea, one BIG motion per shot.** Something must move every frame: draw-on line,
  drop-in tag, a walk cycle, a scroll, a count — and in most shots one large travel move
  (a figure crossing the frame, a prop sliding in from off-screen, a pan across a wide
  scene). Measured with `reelkit/analyze.py`, the reference paper reels move ~25% of the
  frame for ~2 s in most shots (motion energy ≈ 15); our first Ganesha render scored 1.4
  because most shots only had the camera push. Aim for ≥ 5 (see `reel-analyze`).
* **Rhythm:** alternate light paper scenes with dark `C.night` scenes for tension, wonder or
  the "rule" title. Roughly 1 dark in 4.
* **Tags** are the typography of the film: `tag('13th day', x, y, {p})` typewriter labels for
  names, numbers, places, the punchline. ≤ 3 words, and never repeat the caption verbatim
  for long beats.
* **Visual rhyme:** introduce a diagram in the story (the spiral formation, the orbit around
  the globe, the three red circles) and rebuild it from modern objects in the bridge (a
  spiral of phones and contracts, a runner circling a globe of documents). Reuse it in the
  closer.
* **Modern-life props** are made from the same paper: `doc()`, `phone()`, `card()`,
  `book()`, `clock()`, `signpost()`, plain charcoal figures without crowns.
* **Composition:** subject in the middle 900 px; keep the top 120 px and the bottom 120 px
  of the scene free of important things (UI overlays on phones). Ground line ≈ y 1000–1100.
  Big, readable silhouettes. Figures 300–650 px tall for heroes.
* **Dignity:** deities get crowns (`crown: C.gold`), attributes (`extra: 'trident' | 'spear'
  | 'veena'`), upright or seated poses. No comic exaggeration.

## The kit — `reelkit/player/paper.js`

Structure: `g(svg, {x, y, r, s, sx, sy, o, ox, oy})` transform group · `cut(svg, lift)` ·
`flat(svg)` · `bg(fill)`.
Shapes: `rect(x,y,w,h,fill,{rx})` · `circle(cx,cy,r,fill)` · `ellipse` · `path(d, fill,
{stroke, sw})` · `poly` · `line(x1,y1,x2,y2,stroke,sw,dash)` · `text(str,x,y,{size,fill,anchor})`
· `image(href,x,y,w,h)` (user-supplied, rights-cleared art only).
Drawing on: `draw(d, p, {stroke, sw, dash})` (any path, 0..1) · `ring(cx,cy,rx,ry)` closed
ellipse path · `route(d,p)` dashed travel line · `spiralPath(cx,cy,r0,r1,turns)`.
Labels: `tag(str,x,y,{p, size, rot, vertical, pin, color})` · `credit(str)` · `bigText`.
Nature: `mountain(x,y,w,h,{fill,snow})` · `hills(y,fill,{amp,seed})` · `stars(n,{t,seed,h})`
· `moon` · `sun` · `cloud` · `herb(x,y,s,{p})` (grows) · `tree` · `palm` · `water(y,t,fill,{x0,x1})`.
People: `figure(x,y,{h, fill, pose: stand|walk|namaste|raise|point|sit|lie, t, face: ±1,
head: plain|elephant, crown, extra: spear|trident|veena|book, garment})` (x,y = feet) ·
`crowd(x,y,{cols,rows,gap,h})` · `hand(x,y,angle,{fill,cuff})` (arm reaching in from off-frame).
Animals/vehicles: `peacock(x,y,s,{t})` · `mouse(x,y,s,{t,face})` · `chariot(x,y,s,{t})`.
Objects: `fruit(x,y,r)` · `doc(x,y,{w,h,rot,lines,sig})` (sig 0..1 draws a signature) ·
`phone` · `card` · `book` · `signpost` · `clock(x,y,r,{t})` · `discRing(cx,cy,r,n,{p})` ·
`globe(cx,cy,r,{t,id,land,sea})` · `temple(x,y,s)`.
Motion math: `seg(t,a,b)` 0..1 progress · `ep(t,a,b,ease)` eased · `ease.inOut|out|in|back|drop`
· `lerp` · `clamp` · `sway(t,amp,freq)` · `rng(seed)` · `qpt(...)` point on a curve · `shade(hex, ±amt)`.

Missing a prop (an elephant, a bow, a boat, a sword)? Add it to paper.js in the same style:
flat shapes in local coordinates around (0,0), returned through `g()` with x/y/s, palette
colours only. Keep it reusable for future reels.

Recipes that work (see `projects/ganesha-rule/scenes.js`):
* **Drop a tag on a word:** `tag('Narada', x, y, { p: seg(s.t, s.at('Narada'), s.at('Narada') + .5) })`
* **Count on words:** three tags with `p` keyed to `s.at('Once')`, `s.at('Twice')`, `s.at('Three')`.
* **Journey:** keyframe a pan to the words (`flight` scene): `[[0,0],[s.at('mountains'),750],[s.at('forests'),1750]]`.
* **Typewriter card + red underline** for the question/rule: `typeCard()` helper + `draw()`.
* **Orbit vs small circle**: `draw(ring(...), p, {dash})` grey for the long way, red solid for the clever way.
* **Pop-in**: `g(g(content, { s: lerp(.4, 1, ease.back(p)) }), { x, y, o: seg(p, 0, .15) })`.
* **Springs and crisp easing** (Remotion-style): `spring(s.t - s.at('word'), { damping: 12 })`
  for a bouncy landing, `ease.expo` (= bezier .16,1,.3,1) for entrances, `ease.snap` for exits,
  `bezier(x1, y1, x2, y2)` for any CSS curve.
* **Emphasis marks** on text/tags: `mark(x, y, w, h, p, { kind: 'underline' | 'circle' | 'strike' | 'marker' | 'box', color: C.red })`
  — a hand-drawn pen stroke keyed to the spoken word. `typeOn(str, p)`, `countUp(a, b, p)` for
  typewriter text and ticking numbers.
* **Mixing kits**: a paper reel may cut to a chart shot — import `lineChart`, `bars`, `kinetic`
  from `/reelkit/player/bold.js` (call `theme('cream')` for a paper-friendly palette).
* **Transitions** between shots: `"style": {"transition": "push" | "whip" | "zoom" | "fade"}` in
  script.json, or per scene `{ transition: 'whip', draw }`. Story reels default to hard cuts
  (the paper rustle covers them); use a transition only for a change of world (story → modern life).
* **Walk around something** with depth: position on an ellipse, scale by y, draw behind
  when y < centre.

## QA loop (always)

```bash
node reelkit/render.mjs projects/<slug> --stills      # one still per shot at 60% -> build/contact.jpg
node reelkit/render.mjs projects/<slug> --stills --k 0.15   # early in each shot (pre-animation state)
node reelkit/render.mjs projects/<slug> --at 33.5     # one frame -> build/frame.png
```

Read the contact sheet image and fix: empty-looking shots (add a prop or a tag), tags
overlapping subjects, figures cut off by the frame edge, hard edges where a layer ends
(extend grounds/water past the pan range), arcs drawn in the wrong place (use `ring()`),
too many reds, no movement in a long shot. Any JS error or `s.at("x") not found` warning
is printed. Fix before the full render.
