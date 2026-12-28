# Trika social content pipeline

Generates the TikTok content for [@playtrika](https://www.tiktok.com/@playtrika):
puzzle/answer carousel slides and gameplay clips with original music.

Nothing here is part of the site. Vercel doesn't serve this directory, and no
credentials live in it — Buffer is reached through an MCP connector, not an API
key in code.

## Why it exists

Scheduled runs start in a clean environment with only this repo. Everything
needed to rebuild the rig is therefore checked in, so a fresh session can
reproduce a batch without any manual setup.

## Usage

```bash
cd tools/social
./generate.sh puzzles 12   # 12 puzzle/answer pairs
./generate.sh clips        # 4 gameplay clips with music
./generate.sh all 12       # both
```

Output:

| what | where |
|---|---|
| carousel slides, 1080x1350 PNG | `$WORK/out/slides_batch` |
| gameplay clips, 1080x1920 MP4 | `$WORK/out/final_audio` |

`WORK` defaults to `/home/claude/social-work`. Set it to relocate everything.

## How it works

`setup.sh` installs Playwright and the fonts, stages the site's HTML into a
local directory, serves it on port 8099, and converts the woff2 files to TTF
(ffmpeg and PIL can't read woff2).

Two things in the environment are worth knowing about. Playwright's bundled
browser download is blocked, so `capture.js` points at the system Chrome at
`/usr/bin/google-chrome`. And Google Fonts is unreachable, so the stylesheet
request is intercepted and answered with locally served woff2 files.

### Carousels

`carousel_batch.js` drives a real board, finds every valid equation with the
game's own `checkEquation`, picks one, screenshots the grid, outlines the
solution and screenshots again. Board size and operation are cycled so a batch
isn't twelve variations of the same thing, and duplicate equations are skipped.
`slides_batch.py` composes the grids onto branded 1080x1350 slides, rotating
through several hook lines.

### Clips

Each `play_*.js` drives one mode with human-like tap timing, including a
deliberate wrong guess where the mode has a penalty worth showing. Frames are
captured over CDP screencast rather than Playwright's recorder, which gives
exact per-frame timestamps. `finish.py` trims and burns the hook card and the
closing CTA.

### Music

`music.py` synthesizes the beds from scratch — marimba-style arpeggios over a
chord progression, soft bass, light percussion. Each mode gets its own tempo and
key. This is deliberate: TikTok only permits auto-publishing with original
audio, so licensed or trending tracks would force manual posting. Output sits
around -14 LUFS, which is TikTok's normalization target.

## Posting

Generation is separate from posting. Scheduling happens through the Buffer
connector against the `playtrika` TikTok channel. On Buffer's free plan each
channel holds 10 scheduled posts at a time, refillable at any point, so a weekly
top-up keeps a daily cadence running.
