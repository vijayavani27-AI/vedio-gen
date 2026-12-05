#!/usr/bin/env python3
"""reelkit assemble: per-shot clips/images -> build/base.mp4 timed to the voice.

    python3 reelkit/assemble.py projects/<slug>

For footage reels (AI-generated clips from Higgsfield, stock you own, phone video, or still
images). Each beat that starts a shot may name media:

    {"id": "b03", "scene": "title", "text": "...", "clip": "clips/b03.mp4", "clip_start": 0.5}
    {"id": "b04", "scene": "none",  "text": "...", "image": "images/b04.png", "move": "in"}

* clips are cropped to fill 1080x1920 ("fit": "contain" letterboxes on a blurred copy instead),
  trimmed from clip_start, slowed down up to 1/1.6 speed if too short, then the last frame holds;
  "speed": 0.5 forces slow motion.
* images get a slow camera move: "move": in | out | left | right | up | down | none (default in).
* shots without media get the scene background colour (style.base_color, default near-black) —
  draw them entirely with scenes.js instead.

render.mjs composites scenes.js (titles, kinetic text, lower thirds, pop captions) on top of
build/base.mp4 when script.json has "style": {"background": "video"}.
"""
import json, subprocess, sys, argparse
from pathlib import Path

W, H, FPS = 1080, 1920, 30


def probe_dur(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                       capture_output=True, text=True)
    return float(r.stdout.strip() or 0)


def cover(fit):
    if fit == "contain":   # blurred fill behind a letterboxed copy
        return (f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:2,eq=brightness=-0.08[bg];"
                f"[b]scale={W}:{H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2")
    return f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"


def clip_seg(src, d, out, start=0.0, speed=None, fit="cover"):
    avail = max(0.05, probe_dur(src) - start)
    sp = speed or (1.0 if avail >= d else max(1 / 1.6, avail / d))   # slow down a little rather than freeze
    pts = f"setpts={1 / sp:.4f}*(PTS-STARTPTS)"
    vf = f"{pts},fps={FPS},{cover(fit)},setsar=1,tpad=stop_mode=clone:stop_duration={d:.3f},trim=duration={d:.3f}"
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{start:.3f}", "-i", str(src), "-an", "-filter_complex", f"[0:v]{vf}[v]",
         "-map", "[v]", *enc(), str(out)])


def image_seg(src, d, out, move="in", fit="cover"):
    n = max(1, round(d * FPS))
    # render the image 1.25x larger, then move a 1080x1920 window across it (smooth, sub-pixel via zoompan)
    z = {"in": "1+0.10*on/{n}", "out": "1.10-0.10*on/{n}"}.get(move, "1.08").format(n=n)
    cx, cy = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    if move == "left": cx = "(iw-iw/zoom)*(1-on/{n})".format(n=n)
    if move == "right": cx = "(iw-iw/zoom)*on/{n}".format(n=n)
    if move == "up": cy = "(ih-ih/zoom)*(1-on/{n})".format(n=n)
    if move == "down": cy = "(ih-ih/zoom)*on/{n}".format(n=n)
    if move == "none": z = "1"
    vf = (f"{cover(fit)},scale={int(W * 2)}:{int(H * 2)},zoompan=z='{z}':x='{cx}':y='{cy}':d={n}:s={W}x{H}:fps={FPS},"
          f"setsar=1,trim=duration={d:.3f}")
    run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", f"{d + 0.5:.3f}", "-i", str(src), "-filter_complex", f"[0:v]{vf}[v]",
         "-map", "[v]", *enc(), str(out)])


def color_seg(color, d, out):
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c={color}:s={W}x{H}:r={FPS}:d={d:.3f}", *enc(), str(out)])


def enc():
    return ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: sys.exit(f"ffmpeg failed: {' '.join(cmd[:12])}…\n{r.stderr[-1500:]}")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("project"); a = ap.parse_args()
    proj = Path(a.project); build = proj / "build"
    script = json.loads((proj / "script.json").read_text())
    tl = json.loads((build / "timeline.json").read_text())
    beats = {b["id"]: b for b in script["beats"]}
    base_color = script.get("style", {}).get("base_color", "0x111114").replace("#", "0x")
    seg_dir = build / "base_segments"; seg_dir.mkdir(parents=True, exist_ok=True)
    segs = []
    for i, sh in enumerate(tl["shots"]):
        d = sh["end"] - sh["start"]
        b = next((beats[tl["beats"][k]["id"]] for k in sh["beats"] if tl["beats"][k].get("id") in beats
                  and (beats[tl["beats"][k]["id"]].get("clip") or beats[tl["beats"][k]["id"]].get("image"))), {})
        out = seg_dir / f"{i:03d}.mp4"
        fit = b.get("fit", "cover")
        if b.get("clip"):
            clip_seg(proj / b["clip"], d, out, float(b.get("clip_start", 0)), b.get("speed"), fit); kind = b["clip"]
        elif b.get("image"):
            image_seg(proj / b["image"], d, out, b.get("move", "in"), fit); kind = b["image"]
        else:
            color_seg(base_color, d, out); kind = "(colour)"
        segs.append(out)
        print(f"  shot {i:2d} {d:5.2f}s  {sh['scene']:<14} {kind}")
    lst = seg_dir / "list.txt"
    lst.write_text("\n".join(f"file '{s.resolve()}'" for s in segs))
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(build / "base.mp4")])
    for s in segs: s.unlink()
    lst.unlink(); seg_dir.rmdir()
    print(f"base video -> {build / 'base.mp4'}  ({probe_dur(build / 'base.mp4'):.2f}s, timeline {tl['duration']:.2f}s)")


if __name__ == "__main__":
    main()
