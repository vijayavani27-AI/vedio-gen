#!/usr/bin/env python3
"""reelkit audio: build/voice.wav + timeline.json -> build/mix.wav (mastered, -14 LUFS)

    python3 reelkit/audio.py projects/<slug> [--from 0 --to 30] [--no-bed] [--no-sfx]

Signal chain
  voice : high-pass 75 Hz, -2 dB @ 250 Hz (mud), +2.5 dB @ 3.2 kHz (presence),
          +2 dB shelf @ 9 kHz (air), 3:1 compression, de-esser
  bed   : music.(mp3|wav|m4a|ogg|flac) in the project folder if present, else a
          generated bed — "tanpura" (synthesised drone, Sa-Pa-Sa-Sa) or "pad"
          (soft sine chords) — sidechain-ducked under the voice, faded in/out
  sfx   : a soft synthesised paper rustle on every cut (shots), very low
  master: sum -> two-pass EBU R128 loudnorm to -14 LUFS, true peak -1.5 dBTP

script.json (all optional):
  "music": { "bed": "tanpura" | "pad" | "none", "key": "C#", "level": -20, "sfx": true }
"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 48000
NOTE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6,
        "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def hz(key, octave=3):
    return 440.0 * 2 ** ((NOTE[key] + 12 * (octave + 1) - 69) / 12)


def ff(*args, capture=False):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg failed:\n" + r.stderr[-2000:])
    return r.stderr


def reverb(x, seconds=2.4, mix=0.28, seed=3, predelay=0.02):
    """Cheap stereo convolution reverb with a synthetic exponentially-decaying noise IR."""
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    env = np.exp(-6.9 * t / seconds)
    out = np.zeros((len(x) + n + int(predelay * SR), 2), np.float32)
    for ch in range(2):
        ir = rng.standard_normal(n) * env
        ir = np.convolve(ir, np.ones(24) / 24, mode="same")  # darken the tail
        ir /= np.sqrt((ir ** 2).sum())
        L = 1 << int(np.ceil(np.log2(len(x) + n)))
        wet = np.fft.irfft(np.fft.rfft(x[:, ch], L) * np.fft.rfft(ir, L), L)[: len(x) + n]
        d = int(predelay * SR)
        out[d:d + len(wet), ch] += wet * mix
        out[: len(x), ch] += x[:, ch] * (1 - mix)
    return out[: len(x)]


def pluck(f0, dur, decay=0.9985, bright=0.6, seed=0):
    """Karplus-Strong string with a jawari-like buzz (soft clip + brightness)."""
    rng = np.random.default_rng(seed)
    N = int(SR / f0)
    buf = rng.uniform(-1, 1, N) * np.hanning(N) ** 0.3
    out = np.empty(int(dur * SR), np.float32)
    # vectorised-ish KS: process in blocks of N
    prev = buf.copy()
    i = 0
    while i < len(out):
        k = min(N, len(out) - i)
        out[i:i + k] = prev[:k]
        nxt = decay * (bright * prev + (1 - bright) * np.roll(prev, 1))
        prev = nxt
        i += k
    buzz = np.tanh(out * 2.2) * 0.5 + out * 0.5  # jawari: rich upper partials
    return buzz.astype(np.float32)


def tanpura(duration, key="C#", seed=1):
    """Four strings, Pa Sa' Sa' Sa (low), plucked in a slow cycle with gentle humanisation."""
    sa = hz(key, 2)  # low Sa ~ 69 Hz for C#
    strings = [sa * 1.5, sa * 2, sa * 2 * 1.0015, sa]  # Pa, Sa', Sa' (slightly detuned), Sa
    cycle, ring = 3.6, 6.5
    rng = np.random.default_rng(seed)
    out = np.zeros((int((duration + ring) * SR), 2), np.float32)
    t = 0.0
    j = 0
    while t < duration:
        for s_i, f in enumerate(strings):
            st = t + s_i * cycle / 4 + rng.uniform(-0.03, 0.03)
            p = pluck(f, ring, decay=0.99965 if s_i == 3 else 0.9994, bright=0.55, seed=j)
            env = np.minimum(1, np.arange(len(p)) / (0.01 * SR)) * (0.9 if s_i == 3 else 0.6)
            a = int(st * SR)
            if a >= len(out):
                break
            b = min(len(out), a + len(p))
            pan = [0.35, 0.65, 0.45, 0.55][s_i]
            out[a:b, 0] += p[: b - a] * env[: b - a] * (1 - pan)
            out[a:b, 1] += p[: b - a] * env[: b - a] * pan
            j += 1
        t += cycle
    out = out[: int(duration * SR)]
    # gentle low-pass (one-pole) so it sits behind the voice
    for ch in range(2):
        out[:, ch] = highpass(_onepole(out[:, ch], 0.18), 55)
    return reverb(out / (np.abs(out).max() + 1e-9), seconds=3.0, mix=0.35)


def _onepole(x, a):
    # y[n] = a*x[n] + (1-a)*y[n-1], done in chunks with numpy for speed
    y = np.empty_like(x)
    prev = 0.0
    B = 4096
    coef = (1 - a) ** np.arange(1, B + 1)
    for i in range(0, len(x), B):
        seg = x[i:i + B]
        k = len(seg)
        # exact recursion for a block using convolution with the impulse response
        h = a * (1 - a) ** np.arange(k)
        yy = np.convolve(seg, h)[:k] + prev * coef[:k]
        y[i:i + k] = yy
        prev = yy[-1]
    return y


def highpass(x, fc, order=2):
    """Simple cascaded one-pole high-pass (removes DC and sub-bass rumble)."""
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    for _ in range(order):
        x = x - _onepole(x, a)
    return x


def pad(duration, key="C#", seed=2):
    """Soft sine-cluster pad cycling I - vi - IV - V every 8 s."""
    root = hz(key, 3)
    prog = [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7]]
    seglen = 8.0
    n = int(duration * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2), np.float32)
    for i in range(int(np.ceil(duration / seglen)) + 1):
        a, b = int(i * seglen * SR), int(min(n, (i + 1) * seglen * SR + 2 * SR))
        if a >= n:
            break
        tt = t[a:b] - i * seglen
        env = np.clip(tt / 2.0, 0, 1) * np.clip((seglen + 2 - tt) / 2.0, 0, 1)
        for k, semi in enumerate(prog[i % 4]):
            f = root * 2 ** (semi / 12)
            for ch, det in enumerate((-0.6, 0.6)):
                out[a:b, ch] += np.sin(2 * np.pi * (f + det) * tt + k) * env * 0.18 + \
                    np.sin(2 * np.pi * (f * 2 + det) * tt) * env * 0.04
    return reverb(out / (np.abs(out).max() + 1e-9), seconds=3.5, mix=0.4)


def paper_rustle(seed):
    """~180 ms of crinkly band-limited noise: a paper cutout being placed."""
    rng = np.random.default_rng(seed)
    n = int(0.18 * SR)
    x = rng.standard_normal(n)
    crackle = (rng.random(n) > 0.985) * rng.standard_normal(n) * 3
    x = x * 0.4 + crackle
    # band-pass ~ 1.5–7 kHz via difference of one-poles
    hp = x - _onepole(x, 0.12)
    bp = _onepole(hp, 0.55)
    t = np.arange(n) / SR
    env = np.minimum(1, t / 0.012) * np.exp(-t / 0.06)
    y = bp * env
    return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)


def db(x):
    return 10 ** (x / 20)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--from", dest="t0", type=float, default=0.0)
    ap.add_argument("--to", dest="t1", type=float, default=None)
    ap.add_argument("--no-bed", action="store_true")
    ap.add_argument("--no-sfx", action="store_true")
    ap.add_argument("--lufs", type=float, default=-14.0)
    a = ap.parse_args()

    proj = Path(a.project); build = proj / "build"
    tl = json.loads((build / "timeline.json").read_text())
    script = json.loads((proj / "script.json").read_text())
    mcfg = script.get("music", {})
    dur = tl["duration"]
    t1 = min(a.t1 if a.t1 is not None else dur, dur)

    # 1) voice chain (ffmpeg filters are well-tuned and fast)
    vproc = build / "voice_proc.wav"
    ff("-i", str(build / "voice.wav"), "-af",
       "aresample=48000,highpass=f=75,equalizer=f=250:t=q:w=1.1:g=-2,"
       "equalizer=f=3200:t=q:w=1.0:g=2.5,highshelf=f=9000:g=2,"
       "acompressor=threshold=-21dB:ratio=3:attack=6:release=140:makeup=3dB,deesser=i=0.25:m=0.5:f=0.5",
       "-ac", "2", str(vproc))
    voice, sr = sf.read(vproc, dtype="float32")
    assert sr == SR
    n = len(voice)
    mix = voice.copy()

    # 2) music bed, ducked under the voice
    user_music = next((f for f in sorted(proj.iterdir()) if re.match(r"^music\.(mp3|wav|m4a|ogg|flac)$", f.name, re.I)), None)
    bed_kind = "none" if a.no_bed else ("file" if user_music else mcfg.get("bed", "tanpura"))
    if bed_kind != "none":
        if bed_kind == "file":
            tmp = build / "music_48k.wav"
            ff("-stream_loop", "-1", "-i", str(user_music), "-t", f"{n / SR:.3f}", "-ar", str(SR), "-ac", "2", str(tmp))
            bed, _ = sf.read(tmp, dtype="float32")
        elif bed_kind == "pad":
            bed = pad(n / SR, mcfg.get("key", "C#"))
        else:
            bed = tanpura(n / SR, mcfg.get("key", "C#"))
        bed = np.pad(bed, ((0, max(0, n - len(bed))), (0, 0)))[:n]
        bed = np.stack([highpass(bed[:, c], 45) for c in range(2)], axis=1).astype(np.float32)
        rms = np.sqrt(np.mean(bed ** 2)) + 1e-9
        bed *= db(float(mcfg.get("level", -27))) / rms
        # sidechain ducking: follow the voice envelope (attack 30 ms, release 450 ms)
        env = np.abs(voice).mean(axis=1)
        win = int(0.03 * SR)
        env = np.convolve(env, np.ones(win) / win, mode="same")
        rel = int(0.45 * SR)
        hold = np.convolve((env > db(-36)).astype(np.float32), np.ones(rel), mode="full")[:n] > 0
        duck = np.where(hold, db(-7), 1.0).astype(np.float32)
        sm = int(0.12 * SR)
        duck = np.convolve(duck, np.ones(sm) / sm, mode="same")
        fade_in, fade_out = int(1.5 * SR), int(2.5 * SR)
        g = np.ones(n, np.float32); g[:fade_in] = np.linspace(0, 1, fade_in); g[-fade_out:] *= np.linspace(1, 0, fade_out)
        mix += bed * (duck * g)[:, None]

    # 3) paper rustle on every cut (skip the very first frame)
    if not a.no_sfx and mcfg.get("sfx", True):
        for k, shot in enumerate(tl["shots"][1:], 1):
            s = int(max(0, shot["start"] - 0.03) * SR)
            r = paper_rustle(k) * db(-33)
            e = min(n, s + len(r))
            mix[s:e] += r[: e - s, None] * np.array([0.9, 1.0] if k % 2 else [1.0, 0.9], np.float32)

    # 4) slice, then two-pass loudness normalisation to -14 LUFS / -1.5 dBTP
    mix = mix[int(a.t0 * SR): int(t1 * SR)]
    pre = build / "mix_pre.wav"
    sf.write(pre, mix, SR, subtype="FLOAT")
    lf = f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11"
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", ff("-i", str(pre), "-af", lf + ":print_format=json", "-f", "null", "-"), re.S)
    st = json.loads(m.group(0))
    ff("-i", str(pre), "-af",
       f"{lf}:measured_I={st['input_i']}:measured_TP={st['input_tp']}:measured_LRA={st['input_lra']}:"
       f"measured_thresh={st['input_thresh']}:offset={st['target_offset']}:linear=true,aresample=48000",
       "-ar", str(SR), "-c:a", "pcm_s16le", str(build / "mix.wav"))
    pre.unlink(missing_ok=True); vproc.unlink(missing_ok=True)
    print(f"mix -> {build / 'mix.wav'}  (bed: {bed_kind}, input {st['input_i']} LUFS -> {a.lufs})")


if __name__ == "__main__":
    main()
