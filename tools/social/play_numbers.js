const R = require('./capture');
const { Recorder } = require('./recorder');
const WORK = process.env.WORK || '/home/claude/social-work';

(async () => {
  const { browser, ctx } = await R.launch({});
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('[err]', String(e).slice(0, 160)));

  await page.goto(`${R.BASE}/numbers.html?play=1`, { waitUntil: 'domcontentloaded' });
  await R.waitFonts(page);
  await page.waitForSelector('#grid .tile', { timeout: 10000 });
  await R.sleep(600);

  const rec = new Recorder(page, ctx, `${WORK}/frames/numbers`);
  await rec.start();
  await R.sleep(700); // a beat of settled board before the first tap

  const DURATION = 30000;
  const t0 = Date.now();
  let played = 0, didMiss = false;

  while (Date.now() - t0 < DURATION) {
    const alive = await page.evaluate('typeof timer !== "undefined" ? timer : 0');
    if (alive <= 0) break;
    const elapsed = Date.now() - t0;

    if (!didMiss && elapsed > 11000 && elapsed < 17000) {
      const wrong = await page.evaluate(R.FIND_WRONG);
      if (wrong) {
        await R.sleep(R.rand(450, 800));
        for (const [r, c] of wrong.cells) { await R.tapTile(page, r, c); await R.sleep(R.rand(220, 400)); }
        didMiss = true;
        await R.sleep(R.rand(950, 1350));
        continue;
      }
    }

    const moves = await page.evaluate(R.FIND_MOVES);
    if (!moves || !moves.length) { await R.sleep(350); continue; }
    const rank = { div: 4, mult: 3, minus: 2, plus: 1 };
    moves.sort((a, b) => (rank[b.op] || 0) - (rank[a.op] || 0));
    const pick = Math.random() < 0.6 ? moves[0] : moves[Math.floor(Math.random() * moves.length)];

    await R.sleep(Math.random() < 0.16 ? R.rand(1000, 1600) : R.rand(400, 850));
    for (const [r, c] of pick.cells) { await R.tapTile(page, r, c); await R.sleep(R.rand(190, 380)); }
    played++;
    await R.sleep(R.rand(320, 620));
  }

  await R.sleep(900);
  const stats = await page.evaluate(`({score:typeof score!=="undefined"?score:0,found:typeof foundCount!=="undefined"?foundCount:0,grid:typeof gridSize!=="undefined"?gridSize:0,streak:typeof bestStreak!=="undefined"?bestStreak:0})`);

  await rec.stop();
  const info = rec.encode(`${WORK}/out/clips/01_trika.mp4`);
  console.log('RESULT', JSON.stringify(stats), 'played=' + played);
  console.log('ENCODED', JSON.stringify(info));

  await page.close(); await ctx.close(); await browser.close();
})();
