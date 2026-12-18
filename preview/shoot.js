// Makes the preview screenshots. Every number shown is invented.
// Run from the repository folder: node preview/shoot.js
const h = require('../tests/harness.js');

// A made-up day: one lunch and some water, so the summary is not all zeros.
function sample(steps) {
  const state = h.makeState(steps);
  const day = state.days[h.TODAY];
  if (day) {
    day.waterMl = 1600;
    day.meals = [{ id: 'm1', desc: 'Beans, rice and greens', at: '13:10', kcal: 640, protein: 32, status: 'done' }];
  }
  return state;
}

(async () => {
  const browser = await h.playwright().chromium.launch({ channel: 'chrome', headless: true });
  const shoot = async (name, opts) => {
    const { page, context } = await h.open(browser, Object.assign({ fonts: true, state: sample(opts.steps) }, opts));
    await page.evaluate(() => document.fonts.ready);
    await h.pictured(page);
    await page.waitForTimeout(900);   // the number counting up
    await page.screenshot({ path: `${__dirname}/${name}.jpg`, type: 'jpeg', quality: 82 });
    await context.close();
  };
  for (const [width, height] of [[390, 844], [440, 956]]) {
    // the four streets, chosen by the hour
    await shoot(`${width}-1-kimihurura-morning`, { width, height, hour: 8, steps: 2600 });
    await shoot(`${width}-2-heights-midday`, { width, height, hour: 12, steps: 6400 });
    await shoot(`${width}-3-downtown-after-rain`, { width, height, hour: 16, steps: 8800 });
    await shoot(`${width}-4-kiyovu-evening`, { width, height, hour: 20, steps: 4300 });
    // the edges
    await shoot(`${width}-5-no-steps-yet`, { width, height, hour: 7, steps: null });
    await shoot(`${width}-6-aim-reached`, { width, height, hour: 13, steps: 10000 });
    await shoot(`${width}-7-very-large-count`, { width, height, hour: 21, steps: 987654 });
    await shoot(`${width}-8-reduced-motion`, { width, height, hour: 16, steps: 5200, reducedMotion: 'reduce' });
  }
  await browser.close();
})();
