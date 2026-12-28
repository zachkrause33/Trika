const R = require('./capture');
const fs = require('fs');

// Batch version of carousel.js: many puzzle/answer pairs in one run,
// varying board size and the operation shown so the feed doesn't look
// like the same post over and over.
const COUNT = parseInt(process.argv[2] || '12', 10);
const WORK = process.env.WORK || '/home/claude/social-work';
const OUT = `${WORK}/out/carousel_batch`;

// board size cycles 3x3 -> 4x4 -> 5x5 via foundCount thresholds
const SIZE_CYCLE = [0, 8, 18, 8, 18, 0];
// which operation we'd rather show, cycled so the set is mixed
const OP_CYCLE = ['plus', 'minus', 'mult', 'div', 'minus', 'mult', 'div', 'plus'];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { browser, ctx } = await R.launch({});
  const page = await ctx.newPage();
  await page.goto(`${R.BASE}/numbers.html?play=1`, { waitUntil: 'domcontentloaded' });
  await R.waitFonts(page);
  await page.waitForSelector('#grid .tile', { timeout: 10000 });
  await page.evaluate('stopTimer()');

  const made = [];
  let attempts = 0;

  while (made.length < COUNT && attempts < COUNT * 6) {
    const i = made.length;
    attempts++;
    const target = SIZE_CYCLE[attempts % SIZE_CYCLE.length];
    const wantOp = OP_CYCLE[i % OP_CYCLE.length];

    await page.evaluate(`(() => {
      foundCount = ${target};
      engine = createEngine();
      const st = engine.init(foundCount);
      board = st.board; gridSize = st.gridSize;
      renderGame(); stopTimer();
    })()`);
    await R.sleep(320);

    const moves = await page.evaluate(R.FIND_MOVES);
    if (!moves || !moves.length) continue;

    // prefer the operation we're after; otherwise take the most interesting one
    const rank = { div: 4, mult: 3, minus: 2, plus: 1 };
    const preferred = moves.filter(m => m.op === wantOp);
    const pool = preferred.length ? preferred
      : moves.slice().sort((a, b) => (rank[b.op] || 0) - (rank[a.op] || 0));
    const pick = pool[0];

    // skip a board whose equation duplicates one we already have
    if (made.some(m => m.eq === pick.eq)) continue;

    // The game validates a triple in both directions, so a solution can read
    // right-to-left or bottom-to-top. That's legal but looks like a mistake to
    // someone who doesn't know the rules, so flag it and let the slide say so.
    const vals = await page.evaluate(`(() => {
      const cells = ${JSON.stringify(pick.cells)};
      return cells.map(([r, c]) => board[r][c].value);
    })()`);
    const firstNum = parseInt(String(pick.eq).match(/\d+/)[0], 10);
    const reversed = vals.length === 3 && vals[0] !== firstNum;

    const grid = await page.$('#grid');
    const n = String(i + 1).padStart(2, '0');
    await grid.screenshot({ path: `${OUT}/b${n}_puzzle.png` });

    await page.evaluate(`(() => {
      const cells = ${JSON.stringify(pick.cells)};
      for (const [r, c] of cells) {
        const el = document.querySelector('#grid .tile[data-r="'+r+'"][data-c="'+c+'"]');
        if (el) { el.style.outline = '6px solid #16a34a'; el.style.outlineOffset = '-3px'; }
      }
    })()`);
    await R.sleep(220);
    await grid.screenshot({ path: `${OUT}/b${n}_answer.png` });

    made.push({ n, eq: pick.eq, op: pick.op, reversed });
    console.log('PAIR', n, pick.op, pick.eq, reversed ? '(reads backwards)' : '');
  }

  fs.writeFileSync(`${OUT}/manifest.json`, JSON.stringify(made, null, 2));
  console.log('made', made.length);
  await page.close(); await ctx.close(); await browser.close();
})();
