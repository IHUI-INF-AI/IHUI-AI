// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { chromium, request } from '@playwright/test';
import fs from 'node:fs';

const base = 'http://localhost:8801';
const out = 'D:\\DevEnv\\Temp';
const api = await request.newContext({ baseURL: base });
const login = await api.post('/api/auth/login', { data: { account: 'admin', password: process.env.IHUI_ADMIN_PASSWORD } });
console.log('LOGIN', login.status());
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: await api.storageState(), viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const events = [];
page.on('response', async (r) => {
  const u = r.url();
  if (u.includes('/api/office/review') || u.includes('/annotations/ai')) {
    let body = '';
    try { body = await r.text(); } catch {}
    events.push({ url: u, status: r.status(), body: body.slice(0, 2500) });
    console.log('EVENT', r.request().method(), r.status(), u);
    console.log('EVENT-BODY', body.slice(0, 2500));
  }
});
await page.goto(`${base}/feature-center/documents`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.getByRole('button', { name: /PDF\s*1/ }).first().click();
await page.waitForTimeout(1000);
await page.getByRole('button', { name: '预览' }).first().click();
await page.waitForTimeout(5000);
const aiBtn = page.locator('button[aria-label="AI 预审本页"]').first();
await aiBtn.waitFor({ state: 'visible', timeout: 30000 });
console.log('AI-BUTTON-VISIBLE', await aiBtn.isVisible());
const beforePins = await page.locator('[data-testid="pdf-annotation-pin"]').count();
console.log('PINS-BEFORE', beforePins);
await page.screenshot({ path: `${out}\\ai-review-before.png` });

const reviewWait = page.waitForResponse((r) => r.url().endsWith('/api/office/review') && r.request().method() === 'POST', { timeout: 150000 });
const saveWait = page.waitForResponse((r) => r.url().includes('/api/feature-center/documents/annotations/ai') && r.request().method() === 'POST', { timeout: 150000 });
await aiBtn.click();
console.log('CLICKED-AI-REVIEW');
let reviewResp;
try {
  reviewResp = await reviewWait;
  console.log('REVIEW-HTTP', reviewResp.status());
} catch (e) {
  console.log('REVIEW-TIMEOUT', String(e).slice(0, 300));
}
let saveResp;
try {
  saveResp = await saveWait;
  console.log('SAVE-HTTP', saveResp.status());
} catch (e) {
  console.log('SAVE-TIMEOUT', String(e).slice(0, 300));
}
await page.waitForTimeout(8000);
console.log('PINS-AFTER', await page.locator('[data-testid="pdf-annotation-pin"]').count());
console.log('TOAST-TEXT', await page.locator('body').innerText().then((t) => t.includes('AI 预审') ? 'contains-AI-预审' : 'no-AI-预审'));
console.log('PIN-DETAILS', await page.locator('[data-testid="pdf-annotation-pin"]').evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-annotation-id'), status: e.getAttribute('data-annotation-status'), aria: e.getAttribute('aria-label'), text: (e.innerText || '').trim() }))));
await page.screenshot({ path: `${out}\\ai-review-after.png` });

// Open the annotations panel by clicking the last pin, then capture the AI thread.
const pins = page.locator('[data-testid="pdf-annotation-pin"]');
if (await pins.count() > 0) {
  await pins.nth((await pins.count()) - 1).click();
  await page.waitForTimeout(1500);
}
console.log('PANEL-EXISTS', await page.locator('[data-testid="document-annotations-panel"]').count());
const panel = page.locator('[data-testid="document-annotations-panel"]').first();
if (await panel.count()) {
  console.log('PANEL-TEXT\n' + (await panel.innerText()).slice(0, 3500));
  console.log('THREADS', await panel.locator('[data-testid="document-annotation-thread"]').evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-annotation-id'), status: e.getAttribute('data-annotation-status'), text: (e.innerText || '').trim().slice(0, 500) }))));
}
await page.screenshot({ path: `${out}\\ai-review-panel.png` });

// Persisted server-side annotations for the real PDF.
const docId = 'file:compliance/materials/AI生成内容标识说明-AI智汇社-20261123.pdf';
const ann = await api.get(`/api/feature-center/documents/annotations?documentId=${encodeURIComponent(docId)}`);
const annBody = await ann.text();
console.log('SERVER-ANNOTATIONS-HTTP', ann.status());
console.log('SERVER-ANNOTATIONS', annBody.slice(0, 5000));
fs.writeFileSync(`${out}\\ai-review-events.json`, JSON.stringify(events, null, 2));

await browser.close();
await api.dispose();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
