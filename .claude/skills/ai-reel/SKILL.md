---
name: ai-reel
description: Make a cinematic vertical reel from AI-generated footage — Claude writes the script and shot list, generates consistent images and image-to-video clips through the Higgsfield connector (costs the user's credits, always quoted and confirmed first), or uses the user's own clips/photos, then times every clip to a generated voice and overlays titles, kinetic text and pop captions with reelkit, rendered to 1080x1920 MP4. Use when the user wants realistic/cinematic scenes, "AI video", characters or places that should look filmed, B-roll style shorts, a reel from their own photos or clips, or a premium version of an existing reel.
---

# AI-footage reel

> `reelkit/` is at the repo root here; when installed as the `reelkit` plugin, use the copy in the
> plugin folder (the one containing `.claude/skills/`) and run commands from the workspace root.

Pipeline: script → shot list → media per shot (generated or user-supplied) →
`voice.py` → `assemble.py` (clips timed to the voice) → `render.mjs` (overlays + captions
composited on top). Structure, hooks and pacing come from `reel-craft`.

## 1. Script + shot list

Write `projects/<slug>/script.json` as usual, with a full-bleed footage style:
```json
"style": { "layout": "full", "background": "video", "captions": "pop", "camera": false,
           "pop": {"y": 1300, "size": 92} },
"beats": [
  {"id": "b01", "scene": "title", "text": "In 1854 one map stopped a plague.", "image": "images/b01.png", "move": "in"},
  {"id": "b02", "scene": "none",  "text": "…", "clip": "clips/b02.mp4", "clip_start": 0.3}
]
```
Media keys on the beat that starts a shot: `clip` (+ `clip_start`, `speed`, `fit: "contain"`),
or `image` (+ `move`: in/out/left/right/up/down/none). Shots without media get a plain colour
and should be drawn by scenes.js (kinetic/data shots mix in fine).

Write a **visual bible** first (in the script notes): era, place, palette, lens/lighting words,
the main character's fixed description. Reuse it verbatim in every prompt — consistency is
the whole game. One subject + one action per shot; vertical 9:16 framing.

## 2. Media

**User's own media** (free): drop files into `projects/<slug>/clips|images/` and reference them.

**Generated via Higgsfield** (costs credits — never generate unasked):
1. Choose models: `models_explore` (action `list`, type image / video). Prefer the shortlist's
   first suitable model unless the user names one.
2. **Quote first**: `estimate_image_cost` / `estimate_video_cost` for the whole shot list (images
   for every shot + i2v for the shots that need motion; ~5 s clips). Tell the user the total and
   wait for a yes. Offer a cheaper mix: stills with camera moves for most shots, video only for
   the 3–5 hero shots.
3. Images: `generate_image` (9:16) per shot, batch with `generate_image_batch`; keep the
   character consistent with a reference image / element (`elements_create`, `show_reference_elements`)
   or a Soul character if the user has one. Check every result; regenerate only bad shots.
4. Motion: `generate_video` image-to-video from the approved stills, prompt the *movement*
   ("slow push-in, candle flicker, she turns her head"), 5 s. `jobs_wait`, then download each
   result URL with curl into `clips/bNN.mp4` / `images/bNN.png`.
5. Never generate real people's likeness, logos or copyrighted characters; no deceptive
   "real footage" of events — label historical reconstructions as illustrations if asked.

## 3. Assemble + render

```bash
python3 reelkit/voice.py projects/<slug>                 # voice + timing (reel-voice)
python3 reelkit/assemble.py projects/<slug>              # -> build/base.mp4, each clip fitted to its shot
node reelkit/render.mjs projects/<slug> --stills         # QA: overlays composited on footage frames
node reelkit/render.mjs projects/<slug>                  # final MP4
```

* assemble.py crops to 1080×1920, trims from `clip_start`, slows a short clip to ≥ 0.62× then
  holds the last frame, and moves stills with a smooth Ken Burns. Re-run it after any voice change.
* scenes.js draws overlays only (transparent page): titles, `kinetic` words, lower-thirds,
  arrows, `mark` circles on the footage. A scene name with no function renders nothing — use
  `"scene": "none"` for pure footage shots. Use the bold kit (`/reelkit/player/bold.js`).
* Pop captions have a dark stroke so they read on any footage; keep important picture content
  out of y 1250–1480.
* Music: footage reels usually want `"music": {"bed": "pad", "level": -24}` or the user's
  licensed `music.mp3`; `"sfx": false`.

## Delivery

As in `story-reel` step 7. Mention which shots used credits and keep the generated media in the
project folder so re-renders never pay twice (media and build/ are git-ignored if large).
