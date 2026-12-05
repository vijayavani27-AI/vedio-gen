---
name: kinetic-reel
description: Make a full-bleed bold-typography vertical reel (kinetic typography) — big words slam and pop in exactly when they are spoken, accent highlights/markers/strikes, numbers counting up, icons, countdown lists and pop captions, on dark or light themes, with a generated voice and music, rendered to 1080x1920 MP4. Use for one-idea reels: mindset/productivity rules, quotes, "3 things/N rules" countdowns, rapid-fire facts, myth vs truth, tips, announcements, motivational or educational shorts, "text video", "typography reel", "like those bold caption videos". Not for story/myth reels (story-reel) or chart-heavy explainers (data-reel), though scenes can mix.
---

# Kinetic reel

> `reelkit/` is at the repo root here; when installed as the `reelkit` plugin, use the copy in the
> plugin folder (the one containing `.claude/skills/`) and run commands from the workspace root.

Bold kit (`reelkit/player/bold.js`), full-bleed 1080×1920, words appear on the exact spoken
word. Worked example: `projects/one-percent/` (The 1% Rule, ~35 s) — read its `script.json`
and `scenes.js` before writing a new one.

## Workflow

1. **Plan** with `reel-craft`: one idea, structure (statement, countdown, rapid-fire, myth vs
   truth), 20–45 s, ~70–130 words, hook in sentence one.
2. **script.json** (same beat sheet as every reelkit project, plus `style`):
   ```json
   { "title": "The 1% Rule",
     "style": { "layout": "full", "captions": "pop", "transition": "push", "transitionDur": 0.28,
                "camera": {"from": 1.0, "to": 1.035},
                "pop": {"y": 1330, "size": 96, "accent": "#FFD23F"},
                "display": {"thirty-seven": "37"} },
     "voice": {"engine": "chatterbox", "exaggeration": 0.6, "cfg_weight": 0.3, "speed": 0.98, "gap": 0.22},
     "music": {"bed": "pad", "key": "A", "level": -25, "sfx": false},
     "beats": [ {"id": "b01", "scene": "hook1", "text": "Get one percent better every day,"}, … ] }
   ```
   One beat = one screen of words (3–10 words). Spell numbers as spoken ("thirty-seven"); show
   numerals with `display` (captions) and `"37×|thirty-seven"` tokens (kinetic text).
3. **Voice**: `python3 reelkit/voice.py projects/<slug>` (`reel-voice` for engines; Chatterbox
   with exaggeration 0.6 suits punchy delivery; ~3–4 min for 35 s on CPU).
4. **Scenes** (`projects/<slug>/scenes.js`) — see the API below. Text scenes set
   `captions: false` (the words are already on screen); chart/visual scenes keep pop captions.
5. **QA**: `node reelkit/render.mjs projects/<slug> --stills`, Read `build/contact.jpg`; check single
   moments with `--at T` (e.g. right after a slam). Check: text inside x 60–960 / y 250–1500,
   no overlaps with the pop caption zone (y ≈ 1280–1460) on captioned shots, one accent colour.
6. **Render**: `node reelkit/render.mjs projects/<slug>` (~1 min per 10 s on 4 cores) and deliver
   as in `story-reel` step 7.

## Scene API (bold.js)

```js
import { T, theme, backdrop, kinetic, slam, word, pill, listRow, versus, kineticStatic,
         lineChart, bars, donut, icon, progress, mark, countUp, ep, ease, spring, clamp, g } from '/reelkit/player/bold.js';
theme('night');   // night | cream | ocean | ember | mint, or theme({...THEMES.night, accent: '#7CF'})

export default {
  hook: { captions: false, draw: s => backdrop(s.time)                 // 'glow' | 'grid' | 'dots' | 'split' | 'plain'
      + kinetic(s, { text: 'Get 1%|one |percent better every day,', accent: ['1%'], y: 800, max: 210 }) },
  big:  { captions: false, transition: 'zoom', draw: s => backdrop(s.time)
      + slam('37×', 540, 820, s.t - s.at('thirty-seven'), { fill: T.accent }) },
};
```

* `kinetic(s, opts)` — the core. Without `text` it shows the shot's spoken words. Each word
  enters when spoken (`enter`: `pop` spring, `rise`, `slide`, `blur`, `type`), auto-sized to fit
  `maxW` in ≤ `maxLines`. `accent: [words]` + `accentStyle`: `color`, `marker` (highlighter behind,
  dark text), `underline`, `circle`, `strike`. `active: true` swells the word being spoken. `exit: t`
  fades the block out at t. Tokens: `"shown|spoken"`, `"|spoken"` (consume silently).
* `slam(str, x, y, tSince)` — one huge word/number that lands with a spring.
* `word(str, x, y, {size, font: 'Anton'|'Inter'|'Plex', fill, anchor, stroke})`, `fit(str, maxW)`,
  `measure(str, {size, font})` — real font metrics from the browser.
* `pill(str, x, y)` label chips, `listRow(n, str, x, y, p)` countdown rows, `versus(left, right, p)`
  myth/truth or before/after split, `progress(p)`, `icon(name, cx, cy, size, color, {p})` with
  `ICON_NAMES` (check, cross, arrow, up, down, plus, minus, heart, star, bolt, clock, coin,
  person, bulb, warning, phone, book, fire, brain).
* Charts (`lineChart`, `bars`, `donut`) — see `data-reel`.
* Motion: `spring(tSince, {damping})` (26 = no bounce, 12 = bouncy), `ease.expo` (bezier .16,1,.3,1
  — entrances), `ease.snap` (exits), `ease.smooth` (moves), `ep(t, a, b, fn)`, `mark(x, y, w, h, p, {kind})`.
* Scene object keys: `draw`, `captions: false`, `transition: 'cut'|'push'|'whip'|'zoom'|'fade'`
  (into this shot; default from `style.transition`), `camera: {from, to, origin} | false`.

## Art direction

* **Type**: Anton (condensed, uppercase) for statements; Inter 800 for sentences and labels; Plex
  Mono for "data/terminal" flavour. Max 2 fonts per reel. Statement size 150–210 px, never < 64.
* **Colour**: one theme for the whole reel; ONE accent for the key word of each screen (the number,
  the verb, the twist). `accent2` only for "bad/opposite/myth".
* **Rhythm**: alternate statement screens (pure type) with visual screens (icon, chart, versus)
  every 2–3 shots; change scale between neighbours (huge word → small sentence → huge number).
* **Transitions**: `push` as the default, `zoom` into reveals, `whip` for contrasts, `cut` between
  two shots that should feel like the same frame updating (day 1 → day 365).
* **Truth**: numbers must be computed or sourced. Prefer maths you can show (compound growth,
  ratios, unit conversions) or cite the source on screen with `word(..., {size: 34, fill: T.mute})`.
