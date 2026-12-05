#!/usr/bin/env python3
"""reelkit voice: script.json -> build/voice.wav + build/timeline.json

    python3 reelkit/voice.py projects/<slug> [--voice am_michael] [--speed 1.0]
                                             [--align whisper|even] [--preview]

* Synthesizes the narration with Kokoro (local, open-weights TTS), one sentence
  at a time, then joins them with controlled pauses.
* Gets per-word timings by force-aligning the known script words to a
  faster-whisper transcription of each sentence (falls back to a syllable-
  weighted estimate inside the exact sentence boundaries).
* Turns beats into shots (cuts land on the first word of each beat) and splits
  each beat into short karaoke caption phrases.
"""
import argparse, json, os, re, sys, difflib
from pathlib import Path
import numpy as np
import soundfile as sf

MODELS = Path(os.environ.get("REELKIT_MODELS", "~/.cache/reelkit")).expanduser()
SR = 24000


def norm(w):
    return re.sub(r"[^\w']", "", w.lower().replace("’", "'"))


_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _int_words(n):
    if n < 20: return [_ONES[n]]
    if n < 100: return [_TENS[n // 10]] + ([_ONES[n % 10]] if n % 10 else [])
    if n < 1000: return [_ONES[n // 100], "hundred"] + (_int_words(n % 100) if n % 100 else [])
    if n < 1_000_000: return _int_words(n // 1000) + ["thousand"] + (_int_words(n % 1000) if n % 1000 else [])
    return [str(n)]


def spell(word):
    """Whisper writes numbers as digits ("37", "1%", "0.03", "$5"); the script spells them out.
    Expand a recognised token into spoken words so matching and alignment line up."""
    w = word.strip().replace(",", "")
    m = re.fullmatch(r"([$£€₹]?)(\d+)(?:\.(\d+))?(%|x|×)?([.,!?;:]*)", w)
    if not m: return [word]
    cur, i, dec, suf, _ = m.groups()
    out = _int_words(int(i)) if len(i) <= 6 else list(i)
    if dec: out += ["point"] + [_ONES[int(c)] for c in dec]
    if suf == "%": out.append("percent")
    elif suf: out.append("times")
    if cur: out.append({"$": "dollars", "£": "pounds", "€": "euros", "₹": "rupees"}[cur])
    return out


def syllables(w):
    w = norm(w) or "x"
    if w.isdigit():
        return 2 * len(w)
    return max(1, len(re.findall(r"[aeiouy]+", w)))


def trim(x, thr=0.008, pad=0.03):
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx):
        return x
    a = max(0, idx[0] - int(pad * SR)); b = min(len(x), idx[-1] + int(pad * SR))
    return x[a:b]


def apply_pron(text, pron):
    for k, v in sorted(pron.items(), key=lambda kv: -len(kv[0])):
        text = re.sub(rf"(?<![\w-]){re.escape(k)}(?![\w-])", v, text)
    return text


def build_chunks(words, beats, min_words=1):
    """Split the flat word list into TTS chunks at sentence ends or beats with pause_after.
    Sentences shorter than min_words are kept together with the next one (expressive
    models garble one-word inputs like "Twice."), unless a pause/break is requested."""
    chunks, cur = [], []
    for i, wd in enumerate(words):
        cur.append(i)
        last_in_beat = i + 1 == len(words) or words[i + 1]["beat"] != wd["beat"]
        pause = float(beats[wd["beat"]].get("pause_after", 0)) if last_in_beat else 0.0
        hard = pause or i + 1 == len(words) or (last_in_beat and beats[wd["beat"]].get("break"))
        sentence_end = re.search(r"[.?!…।॥][\"'”’)]*$", wd["w"])
        if hard or (sentence_end and len(cur) >= min_words):
            chunks.append({"idx": cur, "pause": pause}); cur = []
    return chunks


def even_times(idx, words, s, e):
    weights = np.array([syllables(words[i]["w"]) + 0.6 for i in idx], float)
    edges = s + np.concatenate([[0], np.cumsum(weights)]) / weights.sum() * (e - s)
    return [(float(edges[k]), float(edges[k + 1])) for k in range(len(idx))]


def align_chunk(model, audio, idx, words, s, e, prompt, language="en"):
    """Return [(start,end)] for each word in the chunk, absolute seconds."""
    fallback = even_times(idx, words, s, e)
    if model is None:
        return fallback
    segs, _ = model.transcribe(audio.astype(np.float32) if SR == 16000 else resample16(audio),
                               language=language, word_timestamps=True, initial_prompt=prompt,
                               vad_filter=False, beam_size=5)
    hyp = []
    for sg in segs:   # digits -> words, splitting the token's time evenly ("37" -> thirty, seven)
        for w in (sg.words or []):
            parts = spell(w.word)
            step = (w.end - w.start) / len(parts)
            hyp += [type("W", (), {"word": p_, "start": w.start + k * step, "end": w.start + (k + 1) * step})
                    for k, p_ in enumerate(parts)]
    if not hyp:
        return fallback
    a = [norm(words[i]["w"]) for i in idx]
    b = [norm(w.word) for w in hyp]
    times = [None] * len(idx)
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            hw = hyp[blk.b + k]
            times[blk.a + k] = (s + hw.start, s + hw.end)
    # fuzzy pass for near-misses (names, numbers)
    for k, tm in enumerate(times):
        if tm is None:
            best, bj = 0, None
            for j, hw in enumerate(hyp):
                r = difflib.SequenceMatcher(a=a[k], b=b[j]).ratio()
                if r > best: best, bj = r, j
            if best >= 0.6:
                cand = (s + hyp[bj].start, s + hyp[bj].end)
                prev = next((times[q] for q in range(k - 1, -1, -1) if times[q]), None)
                nxt = next((times[q] for q in range(k + 1, len(times)) if times[q]), None)
                if (not prev or cand[0] >= prev[0]) and (not nxt or cand[0] <= nxt[0]):
                    times[k] = cand
    # interpolate the gaps between anchors (sentence edges are exact)
    k = 0
    while k < len(times):
        if times[k] is not None:
            k += 1; continue
        j = k
        while j < len(times) and times[j] is None:
            j += 1
        gs = times[k - 1][1] if k > 0 else s
        ge = times[j][0] if j < len(times) else e
        if ge <= gs: ge = gs + 0.05 * (j - k)
        for q, tt in zip(range(k, j), even_times(idx[k:j], words, gs, ge)):
            times[q] = tt
        k = j
    # monotonic + inside the chunk
    out, last = [], s
    for st, en in times:
        st = min(max(st, last), e); en = min(max(en, st + 0.04), e)
        out.append((st, en)); last = st
    return out


def resample16(x):
    n = int(len(x) * 16000 / SR)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def caption_phrases(idx, words, max_chars):
    """Split a beat into balanced caption phrases (<= max_chars each), preferring
    breaks after punctuation and avoiding one-word orphans. Small DP."""
    ws = [words[i]["w"] for i in idx]
    n = len(ws)
    INF = float("inf")
    best = [INF] * (n + 1); prev = [0] * (n + 1); best[0] = 0
    for j in range(1, n + 1):
        for i in range(j - 1, -1, -1):
            ln = sum(len(w) for w in ws[i:j]) + (j - i - 1)
            if ln > max_chars and j - i > 1:
                break
            cost = (max_chars - ln) ** 2 * 0.15 + 40
            if j - i == 1 and n > 1:
                cost += 120                      # orphan
            if j < n and re.search(r"[,.;:?!\u2014\u2026।॥]$", ws[j - 1]):
                cost -= 60                       # natural break
            elif j < n and re.search(r"[,.;:?!]$", ws[j - 1]) is None and ws[j - 1].lower() in {"the", "a", "an", "to", "of", "and", "his", "her", "my", "your", "in"}:
                cost += 50                       # don't end a line on a function word
            if best[i] + cost < best[j]:
                best[j] = best[i] + cost; prev[j] = i
    out, j = [], n
    while j > 0:
        i = prev[j]; out.append(idx[i:j]); j = i
    return out[::-1]


def tts_kokoro(texts, voice, speed, lang):
    from kokoro_onnx import Kokoro
    kk = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    if "+" in voice or "*" in voice:  # blend: "am_michael*0.6+bm_george*0.4"
        style = None
        for part in voice.split("+"):
            name, _, wt = part.partition("*"); wt = float(wt or 1)
            v = kk.get_voice_style(name.strip()) * wt
            style = v if style is None else style + v
        voice = style
    out = []
    for tx in texts:
        audio, sr = kk.create(tx, voice=voice, speed=speed, lang=lang)
        assert sr == SR
        out.append(np.asarray(audio, np.float32))
    return out


def _match(a_text, audio, wmodel):
    """How closely the recognizer's transcript matches the script line (0..1).
    Character-level, so a name spelled differently by whisper ("Karthikeya") only costs
    a few letters instead of a whole word; dropped or invented words still score low."""
    segs, _ = wmodel.transcribe(resample16(audio), language="en", beam_size=5)
    hyp = "".join(norm(x) for s in segs for w in s.text.split() for x in spell(w))
    ref = "".join(norm(w) for w in a_text.split())
    return difflib.SequenceMatcher(a=ref, b=hyp, autojunk=False).ratio()


def tts_chatterbox(texts, vcfg, cache, gate_texts):
    """Expressive local TTS (Chatterbox, MIT). Runs in its own venv; lines are cached by
    content hash, and each line is checked with whisper and re-rolled if it drifts."""
    import hashlib, subprocess
    py = os.environ.get("REELKIT_CBX_PY", str(MODELS / "cbx" / "bin" / "python"))
    if not Path(py).exists():
        sys.exit(f"Chatterbox venv not found at {py} — run: bash reelkit/setup.sh --chatterbox")
    cache.mkdir(parents=True, exist_ok=True)
    params = {k: vcfg[k] for k in ("exaggeration", "cfg_weight", "audio_prompt") if k in vcfg}
    params.setdefault("exaggeration", 0.55); params.setdefault("cfg_weight", 0.3)
    if params.get("audio_prompt"):
        params["audio_prompt"] = str(Path(params["audio_prompt"]).resolve())
    seeds = [1] * len(texts)
    def path_for(i):
        h = hashlib.sha1(json.dumps([texts[i], params, seeds[i]], sort_keys=True).encode()).hexdigest()[:16]
        return cache / f"cbx_{h}.wav"
    wmodel = None
    for attempt in range(3):
        jobs = [{"text": texts[i], "out": str(path_for(i)), "seed": seeds[i]} for i in range(len(texts))]
        jf = cache / "jobs.json"
        jf.write_text(json.dumps({"jobs": jobs, **params}))
        env = {**os.environ, "TQDM_DISABLE": "1", "PYTHONWARNINGS": "ignore", "TRANSFORMERS_VERBOSITY": "error",
               "HF_HUB_DISABLE_PROGRESS_BARS": "1"}
        r = subprocess.run([py, str(Path(__file__).with_name("tts_chatterbox.py")), str(jf)], env=env)
        if r.returncode:
            sys.exit("chatterbox failed")
        if vcfg.get("gate", True) is False:
            break
        if wmodel is None:
            from faster_whisper import WhisperModel
            wmodel = WhisperModel("base.en", device="cpu", compute_type="int8")
        bad = []
        for i in range(len(texts)):
            ok_file = Path(str(path_for(i)) + ".ok")
            if ok_file.exists():
                continue
            a, sr = sf.read(path_for(i), dtype="float32")
            score = _match(gate_texts[i], a, wmodel)
            if score >= 0.85 or attempt == 2:
                ok_file.write_text(f"{score:.3f}")
                if score < 0.85:
                    print(f"  ! kept low-match line ({score:.0%}): {gate_texts[i]}")
            else:
                print(f"  re-rolling ({score:.0%} match): {gate_texts[i]}")
                path_for(i).unlink(); seeds[i] += 1; bad.append(i)
        if not bad:
            break
    out = []
    for i in range(len(texts)):
        a, sr = sf.read(path_for(i), dtype="float32")
        if a.ndim > 1: a = a.mean(axis=1)
        if sr != SR:
            a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * SR / sr)), np.arange(len(a)), a).astype(np.float32)
        out.append(a)
    return out


def tempo(x, factor):
    """Pitch-preserving speed change via ffmpeg atempo (factor > 1 = faster)."""
    if abs(factor - 1) < 1e-3:
        return x
    import subprocess
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-af", f"atempo={factor}", "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(),
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()


def synthesize(chunks, words, vcfg, voice, speed, lang, gap, lead, tail, pron, build):
    raws = [" ".join(words[i]["w"] for i in ch["idx"]) for ch in chunks]
    says = [apply_pron(r, pron) for r in raws]
    engine = vcfg.get("engine", "kokoro")
    if engine == "chatterbox":
        clips = [tempo(c, speed) for c in tts_chatterbox(says, vcfg, build / "tts_cache", raws)]
    else:
        clips = tts_kokoro(says, voice, speed, lang)
    pieces, t = [np.zeros(int(lead * SR), np.float32)], lead
    for ch, raw, audio in zip(chunks, raws, clips):
        audio = trim(audio)
        ch.update(start=t, end=t + len(audio) / SR, text=raw, audio=audio)
        pieces.append(audio); t = ch["end"]
        pad = gap + ch["pause"]
        pieces.append(np.zeros(int(pad * SR), np.float32)); t += pad
        print(f"  [{ch['start']:6.2f}-{ch['end']:6.2f}] {raw}", flush=True)
    pieces.append(np.zeros(int(tail * SR), np.float32)); t += tail
    return np.concatenate(pieces), t


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--voice"); ap.add_argument("--speed", type=float)
    ap.add_argument("--align", choices=["whisper", "even"], default=None)
    ap.add_argument("--whisper-model", default=os.environ.get("REELKIT_WHISPER", "base.en"))
    ap.add_argument("--preview", action="store_true", help="only synthesize the first 3 sentences to audition the voice")
    ap.add_argument("--audio", help="use this narration recording instead of TTS (must read the script verbatim)")
    args = ap.parse_args()

    proj = Path(args.project); build = proj / "build"; build.mkdir(parents=True, exist_ok=True)
    script = json.loads((proj / "script.json").read_text())
    vcfg = script.get("voice", {})
    voice = args.voice or vcfg.get("voice", "am_michael")
    speed = args.speed or float(vcfg.get("speed", 1.0))
    lang = vcfg.get("lang", "en-us")
    gap = float(vcfg.get("gap", 0.26))           # silence between sentences
    lead, tail = float(vcfg.get("lead", 0.25)), float(vcfg.get("tail", 0.9))
    pron = script.get("pronounce", {})
    beats = script["beats"]

    words = []
    for bi, b in enumerate(beats):
        for w in b["text"].split():
            words.append({"w": w, "beat": bi})
    chunks = build_chunks(words, beats, int(vcfg.get("min_words", 5 if vcfg.get("engine") == "chatterbox" else 1)))
    if args.preview:
        chunks = chunks[:3]

    if args.audio:
        import subprocess
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", args.audio, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                             capture_output=True, check=True).stdout
        rec = trim(np.frombuffer(raw, np.float32).copy())
        voice_wav = np.concatenate([np.zeros(int(lead * SR), np.float32), rec, np.zeros(int(tail * SR), np.float32)])
        chunks = [{"idx": list(range(len(words))), "pause": 0, "start": lead, "end": lead + len(rec) / SR,
                   "text": " ".join(w["w"] for w in words), "audio": rec}]
        t = len(voice_wav) / SR
        voice = "recording"
    else:
        voice_wav, t = synthesize(chunks, words, vcfg, voice, speed, lang, gap, lead, tail, pron, build)
        if vcfg.get("engine") == "chatterbox":
            voice = "chatterbox" + (":" + Path(vcfg["audio_prompt"]).name if vcfg.get("audio_prompt") else "")
    peak = np.abs(voice_wav).max() or 1
    voice_wav = voice_wav / peak * 0.89  # -1 dBFS peak
    out_wav = build / ("voice_preview.wav" if args.preview else "voice.wav")
    sf.write(out_wav, voice_wav, SR)
    if args.preview:
        print(f"preview -> {out_wav}"); return

    align = args.align or ("whisper" if vcfg.get("align", "whisper") == "whisper" else "even")
    model = None
    if align == "whisper":
        try:
            from faster_whisper import WhisperModel
            wl = lang.split("-")[0]
            wm = args.whisper_model if wl == "en" else args.whisper_model.replace(".en", "")
            model = WhisperModel(wm, device="cpu", compute_type="int8")
        except Exception as e:
            print(f"! whisper unavailable ({e}); using syllable timing", file=sys.stderr)
    for ch in chunks:
        tms = align_chunk(model, ch["audio"], ch["idx"], words, ch["start"], ch["end"], ch["text"], lang.split("-")[0])
        for i, (s, e) in zip(ch["idx"], tms):
            words[i]["s"], words[i]["e"] = round(s, 3), round(e, 3)

    duration = round(t, 3)
    # beats: cut a hair before the first word so the image lands with the voice
    out_beats = []
    for bi, b in enumerate(beats):
        wi = [i for i, w in enumerate(words) if w["beat"] == bi]
        st = 0.0 if bi == 0 else max(words[wi[0]]["s"] - 0.08, words[wi[0] - 1]["e"])
        out_beats.append({**{k: v for k, v in b.items()}, "words": wi, "start": round(st, 3)})
    for bi, b in enumerate(out_beats):
        b["end"] = out_beats[bi + 1]["start"] if bi + 1 < len(out_beats) else duration

    # shots: consecutive beats with "cont": true extend the previous shot
    shots = []
    for bi, b in enumerate(out_beats):
        if shots and b.get("cont"):
            sh = shots[-1]; sh["beats"].append(bi); sh["end"] = b["end"]; sh["words"] += b["words"]
            if b.get("data"): sh["data"] = {**sh.get("data", {}), **b["data"]}
        else:
            if not b.get("scene"):
                sys.exit(f"beat {b.get('id', bi)} has no scene and no cont:true")
            shots.append({"scene": b["scene"], "start": b["start"], "end": b["end"], "beats": [bi],
                          "words": list(b["words"]), "data": b.get("data", {})})

    # karaoke captions
    max_chars = int(script.get("captions", {}).get("max_chars", 26))
    caps = []
    for b in out_beats:
        for ph in caption_phrases(b["words"], words, max_chars):
            caps.append({"start": words[ph[0]]["s"] - 0.06, "words": ph})
    for k, c in enumerate(caps):
        c["start"] = round(out_beats[0]["start"] if k == 0 else c["start"], 3)
        c["end"] = round(caps[k + 1]["start"] if k + 1 < len(caps) else duration, 3)

    tl = {"title": script.get("title", proj.name), "duration": duration, "fps": int(script.get("fps", 30)),
          "voice": voice if isinstance(voice, str) else "blend", "words": words, "beats": out_beats,
          "shots": shots, "captions": caps}
    (build / "timeline.json").write_text(json.dumps(tl, indent=1))

    # SRT for upload platforms
    def ts(x):
        h, r = divmod(x, 3600); m, s = divmod(r, 60)
        return f"{int(h):02}:{int(m):02}:{int(s):02},{int(round((s % 1) * 1000)):03}"
    srt = "\n".join(f"{k + 1}\n{ts(c['start'])} --> {ts(c['end'])}\n{' '.join(words[i]['w'] for i in c['words'])}\n"
                    for k, c in enumerate(caps))
    (build / "captions.srt").write_text(srt)
    print(f"voice -> {out_wav}  ({duration:.1f}s, {len(shots)} shots, {len(caps)} captions)")
    long = [f"{s['scene']} {s['end'] - s['start']:.1f}s" for s in shots if s["end"] - s["start"] > 6.5]
    if long:
        print("  note: long shots (keep them moving or split the beat):", ", ".join(long))


if __name__ == "__main__":
    main()
