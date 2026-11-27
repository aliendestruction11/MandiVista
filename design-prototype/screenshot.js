// Captures every prototype screen at 390 and 430 px. Usage: node design-prototype/screenshot.js
const { chromium } = require('playwright');
const path = require('path');
const screens = ['home','market','commodities','commodity-details','connect','profile','ai-analysis'];
const sizes = [{w:390,h:844},{w:430,h:932}];
(async () => {
  const browser = await chromium.launch();
  for (const s of sizes) {
    const ctx = await browser.newContext({ viewport:{width:s.w,height:s.h}, deviceScaleFactor:2 });
    const page = await ctx.newPage();
    for (const name of screens) {
      await page.goto('file://' + path.join(__dirname, name + '.html'));
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await page.screenshot({ path: path.join(__dirname, 'screenshots', `${name}-${s.w}-fold.png`) });
      await page.addStyleTag({ content: '.tabbar{position:static!important}.cta-bar{position:static!important}' });
      await page.screenshot({ path: path.join(__dirname, 'screenshots', `${name}-${s.w}.png`), fullPage: true });
      console.log(name, s.w, overflow > 0 ? `HORIZONTAL OVERFLOW ${overflow}px` : 'ok');
    }
    await ctx.close();
  }
  await browser.close();
})();
