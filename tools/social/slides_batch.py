#!/usr/bin/env python3
"""Compose the batch grids into branded 1080x1350 carousel slides.

Hook copy is varied across sets so a daily cadence doesn't read as the
same post reskinned.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slides import slide, INK, GREEN  # noqa: E402

import os as _os
WORK = _os.environ.get("WORK", "/home/claude/social-work")

SRC = f"{WORK}/out/carousel_batch"
OUT = f"{WORK}/out/slides_batch"

PUZZLE_HEADS = [
    ("Find the equation", "three in a row · across or down"),
    ("Can you spot it?", "rows and columns · no diagonals"),
    ("One is hiding here", "three in a row · across or down"),
    ("Spot the equation", "no diagonals · just rows and columns"),
    ("Three in a row", "and they have to actually work"),
    ("Where is it?", "across or down · never diagonal"),
]

ANSWER_SUBS = [
    "did you get it?",
    "there it is",
    "easy once you see it",
    "did you beat me to it?",
    "found it?",
    "that's the one",
]

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    man = json.load(open(f"{SRC}/manifest.json"))
    for i, item in enumerate(man):
        n = item["n"]
        head, sub = PUZZLE_HEADS[i % len(PUZZLE_HEADS)]
        # A backwards-reading solution is valid but looks wrong to a newcomer,
        # so the answer slide says why instead of leaving them puzzled.
        if item.get("reversed"):
            asub = "it reads either direction"
        else:
            asub = ANSWER_SUBS[i % len(ANSWER_SUBS)]
        slide(f"{SRC}/b{n}_puzzle.png", f"{OUT}/b{n}_1_puzzle.png", head, sub, INK)
        slide(f"{SRC}/b{n}_answer.png", f"{OUT}/b{n}_2_answer.png", item["eq"], asub, GREEN)
        print(n, item["op"], item["eq"], "|", head)
