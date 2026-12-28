const R = require('./capture');
const { Recorder } = require('./recorder');
const WORK = process.env.WORK || '/home/claude/social-work';

// Blitz: fixed 3x3, all ops from the start, wrong guess costs 5 seconds.
const FIND = `(() => {
  const d = difficultyFor(foundCount);
  const out = [];
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) {
    if (c + 2 < GRID_SIZE) { const x = checkEq(board[r][c], board[r][c+1], board[r][c+2], d.ops, d.maxNum); if (x) out.push({ cells: [[r,c],[r,c+1],[r,c+2]], op: x.op }); }
    if (r + 2 < GRID_SIZE) { const x = checkEq(board[r][c], board[r+1][c], board[r+2][c], d.ops, d.maxNum); if (x) out.push({ cells: [[r,c],[r+1,c],[r+2,c]], op: x.op }); }
  }
  return out;
})()`;

const FIND_WRONG = `(() => {
  const d = difficultyFor(foundCount);
  for (let r = 0; r < GRID_SIZE; r++) {
    if (!checkEq(board[r][0], board[r][1], board[r][2], d.ops, d.maxNum)) return { cells: [[r,0],[r,1],[r,2]] };
  }
  return null;
})()`;

(async () => {
  const { browser, ctx } = await R.launch({});
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('[err]', String(e).slice(0, 160)));

  await page.goto(`${R.BASE}/blitz.html?play=1&mode=1`, { waitUntil: 'domcontentloaded' });
  await R.waitFonts(page);
  await page.waitForSelector('#grid .tile', { timeout: 10000 });
  await R.sleep(500);

  const rec = new Recorder(page, ctx, `${WORK}/frames/blitz`);
  await rec.start();
  await R.sleep(500);

  // Open on the miss: the -5s penalty is the hook, per the fail-run format.
  const wrong = await page.evaluate(FIND_WRONG);
  if (wrong) {
    await R.sleep(400);
    for (const [r, c] of wrong.cells) { await R.tapTile(page, r, c); await R.sleep(R.rand(170, 300)); }
    await R.sleep(1100);
  }

  const DURATION = 24000;
  const t0 = Date.now();
  let played = 0;
  while (Date.now() - t0 < DURATION) {
    const alive = await page.evaluate('typeof timer !== "undefined" ? timer : 0');
    if (alive <= 0) break;
    const moves = await page.evaluate(FIND);
    if (!moves || !moves.length) { await R.sleep(250); continue; }
    const rank = { div: 4, mult: 3, minus: 2, plus: 1 };
    moves.sort((a, b) => (rank[b.op] || 0) - (rank[a.op] || 0));
    const pick = Math.random() < 0.7 ? moves[0] : moves[Math.floor(Math.random() * moves.length)];
    await R.sleep(R.rand(280, 620)); // Blitz reads faster than Trika classic
    for (const [r, c] of pick.cells) { await R.tapTile(page, r, c); await R.sleep(R.rand(150, 290)); }
    played++;
    await R.sleep(R.rand(220, 420));
  }

  await R.sleep(800);
  const stats = await page.evaluate(`({score:typeof score!=="undefined"?score:0,found:typeof foundCount!=="undefined"?foundCount:0,timer:typeof timer!=="undefined"?timer:0})`);
  await rec.stop();
  const info = rec.encode(`${WORK}/out/clips/02_blitz.mp4`);
  console.log('RESULT', JSON.stringify(stats), 'played=' + played);
  console.log('ENCODED', JSON.stringify(info));
  await page.close(); await ctx.close(); await browser.close();
})();
