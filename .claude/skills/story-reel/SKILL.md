---
name: story-reel
description: Make a complete ~90 second vertical (9:16) "old story → modern-life rule" explainer reel, fully generated — Claude writes the script, designs and animates every paper-cutout scene in code, voices it with a local TTS, adds word-synced karaoke captions, and renders a 1080x1920 MP4. Use whenever the user wants a reel/short/TikTok/YouTube Short in the mythology-lesson style (Abhimanyu rule, Hanuman rule, Ganesha rule…), says "make a video like this", "make a reel about <story/myth/fable/historical anecdote>", "turn this story into a reel", "next episode", or names a story and a lesson. Also use for re-rendering, re-voicing or fixing an existing project in projects/.
---

# Story Reel — end-to-end

The format (reverse-engineered from the reference reels):

* **Structure**: hook paradox → "the version most of us grew up with" → the story with
  concrete numbers and stakes → reframe ("we usually tell this as a story about X, but look
  at the decision") → bridge to adult life with specific modern examples → "So here's the
  <Name> rule:" → a callback closer that twists the story. 240–280 words, ~90–100 s.
* **Look**: paper/felt cutouts on cream paper; muted greys, felt greens, night charcoal; ONE
  red accent object that is the protagonist's token all film long. Typewriter paper tags
  name people, numbers and ideas. A cut roughly every 3 s, slow push-in on every shot.
* **Frame**: 1080x1920. Scene on top (1080x1400), cream caption band below with a centred
  IBM Plex Mono karaoke caption (spoken words ink, upcoming words grey), 3–6 words at a time.
* **Sound**: one warm, conversational narrator voice (expressive, not flat), a quiet drone or
  pad bed ducked under it, soft paper rustles on cuts, mastered to −14 LUFS.

Everything lives in this repo:

```
reelkit/voice.py          script.json -> build/voice.wav, timeline.json, captions.srt
reelkit/render.mjs        timeline + scenes.js -> build/<slug>.mp4 (+ --stills QA)
reelkit/player/paper.js   the paper-cutout drawing kit (figures, mountains, tags, …)
reelkit/player/index.html the frame: scene + caption band + paper grain
projects/<slug>/          script.json, scenes.js, optional music.mp3, build/
reelkit/audio.py          voice mastering + music bed + SFX -> -14 LUFS mix
reelkit/tts_chatterbox.py expressive TTS worker (own venv)
projects/ganesha-rule/    complete worked example — read it before writing a new one
```

**Where reelkit lives**: in this repo, `reelkit/` is at the root. When these skills are
installed as the `reelkit` plugin in another workspace, the scripts are in the plugin folder
(the folder that contains `.claude/skills/`, three levels above this SKILL.md): run them by that path
from the workspace root, e.g. `node <plugin>/reelkit/render.mjs projects/<slug>`. Projects are
always created under `projects/` in the current folder; scenes import `/reelkit/player/*.js`
either way (the renderer serves the kit). Other formats: `reel-craft` (plan/route),
`kinetic-reel`, `data-reel`, `ai-reel`, `reel-analyze`.

## Workflow

Track these steps with the task tools; the user may stop you after any of them.

0. **Setup (once per machine/session)** — `bash reelkit/setup.sh`. Needs ffmpeg, python3,
   node and Playwright's Chromium. In Claude Code cloud sessions Chromium and Playwright are
   pre-installed; the script only fetches the voice model.

1. **Pick the story and the rule.** If the user only gave a theme ("a reel about
   procrastination"), propose 2–3 stories with the rule each one yields, in one short
   message, and pick the strongest if they said to just go. Prefer well-attested versions
   of the story; note the source tradition when versions differ.

2. **Write the script** — follow the `reel-script` skill. Output
   `projects/<slug>/script.json` (beats with text + scene names). Show the narration to the
   user as plain prose before going further unless they asked for a hands-off run.

3. **Voice** — follow the `reel-voice` skill. Default to the expressive local engine
   (`"engine": "chatterbox"`, ≈9 min, run in the background) when it is installed, else
   Kokoro (≈1 min). Offer premium voices (Higgsfield ElevenLabs/Seed, a few credits) or the
   user's own recording when they care most about the voice; never spend credits unasked.
   `python3 reelkit/voice.py projects/<slug>`. Check the printed sentence list for
   mispronounced names and add them to `pronounce`. Aim for 85–100 s; adjust `speed`
   rather than rewriting if it is a few seconds off.

4. **Design + animate the scenes** — follow the `reel-scenes` skill. Write
   `projects/<slug>/scenes.js`, one function per scene name used in script.json.

5. **QA stills** — `node reelkit/render.mjs projects/<slug> --stills` (seconds), then Read
   `projects/<slug>/build/contact.jpg`. Check: every shot readable at phone size, red accent
   present where it matters, tags not colliding, nothing cut off unintentionally, light/dark
   rhythm varies, no JS errors printed. For a single moment: `--at <seconds>` then Read
   `build/frame.png`. Fix and repeat; this loop is cheap.

6. **Render** — `node reelkit/render.mjs projects/<slug>` (≈4 min for 100 s on 4 cores; run
   it in the background). `--draft` renders half-res fast; `--from/--to` renders a slice.
   Sound is built by `reelkit/audio.py` automatically: mastered voice, a generated music bed
   (tanpura drone for Indian stories, soft pad otherwise; or `music.mp3` in the project
   folder), paper-rustle SFX on cuts, loudness-normalised to −14 LUFS. Audio-only tweaks
   (music level, bed type, SFX) → `--remux` rebuilds the sound in seconds without
   re-rendering frames.

7. **Deliver** — verify with `ffprobe` (1080x1920, 30 fps, audio present, duration ≈
   timeline) and loudness (≈ −14 LUFS integrated, peak ≤ −1 dBTP), pull 3–4 frames to eyeball, then send `build/<slug>.mp4` to the user
   (SendUserFile when available). Also mention `build/captions.srt` and offer a caption +
   hashtags for the post. Don't commit `build/` (it is git-ignored).

## Rules

* Everything is generated: no stock footage, no real person's likeness, no presenter. Where
  the references cut to a talking head, use a full-frame scene instead.
* Never copy a reference creator's script or invent quotes from scriptures; paraphrase the
  story in your own words, and if you cite a version ("in Valmiki's telling") make sure it's
  real. If unsure, say "in one version".
* Respect the traditions: gods and sages are drawn with dignity (crowns, upright poses), never
  as jokes. Use `credit()` only for real attributions; for your own art don't fake museum
  labels.
* Keep the narration voice first-person and conversational ("And honestly, I think…").
* Voice is a local open-weights TTS (Chatterbox or Kokoro). If the user wants a different voice,
  they can supply a recording that matches the script and you skip synthesis (see reel-voice).
* When the user says "make it like this video", run `reel-analyze` on the reference first and
  match its measured pacing (cuts/10 s, motion energy, wpm), not its content.
