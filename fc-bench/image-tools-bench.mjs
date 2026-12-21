// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第六十一轮基准：图像生成入口的响应解析（纯函数面，不打网络）
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_IMAGES_PER_CALL, MAX_INLINE_B64_BYTES, parseImageResponse } from '../apps/cli/src/tools/image-tools.ts';
import { makeThunkCasePusher } from '../scripts/lib/selftest-registrant.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cases = [];
const check = makeThunkCasePusher(cases)

check('url 条目被收下', () => {
  const r = parseImageResponse({ created: 1, data: [{ url: 'https://x/y.png' }] });
  return r.data.length === 1 && r.data[0].url === 'https://x/y.png';
});

check('b64_json 条目被收下', () => {
  const r = parseImageResponse({ data: [{ b64_json: 'AAAA' }] });
  return r.data.length === 1 && r.data[0].b64 === 'AAAA';
});

check('两种都没有的条目被跳过', () => {
  const r = parseImageResponse({ data: [{ revised_prompt: 'text only' }] });
  return r.data.length === 0;
});

check('没有 data 数组判错', () => {
  return parseImageResponse({ created: 1 }).error.includes('没有 data');
});

check('非对象响应判错', () => {
  return parseImageResponse('nope').error.includes('不是对象');
});

check('revised_prompt 被带出', () => {
  const r = parseImageResponse({ data: [{ url: 'u', revised_prompt: 'rp' }] });
  return r.data[0].revisedPrompt === 'rp';
});

check('张数上限是 8', () => {
  return MAX_IMAGES_PER_CALL === 8;
});

check('单张落盘上限是 8MB', () => {
  return MAX_INLINE_B64_BYTES === 8 * 1024 * 1024;
});

let passed = 0;
const failures = [];
const t0 = Date.now();
for (const c of cases) {
  try {
    if (c.fn()) passed += 1;
    else failures.push(c.name);
  } catch (err) {
    failures.push(`${c.name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}
const ms = Date.now() - t0;
const out = join(__dirname, `image-tools-${Date.now()}.json`);
writeFileSync(out, JSON.stringify({ total: cases.length, passed, ms, failures }, null, 2) + '\n');
console.log(`${passed}/${cases.length} in ${ms}ms -> ${out}`);
if (failures.length) console.log(failures.join('\n'));
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
