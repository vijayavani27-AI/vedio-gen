#!/usr/bin/env bash
# Package every skill as a standalone zip (for uploading to claude.ai -> Settings -> Capabilities
# -> Skills, or sharing). Each zip holds <skill>/SKILL.md plus a copy of reelkit/ next to it,
# so the skill works without this repo. Output: dist/skills/<skill>.zip (git-ignored).
#   bash tools/package_skills.sh            # all skills
#   bash tools/package_skills.sh story-reel # one skill
set -euo pipefail
cd "$(dirname "$0")/.."
out=dist/skills; rm -rf "$out"; mkdir -p "$out"
skills=("$@"); [ ${#skills[@]} -eq 0 ] && skills=($(ls .claude/skills))
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
for s in "${skills[@]}"; do
  d="$tmp/$s"; mkdir -p "$d"
  cp ".claude/skills/$s/SKILL.md" "$d/"
  cp -r reelkit "$d/" && find "$d/reelkit" \( -name __pycache__ -o -name node_modules -o -name "package*.json" \) -prune -exec rm -rf {} +
  printf '\n---\nPackaged copy: `reelkit/` is inside this skill folder (next to this SKILL.md). Run its scripts by that path from the folder where `projects/` should live. Needs ffmpeg, python3, node with Playwright Chromium; `bash reelkit/setup.sh` installs the voice models. Sibling skills referenced above ship as separate zips.\n' >> "$d/SKILL.md"
  (cd "$tmp" && zip -qr "$OLDPWD/$out/$s.zip" "$s")
  echo "  $out/$s.zip  ($(du -h "$out/$s.zip" | cut -f1))"
done
