# vedio-gen — fully generated vertical reels with Claude

Claude skills + a small engine (`reelkit`) that make 9:16 reels end to end: Claude writes the
script, draws and animates every frame in code (or assembles generated footage), voices it
with local open-weights TTS, burns in word-synced captions, mixes the sound and renders a
1080×1920 MP4.

## Formats

| Skill | Makes | Example |
|---|---|---|
| `reel-craft` | plans any reel: format router, hooks, structures, pacing, captions, platform specs | — |
| `story-reel` | ~90 s "old story → modern rule" reels, paper-cutout art, caption band | `projects/ganesha-rule` |
| `kinetic-reel` | bold kinetic typography: words slam in when spoken, highlights, pop captions | `projects/one-percent` |
| `data-reel` | explainers with charts that draw on with live values, counters, myth vs truth | `projects/one-percent` (charts) |
| `ai-reel` | cinematic reels from AI-generated (Higgsfield, credits quoted first) or your own clips/photos, with overlays | `projects/footage-demo` |
| `reel-analyze` | measures a reference video: cuts, motion, wpm, hook, loudness, palette, contact sheet | — |
| `reel-script`, `reel-scenes`, `reel-voice` | the story-reel building blocks: writing, art direction + kit, voices and sound | — |

Research behind the formats (other video skills, short-form structures, measured references):
[`docs/research.md`](docs/research.md).

## Install

**Claude Code, in this repo**: the skills load automatically from `.claude/skills/`.

**Claude Code, any project** (plugin):
```
/plugin marketplace add vijayavani27-AI/vedio-gen
/plugin install reelkit@vedio-gen
```
Then ask from any folder; projects are created under `projects/` there.

**claude.ai**: `bash tools/package_skills.sh` builds `dist/skills/<skill>.zip` (each with its own
copy of reelkit) to upload under Settings → Capabilities → Skills. Rendering needs a machine
with ffmpeg, Python and Chromium, so Claude Code is the best fit.

## Ask Claude

> Make a reel about Ekalavya and the thumb — the rule should be about who you let certify your skills.
>
> Make a 30-second kinetic reel: "3 rules for learning anything faster".
>
> Explain compound interest with a chart reel.
>
> Here's a reel I like — analyze it and make one about procrastination with the same pacing.

## How it works

| Part | How |
|---|---|
| Script | Claude, using the structures in `reel-craft` / `reel-script` → `projects/<slug>/script.json` (beats = shots) |
| Visuals | each scene is a pure function of time returning SVG: `reelkit/player/paper.js` (paper cut-outs) and `bold.js` (typography, charts, icons) |
| Footage | `reelkit/assemble.py`: clips/images per beat → `build/base.mp4` timed to the voice; scenes + captions composited on top |
| Voice | [Chatterbox](https://github.com/resemble-ai/chatterbox) (expressive) or [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (fast), with a Whisper quality gate; or premium voices via Higgsfield; or your own recording |
| Timing | faster-whisper force-alignment → every cut, word animation and caption lands on its spoken word |
| Captions | `band` (mono karaoke under the picture), `pop` (1–3 big words, active word highlighted) or none; `.srt` too |
| Motion | Remotion-style easing (`bezier`, `spring`), word-synced highlights (marker, underline, circle, strike), transitions (push, whip with motion blur, zoom, fade) |
| Sound | voice EQ/compression/de-ess, generated tanpura or pad bed ducked under the voice, paper SFX, −14 LUFS |
| Render | headless Chromium, frame-exact, ffmpeg → 1080×1920 / 30 fps H.264 + AAC |

## Run it by hand

```bash
bash reelkit/setup.sh --chatterbox                      # once: TTS models, python libs
python3 reelkit/voice.py projects/one-percent           # voice + timeline
node reelkit/render.mjs projects/one-percent --stills   # contact sheet for QA (seconds)
node reelkit/render.mjs projects/one-percent            # final MP4 -> projects/one-percent/build/
python3 reelkit/analyze.py some-reference.mp4           # recipe of any reel -> analysis/<name>/

# footage reel: generate stand-in media, voice, assemble, render
bash projects/footage-demo/make_media.sh
python3 reelkit/voice.py projects/footage-demo && python3 reelkit/assemble.py projects/footage-demo
node reelkit/render.mjs projects/footage-demo
```

A project is `projects/<slug>/script.json` (beats: text + scene name, optional `style`, `voice`,
`music`) and `projects/<slug>/scenes.js` (one function per scene). Drop a `music.mp3` in the
project to replace the generated bed. Audio-only tweaks: `node reelkit/render.mjs projects/<slug> --remux`.

Fonts: IBM Plex Mono, Anton, Inter (SIL OFL, `reelkit/player/fonts`). Voice models: Kokoro-82M
(Apache-2.0), Chatterbox (MIT).
