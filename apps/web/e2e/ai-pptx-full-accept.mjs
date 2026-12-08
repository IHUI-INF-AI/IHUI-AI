// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { chromium, request } from '@playwright/test';

const base = 'http://localhost:8801';
const out = 'D:\\DevEnv\\Temp';
const docId = 'file:compliance/materials/AI预审演示-20261127.pptx';
const api = await request.newContext({ baseURL: base });
await api.post('/api/auth/login', { data: { account: 'admin', password: process.env.IHUI_ADMIN_PASSWORD } });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: await api.storageState(),
  viewport: { width: 1600, height: 1100 },
});
const page = await context.newPage();
const events = [];
page.on('response', async (r) => {
  const u = r.url();
  if (u.endsWith('/api/office/review') || u.includes('/api/feature-center/documents/annotations/ai')) {
    let body = '';
    try {
      body = await r.text();
    } catch {}
    events.push({ method: r.request().method(), url: u, status: r.status(), body: body.slice(0, 3500) });
    console.log('EVENT', r.request().method(), r.status(), u);
  }
});
await page.goto(`${base}/feature-center/documents`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
const search = page.locator('input[placeholder*="搜索"]').first();
if (await search.count()) {
  console.log('SEARCH-PLACEHOLDER', await search.getAttribute('placeholder'));
  await search.fill('AI预审演示');
  await page.waitForTimeout(1800);
}
const title = page.getByText('AI预审演示-20261127').first();
console.log('TITLE-COUNT', await title.count());
if (await title.count()) {
  await title.click();
  await page.waitForTimeout(5000);
}
if (!(await page.locator('button[aria-label="AI 全文预审"]').count())) {
  const office = page.getByRole('button', { name: /Office\s*2/ }).first();
  if (await office.count()) {
    console.log('OFFICE-FILTER', await office.count());
    await office.click();
    await page.waitForTimeout(1500);
    const card = page.getByText('AI预审演示-20261127').first();
    const preview = card.locator('xpath=ancestor::*[self::div or self::article][1]').getByRole('button', { name: '预览' }).first();
    if (await preview.count()) await preview.click();
    else await card.click();
    await page.waitForTimeout(5000);
  }
}
const fullBtn = page.locator('button[aria-label="AI 全文预审"]').first();
console.log('FULL-BTN', await fullBtn.count(), await fullBtn.isVisible().catch(() => false));
if (!(await fullBtn.count())) {
  console.log('BODY', (await page.locator('body').innerText()).slice(0, 2500));
}
await page.screenshot({ path: `${out}\\ai-pptx-before.png` });
const reviewWait = page.waitForResponse(
  (r) => r.url().endsWith('/api/office/review') && r.request().method() === 'POST',
  { timeout: 180000 },
);
await fullBtn.click();
console.log('CLICKED-PPTX-FULL');
const review = await reviewWait.catch((e) => {
  console.log('REVIEW-TIMEOUT', String(e).slice(0, 250));
  return null;
});
if (review) console.log('REVIEW-HTTP', review.status(), (await review.text().catch(() => '')).slice(0, 3500));
await page.waitForTimeout(10000);
console.log('PINS', await page.locator('[data-testid="pptx-annotation-pin"]').count());
console.log('PIN-DETAILS', await page.locator('[data-testid="pptx-annotation-pin"]').evaluateAll((els) => els.map((e) => ({ aria: e.getAttribute('aria-label'), text: (e.innerText || '').trim(), shape: e.getAttribute('data-annotation-shape') }))));
await page.screenshot({ path: `${out}\\ai-pptx-after.png` });

const list = await api.get(`/api/feature-center/documents/annotations?documentId=${encodeURIComponent(docId)}`);
console.log('SERVER-ANN', (await list.text()).slice(0, 7000));
const pins = page.locator('[data-testid="pptx-annotation-pin"]');
if ((await pins.count()) > 0) {
  await pins.first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}\\ai-pptx-panel.png` });
}
await browser.close();
await api.dispose();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
