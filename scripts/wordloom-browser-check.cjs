/* Local-only UI acceptance. PLAYWRIGHT_MODULE may point to an existing runtime. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const filename = path.join(root, 'data/letterWeave/puzzles.ts');
const dataModule = new Module(filename, module);
dataModule._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
const { PUZZLES } = dataModule.exports;
const base = process.env.WORDLOOM_URL || 'http://localhost:3022';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'This test must only target a local preview.');
const output = path.join(root, '.tmp', 'wordloom-verification');
fs.mkdirSync(output, { recursive: true });
const checks = [];
const passed = name => { checks.push(name); console.log(`PASS ${name}`); };
const storageKey = puzzle => `evonchat:wordloom:v1:${puzzle.id}`;
const board = page => page.getByRole('group', { name: '6 column, 8 row letter board' });
const tile = (page, [r, c]) => page.locator(`[data-cell="${r}-${c}"]`);
async function saved(page, puzzle) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey(puzzle));
}
async function checkState(page, puzzle, predicate, message) {
  await page.waitForFunction(({ key, predicateSource }) => {
    const value = JSON.parse(localStorage.getItem(key));
    return value && new Function('state', `return (${predicateSource})(state)`)(value);
  }, { key: storageKey(puzzle), predicateSource: predicate.toString() });
  if (message) passed(message);
}
async function tapPath(page, coords, touch = false) {
  for (const coord of coords) {
    if (touch) await tile(page, coord).tap();
    else await tile(page, coord).click();
  }
  await page.getByRole('button', { name: 'Submit', exact: false }).click();
}
async function centers(page, coords) {
  await board(page).scrollIntoViewIfNeeded();
  return Promise.all(coords.map(async coord => {
    const rect = await tile(page, coord).boundingBox();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }));
}
async function dragPath(page, coords) {
  const points = await centers(page, coords);
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(point.x, point.y);
  await page.mouse.up();
}
async function restart(page, cancel = false) {
  await page.getByRole('button', { name: 'Restart Puzzle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: cancel ? 'Cancel' : 'Restart Puzzle', exact: true }).click();
}
async function noOverflow(page, name) {
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  assert(dimensions.scroll <= dimensions.width + 1, `${name} overflows: ${JSON.stringify(dimensions)}`);
  passed(name);
}

(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.WORDLOOM_BROWSER_CHANNEL || 'msedge' });
  const errors = [];
  const watch = page => { page.on('pageerror', error => errors.push(error.message)); page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); }); };
  try {
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 1100 } });
    const page = await desktop.newPage();
    watch(page);
    await page.goto(`${base}/wordloom`, { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForFunction(key => localStorage.getItem(key) !== null, storageKey(PUZZLES[0]));
    assert.equal(await page.locator('[data-cell]').count(), 48);
    assert(!/[\u3400-\u9fff]/.test(await page.locator('body').innerText()), 'Main game UI must be English');
    await noOverflow(page, 'Desktop has 48 readable cells and no horizontal overflow');
    await page.screenshot({ path: path.join(output, 'desktop.png'), fullPage: true });

    const first = PUZZLES[0];
    await tapPath(page, [[0, 0]]);
    assert((await page.locator('[role="status"]').allTextContents()).includes('Too short'));
    await tile(page, [0, 0]).click(); await tile(page, [7, 5]).click();
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 0);
    for (const coord of [[0, 0], [0, 1], [1, 1], [0, 0]]) await tile(page, coord).click();
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 0);
    for (const coord of [[0, 0], [0, 1], [1, 1], [0, 1]]) await tile(page, coord).click();
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 2);
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    passed('Tap adjacency, no repeated cells, backtracking, Clear and Too short feedback');

    const [start] = await centers(page, [[0, 0]]);
    const bounds = await board(page).boundingBox();
    await page.mouse.move(start.x, start.y); await page.mouse.down();
    await page.mouse.move(bounds.x - 10, start.y); await page.mouse.up();
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 0);
    passed('Dragging outside the board safely clears the selection');

    const escapePoints = await centers(page, first.themeWords[0].path.slice(0, 3));
    await page.getByRole('button', { name: 'How to Play' }).focus();
    await page.mouse.move(escapePoints[0].x, escapePoints[0].y); await page.mouse.down();
    for (const point of escapePoints.slice(1)) await page.mouse.move(point.x, point.y);
    await page.keyboard.press('Escape'); await page.mouse.up();
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 0);
    assert.equal((await saved(page, first)).foundIds.length, 0);
    passed('Escape cancels a mouse gesture even when focus started outside the board');

    for (const example of first.nonThemeExamples) await tapPath(page, example.path);
    let state = await saved(page, first);
    assert.equal(state.bonusWords.length, 6);
    await tapPath(page, first.nonThemeExamples[0].path);
    assert.equal((await saved(page, first)).bonusWords.length, 6);
    assert((await page.locator('[role="status"]').allTextContents()).includes('Already found'));
    await page.getByRole('button', { name: /^Hint/ }).click();
    state = await saved(page, first);
    assert.equal(state.hintStage, 1); assert.equal(state.hintsUsed, 1);
    const target = first.themeWords.find(answer => answer.id === state.hintTargetId);
    assert.equal(await page.locator('[data-cell][aria-label*="hinted"]').count(), target.path.length);
    assert.equal(await board(page).locator('polyline').count(), 0);
    await page.getByRole('button', { name: /^Hint/ }).click();
    state = await saved(page, first);
    assert.equal(state.hintStage, 2); assert.equal(state.hintsUsed, 2);
    assert.equal(await board(page).locator('polyline').count(), 1);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal((await saved(page, first)).hintStage, 2);
    passed('Six real bonus words earn two hints; no duplicate farming; both hint stages restore');

    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Show Answers' }).click();
      const dialog = page.getByRole('dialog');
      assert((await dialog.innerText()).includes(first.themeWords[0].word));
      assert((await dialog.innerText()).includes(first.themeWords[0].meaning));
      assert((await dialog.innerText()).includes(first.themeWords[0].root));
      if (i === 0) await page.screenshot({ path: path.join(output, 'answers.png') });
      await dialog.getByRole('button', { name: 'Close dialog' }).click();
    }
    state = await saved(page, first);
    assert.equal(state.revealCount, 3); assert.equal(state.hintsUsed, 2); assert.equal(state.foundIds.length, 0);
    passed('Unlimited answers show English, Chinese meaning and roots without spending hints');

    const fuzzyPoints = await centers(page, first.themeWords[0].path);
    const fuzzyBoard = await board(page).boundingBox();
    await page.mouse.move(fuzzyPoints[0].x, fuzzyPoints[0].y); await page.mouse.down();
    await page.mouse.move(fuzzyPoints[1].x, fuzzyPoints[1].y);
    // WAFFLE crosses a diagonal corner next to C. Slight jitter must not add C.
    const corner = { x: fuzzyBoard.x + fuzzyBoard.width / 6, y: fuzzyBoard.y + fuzzyBoard.height * 6 / 8 };
    for (const [dx, dy] of [[-1, -2], [1, -1], [2, 1]]) await page.mouse.move(corner.x + dx, corner.y + dy);
    for (const point of fuzzyPoints.slice(2)) await page.mouse.move(point.x, point.y);
    await page.mouse.up();
    await checkState(page, first, s => s.foundIds.length === 1);
    await tile(page, first.themeWords[0].path[0]).click({ force: true });
    assert.equal(await page.locator('[data-cell][aria-pressed="true"]').count(), 0);
    passed('Mouse diagonal corner jitter ignores neighboring letters; found letters lock');
    await restart(page, true);
    assert.equal((await saved(page, first)).foundIds.length, 1);
    await page.getByRole('button', { name: 'Puzzle 2', exact: true }).click();
    await checkState(page, PUZZLES[1], s => s.foundIds.length === 0);
    await page.getByRole('button', { name: 'Puzzle 1', exact: true }).click();
    assert.equal((await saved(page, first)).foundIds.length, 1);
    for (const answer of [...first.themeWords.slice(1), first.spangram]) await tapPath(page, answer.path);
    await checkState(page, first, s => s.completed && s.foundIds.length === 7, 'Puzzle 1 completely solved through the UI');
    assert.equal(await board(page).locator('polyline').count(), 7);
    assert.equal(await page.locator('[data-cell][aria-disabled="true"]').count(), 48);
    assert(await page.getByRole('heading', { name: 'Puzzle complete!' }).isVisible());
    await page.screenshot({ path: path.join(output, 'complete.png'), fullPage: true });
    await page.reload({ waitUntil: 'networkidle' });
    assert(await page.getByRole('heading', { name: 'Puzzle complete!' }).isVisible());
    passed('Completed board, seven persistent paths and completion screen survive refresh');

    for (let index = 1; index < PUZZLES.length; index++) {
      await page.getByRole('button', { name: 'Next Puzzle' }).click();
      const puzzle = PUZZLES[index];
      for (const answer of [...puzzle.themeWords, puzzle.spangram]) await dragPath(page, answer.path);
      await checkState(page, puzzle, s => s.completed, `Puzzle ${index + 1} completely solved by mouse drag`);
    }
    await page.getByRole('button', { name: 'Back to Puzzle 1' }).click();
    assert.equal((await saved(page, first)).completed, true);
    await restart(page);
    assert.equal((await saved(page, first)).foundIds.length, 0);
    assert.equal((await saved(page, PUZZLES[1])).completed, true);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('[data-cell][aria-disabled="true"]').count(), 0);
    passed('Restart confirmation, final puzzle navigation and isolated saved progress');

    const mobile = await browser.newContext({ viewport: { width: 375, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const phone = await mobile.newPage(); watch(phone);
    await phone.goto(`${base}/wordloom`, { waitUntil: 'networkidle' });
    await phone.waitForFunction(key => localStorage.getItem(key) !== null, storageKey(first));
    await noOverflow(phone, '375px phone has no horizontal overflow');
    const cellSize = await tile(phone, [0, 0]).boundingBox();
    assert(cellSize.width >= 44 && cellSize.height >= 44);
    await phone.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true });
    await tapPath(phone, first.nonThemeExamples[0].path, true);
    assert.equal((await saved(phone, first)).bonusWords.length, 1);
    const cdp = await mobile.newCDPSession(phone);
    const points = await centers(phone, first.themeWords[0].path);
    const beforeScroll = await phone.evaluate(() => window.scrollY);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...points[0], id: 1 }] });
    for (const point of points.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await checkState(phone, first, s => s.foundIds.length === 1);
    assert.equal(await phone.evaluate(() => window.scrollY), beforeScroll);
    const [cancelStart] = await centers(phone, first.themeWords[1].path);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...cancelStart, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.equal(await phone.locator('[data-cell][aria-pressed="true"]').count(), 0);
    await phone.reload({ waitUntil: 'networkidle' });
    assert.equal((await saved(phone, first)).foundIds.length, 1);
    passed('375px touch tap, touch drag, cancellation, no board scroll, and refresh restore');
    await phone.getByRole('button', { name: 'Show Answers' }).tap();
    await noOverflow(phone, 'Mobile bilingual answer dialog fits the screen');
    await phone.screenshot({ path: path.join(output, 'mobile-answers.png') });
    await phone.getByRole('button', { name: 'Close dialog' }).tap();

    // A local synthetic constraint exercises EVONCHAT split-panel dimensions
    // without signing in or touching any real user data.
    await page.evaluate(() => { const host = document.querySelector('[aria-label="Wordloom word game"]'); host.style.width = '540px'; host.style.height = '700px'; host.style.maxHeight = '700px'; });
    await noOverflow(page, 'Desktop split-panel game has no page overflow');
    const panelSize = await page.locator('[aria-label="Wordloom word game"]').evaluate(el => ({ w: el.clientWidth, s: el.scrollWidth }));
    assert(panelSize.s <= panelSize.w + 1, 'Split game content overflows horizontally');
    await page.screenshot({ path: path.join(output, 'split-panel.png') });
    passed('540px embedded EVONCHAT panel reflows without horizontal overflow');
    const hub = await desktop.newPage(); watch(hub);
    await hub.goto(`${base}/game-preview?hub=1`, { waitUntil: 'networkidle', timeout: 120000 });
    await hub.getByRole('button', { name: 'Play Wordloom', exact: true }).click();
    await hub.waitForSelector('[data-cell]');
    assert.equal(await hub.locator('[data-cell]').count(), 48);
    await hub.getByRole('button', { name: 'Close Wordloom' }).click();
    assert(await hub.getByRole('button', { name: 'Play Wordloom', exact: true }).isVisible());
    await hub.setViewportSize({ width: 375, height: 900 });
    await hub.getByRole('button', { name: 'Play Wordloom', exact: true }).click();
    await hub.waitForSelector('[data-cell]');
    await noOverflow(hub, 'EVONCHAT shared game hub opens Wordloom at 375px without overflow');
    await hub.getByRole('button', { name: 'Show Answers' }).click();
    const dialogBox = await hub.getByRole('dialog').boundingBox();
    assert(dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= 375);
    await hub.getByRole('button', { name: 'Close dialog' }).click();
    await hub.getByRole('button', { name: 'Close Wordloom' }).click();
    passed('Actual shared game hub launch, close, reopen and mobile answer modal');
    assert.deepEqual(errors, [], 'Browser console or uncaught JavaScript errors');
    passed('No browser console errors or uncaught exceptions');
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ executedAt: new Date().toISOString(), browser: await browser.version(), checks }, null, 2));
    console.log(`Verified ${checks.length} UI checks. Screenshots: ${output}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
