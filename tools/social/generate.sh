#!/usr/bin/env bash
# Generate a fresh batch of Trika social content.
#
#   ./generate.sh puzzles [n]   puzzle/answer carousel pairs  (default 12)
#   ./generate.sh clips         all four gameplay clips with music
#   ./generate.sh all [n]       both
#
# Output lands in $WORK/out/slides_batch (PNG) and $WORK/out/final (MP4).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export WORK="${WORK:-/home/claude/social-work}"
MODE="${1:-all}"
N="${2:-12}"

bash "$HERE/setup.sh"
cd "$HERE"

gen_puzzles() {
  echo "==> generating $N puzzle sets"
  node carousel_batch.js "$N"
  python3 slides_batch.py
  echo "==> slides in $WORK/out/slides_batch"
  ls "$WORK/out/slides_batch" | wc -l
}

gen_clips() {
  echo "==> recording gameplay clips (several minutes)"
  mkdir -p "$WORK/out/clips"
  node play_numbers.js
  node play_blitz.js
  node play_precision.js
  node play_survival.js

  echo "==> burning hooks and CTA"
  python3 finish.py

  echo "==> synthesizing music beds"
  mkdir -p "$WORK/out/music"
  python3 music.py

  echo "==> muxing audio onto video"
  mkdir -p "$WORK/out/final_audio"
  for f in 01_trika 02_blitz 03_precision 04_survival; do
    ffmpeg -hide_banner -loglevel error -y \
      -i "$WORK/out/final/$f.mp4" -i "$WORK/out/music/$f.wav" \
      -c:v copy -c:a aac -b:a 192k -ar 44100 -ac 2 -shortest \
      -movflags +faststart "$WORK/out/final_audio/$f.mp4"
  done
  echo "==> clips in $WORK/out/final_audio"
}

case "$MODE" in
  puzzles) gen_puzzles ;;
  clips)   gen_clips ;;
  all)     gen_puzzles; gen_clips ;;
  *) echo "usage: $0 {puzzles|clips|all} [n]" >&2; exit 1 ;;
esac

echo "==> done"
