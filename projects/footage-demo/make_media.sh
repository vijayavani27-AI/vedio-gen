#!/usr/bin/env bash
# Stand-in media for the footage demo, generated locally (no credits): two procedural clips and
# one still taken from the Ganesha example. Replace with Higgsfield output or your own footage.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p clips images
ffmpeg -v error -y -f lavfi -i "mandelbrot=s=720x1280:rate=30:end_scale=0.02" -t 4 -pix_fmt yuv420p clips/b02.mp4
ffmpeg -v error -y -f lavfi -i "cellauto=s=360x640:rule=110:rate=30,scale=720:1280:flags=neighbor,hue=h=40:s=2" -t 3 -pix_fmt yuv420p clips/b03.mp4
ffmpeg -v error -y -f lavfi -i "gradients=s=1080x1920:c0=0x1b2a4a:c1=0xd08a3a:x0=0:y0=0:x1=1080:y1=1920:d=1" -frames:v 1 images/b01.png
echo "media ready"
