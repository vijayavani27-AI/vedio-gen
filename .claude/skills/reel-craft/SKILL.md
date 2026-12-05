---
name: reel-craft
description: Plan any short vertical video (Instagram Reel, TikTok, YouTube Short) before making it — pick the format and visual style, write the hook, structure the beats, set pacing, captions, sound and platform specs, then hand off to the right maker skill (story-reel paper-cutout, kinetic-reel bold text, data-reel charts/explainers, ai-reel generated footage). Use when the user asks for "a reel/short/TikTok/video about X" without naming a style, wants ideas or a series plan, asks how to make videos more engaging/viral/watchable, asks which format fits a topic, wants hooks, or wants to improve retention, pacing or captions of an existing reel.
---

# Reel craft — choose, structure, pace

> `reelkit/` is at the repo root here; when installed as the `reelkit` plugin, use the copy in the
> plugin folder (the one containing `.claude/skills/`) and run commands from the workspace root.

This is the planning layer shared by every maker skill in this repo. Decide the four things
below, write them into `projects/<slug>/script.json`, then follow the maker skill.

## 1. Pick format + style (router)

| The idea is… | Structure | Maker skill | Look |
|---|---|---|---|
| an old story / myth / fable / history anecdote with a lesson | Story → Rule | `story-reel` | paper cutouts, caption band |
| one sharp idea, quote, mindset, "N things", rule list | Kinetic statement / Countdown | `kinetic-reel` | full-bleed bold type, pop captions |
| numbers, money, growth, comparisons, "how X works" | Data explainer / Myth vs Truth / Before-After | `data-reel` | charts, counters, icons |
| cinematic, real-looking scenes, characters, places | POV / story narration | `ai-reel` (Higgsfield credits — ask first) | generated clips + overlays |
| "make it like this video" | measure it first | `reel-analyze` → then one of the above | match the recipe, not the content |

Styles mix: a story reel can cut to a data shot; a kinetic reel can use a paper shot. All maker
skills render with the same engine (`reelkit`), so any scene can use any kit.

## 2. Structures (seconds are for the voiced length)

| Structure | Length | Beat pattern |
|---|---|---|
| **Story → Rule** | 80–100 s | paradox hook → familiar version → story with stakes → reframe → adult-life bridge → "So here's the X rule" → callback |
| **Hook + Reveal** | 40–60 s | question/claim → 2–3 build beats raising stakes → reveal → one-line takeaway |
| **Countdown / Listicle** | 30–50 s | promise ("3 rules…") → items in reverse order, ~6–8 s each, best last → recap / CTA |
| **Rapid-fire facts** | 20–35 s | one fact per 4–6 s, every fact a visual change, end on the strangest |
| **Myth vs Truth** | 30–45 s | "You were told X" → why it sounds right → the evidence → the truth → what to do |
| **Before / After** | 25–45 s | the pain state → the one change → the after state with a number → how to start |
| **Data explainer** | 35–60 s | surprising number → what it means → chart builds → implication → rule |
| **POV / narration** | 45–60 s | "POV: you…" scene → escalating moments → twist → reflection |

## 3. Hooks (the first 1.5 s decides the view)

Say the hook in the first sentence and SHOW it in the first frame (no logo, no "hi guys").
Patterns that work — write the user's own, never copy a creator's line:
* **Paradox**: "The one who won the race never left the room."
* **Number shock**: "1% better a day isn't 1% better in a year. It's 37 times."
* **You-were-told**: "Everyone says save 10%. That's the wrong number."
* **Stakes + time**: "In 1854 one map stopped a plague in a week."
* **Direct challenge**: "You're running the wrong race."
* **Open loop**: state the outcome, withhold the why until the end (pay it off — always).

Hook frame: the biggest, highest-contrast image of the reel, readable in 0.5 s. On kinetic reels
the hook words themselves are the image.

## 4. Pacing and retention

* **Visual change every 2–3 s** (a cut, a new element, a big move). The reelkit shot model
  makes a cut on every beat; keep beats to 6–14 words. Shots > 5 s need motion inside them.
* **Motion inside shots**: one clear move per shot (a figure travels, a chart draws, a word
  slams). Measured on the reference paper reels: ~25% of the frame moves for ~2 s in most
  shots; static shots with only a slow zoom feel slower than they are.
* **Voice pace**: 150–185 wpm for explainers (2.5–3.1 words/s); story narration up to ~210 wpm
  works if the voice is expressive. Pauses (0.2–0.45 s `pause_after`) before reveals and rules.
* **Pattern interrupts** every 8–12 s: a colour flip (dark ↔ light), a transition, a scale jump,
  a sound hit. Myth→truth and before→after give you this for free.
* **Loop the ending** where possible: the last line/visual echoes the first so replays feel seamless.
* **CTA**: one, at the end, tied to the content ("Save this for day two"), not "like and subscribe".
* **Length**: shorter wins when the idea is single. 20–45 s for one idea; 60–100 s only for stories.

## 5. Captions

Always burn captions in (most people watch muted). Three styles (`"style"` in script.json):
* `"captions": "band"` — mono karaoke in a cream band under the scene (story-reel look).
* `"captions": "pop"` — 1–3 big words at a time, the spoken word highlighted, springs in
  (short-form standard). Configure `"pop": {"y": 1330, "size": 96, "accent": "#FFD23F"}`.
* `"captions": "none"` — or per scene `captions: false` when the on-screen text already says the words
  (kinetic shots). Never show the same words twice at once.
* `"display": {"thirty-seven": "37"}` shows numerals in captions while the voice says the words.

## 6. Platform specs (all three platforms)

* 1080×1920, 30 fps, H.264 + AAC, ≤ 90 s for Reels, ≤ 60 s fits every Shorts surface; −14 LUFS.
* **Safe zone**: keep text inside x 60–960, y 250–1500. The top ~220 px holds the account bar,
  the bottom ~420 px the caption and buttons, the right ~120 px the like/comment column. The
  caption-band layout already keeps the scene above the UI.
* Cover frame: pick a strong frame with the hook text (render it with `--at T`).
* Post copy: 1–2 line caption that restates the hook, 3–6 specific hashtags, alt text.

## 7. Sound

One voice, close and warm; music 20–27 dB under it and ducked; a small sound on visual hits
(paper rustle on cuts in story reels; `"sfx": false` for clean kinetic reels). Silence before a
reveal is a sound too. Master to −14 LUFS (automatic). Details: `reel-voice`.

## 8. Before you render — checklist

- [ ] Hook in the first sentence and the first frame
- [ ] A visual change every ≤ 3 s; no shot > 6 s without motion
- [ ] One accent colour, used for the thing that matters
- [ ] Text inside the safe zone; nothing smaller than ~40 px
- [ ] Numbers are real (computed or sourced); no invented statistics or quotes
- [ ] Ending pays off the hook; one CTA at most
- [ ] Original words, art and voice — references are for recipe, not content

See `docs/research.md` for where these numbers come from and the wider tool landscape.
