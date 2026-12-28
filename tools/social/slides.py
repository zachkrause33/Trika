#!/usr/bin/env python3
"""Compose the captured grids into branded 1080x1350 carousel slides.
4:5 is Instagram's portrait standard and displays fine on TikTok too."""
import json, os
from PIL import Image, ImageDraw, ImageFont

import os as _os
WORK = _os.environ.get("WORK", "/home/claude/social-work")

SRC = f"{WORK}/out/carousel"
OUT = f"{WORK}/out/slides"
TTF = f"{WORK}/ttf"

W, H = 1080, 1350
CREAM = (254, 249, 240)
BURNT = (194, 65, 12)
INK = (61, 43, 26)
MUTED = (138, 127, 114)
GREEN = (22, 163, 74)

F_HEAD = ImageFont.truetype(f"{TTF}/inter-800.ttf", 76)
F_SUB = ImageFont.truetype(f"{TTF}/jetbrains-mono-700.ttf", 34)
F_EQ = ImageFont.truetype(f"{TTF}/jetbrains-mono-700.ttf", 62)
F_URL = ImageFont.truetype(f"{TTF}/fraunces-700.ttf", 46)
F_FOOT = ImageFont.truetype(f"{TTF}/inter-700.ttf", 30)


def centre(d, y, text, font, fill):
    w = d.textbbox((0, 0), text, font=font)[2]
    d.text(((W - w) // 2, y), text, font=font, fill=fill)


def slide(grid_path, out_path, head, sub, head_fill, foot=True):
    canvas = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(canvas)

    centre(d, 92, head, F_HEAD, head_fill)
    centre(d, 196, sub, F_SUB, MUTED)

    grid = Image.open(grid_path).convert("RGB")
    side = 780
    grid = grid.resize((side, side), Image.LANCZOS)
    canvas.paste(grid, ((W - side) // 2, 290))

    if foot:
        centre(d, 1160, "playtrika.com", F_URL, BURNT)
        centre(d, 1226, "4 modes · 1 game · free in your browser", F_FOOT, MUTED)

    canvas.save(out_path, quality=95)
    return out_path


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    man = json.load(open(f"{SRC}/manifest.json"))
    made = []
    for item in man:
        i = item["idx"]
        made.append(slide(f"{SRC}/p{i}_puzzle.png", f"{OUT}/set{i}_1_puzzle.png",
                          "Find the equation", "three in a row · across or down", INK))
        made.append(slide(f"{SRC}/p{i}_answer.png", f"{OUT}/set{i}_2_answer.png",
                          item["eq"], "did you get it?", GREEN))
    for p in made:
        print(os.path.basename(p))
