const { chromium } = require('playwright');
const { fontCss } = require('./fontcss');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:8099';
const WORK = process.env.WORK || '/home/claude/social-work';
const OUT = `${WORK}/out`;

const rand = (a, b) => a + Math.random() * (b - a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- page-context solver for the row/column equation games ----------
// Runs inside the page. Reads the game's own globals and reuses its own
// checkEquation(), so a "valid" move here is valid by the game's rules.
const FIND_MOVES = `(() => {
  const diff = difficultyFor(typeof foundCount !== 'undefined' ? foundCount : 0);
  const moves = [];
  const at = (r,c) => (board[r] && board[r][c]) ? board[r][c] : null;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (c + 2 < gridSize) {
        const a = at(r,c), b = at(r,c+1), d = at(r,c+2);
        if (a && b && d) {
          const res = checkEquation(a.value, b.value, d.value, diff.ops);
          if (res) moves.push({ cells: [[r,c],[r,c+1],[r,c+2]], eq: res.eq, op: res.op });
        }
      }
      if (r + 2 < gridSize) {
        const a = at(r,c), b = at(r+1,c), d = at(r+2,c);
        if (a && b && d) {
          const res = checkEquation(a.value, b.value, d.value, diff.ops);
          if (res) moves.push({ cells: [[r,c],[r+1,c],[r+2,c]], eq: res.eq, op: res.op });
        }
      }
    }
  }
  return moves;
})()`;

// A triple that is in-line but NOT a valid equation — used for a deliberate miss.
const FIND_WRONG = `(() => {
  const diff = difficultyFor(typeof foundCount !== 'undefined' ? foundCount : 0);
  const at = (r,c) => (board[r] && board[r][c]) ? board[r][c] : null;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (c + 2 < gridSize) {
        const a = at(r,c), b = at(r,c+1), d = at(r,c+2);
        if (a && b && d && !checkEquation(a.value, b.value, d.value, diff.ops)) {
          return { cells: [[r,c],[r,c+1],[r,c+2]] };
        }
      }
    }
  }
  return null;
})()`;

async function tapTile(page, r, c) {
  const sel = `#grid .tile[data-r="${r}"][data-c="${c}"]`;
  const el = await page.$(sel);
  if (!el) return false;
  await el.click({ timeout: 2000 }).catch(() => {});
  return true;
}

async function launch(opts = {}) {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
  });
  const ctx = await browser.newContext({
    viewport: { width: 440, height: 782 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });

  // Serve fonts locally in place of the blocked Google Fonts stylesheet.
  await ctx.route(/fonts\.googleapis\.com/, route =>
    route.fulfill({ status: 200, contentType: 'text/css', body: fontCss(`${BASE}/fonts`) }));
  await ctx.route(/plausible\.io|googletagmanager/, route => route.abort());

  return { browser, ctx };
}

async function waitFonts(page) {
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(400);
}

module.exports = { launch, waitFonts, tapTile, FIND_MOVES, FIND_WRONG, rand, sleep, BASE, OUT };
