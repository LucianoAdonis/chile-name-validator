// Renders the share image and app icons into site/img/. Needs Playwright (dev only):
//   node scripts/brand/render.cjs
const { chromium } = require('playwright');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
(async () => {
  const b = await chromium.launch();
  const og = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await og.goto(`file://${root}/scripts/brand/og.html`);
  await og.waitForTimeout(300);
  await og.screenshot({ path: `${root}/site/img/og.png` });
  for (const [size, name, pad] of [[180, 'apple-touch-icon.png', 0], [192, 'icon-192.png', 0], [512, 'icon-512.png', 0]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<body style="margin:${pad}px;background:#1b2f5e"><img src="file://${root}/site/img/icon.svg" style="width:${size}px;height:${size}px;display:block">`);
    await p.waitForTimeout(100);
    await p.screenshot({ path: `${root}/site/img/${name}` });
  }
  await b.close();
})();
