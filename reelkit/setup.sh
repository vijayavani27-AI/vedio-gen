#!/usr/bin/env bash
# reelkit setup — idempotent. Installs the voice + alignment libs and downloads the
# Kokoro TTS model (~330 MB) to ~/.cache/reelkit (override with REELKIT_MODELS).
#   bash reelkit/setup.sh                # Kokoro (fast, light)
#   bash reelkit/setup.sh --chatterbox   # + Chatterbox (expressive, ~3 GB, own venv)
set -euo pipefail
M="${REELKIT_MODELS:-$HOME/.cache/reelkit}"
mkdir -p "$M"

need() { command -v "$1" >/dev/null 2>&1 || { echo "missing: $1 ($2)"; exit 1; }; }
need ffmpeg "apt-get install -y ffmpeg  |  brew install ffmpeg"
need python3 "python 3.9+"
need node "node 18+"

python3 -c "import kokoro_onnx, soundfile, faster_whisper, numpy" 2>/dev/null || \
  python3 -m pip install -q kokoro-onnx soundfile faster-whisper numpy

base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s "$M/kokoro-v1.0.onnx" ] || curl -fSL -o "$M/kokoro-v1.0.onnx" "$base/kokoro-v1.0.onnx"
[ -s "$M/voices-v1.0.bin" ]  || curl -fSL -o "$M/voices-v1.0.bin"  "$base/voices-v1.0.bin"

# Playwright + Chromium for frame rendering (skip if already importable)
node -e "require('playwright')" 2>/dev/null || {
  echo "installing playwright (local to reelkit)"; (cd "$(dirname "$0")" && npm i --silent playwright && npx playwright install chromium); }

if [ "${1:-}" = "--chatterbox" ]; then
  if [ ! -x "$M/cbx/bin/python" ] || ! "$M/cbx/bin/python" -c "import chatterbox" 2>/dev/null; then
    echo "installing Chatterbox into $M/cbx (one-off, a few minutes)"
    python3 -m venv "$M/cbx"
    if command -v nvidia-smi >/dev/null 2>&1 || [ "$(uname)" = "Darwin" ]; then
      "$M/cbx/bin/pip" install -q torch==2.6.0 torchaudio==2.6.0
    else  # CPU-only wheels: avoids ~3 GB of CUDA libraries
      "$M/cbx/bin/pip" install -q torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu
    fi
    "$M/cbx/bin/pip" install -q chatterbox-tts soundfile
  fi
  "$M/cbx/bin/python" -c "import chatterbox; print('chatterbox ok')"
fi

echo "reelkit ready  (models in $M)"
