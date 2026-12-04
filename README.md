# vedio-gen — fully generated "story → rule" reels

Claude skills + a small engine (`reelkit`) for making 9:16 explainer reels in the
paper-cutout mythology-lesson style: an old story, retold with stakes, reframed into one
practical rule for adult life (*the Abhimanyu rule*, *the Hanuman rule*, *the Ganesha rule*).

Everything is generated in this repo:

| Part | How |
|---|---|
| Script | Claude, using the `reel-script` formula (hook → familiar version → story → reframe → adult-life bridge → the rule → callback) |
| Visuals | Claude writes every scene as code: paper-cutout SVG with felt grain, hand-cut edges and cast shadows (`reelkit/player/paper.js`) |
| Voice | Local open-weights TTS from Claude's script: [Chatterbox](https://github.com/resemble-ai/chatterbox) (expressive) or [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (fast). Optional: premium ElevenLabs/Seed voices via Higgsfield, or your own recording |
| Sound | Voice mastering (EQ, compression, de-ess), a synthesised tanpura/pad music bed ducked under the voice, paper-rustle SFX, −14 LUFS loudness |
| Timing | faster-whisper force-alignment → every cut, tag and caption lands on its spoken word |
| Captions | IBM Plex Mono karaoke captions (spoken = ink, upcoming = grey) + an `.srt` |
| Render | Headless Chromium, frame-exact, encoded with ffmpeg to 1080×1920 / 30 fps H.264 + AAC |

## Use it with Claude Code

Open this repo in Claude Code and ask:

> Make a reel about Ekalavya and the thumb — the rule should be about who you let certify your skills.

The `story-reel` skill drives the whole pipeline and pulls in the other skills:

* `.claude/skills/story-reel` — end-to-end workflow, QA and delivery
* `.claude/skills/reel-script` — the writing formula and `script.json` beat sheet
* `.claude/skills/reel-scenes` — art direction + the drawing/animation API
* `.claude/skills/reel-voice` — voices, pronunciation, own recordings, timing

## Run it by hand

```bash
bash reelkit/setup.sh --chatterbox                     # once: TTS models, python libs
python3 reelkit/voice.py projects/ganesha-rule         # voice + timeline (~9 min Chatterbox, ~1 min Kokoro)
node reelkit/render.mjs projects/ganesha-rule --stills # contact sheet for QA (seconds)
node reelkit/render.mjs projects/ganesha-rule          # final MP4 (~4 min on 4 cores)
# -> projects/ganesha-rule/build/ganesha-rule.mp4 and captions.srt
```

A project is just `projects/<slug>/script.json` (beats: text + scene name) and
`projects/<slug>/scenes.js` (one pure function of time per scene). Drop a `music.mp3` in
the project folder to replace the generated music bed. Audio-only tweaks:
`node reelkit/render.mjs projects/<slug> --remux`.

Fonts: IBM Plex Mono (SIL OFL, `reelkit/player/fonts`). Voice models: Kokoro-82M (Apache-2.0), Chatterbox (MIT).
