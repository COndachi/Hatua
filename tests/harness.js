// Opens index.html in Chrome with a made-up backend. Nothing leaves this machine
// except the web fonts, and only when fonts are asked for. All numbers are invented.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');

function playwright() {
  for (const name of [process.env.PLAYWRIGHT_CORE, 'playwright-core', 'playwright'].filter(Boolean)) {
    try { return require(name); } catch (e) { /* try the next one */ }
  }
  return null;
}

const TODAY = '2030-03-14';

function makeState(steps, extra) {
  const days = { '2030-03-13': { steps: 6100, waterMl: 0, walks: [], meals: [] } };
  if (steps !== null) days[TODAY] = { steps, waterMl: 0, walks: [], meals: [] };
  return Object.assign({
    settings: { startDate: '2030-03-01', endDate: '2030-06-01', startWeight: 80, goalWeight: 75,
      kcalBudget: 2000, proteinTarget: 120, waterTargetMl: 3000, stepsTarget: 10000 },
    days
  }, extra);
}

// `hour` is the phone's clock (it picks the street picture); the time zone is fixed so it means the same everywhere.
async function open(browser, { steps = 0, width = 390, height = 844, scheme = 'dark', reducedMotion = 'no-preference', fonts = false, hour = 9, noPictures = false, state = null } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion, timezoneId: 'UTC' });
  const server = { state: state || makeState(steps), today: TODAY, failSaves: false };
  await context.addInitScript(() => {
    localStorage.setItem('p95code', 'test-code');
    window.__frames = 0;
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = fn => { window.__frames++; return real(fn); };
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'script.google.com') {
      const body = JSON.parse(route.request().postData() || '{}');
      let ok = true;
      if (body.action === 'quickLog' && body.kind === 'steps') {
        if (server.failSaves) ok = false;
        else {
          const day = server.state.days[server.today] ||= { waterMl: 0, walks: [], meals: [] };
          day.steps = body.value;
        }
      }
      return route.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify(ok ? { ok: true, state: server.state, today: server.today } : { ok: false, error: 'offline' }) });
    }
    if (url.hostname === 'hatua.test') {
      if (noPictures && url.pathname.endsWith('.webp')) return route.fulfill({ status: 404, body: '' });
      const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' }[path.extname(file)];
      return route.fulfill({ contentType: type, body: fs.readFileSync(file) });
    }
    if (fonts && /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  await setHour(page, hour);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://hatua.test/');
  await page.waitForSelector('#gate', { state: 'hidden' });
  await page.waitForFunction(() => document.querySelector('.hw-words b').textContent !== '');
  await settled(page);
  return { page, context, server, errors };
}

const settled = page => page.waitForFunction(() => !document.getElementById('land').hasAttribute('data-moving'), null, { timeout: 8000 });
const walkerX = page => page.$eval('#land', el => Number(el.getAttribute('data-x')));
const words = page => page.$eval('.hw-words', el => [el.querySelector('b').textContent, el.querySelector('span').textContent]);
const setHour = (page, h) => page.clock.setFixedTime(new Date(Date.UTC(2030, 2, 14, h, 0, 0)));
// Waits until the street picture on show has arrived and finished fading in.
const pictured = page => page.waitForFunction(() => { const i = document.querySelector('#land .hw-scene.on'); return i && i.complete && i.naturalWidth > 0 && getComputedStyle(i).opacity === '1'; }, null, { timeout: 8000 });

async function saveSteps(page, value) {
  await page.fill('#stepsToday', String(value));
  await page.press('#stepsToday', 'Enter');
}

module.exports = { playwright, open, settled, walkerX, words, saveSteps, makeState, setHour, pictured, TODAY };
