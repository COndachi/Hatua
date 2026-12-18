// Both pages with invented settings. Needs playwright-core and Chrome; set
// PLAYWRIGHT_CORE to its folder if it is not installed here.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');

let pw = null;
for (const name of [process.env.PLAYWRIGHT_CORE, 'playwright-core', 'playwright'].filter(Boolean)) {
  try { pw = require(name); break; } catch (e) { /* try the next one */ }
}

const state = { settings: { startDate: '2030-03-01', endDate: '2030-06-01', startWeight: 80, goalWeight: 70,
  kcalBudget: 2000, proteinTarget: 120, proteinPlan: [{ from: '2030-03-01', perKg: 2 }], waterTargetMl: 3000, stepsTarget: 10000 }, days: {} };

test('weights come from settings or the phone', { skip: !pw && 'playwright-core not found' }, async t => {
  const browser = await pw.chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());

  async function open(file, code) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    if (code) await context.addInitScript(() => localStorage.setItem('p95code', 'test-code'));
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'script.google.com') {
        return route.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify({ ok: true, state, today: '2030-03-14' }) });
      }
      const local = path.join(ROOT, url.pathname);
      if (url.hostname === 'p95.test' && fs.existsSync(local)) {
        return route.fulfill({ contentType: local.endsWith('.js') ? 'text/javascript' : 'text/html', body: fs.readFileSync(local) });
      }
      return route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://p95.test/' + file);
    return { page, context, errors };
  }
  const labels = page => page.$$eval('.jlabels span', s => s.map(x => x.textContent));

  await t.test('before the access code, the hill shows words only', async () => {
    const { page, context, errors } = await open('index.html', false);
    assert.deepStrictEqual(await labels(page), ['Start', 'Halfway', 'Goal']);
    assert.deepStrictEqual(errors, []);
    await context.close();
  });

  await t.test('after it, the hill shows the settings figures', async () => {
    const { page, context, errors } = await open('index.html', true);
    await page.waitForFunction(() => document.getElementById('jStart').textContent !== 'Start');
    assert.deepStrictEqual(await labels(page), ['80.0 start', '75.0 halfway', '70.0 goal']);
    assert.match(await page.textContent('#wHint'), /^Goal: 70\.0 kg$/);
    assert.match(await page.textContent('#mProt'), /\/\d+g$/);
    assert.deepStrictEqual(errors, []);
    await context.close();
  });

  await t.test('the offline page starts empty and draws what the phone holds', async () => {
    const { page, context, errors } = await open('offline.html', false);
    assert.strictEqual(await page.textContent('#trendValue'), 'No weights yet');
    assert.strictEqual(await page.$$eval('#weightChart circle', c => c.length), 0);
    await page.fill('#weight', '78.4');
    await page.dispatchEvent('#weight', 'change');
    assert.strictEqual(await page.textContent('#trendValue'), '78.4 kg latest');
    assert.strictEqual(await page.$$eval('#weightChart circle', c => c.length), 1);
    await page.fill('#date', '2020-01-01');
    await page.dispatchEvent('#date', 'change');
    await page.fill('#weight', '80');
    await page.dispatchEvent('#weight', 'change');
    assert.strictEqual(await page.$$eval('#weightChart circle', c => c.length), 2);
    assert.match(await page.textContent('#trendNote'), /^80 kg first entry → 78\.4 kg latest/);
    assert.ok(!/NaN|Infinity/.test(await page.innerHTML('#weightChart')));
    assert.deepStrictEqual(errors, []);
    await context.close();
  });
});
