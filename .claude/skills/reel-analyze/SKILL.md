---
name: reel-analyze
description: Reverse-engineer a reference video (a reel, TikTok or Short the user uploads or links) into a measurable recipe — cuts and shot lengths, motion energy, words per minute, the hook, sentence structure, loudness, palette and a contact sheet — then map it onto reelkit settings to make an ORIGINAL video with the same feel. Also compares our own render against the reference. Use when the user says "make a video like this", "analyze this reel", "why does this video work", "match this style/pacing", uploads an mp4 as an example, or asks to check a render against a reference.
---

# Reel analyze

> `reelkit/` is at the repo root here; when installed as the `reelkit` plugin, use the copy in the
> plugin folder (the one containing `.claude/skills/`) and run commands from the workspace root.

```bash
python3 reelkit/analyze.py path/to/reference.mp4 --out analysis/<name>
python3 reelkit/analyze.py projects/<slug>/build/<slug>.mp4 --out analysis/<slug>-ours   # same metrics for our render
```

Outputs `recipe.md` (read this), `recipe.json` (all numbers + word-timed transcript) and
`contact.jpg` (one frame per detected shot — Read it to see the look). ~2 min for 90 s (the
transcript is most of it; `--no-transcript` takes seconds). `--scene 0.2` catches soft cuts.

## Read the recipe → decide

| Metric | What it tells you | Set in reelkit |
|---|---|---|
| cuts / 10 s, median shot | edit rhythm | words per beat (beat ≈ shot): 2.5 s shots at 3 w/s ≈ 7–8 words/beat |
| first cut at | how long the hook frame holds | make beat 1 that long |
| motion energy (% of frame changing) | <3 still, 3–12 animated, >12 fast | one big move per shot if the reference is >5; `camera` push for stills |
| wpm | voice pace | `voice.speed` (Chatterbox 0.9–1.05), or tighten the script |
| hook (first 3 s) | hook pattern | write your own line with the same *pattern* (see reel-craft) |
| sentences + longest pauses | structure, where the beats breathe | `pause_after` on the same structural moments |
| LUFS / peak | loudness | we master to −14 LUFS; compare |
| tone, palette, saturation | look | pick the kit/theme: paper (light, low saturation), bold `night`/`cream`, etc. |
| contact sheet | layout (caption band? full-bleed? talking head?), text style, recurring motifs | `style.layout`, `style.captions`, scene ideas |

Then write the format down before scripting — e.g. *"story → rule, 91 s, 22 shots (median 3.3 s),
caption band, light paper palette, 213 wpm, one big move per shot, −14 LUFS"* — and hand off to
the maker skill (`story-reel`, `kinetic-reel`, `data-reel`, `ai-reel`).

## Compare our render

Run the analyzer on our MP4 and put the two recipes side by side. Typical fixes:
* our cuts/10 s much lower → split long beats; ours much higher → merge with `"cont": true`.
* our motion energy far lower (e.g. 1.4 vs 14.6 on the paper reference) → add travel moves:
  figures walking across, objects sliding in from off-frame, pans over wide scenes, draw-ons.
* our wpm lower → raise `voice.speed` a little or cut words; never rush past 3.3 w/s with TTS.
* loudness off target → check the mix (`reel-voice`).

## Rules

* Analyze to learn the **recipe** (pacing, structure, layout, loudness), not to copy. Never reuse
  the reference's script, characters, artwork, music or voice; don't clone a creator's voice.
* Links: download only what the user has the right to use (their own or publicly shared for
  reference); keep references out of git (`analysis/` holds only the measurements and contact sheet).
