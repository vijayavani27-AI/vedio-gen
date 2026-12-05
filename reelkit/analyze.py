#!/usr/bin/env python3
"""reelkit analyze: reverse-engineer a reference reel into a measurable recipe.

    python3 reelkit/analyze.py path/to/reference.mp4 [--out analysis/<name>] [--no-transcript]

Writes <out>/recipe.json, <out>/recipe.md and <out>/contact.jpg (one frame per shot):
  * format: resolution, fps, duration
  * editing: every hard cut (ffmpeg scene detection), shot-length stats, cuts/10 s, motion energy
  * speech: word-timed transcript (faster-whisper), words/minute, the hook (first ~3 s of speech),
    sentence list with timestamps, longest pauses, where speech starts/ends
  * sound: integrated loudness (LUFS), true peak, loudness range, music-under-voice estimate
  * look: dominant palette (k-means over shot frames), average brightness/saturation, light vs dark

It measures; it does not judge. Read recipe.md + contact.jpg, then decide the structure and
style (see the reel-analyze skill). Never copy a reference's script, art or voice — recreate the
*recipe* (pacing, structure, layout) with original content.
"""
import argparse, json, os, re, subprocess, sys, math
from pathlib import Path
import numpy as np


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration",
             "-of", "json", str(path)])
    j = json.loads(r.stdout)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), {})
    num, den = (v.get("r_frame_rate", "30/1").split("/") + ["1"])[:2]
    return {"width": v.get("width"), "height": v.get("height"), "fps": round(float(num) / float(den or 1), 2),
            "duration": round(float(j["format"]["duration"]), 2),
            "has_audio": any(s["codec_type"] == "audio" for s in j["streams"])}


def detect_cuts(path, thresh):
    r = run(["ffmpeg", "-hide_banner", "-i", str(path), "-vf", f"select='gt(scene,{thresh})',showinfo", "-an", "-f", "null", "-"])
    return [round(float(m), 3) for m in re.findall(r"pts_time:([\d.]+)", r.stderr)]


def frames(path, times, w=160, h=284):
    """grab small RGB frames at the given times -> list of HxWx3 uint8"""
    out = []
    for t in times:
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0, t):.3f}", "-i", str(path), "-frames:v", "1",
                            "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
        if len(r.stdout) == w * h * 3:
            out.append(np.frombuffer(r.stdout, np.uint8).reshape(h, w, 3))
    return out


def motion_energy(path, dur, fps=4):
    """% of the frame that visibly changes between frames sampled at `fps` (area-averaged to 45x80 so
    film grain and compression noise don't count). ~0-3 = still/slow zoom, 3-12 = moving, >12 = fast."""
    w, h = 45, 80
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"fps={fps},scale={w}:{h}:flags=area,format=gray",
                        "-f", "rawvideo", "-"], capture_output=True)
    a = np.frombuffer(r.stdout, np.uint8)
    n = len(a) // (w * h)
    if n < 2: return 0.0, []
    a = a[: n * w * h].reshape(n, h, w).astype(np.float32)
    d = (np.abs(np.diff(a, axis=0)) > 14).mean(axis=(1, 2)) * 100
    return float(np.median(d)), d.tolist()


