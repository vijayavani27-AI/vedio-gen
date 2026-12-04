---
name: reel-voice
description: Generate, upgrade or replace the narration and sound for a story-reel project — voice engines (Kokoro fast, Chatterbox expressive, premium ElevenLabs/Seed voices via Higgsfield, or the user's own recording), pronunciation fixes, pacing, auditions, mastering to -14 LUFS, the generated tanpura/pad music bed and paper SFX, and the word timing (timeline.json, captions.srt) that drives cuts and captions. Use when the user says the audio/voice sounds robotic, flat, quiet or bad, asks to make the audio better, change the voice/accent/speed, fix a mispronounced name, add music, use their own voice, re-time captions, or when timeline.json is missing or stale.
---

# Reel voice and sound

```bash
python3 reelkit/voice.py projects/<slug>                 # narration + word timing
python3 reelkit/voice.py projects/<slug> --preview       # first 3 sentences only (audition)
python3 reelkit/voice.py projects/<slug> --audio take.wav   # any recording / external TTS file
node reelkit/render.mjs projects/<slug> --remux          # audio-only change: rebuild mix, keep picture
```

`voice.py` writes `build/voice.wav`, `build/timeline.json`, `build/captions.srt`. **Any
change to the voice changes the word timings, so re-render the picture afterwards** (full
render), except pure mix changes (music level, SFX, mastering), which only need `--remux`.

## Pick the voice engine (best quality first)

| Engine | How | Quality | Cost / speed |
|---|---|---|---|
| **Your own voice** | record the script, `--audio take.wav` | most human; matches the reference creators | free |
| **Premium (Higgsfield)** | ElevenLabs or Seed Audio via the Higgsfield connector, then `--audio` | most natural TTS, many voices | ~5 credits (ElevenLabs) / ~10 (Seed) per 90 s reel |
| **Chatterbox** (`"engine": "chatterbox"`) | local, MIT, emotion control | expressive: ~14 semitones of pitch movement vs Kokoro's ~8 (a human narrator is ~18) | free; ~5x real time on 4 CPU cores (≈9 min per reel), cached per line |
| **Kokoro** (default) | local, Apache-2.0 | clean but flatter | free; ~1 min per reel |

Measure, don't guess: you can't listen, so compare candidates by (1) whisper word match
(intelligibility) and (2) p10–p90 pitch range in semitones (expressiveness). The quality
gate in voice.py re-rolls Chatterbox lines whose transcript drifts from the script
(character-level match < 85%, up to 3 takes); "kept low-match line" warnings are usually
just name spellings ("Karthikaya") — transcribe the line to confirm before worrying.
After any voice run, transcribe the whole voice.wav and expect ≥ 95% word match.

### Kokoro
`"voice": {"voice": "am_michael", "speed": 1.07, "gap": 0.26}`. Voices: `am_michael`
(warm US male), `am_puck`, `bm_george`, `bm_lewis` (British storyteller), `af_heart`,
`af_bella`, `bf_emma`. Blend: `"am_michael*0.6+bm_george*0.4"`. Hindi: `hm_omega`,
`hf_alpha` with `"lang": "hi"` (Devanagari script).

### Chatterbox
Install once: `bash reelkit/setup.sh --chatterbox` (own venv in `~/.cache/reelkit/cbx`).
```json
"voice": { "engine": "chatterbox", "exaggeration": 0.55, "cfg_weight": 0.3, "speed": 0.94, "gap": 0.3 }
```
* `cfg_weight` 0.3 is essential: the default 0.5 rushes (~5 words/s) and slurs words.
* `exaggeration` 0.4 calm … 0.7 dramatic. `speed` is a pitch-preserving tempo applied after
  synthesis (0.9–1.0). Aim for ≈2.7–2.9 words/s overall like the reference reels.
* `"audio_prompt": "voices/narrator.wav"` clones a timbre from a 10–20 s clean clip. Only
  use the user's own voice or a synthetic clip, **never a real person's voice without their
  consent** (don't clone the creators of reference videos).
* Very short sentences ("Twice.") get garbled, so sentences under `min_words` (default 5)
  are synthesized together with the next one; the model then times "Once. Twice. Three
  times." itself, which also sounds more natural.
* `speed` is applied after the cache, so re-pacing is instant; changing text, exaggeration
  or cfg_weight regenerates only the affected lines.
* Lines are cached in `build/tts_cache/` by text+settings, so editing one beat only
  regenerates that sentence. Outputs carry Resemble's inaudible Perth watermark.

### Premium voices through Higgsfield (costs the user's credits — ask first)
1. `estimate_audio_cost` with the full narration (pronunciation respellings applied, one
   paragraph, sentences separated by spaces) and tell the user the price.
2. Only after they agree: `generate_audio` with `model: "text2speech_v2", variant:
   "elevenlabs"` (or `model: "seed_audio"`), `voice_type: "preset"`, a `voice_id` from
   `list_voices`. Let the user pick a voice from `list_voices` (each has a preview_url they
   can open). Prefer generating the whole narration in one request for natural flow.
3. Download the result (curl the returned URL into `projects/<slug>/voices/`), then
   `python3 reelkit/voice.py projects/<slug> --audio projects/<slug>/voices/narration.mp3`.
   Pauses come from the audio itself; the alignment maps every script word onto it.

### Own recording
Phone voice memo in a quiet room, ~20 cm from the mouth, read the script verbatim. Then
`--audio`. Ad-libs are fine if small; edit beat text to match what was really said.

## Pronunciation

Respell names in `pronounce` (audio only; captions keep the real spelling):
```json
"pronounce": { "Kartikeya": "Kaarthikayya", "Kartikeya's": "Kaarthikayya's", "Parvati": "Paarvathi",
               "Abhimanyu": "Abhi-mun-yu", "Lakshman": "Luckshmun", "EMI": "E M I" }
```
Add possessive forms too. Long vowels → doubled letters; the "a" in "cut" → "u". For
Higgsfield/ElevenLabs, put the respelling into the prompt text you send.

## Sound design (reelkit/audio.py — runs automatically in every render)

* **Voice chain**: high-pass 75 Hz, −2 dB at 250 Hz (mud), +2.5 dB at 3.2 kHz (presence on
  phone speakers), +2 dB air shelf, 3:1 compression, de-esser.
* **Music bed**: `projects/<slug>/music.mp3|wav|m4a` if present; otherwise generated:
  `"music": {"bed": "tanpura"}` (synthesised drone, Sa-Pa-Sa-Sa — right for Indian stories),
  `"pad"` (soft chords, neutral), or `"none"`. `"key"` (default C#), `"level"` (dB, default
  −27; −30 subtler, −24 more present). Ducked ~7 dB whenever the voice speaks, faded in/out.
* **SFX**: a soft paper rustle on every cut (`"sfx": false` to disable).
* **Master**: two-pass EBU R128 loudnorm to **−14 LUFS, −1.5 dBTP** (Instagram/YouTube/TikTok
  target). Check: `ffmpeg -i out.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -A12 Summary`.

## Timing internals

Sentences are synthesized separately and joined with `gap` (+ `pause_after`) seconds of
silence. faster-whisper (`base.en`) force-aligns the known script words in each sentence;
gaps are interpolated inside exact sentence bounds. A beat's cut lands 80 ms before its
first word; captions are balanced ≤`captions.max_chars` (26) phrases. After running, check
the printed duration (85–100 s) and the "long shots" note (>6.5 s needs more motion).
