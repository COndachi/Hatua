// Fixes for faults left open by earlier reviews. Made-up numbers only.
// - a start or goal weight the backend leaves out, or a start equal to the goal, never stops the page
// - meal values from the backend are shown as text, never as page code
// - the food tick says what it means
// - every page and the offline worker carry the same release marker
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const h = require('./harness.js');
const pw = h.playwright();
const ROOT = path.join(__dirname, '..');

test('release markers match', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'offline-sw.js'), 'utf8');
  const build = sw.match(/const PAGE_BUILD = '([^']+)'/)[1];
  const version = sw.match(/const VERSION = '([^']+)'/)[1];
  for (const f of ['index.html', 'offline.html']) {
    assert.ok(fs.readFileSync(path.join(ROOT, f), 'utf8').includes("pageVersion = '" + build + "'"), f + ' carries ' + build);
  }
  const walk = sw.match(/const WALK_BUILD = '([^']+)'/)[1];
  assert.ok(fs.readFileSync(path.join(ROOT, 'landscape.js'), 'utf8').includes("WALK_BUILD = '" + walk + "'"));
  assert.notStrictEqual(version, 'project95-offline-v8', 'a new release needs a new cache name');
});

// Six weigh-ins over three weeks, so the chart, forecast and Progress walk all draw.
function weighed(settings) {
  const st = h.makeState(5000);
  st.settings = Object.assign({}, st.settings, settings);
  ['2030-02-21', '2030-02-25', '2030-03-01', '2030-03-05', '2030-03-09', '2030-03-13'].forEach((d, i) => {
    st.days[d] = Object.assign(st.days[d] || { waterMl: 0, walks: [], meals: [] }, { weight: 79.6 - i * 0.3 });
  });
  return st;
}

test('the page survives missing or equal weights, and shows meals safely', { skip: !pw && 'playwright-core not found' }, async t => {
  const engine = process.env.HATUA_BROWSER === 'webkit' ? pw.webkit : pw.chromium;
  const browser = await engine.launch(engine === pw.chromium ? { channel: 'chrome', headless: true } : { headless: true });
  t.after(() => browser.close());
  const run = (name, opts, fn) => t.test(name, async () => {
    const s = await h.open(browser, opts);
    try { await fn(s); assert.deepStrictEqual(s.errors, []); } finally { await s.context.close(); }
  });
  const progress = async page => {
    await page.evaluate(() => setTab('progress'));
    await page.waitForTimeout(400);
    return page.evaluate(() => ({
      chart: document.getElementById('spark').innerHTML,
      lines: document.getElementById('trendTxt').textContent,
      bank: document.getElementById('bankKg').textContent,
      hint: document.getElementById('wHint').textContent
    }));
  };

  for (const [name, settings] of [
    ['no start or goal weight', { startWeight: undefined, goalWeight: undefined }],
    ['no goal weight', { goalWeight: null }],
    ['no start or end date', { startDate: undefined, endDate: undefined }],
    ['start equal to goal', { startWeight: 78, goalWeight: 78 }]
  ]) {
    await run(name + ': Today and Progress still draw', { state: weighed(settings) }, async ({ page }) => {
      const p = await progress(page);
      assert.ok(!/NaN|undefined/.test(p.chart + p.lines + p.bank + p.hint), JSON.stringify(p).slice(0, 300));
      assert.match(p.lines, /7-day average/);
      assert.match(p.chart, /<path/);
    });
  }

  await run('the normal case keeps its goal line and labels', { state: weighed({}) }, async ({ page }) => {
    const p = await progress(page);
    assert.match(p.chart, /75\.0 goal/);
    assert.match(p.chart, /80\.0 start/);
    assert.match(p.lines, /Since the 80\.0 kg start/);
    assert.strictEqual(p.hint, 'Goal: 75.0 kg');
  });

  const state = h.makeState(3000);
  state.days[h.TODAY].meals = [{ status: 'done', desc: 'Made-up stew', at: '<img src=x onerror="window.__hit=1">12:30',
    kcal: '<b id="k1">9</b>', protein: '<i id="p1">5</i>', carbs: '<u id="c1">1</u>', fat: 3, sodium: 4 }];
  await run('meal values from the backend are shown as text', { state }, async ({ page }) => {
    await page.waitForTimeout(300);
    const html = await page.evaluate(() => ({ hit: !!window.__hit, tags: ['k1', 'p1', 'c1'].filter(id => document.getElementById(id)).length,
      text: Array.from(document.querySelectorAll('.meal')).map(m => m.textContent).join(' | ') }));
    assert.strictEqual(html.hit, false);
    assert.strictEqual(html.tags, 0);
    assert.match(html.text, /<img src=x/);
  });

  const fed = h.makeState(3000);
  fed.days[h.TODAY].meals = [{ status: 'done', desc: 'Made-up beans', at: '12:30', kcal: 640, protein: 30 }];
  await run('the food tick says within budget', { state: fed }, async ({ page }) => {
    assert.strictEqual(await page.textContent('#glFoodOf'), 'within ' + (2000).toLocaleString('en') + ' cal');
    assert.ok(await page.$eval('#glFood', e => e.classList.contains('done')));
  });
  await run('with nothing eaten the food cell shows the budget', { steps: 3000 }, async ({ page }) => {
    assert.strictEqual(await page.textContent('#glFoodOf'), 'of ' + (2000).toLocaleString('en') + ' cal');
  });
});
