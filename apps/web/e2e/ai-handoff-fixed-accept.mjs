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
page.on('dialog', (dialog) => void dialog.accept());
const annotationPosts = [];
page.on('response', (r) => {
  if (r.url().includes('/api/feature-center/documents/annotations') && r.request().method() === 'POST') {
    annotationPosts.push({ url: r.url(), status: r.status() });
  }
});
await page.goto(`${base}/feature-center/documents`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.getByRole('button', { name: /PDF\s*1/ }).first().click();
await page.waitForTimeout(1000);
await page.getByRole('button', { name: '预览' }).first().click();
await page.waitForTimeout(5000);
const pins = page.locator('[data-testid="pdf-annotation-pin"]');
await pins.first().click();
await page.waitForTimeout(1000);
const panel = page.locator('[data-testid="document-annotations-panel"]').first();
const duplicate = panel.locator('[data-annotation-id="8a2d993f-9dc9-48d2-ab1f-2b16073174f7"]');
if (await duplicate.count()) {
  console.log('DELETING-HUMAN-DUPLICATE');
  await duplicate.locator('button[aria-label="删除批注"]').click();
  await page.waitForTimeout(1200);
}
const threadsBefore = await panel.locator('[data-testid="document-annotation-thread"]').count();
console.log('THREADS-BEFORE-HANDOFF', threadsBefore);
const handoff = panel.locator('[data-testid="annotation-ai-handoff"]').first();
console.log('HANDOFF-COUNT', await handoff.count());
await handoff.click();
await page.waitForTimeout(1800);
console.log('ANNOTATION-POSTS-AFTER-HANDOFF', annotationPosts);
const chipText = await page.locator('body').innerText();
console.log('HAS-CONTEXT-CHIP', chipText.includes('上下文引用'));
console.log('HAS-REFERENCE-TEXT', chipText.includes('PDF 第 2 页 · AI 全文') || chipText.includes('PDF 第 1 页 · AI 全文'));
const threadsAfter = await panel.locator('[data-testid="document-annotation-thread"]').count();
console.log('THREADS-AFTER-HANDOFF', threadsAfter);
const list = await api.get(`/api/feature-center/documents/annotations?documentId=${encodeURIComponent(docId)}`);
const body = await list.json();
console.log('SERVER-COUNT', (body.data ?? []).length);
console.log('SERVER-AUTHORS', (body.data ?? []).map((x) => ({ id: x.id, author: x.author, origin: x.origin, label: x.label })));
await page.screenshot({ path: `${out}\\ai-handoff-fixed.png` });
await browser.close();
await api.dispose();
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
