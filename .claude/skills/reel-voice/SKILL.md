---
name: reel-voice
description: Generate or replace the narration for a story-reel project — local Kokoro TTS voice, pronunciation fixes for names, pacing, voice auditions, using the user's own recording, and the word-level timing (timeline.json, captions.srt) that drives cuts and karaoke captions. Use when the user asks to change the voice, accent, speed, fix a mispronounced name, use their own voice recording, re-time captions, or when timeline.json is missing or stale.
---

# Reel voice

```bash
python3 reelkit/voice.py projects/<slug>                 # synthesize + align (~1 min)
python3 reelkit/voice.py projects/<slug> --preview       # first 3 sentences only, to audition
python3 reelkit/voice.py projects/<slug> --voice bm_george --speed 1.05
python3 reelkit/voice.py projects/<slug> --audio my_take.wav   # use a real recording instead of TTS
```

Writes `build/voice.wav`, `build/timeline.json` (words, beats, shots, captions) and
`build/captions.srt`. **Re-run it after any change to beat text, beat order, `cont`, or
pronunciation** — scenes key off its word timings. Then re-render stills.

## How it works

1. The beat texts are joined and split into sentences (plus any beat with `pause_after` or
   `break`). Each sentence is synthesized separately with Kokoro (open-weights, runs on CPU,
   model in `~/.cache/reelkit`), trimmed, and joined with `voice.gap` seconds of silence
   (default 0.26) plus `pause_after`.
2. Each sentence is transcribed with faster-whisper (`base.en`) and the known script words
   are force-aligned to it; gaps are interpolated inside exact sentence bounds. With
   `--align even` (or if whisper is missing) timings are syllable-weighted estimates.
3. A beat's cut lands 80 ms before its first word. Captions are balanced phrases of ≤
   `captions.max_chars` (26) characters, breaking after punctuation, no one-word orphans.

## Choosing a voice

Set in script.json → `"voice": {"voice": "...", "speed": 1.0}`. Good narrators:

| voice | feel |
|---|---|
| `am_michael` (default) | warm American male, conversational |
| `am_puck`, `am_echo` | younger, brighter male |
| `bm_george`, `bm_lewis` | British male, storyteller |
| `af_heart`, `af_bella` | warm American female (highest quality) |
| `bf_emma`, `bf_isabella` | British female |

Blend voices with `"am_michael*0.6+bm_george*0.4"`. Speed 0.95–1.12 sounds natural; the
reference reels run ≈2.7 words/s, which is `am_michael` at ~1.05–1.07.

To audition: run with `--preview` for 2–3 voices, then compare the WAVs (send them to the
user if they want to choose). Kokoro also has Hindi voices (`hf_alpha`, `hm_omega`, set
`"lang": "hi"`) for Hindi scripts written in Devanagari.

## Pronunciation

Kokoro reads Indian and other non-English names phonetically from English spelling.
Watch the printed sentence list, listen to the preview, and add respellings:

```json
"pronounce": { "Kartikeya": "Kaarthikayya", "Abhimanyu": "Abhi-mun-yu", "Jayadrath": "Jaya-drath",
               "Lakshman": "Luckshmun", "Sanjeevani": "Sunjeevani", "EMI": "E M I" }
```

Respellings only change the audio. Captions always show the original spelling. Add each
possessive form too ("Ganesha's"). Long vowels → double letters, "a" as in "cut" → "u".

## Own recording / other TTS

If the user has a recording (or a WAV from any other TTS) that reads the script verbatim,
pass `--audio file.wav`. It is trimmed, aligned word by word against the script with
whisper, and everything downstream works the same. Small ad-libs are fine; big deviations
will drift the captions, so update the beat text to match what was actually said.

## Check

* `duration` printed: aim 85–100 s. Adjust `speed` first, then cut words.
* The script prints "long shots" over 6.5 s: split the beat or add more motion.
* Spot-check timings: `python3 -c "import json;t=json.load(open('projects/<slug>/build/timeline.json'));[print(w['s'],w['w']) for w in t['words'][:40]]"`.
