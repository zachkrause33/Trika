#!/usr/bin/env bash
# Rebuild the Trika content rig from scratch in a clean environment.
#
# A scheduled run starts with nothing but this repo, so everything the
# generators need is installed and staged here. Safe to re-run.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORK="${WORK:-/home/claude/social-work}"
STAGE="$WORK/stage"
TTF="$WORK/ttf"
PORT="${PORT:-8099}"

echo "==> work dir: $WORK"
mkdir -p "$STAGE/fonts" "$TTF" "$WORK/out"

# ---------------------------------------------------------------- node deps
cd "$WORK"
if [ ! -d node_modules/playwright ]; then
  echo "==> installing node packages"
  npm init -y >/dev/null 2>&1 || true
  npm install --no-audit --no-fund \
    playwright@^1.66.1 \
    @fontsource/fraunces@^5.3.2 \
    @fontsource/inter@^5.3.2 \
    @fontsource/jetbrains-mono@^5.3.1
fi

# Playwright's bundled browser download is blocked here; use system Chrome.
# capture.js points at this path explicitly.
if [ ! -x /usr/bin/google-chrome ]; then
  echo "!! /usr/bin/google-chrome not found. capture.js needs a system Chrome." >&2
  exit 1
fi

# -------------------------------------------------------------- python deps
echo "==> installing python packages"
pip install --quiet --break-system-packages fonttools brotli pillow numpy 2>/dev/null \
  || pip install --quiet fonttools brotli pillow numpy

# ------------------------------------------------------------------- stage
echo "==> staging site files"
for f in index.html numbers.html blitz.html precision.html survival.html privacy.html manifest.json; do
  [ -f "$REPO_ROOT/$f" ] && cp "$REPO_ROOT/$f" "$STAGE/"
done
[ -d "$REPO_ROOT/icons" ] && cp -r "$REPO_ROOT/icons" "$STAGE/" || true

# Google Fonts is unreachable from the sandbox, so the woff2 files are served
# locally and capture.js intercepts the stylesheet request.
echo "==> staging fonts"
for pkg in fraunces inter jetbrains-mono; do
  find "$WORK/node_modules/@fontsource/$pkg/files" -name "*.woff2" -exec cp {} "$STAGE/fonts/" \; 2>/dev/null || true
done
echo "    $(ls "$STAGE/fonts" | wc -l) woff2 files staged"

# ffmpeg drawtext and PIL both need real TTFs, not woff2.
echo "==> converting fonts to ttf"
convert_font() {  # <source woff2 basename> <target ttf name>
  local src="$STAGE/fonts/$1" out="$TTF/$2"
  [ -f "$out" ] && return 0
  [ -f "$src" ] || { echo "    missing $1" >&2; return 1; }
  python3 -c "
from fontTools.ttLib.woff2 import decompress
decompress('$src', '$out')
"
}
convert_font fraunces-latin-700-normal.woff2       fraunces-700.ttf
convert_font inter-latin-700-normal.woff2          inter-700.ttf
convert_font inter-latin-800-normal.woff2          inter-800.ttf
convert_font jetbrains-mono-latin-700-normal.woff2 jetbrains-mono-700.ttf
echo "    $(ls "$TTF" | wc -l) ttf files ready"

# ------------------------------------------------------------------ server
if curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/numbers.html" | grep -q 200; then
  echo "==> server already up on $PORT"
else
  echo "==> starting server on $PORT"
  ( cd "$STAGE" && nohup python3 -m http.server "$PORT" >"$WORK/httpd.log" 2>&1 & )
  sleep 2
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/numbers.html")
  [ "$code" = "200" ] || { echo "!! server did not come up (got $code)" >&2; exit 1; }
fi

echo "==> ready"
