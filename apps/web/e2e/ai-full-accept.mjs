// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { chromium, request } from '@playwright/test';

const base = 'http://localhost:8801';
const out = 'D:\\DevEnv\\Temp';
const docId = 'file:compliance/materials/AI生成内容标识说明-AI智汇社-20261123.pdf';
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
    events.push({ method: r.request().method(), url: u, status: r.status(), body: body.slice(0, 4000) });
    console.log('EVENT', r.request().method(), r.status(), u);
  }
});
await page.goto(`${base}/feature-center/documents`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.getByRole('button', { name: /PDF\s*1/ }).first().click();
await page.waitForTimeout(1000);
await page.getByRole('button', { name: '预览' }).first().click();
await page.waitForTimeout(5000);
const fullBtn = page.locator('button[aria-label="AI 全文预审"]').first();
console.log('FULL-BTN', await fullBtn.count(), await fullBtn.isVisible());
const before = await page.locator('[data-testid="pdf-annotation-pin"]').count();
console.log('PINS-BEFORE', before);
await page.screenshot({ path: `${out}\\ai-full-before.png` });

const reviewWait = page.waitForResponse(
  (r) => r.url().endsWith('/api/office/review') && r.request().method() === 'POST',
  { timeout: 180000 },
);
await fullBtn.click();
console.log('CLICKED-FULL');
const review = await reviewWait.catch((e) => {
  console.log('REVIEW-TIMEOUT', String(e).slice(0, 250));
  return null;
});
if (review) {
  const txt = await review.text().catch(() => '');
  console.log('REVIEW-HTTP', review.status(), txt.slice(0, 4000));
}
await page.waitForTimeout(12000);
console.log('PINS-AFTER', await page.locator('[data-testid="pdf-annotation-pin"]').count());
console.log('PIN-DETAILS', await page.locator('[data-testid="pdf-annotation-pin"]').evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-annotation-id'), status: e.getAttribute('data-annotation-status'), aria: e.getAttribute('aria-label'), text: (e.innerText || '').trim() }))));
await page.screenshot({ path: `${out}\\ai-full-after.png` });

// Open the latest AI pin (last pin) and capture the panel / handoff state.
const pins = page.locator('[data-testid="pdf-annotation-pin"]');
if ((await pins.count()) > 0) {
  await pins.last().click();
  await page.waitForTimeout(1200);
}
const panel = page.locator('[data-testid="document-annotations-panel"]').first();
console.log('PANEL-TEXT\n' + (await panel.innerText()).slice(0, 5000));
console.log('AI-THREADS', await panel.locator('[data-testid="document-annotation-thread"]').evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-annotation-id'), text: (e.innerText || '').slice(0, 1000) }))));
await page.screenshot({ path: `${out}\\ai-full-panel.png` });

// Handoff to the main AI composer.
const handoff = panel.locator('[data-testid="annotation-ai-handoff"]').first();
console.log('HANDOFF-COUNT', await handoff.count());
if (await handoff.count()) {
  await handoff.click();
  await page.waitForTimeout(1000);
  const composerText = await page.locator('textarea').evaluateAll((els) => els.map((e) => ({ placeholder: e.getAttribute('placeholder'), value: e.value })).filter((e) => e.value));
  console.log('COMPOSERS', JSON.stringify(composerText, null, 2));
  await page.screenshot({ path: `${out}\\ai-full-handoff.png` });
}

const list = await api.get(`/api/feature-center/documents/annotations?documentId=${encodeURIComponent(docId)}`);
console.log('SERVER-ANN', (await list.text()).slice(0, 9000));
await browser.close();
await api.dispose();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
