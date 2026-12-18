// The walking panel and Today's summary inside the real page. Needs playwright-core
// and Chrome; set PLAYWRIGHT_CORE to its folder if it is not installed here.
// Walker places are thousandths of the picture's width: 120 at the gate, 880 at the aim.
const test = require('node:test');
const assert = require('node:assert');
const h = require('./harness.js');
const pw = h.playwright();

test('walking panel in the app', { skip: !pw && 'playwright-core not found' }, async t => {
  // HATUA_BROWSER=webkit runs the same checks in Safari's engine.
  const engine = process.env.HATUA_BROWSER === 'webkit' ? pw.webkit : pw.chromium;
  const browser = await engine.launch(engine === pw.chromium ? { channel: 'chrome', headless: true } : { headless: true });
  t.after(() => browser.close());
  const run = (name, opts, fn) => t.test(name, async () => {
    const s = await h.open(browser, opts);
    try { await fn(s); assert.deepStrictEqual(s.errors, []); } finally { await s.context.close(); }
  });

  await run('a missed day keeps the step marker at the gate', { steps: null }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 120);
    assert.deepStrictEqual(await h.words(page), ['At your gate', 'Your walk starts with the first step.']);
  });

  await run('saving steps walks the walker forward', { steps: 2000 }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 272);
    await h.saveSteps(page, 7000);
    await page.waitForSelector('#land[data-loop]');
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 652);
    assert.deepStrictEqual(await h.words(page), ['Past the market', (1000).toLocaleString('en') + ' steps to the roundabout']);
    assert.match(await page.getAttribute('.hw-frame', 'aria-label'), /Past the market/);
  });

  await run('the clock picks the street, and steps never change it', { steps: 9000, hour: 8 }, async ({ page }) => {
    await h.pictured(page);
    assert.strictEqual(await page.getAttribute('#land', 'data-scene'), 'kimihurura');
    assert.match(await page.getAttribute('.hw-frame', 'aria-label'), /^Kimihurura in the morning/);
    await h.saveSteps(page, 10000);
    await page.waitForSelector('#land.reached', { timeout: 8000 });
    assert.strictEqual(await page.getAttribute('#land', 'data-scene'), 'kimihurura', 'reaching the aim in the morning keeps the morning');
  });

  for (const [hour, id] of [[12, 'heights'], [16, 'downtown'], [21, 'kiyovu'], [3, 'kiyovu']]) {
    await run('at ' + hour + ':00 the street is ' + id, { steps: 4000, hour }, async ({ page }) => {
      await h.pictured(page);
      assert.strictEqual(await page.getAttribute('#land', 'data-scene'), id);
      assert.match(await page.$eval('#land .hw-scene.on', i => i.getAttribute('src')), new RegExp(id === 'heights' ? 'kigali-heights' : id));
    });
  }

  await run('when the hour moves on, the street changes with a short fade', { steps: 4000, hour: 10 }, async ({ page }) => {
    await h.pictured(page);
    await h.setHour(page, 11);
    await page.evaluate(() => land.tick());
    await page.waitForFunction(() => document.getElementById('land').dataset.scene === 'heights');
    await page.waitForFunction(() => document.querySelector('#land .hw-scene.on').getAttribute('src').includes('kigali-heights'));
    assert.ok(await page.$eval('#land', el => !el.classList.contains('still')), 'fades');
    await h.pictured(page);
    assert.strictEqual(await page.$$eval('#land .hw-scene.on', l => l.length), 1);
  });

  await run('with reduced motion the street changes at once', { steps: 4000, hour: 14, reducedMotion: 'reduce' }, async ({ page }) => {
    await h.pictured(page);
    await h.setHour(page, 15);
    await page.evaluate(() => land.tick());
    await page.waitForFunction(() => document.querySelector('#land .hw-scene.on').getAttribute('src').includes('downtown'));
    assert.ok(await page.$eval('#land', el => el.classList.contains('still')));
  });

  await run('without the picture the walk still works', { steps: 3000, noPictures: true }, async ({ page }) => {
    await page.waitForTimeout(300);
    await h.saveSteps(page, 6000);
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 576);
    assert.ok(await page.$eval('.hw-frame', el => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'));
  });

  await run('Today has one summary, a quick log and no rings or bars', { steps: 6400 }, async ({ page }) => {
    await page.waitForTimeout(900); // the number counting up
    assert.strictEqual(await page.textContent('#stepsBig'), (6400).toLocaleString('en'));
    const today = await page.$eval('#tab-today', el => ({
      bars: el.querySelectorAll('.bar').length, rings: el.querySelectorAll('.ring, svg:not(.hw-walker) circle').length,
      quick: Array.from(el.querySelectorAll('.quicklog button')).map(b => b.textContent),
      cells: Array.from(el.querySelectorAll('.glance .gl-n')).map(n => n.textContent)
    }));
    assert.deepStrictEqual(today, { bars: 0, rings: 0, quick: ['Snap a meal', 'Type food', '+ Water bottle'], cells: ['Steps', 'Food', 'Protein', 'Water'] });
    assert.match(await page.getAttribute('.glance', 'aria-label'), /^Today at a glance: 6.?400 of 10.?000 steps/);
    // the detail now lives on Progress
    await page.evaluate(() => setTab('progress'));
    for (const id of ['.kcal .bar.k', '#mProt', '#mWater', '#bankSteps', '#cheer']) assert.ok(await page.isVisible(id), id);
  });

  await run('trend and steps are independent and pause controls leaves logs untouched', { state: h.makeState(6000, {
    days: { [h.TODAY]: {steps:6000, weight:78, meals:[], walks:[]} }
  }) }, async ({page, server}) => {
    const before = JSON.stringify(server.state);
    await page.evaluate(() => setTab('progress'));
    await page.waitForSelector('#trendWalk[data-loop]');
    assert.strictEqual(await page.getAttribute('#trendWalk','data-x'), '424');
    const fill = () => page.$eval('#trendWalk .hw-track', el => el.style.getPropertyValue('--fill'));
    const saved = await fill();
    await page.click('#trendWalk .hw-replay');
    await page.waitForSelector('#trendWalk:not([data-loop])');
    await page.click('#trendWalk .hw-replay');
    await page.waitForSelector('#trendWalk[data-loop]');
    assert.strictEqual(await fill(), saved);
    await page.evaluate(() => setTab('today'));
    await page.waitForSelector('#land[data-loop]');
    await page.waitForFunction(() => !document.querySelector('#trendWalk[data-loop]'));
    await page.evaluate(() => boot());
    assert.strictEqual(await h.walkerX(page), 576);
    assert.strictEqual(JSON.stringify(server.state), before);
  });

  await run('the quick log adds water from Today', { steps: 1000 }, async ({ page }) => {
    const sent = page.waitForRequest(r => r.url().includes('script.google.com') && (r.postData() || '').includes('"kind":"water"'));
    await page.click('.quicklog >> text=+ Water bottle');
    const body = JSON.parse((await sent).postData());
    assert.deepStrictEqual([body.action, body.kind, body.value], ['quickLog', 'water', 800]);
  });

  await run('a short walk loops past two crossings, pauses and resumes', { steps: 120 }, async ({page}) => {
    await page.waitForSelector('#land[data-loop]');
    const pose = () => page.$eval('#land .hw-walker', el => {
      const style = getComputedStyle(el);
      return [style.left, style.backgroundPosition];
    });
    const start = await pose();
    await page.waitForTimeout(400);
    const later = await pose();
    assert.notEqual(start[0],later[0]);
    assert.notEqual(start[1],later[1]);
    await page.$eval('#land .hw-walker', el => el.getAnimations().forEach(a => { a.currentTime += 17500; }));
    const lap = await pose();
    await page.waitForTimeout(350);
    assert.notDeepStrictEqual(await pose(), lap);
    await page.click('#land .hw-replay');
    await page.waitForTimeout(150);
    const stopped = await pose();
    await page.waitForTimeout(300);
    assert.deepStrictEqual(await pose(), stopped);
    await page.click('#land .hw-replay');
    await page.waitForTimeout(350);
    assert.notDeepStrictEqual(await pose(), stopped);
    assert.strictEqual(await h.walkerX(page),129);
  });

  await run('reaching the aim keeps the marker at the lookout', { steps: 9000 }, async ({ page }) => {
    assert.ok(!(await page.$('#land.reached')));
    await h.saveSteps(page, 10000);
    await page.waitForSelector('#land.reached', { timeout: 8000 });
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 880);
    assert.ok(await page.$('#glSteps.done'));
  });

  await run('a very large count stays at the lookout and fits the summary', { steps: 987654 }, async ({ page }) => {
    assert.strictEqual(await h.walkerX(page), 880);
    await page.waitForTimeout(900);
    const fits = await page.evaluate(() => { const b = document.getElementById('stepsBig'), c = document.getElementById('glSteps').getBoundingClientRect(), r = b.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; });
    assert.ok(fits);
    assert.match((await h.words(page))[1], /^Aim reached, and 977.?654 steps more$/);
  });

  await run('reduced motion shows the right place with no walk', { steps: 2000, reducedMotion: 'reduce' }, async ({ page }) => {
    await page.evaluate(() => {
      window.__walked = false;
      new MutationObserver(() => { if (document.getElementById('land').hasAttribute('data-loop')) window.__walked = true; })
        .observe(document.getElementById('land'), { attributes: true });
    });
    await h.saveSteps(page, 8000);
    assert.strictEqual(await h.walkerX(page), 728);
    assert.strictEqual(await page.evaluate(() => window.__walked), false);
    // crossing the aim: the walker is simply there, with no sunrise sweep
    await h.saveSteps(page, 10500);
    await page.waitForSelector('#land.reached');
    assert.strictEqual(await h.walkerX(page), 880);
    assert.strictEqual(await page.evaluate(() => window.__walked), false);
    assert.strictEqual(await page.$('#cele'), null);
  });

  await run('a failed save puts the walker back', { steps: 3000 }, async ({ page, server }) => {
    server.failSaves = true;
    await h.saveSteps(page, 9000);
    await page.waitForFunction(() => document.querySelector('.hw-words b').textContent === 'Past the corner café');
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 348);
  });

  await run('a new day resets progress while the decorative walk continues', { steps: 12000 }, async ({ page, server }) => {
    server.today = '2030-03-15';
    await page.evaluate(() => boot());
    await page.waitForFunction(() => document.querySelector('.hw-words b').textContent === 'At your gate');
    assert.strictEqual(await h.walkerX(page), 120);
    assert.strictEqual(await page.$eval('#land', el => el.hasAttribute('data-loop')), true);
  });

  await run('steps saved on another tab are walked on returning', { steps: 1000 }, async ({ page }) => {
    await page.evaluate(() => setTab('progress'));
    await page.fill('#stepsIn', '6000');
    await page.evaluate(() => logSteps('stepsIn'));
    await page.waitForTimeout(300);
    assert.strictEqual(await h.walkerX(page), 196, 'waits while unseen');
    await page.evaluate(() => setTab('today'));
    await h.settled(page);
    assert.strictEqual(await h.walkerX(page), 576);
  });

  await run('screen readers hear the street and the walk, not the drawing', { steps: 6400, hour: 16 }, async ({ page }) => {
    const frame = await page.$eval('.hw-frame', el => [el.getAttribute('role'), el.getAttribute('aria-label')]);
    assert.strictEqual(frame[0], 'img');
    assert.match(frame[1], /^Downtown after a shower.*Your walk today: Past the market\. 1.?600 steps to the roundabout\.$/);
    assert.strictEqual(await page.getAttribute('.hw-walker', 'aria-hidden'), 'true');
    assert.deepStrictEqual(await page.$$eval('#land img', l => l.map(i => i.getAttribute('alt'))), ['', '']);
  });

  for (const width of [390, 440, 360]) {
    await run('fits at ' + width + ' wide, also with large text', { steps: 7300, width }, async ({ page }) => {
      for (const size of ['', '200%']) {
        await page.evaluate(s => { document.documentElement.style.fontSize = s; }, size);
        const bad = await page.evaluate(() => {
          const inside = (sel, box) => Array.from(document.querySelectorAll(sel)).filter(n => { const r = n.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; }).length;
          return inside('#land .hw-frame, #land .hw-words, #land .hw-words > *', document.querySelector('#land').getBoundingClientRect())
            + inside('.glance .gl, .glance .gl > *, .quicklog button', document.querySelector('.glance').getBoundingClientRect())
            + (document.documentElement.scrollWidth > innerWidth ? 1 : 0);
        });
        assert.strictEqual(bad, 0, 'text size ' + (size || 'normal'));
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => !document.querySelector('#land[data-loop]'));
      // the walker's feet stay on the front pavement and the walker stays inside the picture
      const w = await page.evaluate(() => {
        const f = document.querySelector('.hw-frame').getBoundingClientRect(), r = document.querySelector('.hw-walker').getBoundingClientRect();
        return { feet: (r.bottom - f.top) / f.height, height: r.height / f.height, left: r.left >= f.left, right: r.right <= f.right };
      });
      assert.ok(w.feet > .88 && w.feet < .96, 'feet at ' + w.feet);
      assert.ok(w.height > .43 && w.height < .47, 'height ' + w.height);
      assert.ok(w.left && w.right);
    });
  }
});
