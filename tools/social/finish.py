#!/usr/bin/env python3
"""Trim each raw capture to posting length and burn in a hook card and an
end CTA. Text sits in the TikTok/Reels shared safe band (>=220px from top,
>=420px from bottom on a 1080x1920 frame) and never covers the grid.

Text is passed via textfile= so apostrophes and punctuation need no escaping."""
import subprocess, os, tempfile

import os as _os
WORK = _os.environ.get("WORK", "/home/claude/social-work")

TTF = f"{WORK}/ttf"
INTER8 = f"{TTF}/inter-800.ttf"
INTER7 = f"{TTF}/inter-700.ttf"
FRAU7 = f"{TTF}/fraunces-700.ttf"
MONO = f"{TTF}/jetbrains-mono-700.ttf"
CREAM = "0xfef9f0"   # brand background
BURNT = "0xc2410c"   # brand orange
INK = "0x3d2b1a"
MUTED = "0x8a7f72"

_tmp = []

def tf(text):
    """Write text to a temp file and return a drawtext-safe path."""
    fd, path = tempfile.mkstemp(suffix=".txt", dir=f"{WORK}/out")
    with os.fdopen(fd, "w") as f:
        f.write(text)
    _tmp.append(path)
    return path

def build(src, out, ss, dur, hook, sub):
    hin, hout = 0.35, 3.1
    cta = dur - 2.6
    hk, sb = tf(hook), tf(sub)
    t1, t2, t3 = tf("playtrika.com"), tf("4 modes · 1 game · free in your browser"), tf("no download · no account")

    f = [
        # Hook: scrim band + headline in the upper safe band.
        f"drawbox=x=0:y=236:w=1080:h=196:color=black@0.72:t=fill:enable='between(t,{hin},{hout})'",
        f"drawtext=fontfile={INTER8}:textfile={hk}:fontcolor=white:fontsize=66:"
        f"x=(w-text_w)/2:y=272:enable='between(t,{hin},{hout})'",
        f"drawtext=fontfile={MONO}:textfile={sb}:fontcolor=0xffb380:fontsize=32:"
        f"x=(w-text_w)/2:y=362:enable='between(t,{hin},{hout})'",
        # CTA: cream wash over the closing beats.
        f"drawbox=x=0:y=0:w=1080:h=1920:color={CREAM}@0.92:t=fill:enable='gte(t,{cta})'",
        f"drawtext=fontfile={FRAU7}:textfile={t1}:fontcolor={BURNT}:fontsize=94:"
        f"x=(w-text_w)/2:y=840:enable='gte(t,{cta})'",
        f"drawtext=fontfile={INTER7}:textfile={t2}:fontcolor={INK}:fontsize=40:"
        f"x=(w-text_w)/2:y=976:enable='gte(t,{cta})'",
        f"drawtext=fontfile={INTER7}:textfile={t3}:fontcolor={MUTED}:fontsize=34:"
        f"x=(w-text_w)/2:y=1038:enable='gte(t,{cta})'",
    ]

    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-ss", str(ss), "-t", str(dur), "-i", src,
        "-vf", ",".join(f), "-c:v", "libx264", "-preset", "medium", "-crf", "21",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out,
    ], check=True)
    return out

JOBS = [
    ("01_trika",     6.0, 22.0, "Find the equation",      "three in a row · beat the clock"),
    ("02_blitz",     0.4, 20.0, "Wrong guess = -5s",      "60 seconds · how many can you find"),
    ("03_precision", 2.0, 21.0, "Two tiles. One target.", "hit the number exactly"),
    ("04_survival", 20.0, 22.0, "Don't let it fill up",   "numbers fall · clear them fast"),
]

if __name__ == "__main__":
    os.makedirs(f"{WORK}/out/final", exist_ok=True)
    for name, ss, dur, hook, sub in JOBS:
        out = build(f"{WORK}/out/clips/{name}.mp4",
                    f"{WORK}/out/final/{name}.mp4", ss, dur, hook, sub)
        print(f"{name}: {dur:.0f}s  {os.path.getsize(out)/1e6:.1f}MB")
    for p in _tmp:
        os.remove(p)
