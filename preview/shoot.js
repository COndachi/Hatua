// Makes the preview screenshots. Every number shown is invented.
// Run from the repository folder: node preview/shoot.js
const h = require('../tests/harness.js');
(async () => {
  const browser = await h.playwright().chromium.launch({ channel: 'chrome', headless: true });
  for (const [width, height] of [[390, 844], [440, 956]]) {
    for (const scheme of ['light', 'dark']) {
      for (const steps of [1800, 6400, 11500]) {
        const { page, context } = await h.open(browser, { steps, width, height, scheme, fonts: true });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${__dirname}/${scheme}-${width}-${steps}.png` });
        await context.close();
      }
    }
  }
  // the start and the far end, close up
  for (const scheme of ['light', 'dark']) {
    for (const steps of [0, 4200, 8800, 10000, 25000]) {
      const { page, context } = await h.open(browser, { steps, scheme, fonts: true });
      await page.waitForTimeout(1200);
      await page.locator('#land').screenshot({ path: `${__dirname}/scene-${scheme}-${steps}.png` });
      await context.close();
    }
  }
  await browser.close();
})();
