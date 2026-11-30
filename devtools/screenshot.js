/**
 * Screenshot real MandiVista screens from the Expo web dev server.
 *
 *   node devtools/screenshot.js <out-dir> <route> [route...]
 *
 * Logs in through the actual login + OTP UI (the console SMS provider echoes the
 * code back), seeding the demo trader first if the in-memory DB has been reset.
 *
 * React Native Web renders ScrollView as an inner overflow container pinned to the
 * viewport, so Playwright's fullPage capture stops at the fold. Each screen is
 * therefore captured in viewport-sized slices plus a manifest of scroll offsets;
 * run devtools/stitch_screenshots.py on the output directory to join them.
 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = process.argv[2];
const ROUTES = process.argv.slice(3);
const WEB = process.env.MV_WEB || 'http://127.0.0.1:8081';
const API = process.env.MV_API || 'http://127.0.0.1:8010/api';
const MOBILE = '9811100011';
const VIEWPORT = { width: 390, height: 844 };

async function seedAccount() {
  const j = (r) => r.json();
  const otp = await fetch(`${API}/auth/request-otp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: MOBILE }),
  }).then(j);
  const auth = await fetch(`${API}/auth/verify-otp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: MOBILE, code: otp.dev_code }),
  }).then(j);
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.access_token}` };
  const me = await fetch(`${API}/me`, { headers: H }).then(j).catch(() => null);
  if (me?.user?.onboarding_completed) return;

  const { commodities } = await fetch(`${API}/reference/commodities`).then(j);
  const want = ['coriander-seed', 'jeera', 'turmeric', 'mustard', 'soybean', 'fennel'];
  await fetch(`${API}/onboarding`, {
    method: 'POST', headers: H,
    body: JSON.stringify({
      name: 'Sanskar Agrawal', business_name: 'Laxmi Trading Company',
      business_types: ['trader'], state: 'Madhya Pradesh', city: 'Machalpur',
      commodity_ids: commodities.filter((c) => want.includes(c.slug)).map((c) => c.id),
      contacts: [],
    }),
  });
  console.log('seeded demo account');
}

async function capture(page, route) {
  const name = route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'index';
  await page.goto(WEB + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  const warn = overflow > 0 ? `  HORIZONTAL OVERFLOW ${overflow}px` : '';

  const scroller = await page.evaluateHandle(() => {
    let best = null;
    document.querySelectorAll('*').forEach((el) => {
      if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return;
      if (el.scrollHeight <= el.clientHeight + 4) return;
      if (!best || el.scrollHeight > best.scrollHeight) best = el;
    });
    return best;
  });
  const box = await scroller.evaluate((el) => (el ? { sh: el.scrollHeight, ch: el.clientHeight } : null));

  if (!box) {
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    console.log(`${route} -> ${name}.png${warn}`);
    return;
  }

  // The app header sits outside the scroller and is sticky, so it would repeat in
  // every slice. Slice 0 is the full viewport (header included); later slices are
  // clipped to the scroller alone and pasted beneath it.
  const rect = await scroller.boundingBox();
  const step = box.ch - 40;
  const tops = [];
  for (let top = 0; ; top += step) {
    const clamped = Math.min(top, box.sh - box.ch);
    tops.push(clamped);
    if (clamped >= box.sh - box.ch) break;
  }
  for (let i = 0; i < tops.length; i++) {
    await scroller.evaluate((el, top) => { el.scrollTop = top; }, tops[i]);
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(OUT, `${name}__slice${i}.png`),
      ...(i === 0 ? {} : { clip: rect }),
    });
  }
  fs.writeFileSync(
    path.join(OUT, `${name}__manifest.json`),
    JSON.stringify({ tops, scrollHeight: box.sh, clientHeight: box.ch, offsetY: rect.y }),
  );
  await scroller.evaluate((el) => { el.scrollTop = 0; });
  console.log(`${route} -> ${name} (${tops.length} slices, ${box.sh}px)${warn}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await seedAccount();

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  PAGE ERROR:', String(e).slice(0, 200)));

  await page.goto(WEB + '/login', { waitUntil: 'networkidle' });
  await page.getByTestId('mobile-number-input').fill(MOBILE);
  const otpResp = page.waitForResponse((r) => r.url().includes('/auth/request-otp'));
  await page.getByTestId('login-continue-button').click();
  await page.getByTestId('otp-input-field').fill((await (await otpResp).json()).dev_code);
  await page.waitForTimeout(3500);
  console.log('logged in, at:', new URL(page.url()).pathname);

  for (const route of ROUTES) await capture(page, route);
  await browser.close();
})();
