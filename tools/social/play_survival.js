const R = require('./capture');
const { Recorder } = require('./recorder');
const WORK = process.env.WORK || '/home/claude/social-work';

// Survival: tiles fall and stack. Any three tiles anywhere, tapped in
// equation order. Order matters, so ordered triples are searched.
const FIND = `(() => {
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const v = board[r] && board[r][c];
    if (v !== null && v !== undefined) cells.push({ r, c, v: (typeof v === 'object' ? v.value : v) });
  }
  const out = [];
  for (let i = 0; i < cells.length && out.length < 40; i++)
    for (let j = 0; j < cells.length && out.length < 40; j++) {
      if (j === i) continue;
      for (let k = 0; k < cells.length && out.length < 40; k++) {
        if (k === i || k === j) continue;
        const m = checkEqOrdered(cells[i].v, cells[j].v, cells[k].v);
        if (m) out.push({ cells: [[cells[i].r,cells[i].c],[cells[j].r,cells[j].c],[cells[k].r,cells[k].c]], op: m.op, eq: m.eq });
      }
    }
  return out;
})()`;

async function tapBoard(page, r, c) {
  const el = await page.$(`#board [data-r="${r}"][data-c="${c}"]`);
  if (!el) return false;
  await el.click({ timeout: 1500 }).catch(() => {});
  return true;
}

(async () => {
  const { browser, ctx } = await R.launch({});
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('[err]', String(e).slice(0, 160)));

  await page.goto(`${R.BASE}/survival.html?play=1`, { waitUntil: 'domcontentloaded' });
  await R.waitFonts(page);
  await page.waitForSelector('#board [data-r]', { timeout: 10000 });
  await R.sleep(800);

  const rec = new Recorder(page, ctx, `${WORK}/frames/survival`);
  await rec.start();

  // Let the stack build first — a nearly-full board is the tension the clip needs.
  await R.sleep(24000);

  const DURATION = 17000;
  const t0 = Date.now();
  let played = 0;
  while (Date.now() - t0 < DURATION) {
    const running = await page.evaluate('typeof gameRunning !== "undefined" ? gameRunning : false');
    if (!running) break;

    // Only clear once the stack is genuinely high, so the board stays dense
    // and the clip reads as a rescue rather than an empty grid.
    const fill = await page.evaluate('filledCount() / (ROWS * COLS)');
    if (fill < 0.40) { await R.sleep(600); continue; }

    const moves = await page.evaluate(FIND);
    if (!moves || !moves.length) { await R.sleep(500); continue; }
    const rank = { div: 4, mult: 3, minus: 2, plus: 1 };
    moves.sort((a, b) => (rank[b.op] || 0) - (rank[a.op] || 0));
    const pick = Math.random() < 0.6 ? moves[0] : moves[Math.floor(Math.random() * moves.length)];
    await R.sleep(R.rand(500, 1000));
    for (const [r, c] of pick.cells) { await tapBoard(page, r, c); await R.sleep(R.rand(200, 360)); }
    played++;
    await R.sleep(R.rand(400, 800));
  }

  await R.sleep(1200);
  const stats = await page.evaluate(`({score:typeof score!=="undefined"?score:0,eq:typeof eqCount!=="undefined"?eqCount:0,running:typeof gameRunning!=="undefined"?gameRunning:false})`);
  await rec.stop();
  const info = rec.encode(`${WORK}/out/clips/04_survival.mp4`);
  console.log('RESULT', JSON.stringify(stats), 'played=' + played);
  console.log('ENCODED', JSON.stringify(info));
  await page.close(); await ctx.close(); await browser.close();
})();