def palette(imgs, k=6, seed=0):
    px = np.concatenate([im.reshape(-1, 3) for im in imgs]).astype(np.float32)
    rs = np.random.default_rng(seed)
    if len(px) > 60000: px = px[rs.choice(len(px), 60000, replace=False)]
    c = px[rs.choice(len(px), k, replace=False)]
    for _ in range(25):
        lab = ((px[:, None, :] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([px[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
    share = np.bincount(lab, minlength=k) / len(lab)
    order = np.argsort(-share)
    return [{"hex": "#%02X%02X%02X" % tuple(int(v) for v in c[i]), "share": round(float(share[i]), 3)} for i in order]


def look(imgs):
    a = np.concatenate([im.reshape(-1, 3) for im in imgs]).astype(np.float32) / 255
    mx, mn = a.max(1), a.min(1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    lum = 0.2126 * a[:, 0] + 0.7152 * a[:, 1] + 0.0722 * a[:, 2]
    return {"brightness": round(float(lum.mean()), 3), "saturation": round(float(sat.mean()), 3),
            "tone": "dark" if lum.mean() < .35 else "light" if lum.mean() > .65 else "mid"}


def loudness(path):
    r = run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"])
    s = r.stderr[r.stderr.rfind("Summary:"):]
    g = lambda pat: (float(m.group(1)) if (m := re.search(pat, s)) else None)
    return {"integrated_lufs": g(r"I:\s+(-?[\d.]+) LUFS"), "range_lu": g(r"LRA:\s+(-?[\d.]+) LU"),
            "true_peak_dbtp": g(r"Peak:\s+(-?[\d.]+) dBFS")}


def transcribe(path, model_name):
    from faster_whisper import WhisperModel
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    audio = np.frombuffer(pcm, np.float32)
    m = WhisperModel(model_name, device="cpu", compute_type="int8")
    segs, info = m.transcribe(audio, word_timestamps=True, vad_filter=True, beam_size=5)
    words, sents = [], []
    for sg in segs:
        sents.append({"start": round(sg.start, 2), "end": round(sg.end, 2), "text": sg.text.strip()})
        for w in sg.words or []:
            words.append({"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)})
    return words, sents, info.language


def contact(path, times, out, cols=6):
    tmp = Path(out).parent / "_frames"; tmp.mkdir(parents=True, exist_ok=True)
    for i, t in enumerate(times):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1",
                        "-vf", "scale=240:-2", str(tmp / f"{i:03d}.jpg")])
    rows = math.ceil(len(times) / cols)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", str(tmp / "*.jpg"),
                    "-vf", f"tile={cols}x{rows}:padding=6:color=0x111111", "-frames:v", "1", str(out)])
    for f in tmp.iterdir(): f.unlink()
    tmp.rmdir()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out")
    ap.add_argument("--scene", type=float, default=0.3, help="cut threshold (0.2 catches soft cuts, 0.4 only hard)")
    ap.add_argument("--whisper-model", default=os.environ.get("REELKIT_WHISPER", "base"))
    ap.add_argument("--no-transcript", action="store_true")
    a = ap.parse_args()
    src = Path(a.video)
    out = Path(a.out or f"analysis/{re.sub(r'[^A-Za-z0-9_-]+', '-', src.stem)[:40]}"); out.mkdir(parents=True, exist_ok=True)

    info = probe(src); dur = info["duration"]
    print(f"{src.name}: {info['width']}x{info['height']} {info['fps']} fps {dur}s")
    cuts = [c for c in detect_cuts(src, a.scene) if 0.15 < c < dur - 0.15]
    bounds = [0.0] + cuts + [dur]
    shots = [{"start": round(bounds[i], 2), "end": round(bounds[i + 1], 2), "len": round(bounds[i + 1] - bounds[i], 2)}
             for i in range(len(bounds) - 1)]
    lens = np.array([s["len"] for s in shots])
    med_motion, _ = motion_energy(src, dur)
    mids = [(s["start"] + s["end"]) / 2 for s in shots]
    if len(mids) > 48: mids = [mids[int(i * len(mids) / 48)] for i in range(48)]
    imgs = frames(src, mids)
    rec = {
        "source": src.name, "format": info,
        "editing": {
            "shots": len(shots), "cuts_per_10s": round(10 * len(cuts) / dur, 2),
            "shot_len": {"median": round(float(np.median(lens)), 2), "mean": round(float(lens.mean()), 2),
                         "min": round(float(lens.min()), 2), "max": round(float(lens.max()), 2)},
            "first_cut_at": cuts[0] if cuts else None,
            "motion_energy": round(med_motion, 2),
            "motion": "still / slow zooms" if med_motion < 3 else "moving (animation, pans)" if med_motion < 12 else "fast (handheld, action, rapid motion graphics)",
            "shot_list": shots},
        "look": {**(look(imgs) if imgs else {}), "palette": palette(imgs) if imgs else []},
        "sound": loudness(src) if info["has_audio"] else None,
    }
    if info["has_audio"] and not a.no_transcript:
        print("transcribing…")
        words, sents, lang = transcribe(src, a.whisper_model)
        if words:
            sp0, sp1 = words[0]["s"], words[-1]["e"]
            gaps = sorted(((words[i + 1]["s"] - words[i]["e"], words[i]["e"]) for i in range(len(words) - 1)), reverse=True)[:5]
            rec["speech"] = {
                "language": lang, "words": len(words), "starts_at": sp0, "ends_at": sp1,
                "wpm": round(60 * len(words) / max(1e-6, sp1 - sp0), 1),
                "hook_first_3s": " ".join(w["w"] for w in words if w["s"] < sp0 + 3.0),
                "longest_pauses": [{"at": round(t, 2), "sec": round(g, 2)} for g, t in gaps if g > .25],
                "sentences": sents, "word_timing": words}
    (out / "recipe.json").write_text(json.dumps(rec, indent=1))
    contact(src, [(s["start"] + s["end"]) / 2 for s in shots][:60], out / "contact.jpg")

    # human-readable summary
    e, L, S = rec["editing"], rec["look"], rec.get("sound") or {}
    md = [f"# Recipe: {src.name}", "",
          f"* **Format**: {info['width']}x{info['height']}, {info['fps']} fps, {dur}s",
          f"* **Editing**: {e['shots']} shots, {e['cuts_per_10s']} cuts / 10 s, median shot {e['shot_len']['median']}s "
          f"(min {e['shot_len']['min']}, max {e['shot_len']['max']}), first cut at {e['first_cut_at']}s, motion: {e['motion']}",
          f"* **Look**: {L.get('tone')} (brightness {L.get('brightness')}, saturation {L.get('saturation')}); palette "
          + " ".join(f"`{p['hex']}` {int(p['share'] * 100)}%" for p in L.get('palette', [])),
          f"* **Sound**: {S.get('integrated_lufs')} LUFS integrated, true peak {S.get('true_peak_dbtp')} dBFS, range {S.get('range_lu')} LU"]
    sp = rec.get("speech")
    if sp:
        md += [f"* **Speech**: {sp['words']} words, {sp['wpm']} wpm, starts at {sp['starts_at']}s, ends at {sp['ends_at']}s",
               f"* **Hook (first 3 s of speech)**: \"{sp['hook_first_3s']}\"", "", "## Sentences", ""]
        md += [f"* `{x['start']:6.2f}` {x['text']}" for x in sp["sentences"]]
    md += ["", "## Shots", "", "| # | start | len |", "|---|---|---|"]
    md += [f"| {i} | {s['start']} | {s['len']} |" for i, s in enumerate(shots)]
    md += ["", "contact.jpg: one frame from the middle of each shot, left to right, top to bottom."]
    (out / "recipe.md").write_text("\n".join(md) + "\n")
    print(f"-> {out}/recipe.md, recipe.json, contact.jpg")
    print("\n".join(md[:8]))


if __name__ == "__main__":
    main()
