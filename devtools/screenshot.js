// Screenshot real app screens from the Expo web dev server, logging in through the real UI.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2];
const ROUTES = process.argv.slice(3);
const WEB = 'http://127.0.0.1:8081';
const API = 'http://127.0.0.1:8010/api';
const MOBILE = '9811100011';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('  PAGE ERROR:', String(e).slice(0, 200)));

  await page.goto(WEB + '/login', { waitUntil: 'networkidle' });
  await page.getByTestId('mobile-number-input').fill(MOBILE);

  // ask the API for the dev code the console provider just issued
  const otpResp = page.waitForResponse(r => r.url().includes('/auth/request-otp'));
  await page.getByTestId('login-continue-button').click();
  const code = (await (await otpResp).json()).dev_code;

  await page.getByTestId('otp-input-field').fill(code);
  await page.waitForTimeout(3500);
  console.log('logged in, at:', new URL(page.url()).pathname);

  for (const route of ROUTES) {
    const name = route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'index';
    await page.goto(WEB + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    console.log(`${route} -> ${name}.png${overflow > 0 ? `  OVERFLOW ${overflow}px` : ''}`);
  }
  await browser.close();
})();
