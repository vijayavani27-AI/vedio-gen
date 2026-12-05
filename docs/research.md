# Video-generation skills: research notes (Dec 2026)

What exists for making short vertical videos with Claude, what the short-form playbooks say,
and what this repo adopted from each.

## 1. Existing Claude skills / plugins for video

| Tool | Approach | Strength | What we took |
|---|---|---|---|
| **Remotion agent skills** (official, `remotion-dev/skills`, docs at remotion.dev/docs/ai/skills) | React components → frames, rendered by Remotion | Rules for deterministic animation: everything driven by the frame number via `interpolate()` + `Easing.bezier`, springs, no CSS animations; caption JSON with word timings and "pages"; text highlights; transitions; motion blur | `bezier()` + named curves (`ease.expo` = bezier(.16,1,.3,1)), closed-form `spring()`, `mark()` highlights (marker/underline/circle/strike/box), page-based pop captions, transitions (push/whip/zoom/fade) with motion blur |
| **animation-studio** (plugin directory) | Code-drawn frames + a code-synthesised soundtrack from a shared score | Everything generated, nothing licensed | Same philosophy as reelkit (SVG frames + synthesised tanpura/pad + SFX) |
| **video-shotcraft** (plugin directory) | Shot recipes and SFX libraries for editors | Vocabulary of shots and when to use them | Shot advice folded into `reel-craft` / `kinetic-reel` art direction |
| **IT Reelsmaker, BlitzReels, ManyMotions UGC/Comedy, Abracadabrax** | Template / service driven reel makers (often stock + AI avatars) | Speed | Format list (UGC, comedy, POV) → `reel-craft` structures; we stay fully generated and avatar-free |
| **VideoDB, watch-video** | Video understanding / indexing | Reading existing videos | Inspired `reel-analyze` (we measure locally with ffmpeg + faster-whisper instead of a service) |
| **Higgsfield connector** (connected in this workspace) | Hosted image, video and voice models (credits) | Photoreal / cinematic footage, premium voices | `ai-reel` (shot list → images → image-to-video → `assemble.py`), premium voices in `reel-voice`; always quote with `estimate_*_cost` first |
| **User's own skills**: `insta-reel`, `insta-carousel` (@algo_notes) | Algorithm-trace driven reels and carousels | Execution-trace visualisation | Complementary; different brand, left untouched |

## 2. Short-form structures (faceless formats)

Synthesised from the 2026 faceless-shorts and retention guides (virvid.ai "viral shorts
structures", fluxnote retention guides, opus.pro editing aesthetics):

* **Story Hook + Reveal** 40–60 s · **Countdown / Listicle** 30–50 s (6–8 s per item) ·
  **Rapid-fire facts** 20–35 s (one fact per 5–7 s) · **Myth vs Truth** 30–45 s ·
  **Before / After** 25–45 s · **POV narration** 45–60 s · **Data explainer** 35–60 s.
* Hook inside the first 1.5–2 s, spoken *and* shown; a visual change every 2–3 s; voice at
  ~150–185 wpm for explainers; pattern interrupt every 8–12 s; payoff the open loop; one CTA.
* Captions burned in (most viewing is muted): 1–3 word "pop" captions with the active word
  highlighted are the current default for faceless content; mono/serif karaoke under the
  picture suits calmer storytelling.

Written up as the router + checklists in `.claude/skills/reel-craft/SKILL.md`.

## 3. Aesthetics surveyed

Video-essay / Vox style (charts every 8–10 s), kinetic typography, documentary realism with slow
zooms, paper/collage cut-outs, audio-reactive loops, flat-lay product, greenscreen-explainer
(visual swap every 4–6 s), "brainrot" ultra-fast cuts (0.6–0.8 s — not adopted: wrong fit for
explainers). Adopted as kits: **paper** (story-reel), **bold** (kinetic-reel, data-reel),
**footage + overlays** (ai-reel).

## 4. Measured on the reference reels (reelkit/analyze.py)

Reference "rule" reel (paper style, 91 s): 22 shots, 2.3 cuts / 10 s, median shot 3.35 s, first
cut at 5.8 s, ~213 wpm, −14.2 LUFS, light low-saturation palette (`#D9D2C0`, `#EBE3D1`, browns,
near-black). Motion energy 14.6 (% of frame changing, grain-robust): most shots contain one big
sweep where ~25% of the frame moves for ~2 s. Our first Ganesha render measured **1.4** — far
more static — so `reel-craft` and `reel-scenes` now ask for one big travel move per shot.

## 5. What changed in reelkit

* `style` block in script.json: `layout` band | full, `captions` band | pop | none, `transition`,
  `camera`, `grain`, `pop` caption styling, `display` (numerals in captions), `background: "video"`.
* `bold.js` kit: themes, real font metrics (`measure`, `fit`), `kinetic()` word-synced typography
  with accent styles, `slam`, pills, list rows, versus split, line / bar / donut charts with live
  values, stroke icons, backdrops.
* Fonts: Anton and Inter (SIL OFL), subset to WOFF2.
* `analyze.py`: cuts, shot stats, motion energy, transcript + wpm + hook, loudness, palette,
  contact sheet.
* `assemble.py` + overlay rendering: AI or user clips/images timed to the voice, scenes and
  captions composited on top.
* Voice: the quality gate and the aligner now read Whisper's digits ("37", "1%") as words, so
  number-heavy scripts don't trigger false re-rolls or lose word timing.

## Sources

* Remotion agent skills — https://www.remotion.dev/docs/ai/skills , https://github.com/remotion-dev/skills
* Editing aesthetics 2026 — https://www.opus.pro/blog (editing aesthetics guide)
* Faceless viral shorts structures 2026 — https://virvid.ai/blog (viral shorts structures)
* Retention / hook guides — https://fluxnote.io (short-form retention guides)
* Claude plugin directory listings for animation-studio, video-shotcraft, IT Reelsmaker,
  BlitzReels, VideoDB, watch-video, Abracadabrax, ManyMotions
