---
name: data-reel
description: Make a data/explainer vertical reel (Vox-style video essay in 9:16) — animated line charts that draw on with a live value, bar races, donut meters, counters, myth-vs-truth and before/after splits, icons and maps of ideas, voiced and captioned, rendered to 1080x1920 MP4 with the reelkit bold kit. Use when the topic is numbers, money, growth, statistics, comparisons, science or "how X actually works", when the user wants an explainer, infographic video, "chart video", finance/fitness/productivity data short, or wants a fact visualised. Numbers must be computed or sourced, never invented.
---

# Data reel

> `reelkit/` is at the repo root here; when installed as the `reelkit` plugin, use the copy in the
> plugin folder (the one containing `.claude/skills/`) and run commands from the workspace root.

Same engine and kit as `kinetic-reel` (read it for the scene API, style block and workflow);
this skill adds the explainer structure and the chart rules. Worked example with charts:
`projects/one-percent/` scenes `growth`, `decay`, `day1`, `day365`.

## Structure (35–60 s)

1. **Surprising number** as the hook (slam it): "37×".
2. **What it means** in plain words (one kinetic screen).
3. **The chart builds** while the voice explains — one chart per idea, drawing on *with* the
   sentence (`p = ep(s.t, s.at('first'), s.at('last'), ease.smooth)`).
4. **The contrast** (other curve / other bar / myth vs truth) — this is the pattern interrupt.
5. **Implication → rule** (kinetic) → CTA.

Charts every 8–10 s keep a data reel moving; in between, kinetic screens carry the argument.

## Charts (bold.js)

```js
lineChart(pts, p, { x: 110, y: 660, w: 860, h: 520, yr: [0, 38], color: T.accent, area: true,
                    label: (p, x, y) => y.toFixed(1) + '×' })     // live value under the head dot
bars([{ label: '+1% a day', value: 37.8, color: T.accent }, { label: '−1% a day', value: 0.03, color: T.accent2 }], p,
     { y: 1180, h: 560, max: 40, fmt: v => v.toFixed(1), stagger: .15 })
donut(0.62, p, { cx: 540, cy: 820, r: 300, label: p => countUp(0, 62, p) + '%' })
versus('Lift heavy = bulky', 'Volume + food = size', p, { labL: 'MYTH', labR: 'TRUTH' })
```

* `pts` are data-space `[x, y]` pairs; generate them in code from the formula or the sourced
  table (put the source table in the scene file with a comment saying where it came from).
* A chart that animates **values** (not just drawing) reads best: e.g. `day365` recomputes both bars
  for the current day as the voice says "three sixty-five" (`transition: 'cut'` from the day-1 shot
  makes it feel like one chart updating).
* Axis labels small (`Inter` 36–44 px, `T.mute`), values big (Anton 64–90 px). Never more than
  ~6 bars or 2 lines on a phone screen. Start bar axes at zero.
* Keep the chart inside y 620–1240 when pop captions are on (captions live at y ≈ 1280–1460).
* Units on screen: "×", "%", "$", "kg" — always say what the number counts.

## Truth rules

* Compute what can be computed (compound growth, percentages, unit conversions) in the scene
  code itself, so the chart *is* the maths.
* Anything empirical needs a real source: search for it, keep the citation in the script notes,
  and show "Source: …" on screen (`word(..., {size: 32, fill: T.mute})` at y ≈ 1220).
* Round honestly ("about 37.8", "0.03") and say "about" in the voice when you round.
* If you cannot verify a statistic, change the angle — don't fake it.
