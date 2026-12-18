// The landscape inside the real page. Needs playwright-core and Chrome; set
// PLAYWRIGHT_CORE to its folder if it is not installed here.
const test = require('node:test');
const assert = require('node:assert');
const h = require('./harness.js');
const pw = h.playwright();

test('landscape in the app', { skip: !pw && 'playwright-core not found' }, async t => {
  // HATUA_BROWSER=webkit runs the same checks in Safari's engine.
  const engine = process.env.HATUA_BROWSER === 'webkit' ? pw.webkit : pw.chromium;
  const browser = await engine.launch(engine === pw.chromium ? { channel: 'chrome', headless: true } : { headless: true });
  t.after(() => browser.close());
  const run = (name, opts, fn) => t.test(name, async () => {
    const s = await h.open(browser, opts);
    try { await fn(s); assert.deepStrictEqual(s.errors, []); } finally { await s.context.close(); }
  });

  await run('a missed day starts at the door and stays still', { steps: null }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 0);
    assert.deepStrictEqual(await h.words(page), ['At your front door', 'Your walk starts here.']);
  });

  await run('saving steps walks the walker forward', { steps: 2000 }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 360);
    await h.saveSteps(page, 7000);
    await page.waitForSelector('#land[data-moving]');
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 1260);
    assert.strictEqual((await h.words(page))[0], 'Up past the tea terraces');
    assert.match(await page.getAttribute('.hl-scene', 'aria-label'), /tea terraces/);
  });

  await run('the line beside the ring names the next landmark once steps are logged', { steps: null }, async ({ page }) => {
    const cheer = () => page.textContent('#cheer');
    assert.strictEqual(await cheer(), 'Good to see you. Start wherever is easiest.');
    await h.saveSteps(page, 6400);
    assert.match(await cheer(), /^Next stop: the ridge, 1.?100 steps on\.$/);
  });

  await run('nothing keeps running after arrival', { steps: 4000 }, async ({ page }) => {
    await page.waitForTimeout(900); // the number counting up in the ring
    const before = await page.evaluate(() => [window.__frames, document.querySelector('.hl-near').getAttribute('transform')]);
    await page.waitForTimeout(1200);
    const after = await page.evaluate(() => [window.__frames, document.querySelector('.hl-near').getAttribute('transform')]);
    assert.deepStrictEqual(after, before);
    assert.strictEqual(await page.evaluate(() => document.getElementById('land').getAnimations({ subtree: true }).length), 0);
  });

  await run('reaching the aim raises the flag', { steps: 9000 }, async ({ page }) => {
    assert.ok(!(await page.$('#land.reached')));
    await h.saveSteps(page, 10000);
    await page.waitForSelector('#land.reached', { timeout: 8000 });
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 1800);
  });

  await run('a very large count stays at the lake and fits the ring', { steps: 987654 }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 2400);
    await page.waitForTimeout(900);
    const fits = await page.evaluate(() => document.getElementById('stepsBig').getBoundingClientRect().width < document.getElementById('stepsRing').getBoundingClientRect().width);
    assert.ok(fits);
  });

  await run('reduced motion shows the right place with no walk', { steps: 2000, reducedMotion: 'reduce' }, async ({ page }) => {
    await page.evaluate(() => {
      window.__walked = false;
      new MutationObserver(() => { if (document.getElementById('land').hasAttribute('data-moving')) window.__walked = true; })
        .observe(document.getElementById('land'), { attributes: true });
    });
    await h.saveSteps(page, 8000);
    assert.strictEqual(await h.walkerX(page), 1440);
    assert.strictEqual(await page.evaluate(() => window.__walked), false);
    // crossing the aim: the flag goes up in place, with no sunrise sweep
    await h.saveSteps(page, 10500);
    await page.waitForSelector('#land.reached');
    assert.strictEqual(await h.walkerX(page), 1830);
    assert.strictEqual(await page.evaluate(() => window.__walked), false);
    assert.strictEqual(await page.$('#cele'), null);
  });

  await run('a failed save puts the walker back', { steps: 3000 }, async ({ page, server }) => {
    server.failSaves = true;
    await h.saveSteps(page, 9000);
    await page.waitForFunction(() => document.getElementById('stepsToday') && document.querySelector('.hl-words b').textContent === 'Through the eucalyptus');
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 540);
  });

  await run('a new day goes straight back to the door', { steps: 12000 }, async ({ page, server }) => {
    server.today = '2030-03-15';
    await page.evaluate(() => boot());
    await page.waitForFunction(() => document.querySelector('.hl-words b').textContent === 'At your front door');
    assert.strictEqual(await h.walkerX(page), 0);
    assert.strictEqual(await page.$eval('#land', el => el.hasAttribute('data-moving')), false);
  });

  await run('steps saved on another tab are walked on returning', { steps: 1000 }, async ({ page }) => {
    await page.evaluate(() => setTab('progress'));
    await page.fill('#stepsIn', '6000');
    await page.evaluate(() => logSteps('stepsIn'));
    await page.waitForTimeout(300);
    assert.strictEqual(await h.walkerX(page), 180, 'waits while unseen');
    await page.evaluate(() => setTab('today'));
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 1080);
  });

  for (const width of [390, 440]) {
    await run('fits at ' + width + ' wide, also with large text', { steps: 7300, width }, async ({ page }) => {
      for (const size of ['', '200%']) {
        await page.evaluate(s => { document.documentElement.style.fontSize = s; }, size);
        const bad = await page.evaluate(() => {
          const card = document.querySelector('#land').getBoundingClientRect();
          return Array.from(document.querySelectorAll('#land .hl-scene, #land .hl-words, #land .hl-words > *'))
            .filter(n => { const r = n.getBoundingClientRect(); return r.left < card.left - 1 || r.right > card.right + 1; }).length
            + (document.documentElement.scrollWidth > innerWidth ? 1 : 0);
        });
        assert.strictEqual(bad, 0, 'text size ' + (size || 'normal'));
      }
    });
  }

  await run('light and dark phones get different skies', { steps: 5000 }, async ({ page }) => {
    const sky = () => page.$eval('.hl-sky1', el => getComputedStyle(el).stopColor);
    const dark = await sky();
    await page.emulateMedia({ colorScheme: 'light' });
    assert.notStrictEqual(await sky(), dark);
  });
});
