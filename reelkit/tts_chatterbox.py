#!/usr/bin/env python3
"""Chatterbox TTS worker (runs inside the Chatterbox venv, called by voice.py).

    <venv>/bin/python reelkit/tts_chatterbox.py jobs.json

jobs.json: {"jobs": [{"text": "...", "out": "/abs/path.wav", "seed": 1}],
            "exaggeration": 0.55, "cfg_weight": 0.3, "audio_prompt": null, "threads": 4}
Writes 24 kHz mono WAVs. Lines that already have a WAV are skipped (cache).
"""
import json, os, sys, time

cfg = json.load(open(sys.argv[1]))
todo = [j for j in cfg["jobs"] if not os.path.exists(j["out"])]
if not todo:
    print("chatterbox: all lines cached"); sys.exit(0)

import torch, torchaudio as ta
torch.set_num_threads(int(cfg.get("threads") or os.cpu_count() or 4))
from chatterbox.tts import ChatterboxTTS

dev = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
model = ChatterboxTTS.from_pretrained(device=dev)
kw = dict(exaggeration=float(cfg.get("exaggeration", 0.55)), cfg_weight=float(cfg.get("cfg_weight", 0.3)))
if cfg.get("audio_prompt"):
    kw["audio_prompt_path"] = cfg["audio_prompt"]
t0 = time.time()
for i, j in enumerate(todo, 1):
    torch.manual_seed(int(j.get("seed", 1)))
    wav = model.generate(j["text"], **kw)
    tmp = j["out"] + ".tmp.wav"
    ta.save(tmp, wav, model.sr)
    os.replace(tmp, j["out"])
    el = time.time() - t0
    print(f"  chatterbox {i}/{len(todo)}  ({el:.0f}s, eta {el / i * (len(todo) - i):.0f}s)  {j['text'][:60]}", flush=True)
