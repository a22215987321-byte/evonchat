const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const puzzle = require('../data/breakfastTrails/puzzle.json');
const puzzles = require('../data/breakfastTrails/puzzles.json');
const root = path.resolve(__dirname, '..');
const base = process.env.BREAKFAST_URL || 'http://localhost:3022';
const production = process.env.WORD_GAMES_PRODUCTION === '1';
const host = new URL(base).hostname;
assert(['localhost', '127.0.0.1'].includes(host) || (production && host === 'www.evonchat.com'), 'Only the local preview or explicitly enabled EVONCHAT production site may be tested.');
const output = path.join(root, '.tmp', production ? 'breakfast-production-check' : 'breakfast-verification');
fs.mkdirSync(output, { recursive: true });
const checks = [];
const pass = message => { checks.push(message); console.log(`PASS ${message}`); };
const tile = (page, [row, col]) => page.locator(`[data-cell="${row}-${col}"]`);
async function tap(page, coords, touch = false) {
  for (const coord of coords) {
    if (touch) await tile(page, coord).tap();
    else await tile(page, coord).click();
  }
}
async function centers(page, coords) {
  await page.locator('#board').scrollIntoViewIfNeeded();
  return Promise.all(coords.map(async coord => {
    const box = await tile(page, coord).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }));
}
async function drag(page, coords) {
  const points = await centers(page, coords);
  await page.mouse.move(points[0].x, points[0].y); await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(point.x, point.y);
  await page.mouse.up();
}
async function checkFound(page, count) {
  await page.waitForFunction(n => document.querySelector('#progress').textContent === `Found ${n}/6`, count);
}
async function start(page) {
  await page.goto(`${base}/games/breakfast-trails.html`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('[data-cell]');
  assert.deepEqual(await page.evaluate(() => window.BREAKFAST_TRAILS_DATA), puzzle);
}
async function overflow(page, message) {
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  assert(size.scroll <= size.width + 1, `${message}: ${JSON.stringify(size)}`);
  pass(message);
}
async function swipeBoard(page, cdp) {
  const [point] = await centers(page, [[4, 2]]);
  const before = await page.evaluate(() => window.scrollY);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 9 }] });
  await new Promise(resolve => setTimeout(resolve, 180));
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x, y: point.y - i * 15, id: 9 }] });
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(y => window.scrollY > y + 60, before);
}
function installSpeechStub() {
  window.__speechCalls = [];
  window.__speechCancels = 0;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => [{ name: 'Test English', lang: 'en-US', default: true }],
    cancel: () => { window.__speechCancels++; },
    speak: utterance => { window.__speechCalls.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate }); },
    addEventListener: () => {}, removeEventListener: () => {}
  } });
}
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const errors = [];
  const watch = page => { page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()} (${m.location().url})`); }); };
  try {
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    await desktop.addInitScript(installSpeechStub);
    const page = await desktop.newPage(); watch(page); await start(page);
    assert.deepEqual(await page.evaluate(() => window.BREAKFAST_TRAILS_VALIDATION), { valid: true, answerCells: 39, spareCells: 9, uniquePaths: true, directions: 4 });
    assert.equal(await page.locator('[data-cell]').count(), 48);
    for (const answer of puzzle.answers) {
      const row = page.locator(`[data-word="${answer.word}"]`);
      assert.equal(await row.locator('.word-en').innerText(), '•'.repeat(answer.word.length));
      assert.equal(await row.locator('.word-zh').innerText(), answer.meaning);
    }
    pass('Runtime four-direction DFS, 39+9 coverage, six unique paths and bilingual hidden answer rows');
    assert.deepEqual(await page.evaluate(() => window.BREAKFAST_TRAILS_PUZZLES), puzzles);
    assert.equal(await page.locator('#theme-select option').count(), 5);
    await page.locator('[data-word="PANCAKE"] .word-answer').click();
    assert.equal(await page.locator('[data-word="PANCAKE"] .word-en').innerText(), 'PANCAKE');
    await checkFound(page, 0);
    assert.equal(await page.locator('.cell.found').count(), 0);
    await page.locator('[data-word="PANCAKE"] .speak-word').click();
    await page.waitForFunction(() => window.__speechCalls.length === 1);
    const speech = await page.evaluate(() => window.__speechCalls[0]);
    assert.equal(speech.text.toUpperCase(), 'PANCAKE'); assert.match(speech.lang, /^en/); assert.equal(speech.rate, 0.8);
    await page.locator('[data-word="PANCAKE"] .speak-word').click();
    assert.equal(await page.evaluate(() => window.__speechCalls.length), 2);
    await checkFound(page, 0);
    pass('Answer row reveals English and Chinese without solving; repeat pronunciation requests use slow English speech');
    await overflow(page, 'Desktop has no horizontal overflow');
    await page.screenshot({ path: path.join(output, 'desktop.png'), fullPage: true });
    await tap(page, [[0, 0], [1, 1]]);
    assert.equal(await page.locator('.cell.selected').count(), 1, 'Diagonal must be ignored, not clear or add');
    await tap(page, [[0, 1], [0, 2], [0, 0]]);
    assert.equal(await page.locator('.cell.selected').count(), 3, 'Repeated non-last cell must be ignored');
    await tap(page, [[0, 1]]);
    assert.equal(await page.locator('.cell.selected').count(), 2, 'Backtracking must remove the last letter');
    assert.equal(await page.locator('.cell .order').count(), 2);
    await page.locator('#clear').click();
    assert.equal(await page.locator('.cell.selected').count(), 0);
    pass('Diagonal and non-neighbor taps ignored; backtracking, no tile reuse and order markers');

    await tap(page, [[0, 0], [0, 1]]); await page.locator('#submit').click();
    assert.match(await page.locator('#status').innerText(), /Not a theme word.*不是主題詞/);
    assert.equal(await page.locator('.cell.error').count(), 2);
    await page.waitForFunction(() => document.querySelectorAll('.cell.selected').length === 0);
    await page.locator('#hint').click();
    assert.match(await page.locator('#status').innerText(), /row 5, column 1.*9 letters/);
    assert(!/BREAKFAST/.test(await page.locator('#status').innerText()));
    await page.waitForFunction(() => document.querySelector('[data-cell="4-0"]').classList.contains('review'));
    pass('Wrong answer flashes red and clears; hint reveals only a starting cell and length');

    const pancake = puzzle.answers.find(answer => answer.word === 'PANCAKE');
    await drag(page, pancake.path); await checkFound(page, 1);
    assert.match(await page.locator('#status').innerText(), /Found! PANCAKE — 美式煎餅/);
    await tile(page, pancake.path[0]).click();
    assert.match(await page.locator('#status').innerText(), /Already found.*已經找過/); await checkFound(page, 1);
    await page.locator('[data-word="PANCAKE"] .word-answer').click();
    await page.waitForFunction(() => document.querySelector('[data-cell="2-0"]').classList.contains('review'));
    const replayStart = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => document.querySelector('[data-cell="1-0"]').classList.contains('review'));
    assert(await page.evaluate(() => performance.now()) - replayStart >= 280, 'Replay should leave time to read each letter');
    pass('Mouse drag submits; found words do not double count; row replays letters in sequence');
    const cancelledBeforeSwitch = await page.evaluate(() => window.__speechCancels);
    await page.locator('#theme-select').selectOption(puzzles[1].id); await checkFound(page, 0);
    assert(await page.evaluate(() => window.__speechCancels) > cancelledBeforeSwitch);
    await page.locator('#theme-select').selectOption(puzzle.id); await checkFound(page, 1);
    pass('Theme switching preserves separate progress and cancels pronunciation');
    await page.locator('#restart').click(); await page.locator('#cancel-restart').click(); await checkFound(page, 1);
    await page.locator('#restart').click(); await page.locator('#confirm-restart').click(); await checkFound(page, 0);
    assert.equal(await page.locator('#timer').innerText(), '00:00');
    assert.equal(await page.locator('.cell.review').count(), 0);
    pass('Restart cancellation preserves progress; confirmed restart resets timer and animations');
    await page.waitForFunction(() => document.querySelector('#timer').textContent !== '00:00');
    assert.match(await page.locator('#timer').innerText(), /^\d{2}:\d{2}$/);
    for (const answer of puzzle.answers) { await tap(page, answer.path); await page.locator('#submit').click(); }
    await checkFound(page, 6); await page.locator('#complete-dialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.cell.found').count(), 39);
    assert.equal(await page.locator('.cell.spangram').count(), 9);
    assert.equal(await page.locator('#connections polyline').count(), 6);
    assert.match(await page.locator('#complete-dialog').innerText(), /Breakfast Foods/);
    assert.match(await page.locator('#complete-dialog').innerText(), /早餐食物/);
    assert.match(await page.locator('#complete-time').innerText(), /^\d{2}:\d{2}$/);
    await page.screenshot({ path: path.join(output, 'complete.png') });
    await page.locator('#play-again').click(); await checkFound(page, 0);
    pass('All six words completed via real UI; 39 colored cells, nine spare cells and bilingual timed completion');
    for (const topic of puzzles.slice(1)) {
      await page.locator('#theme-select').selectOption(topic.id);
      assert.deepEqual(await page.evaluate(() => window.BREAKFAST_TRAILS_DATA), topic);
      await checkFound(page, 0);
      const used = topic.answers.reduce((total, answer) => total + answer.word.length, 0);
      const validation = await page.evaluate(() => window.BREAKFAST_TRAILS_VALIDATION);
      assert.equal(validation.answerCells, used); assert.equal(validation.spareCells, 48 - used);
      for (const answer of topic.answers) { await tap(page, answer.path); await page.locator('#submit').click(); }
      await checkFound(page, 6); await page.locator('#complete-dialog').waitFor({ state: 'visible' });
      assert.equal(await page.locator('.cell.found').count(), used);
      assert.match(await page.locator('#complete-dialog').innerText(), new RegExp(topic.themeEn));
      assert.match(await page.locator('#complete-dialog').innerText(), new RegExp(topic.themeZh));
      await page.locator('#review-board').click();
      pass(`Complete all six exact paths: ${topic.themeEn}`);
    }

    const mobile = await browser.newContext({ viewport: { width: 375, height: 900 }, isMobile: true, hasTouch: true });
    const phone = await mobile.newPage(); watch(phone); await start(phone);
    await overflow(phone, '375px mobile has no horizontal overflow');
    const cell = await tile(phone, [0, 0]).boundingBox(); assert(cell.width >= 44 && cell.height >= 44);
    await phone.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true });
    await tap(phone, [[0, 0], [1, 1]], true); assert.equal(await phone.locator('.cell.selected').count(), 1);
    await phone.locator('#clear').tap();
    const cdp = await mobile.newCDPSession(phone);
    assert.equal(await phone.locator('#board').evaluate(el => getComputedStyle(el).touchAction), 'pan-y');
    await swipeBoard(phone, cdp);
    assert.equal(await phone.locator('.cell.selected').count(), 0);
    pass('Native mobile swipe starting in the middle of the board scrolls vertically without selecting letters');
    await phone.locator('#touch-mode').click();
    assert.equal(await phone.locator('#board').evaluate(el => getComputedStyle(el).touchAction), 'none');
    const toast = puzzle.answers.find(answer => answer.word === 'TOAST');
    const points = await centers(phone, toast.path);
    const beforeScroll = await phone.evaluate(() => window.scrollY);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...points[0], id: 1 }] });
    for (const point of points.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await checkFound(phone, 1); assert.equal(await phone.evaluate(() => window.scrollY), beforeScroll);
    const [cancelPoint] = await centers(phone, pancake.path);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...cancelPoint, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.equal(await phone.locator('.cell.selected').count(), 0);
    for (const answer of puzzle.answers.filter(answer => answer.word !== 'TOAST')) { await tap(phone, answer.path, true); await phone.locator('#submit').tap(); }
    await phone.locator('#complete-dialog').waitFor({ state: 'visible' });
    await checkFound(phone, 6); await overflow(phone, 'Mobile completion dialog fits the viewport');
    await phone.screenshot({ path: path.join(output, 'mobile-complete.png') });
    pass('Explicit touch drag mode and tap fully complete the puzzle; drag does not scroll; touchcancel clears safely');
    await phone.locator('#review-board').tap();
    for (const topic of puzzles.slice(1)) {
      await phone.locator('#theme-select').selectOption(topic.id);
      await overflow(phone, `375px ${topic.themeEn} has no horizontal overflow`);
      assert.equal(await phone.locator('[data-cell]').count(), 48);
      for (const answer of topic.answers) { await tap(phone, answer.path, true); await phone.locator('#submit').tap(); }
      await checkFound(phone, 6); await phone.locator('#complete-dialog').waitFor({ state: 'visible' });
      await phone.locator('#review-board').tap();
      pass(`Mobile taps fully complete ${topic.themeEn}`);
    }
    await phone.locator('#theme-select').selectOption(puzzles[1].id);
    await phone.locator('#restart').tap(); await phone.locator('#confirm-restart').tap();
    await phone.locator('[data-word] .word-answer').nth(1).tap();
    await phone.screenshot({ path: path.join(output, 'mobile-daily-theme.png'), fullPage: true });

    await page.goto(`${base}/breakfast-trails`, { waitUntil: 'networkidle' });
    const embedded = page.frameLocator('iframe');
    await embedded.locator('[data-cell]').first().waitFor();
    assert.equal(await embedded.locator('[data-cell]').count(), 48);
    pass('EVONCHAT standalone route opens the complete embedded game');
    if (!production) {
      await page.goto(`${base}/game-preview?hub=1`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Play Breakfast Trails', exact: true }).click();
      await page.frameLocator('iframe').locator('[data-cell]').first().waitFor();
      await page.getByRole('button', { name: 'All games / 遊戲列表' }).click();
      assert(await page.getByRole('button', { name: 'Play Wordloom', exact: true }).isVisible());
      await page.setViewportSize({ width: 375, height: 900 });
      await page.getByRole('button', { name: 'Play Breakfast Trails', exact: true }).click();
      await page.frameLocator('iframe').locator('[data-cell]').first().waitFor();
      const frame = page.frames().find(frame => frame.url().endsWith('/games/breakfast-trails.html'));
      await frame.waitForSelector('[data-cell]');
      const sizes = await frame.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert(sizes.scroll <= sizes.width + 1); await overflow(page, 'Shared game hub mobile iframe has no overflow');
      pass('Both games coexist in the actual EVONCHAT hub, with working return navigation');
      await phone.goto(`${base}/game-preview?hub=1`, { waitUntil: 'networkidle' });
      await phone.getByRole('button', { name: 'Play Breakfast Trails', exact: true }).tap();
      await phone.frameLocator('iframe').locator('[data-cell]').first().waitFor();
      const touchFrame = phone.frames().find(frame => frame.url().endsWith('/games/breakfast-trails.html'));
      await touchFrame.waitForSelector('[data-cell]');
      await swipeBoard(touchFrame, cdp);
      assert.equal(await touchFrame.locator('.cell.selected').count(), 0);
      await phone.screenshot({ path: path.join(output, 'mobile-hub-scroll.png') });
      pass('Actual game-hub iframe also scrolls from the board center on mobile');
      const offline = await browser.newPage({ viewport: { width: 375, height: 900 } }); watch(offline);
      await offline.goto(pathToFileURL(path.join(root, 'public/games/breakfast-trails.html')).href);
      await offline.waitForSelector('[data-cell]');
      assert.equal(await offline.locator('[data-cell]').count(), 48);
      pass('Downloaded single HTML also opens directly with file://, without a server');
    }
    const unsupported = await browser.newContext();
    await unsupported.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined }));
    const silent = await unsupported.newPage(); watch(silent); await start(silent);
    await silent.locator('[data-word="PANCAKE"] .word-answer').click();
    const sound = silent.locator('[data-word="PANCAKE"] .speak-word');
    if (await sound.isEnabled()) await sound.click();
    assert.match(await silent.locator('body').innerText(), /not supported|unavailable|不支援|無法/i);
    await checkFound(silent, 0);
    pass('Unsupported speech has an honest fallback and does not block gameplay');
    assert.deepEqual(errors, [], 'Browser errors'); pass('No console errors or uncaught exceptions');
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ executedAt: new Date().toISOString(), checks }, null, 2));
    console.log(`Completed ${checks.length} checks. Screenshots: ${output}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
