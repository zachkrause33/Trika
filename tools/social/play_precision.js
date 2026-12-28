const R = require('./capture');
const { Recorder } = require('./recorder');
const WORK = process.env.WORK || '/home/claude/social-work';

// Precision: a target number appears; find two ADJACENT tiles that reach it.
// Order matters for minus and division, so both orders are tested.
const FIND = `(() => {
  const out = [];
  for (const [p, q] of adjacentPairs()) {
    const a = board[p.r][p.c], b = board[q.r][q.c];
    let m = checkPair(a, b, target, ALL_OPS);
    if (m) { out.push({ cells: [[p.r,p.c],[q.r,q.c]], op: m.op, eq: m.eq }); continue; }
    m = checkPair(b, a, target, ALL_OPS);
    if (m) out.push({ cells: [[q.r,q.c],[p.r,p.c]], op: m.op, eq: m.eq });
  }
  return out;
})()`;

(async () => {
  const { browser, ctx } = await R.launch({});
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('[err]', String(e).slice(0, 160)));

  await page.goto(`${R.BASE}/precision.html?play=1`, { waitUntil: 'domcontentloaded' });
  await R.waitFonts(page);
  await page.waitForSelector('#grid .tile', { timeout: 10000 });
  await R.sleep(600);

  const rec = new Recorder(page, ctx, `${WORK}/frames/precision`);
  await rec.start();
  await R.sleep(900); // hold on the target number before the first move

  const DURATION = 26000;
  const t0 = Date.now();
  let played = 0;
  while (Date.now() - t0 < DURATION) {
    const alive = await page.evaluate('typeof timer !== "undefined" ? timer : 0');
    if (alive <= 0) break;
    const moves = await page.evaluate(FIND);
    if (!moves || !moves.length) { await R.sleep(300); continue; }
    const rank = { div: 4, mult: 3, minus: 2, plus: 1 };
    moves.sort((a, b) => (rank[b.op] || 0) - (rank[a.op] || 0));
    const pick = Math.random() < 0.65 ? moves[0] : moves[Math.floor(Math.random() * moves.length)];
    // Hunting for a target reads slower than scanning for any equation.
    await R.sleep(Math.random() < 0.2 ? R.rand(1200, 1900) : R.rand(600, 1100));
    for (const [r, c] of pick.cells) { await R.tapTile(page, r, c); await R.sleep(R.rand(240, 430)); }
    played++;
    await R.sleep(R.rand(450, 800));
  }

  await R.sleep(900);
  const stats = await page.evaluate(`({score:typeof score!=="undefined"?score:0,found:typeof foundCount!=="undefined"?foundCount:0,target:typeof target!=="undefined"?target:0})`);
  await rec.stop();
  const info = rec.encode(`${WORK}/out/clips/03_precision.mp4`);
  console.log('RESULT', JSON.stringify(stats), 'played=' + played);
  console.log('ENCODED', JSON.stringify(info));
  await page.close(); await ctx.close(); await browser.close();
})();
