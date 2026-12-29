// Read-only site acceptance: gameplay writes only this isolated browser's localStorage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');
const Module = require('node:module');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.WORD_GAMES_URL || 'https://www.evonchat.com';
const url = new URL(base);
assert(url.protocol === 'https:' && (url.hostname === 'www.evonchat.com' || /^my-food-site-v2-main-[a-z0-9]+-a22215987321-6406s-projects\.vercel\.app$/.test(url.hostname)), 'Only the verified EVONCHAT project is in scope.');
const root = path.resolve(__dirname, '..');
const file = path.join(root, 'data/letterWeave/puzzles.ts');
const loaded = new Module(file, module);
loaded._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, file);
const { PUZZLES } = loaded.exports;
const breakfast = require('../data/breakfastTrails/puzzle.json');
const output = path.join(root, '.tmp', 'word-games-production-verification');
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const checks = [], errors = [];
  const pass = message => { checks.push(message); console.log(`PASS ${message}`); };
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()} (${m.location().url})`); });
    const response = await context.request.get(`${base}/games/breakfast-trails.html`);
    assert.equal(response.status(), 200);
    const remote = await response.body();
    const hash = data => crypto.createHash('sha256').update(data).digest('hex');
    assert.equal(hash(remote), hash(fs.readFileSync(path.join(root, 'public/games/breakfast-trails.html'))));
    pass('Published standalone HTML is byte-identical to the verified deliverable');
    assert.equal((await context.request.get(`${base}/games/wordloom/WORDLIST-LICENSE.txt`)).status(), 200);
    const res = await page.goto(`${base}/wordloom`, { waitUntil: 'networkidle', timeout: 90000 });
    assert.equal(res.status(), 200);
    await page.waitForSelector('[data-cell]');
    assert.equal(await page.locator('[data-cell]').count(), 48);
    await page.screenshot({ path: path.join(output, 'wordloom-desktop.png'), fullPage: true });
    for (let index = 0; index < PUZZLES.length; index++) {
      if (index) await page.getByRole('button', { name: 'Next Puzzle' }).click();
      for (const answer of [...PUZZLES[index].themeWords, PUZZLES[index].spangram]) {
        for (const [r, c] of answer.path) await page.locator(`[data-cell="${r}-${c}"]`).click();
        await page.getByRole('button', { name: 'Submit', exact: false }).click();
      }
      assert(await page.getByRole('heading', { name: 'Puzzle complete!' }).isVisible());
    }
    pass('Published Wordloom: all three puzzles solved through the UI');
    await page.getByRole('button', { name: 'Show Answers' }).click();
    assert((await page.getByRole('dialog').innerText()).includes(PUZZLES[2].themeWords[0].meaning));
    await page.getByRole('button', { name: 'Close dialog' }).click();
    pass('Published Wordloom bilingual answers and word-list license available');
    await page.goto(`${base}/breakfast-trails`, { waitUntil: 'networkidle' });
    const frame = page.frameLocator('iframe');
    await frame.locator('[data-cell]').first().waitFor();
    assert.equal(await frame.locator('[data-cell]').count(), 48);
    pass('Published EVONCHAT Breakfast Trails route loads its game iframe');

    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto(`${base}/games/breakfast-trails.html`, { waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => window.BREAKFAST_TRAILS_VALIDATION.directions), 4);
    await page.screenshot({ path: path.join(output, 'breakfast-mobile.png'), fullPage: true });
    for (const answer of breakfast.answers) {
      for (const [r, c] of answer.path) await page.locator(`[data-cell="${r}-${c}"]`).click();
      await page.locator('#submit').click();
    }
    await page.locator('#complete-dialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.cell.found').count(), 39);
    assert.equal(await page.locator('#progress').innerText(), 'Found 6/6');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    pass('Published Breakfast Trails: mobile-width full completion, 39 found cells, no overflow');
    await page.goto(`${base}/wordloom`, { waitUntil: 'networkidle' });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    await page.screenshot({ path: path.join(output, 'wordloom-mobile.png'), fullPage: true });
    pass('Published Wordloom at 375px has no horizontal overflow');
    assert.deepEqual(errors, []);
    pass('No console errors or uncaught exceptions on the deployed games');
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ url: base, executedAt: new Date().toISOString(), checks }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
