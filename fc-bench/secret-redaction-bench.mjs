// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十六轮基准：工具结果里的凭据打码
// 目标：证明打码在真实形态样本上"全命中、零误伤、结构不变、幂等"。
// 运行：pnpm -C apps/cli exec tsx '<abs>/fc-bench/secret-redaction-bench.mjs'
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactSecrets, formatRedactionNotice } from '../apps/cli/src/tools/secret-redaction.ts';
import { makeThunkCasePusher } from '../scripts/lib/selftest-registrant.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

const cases = [];
const check = makeThunkCasePusher(cases)

// 1. sk-ant 命中且保留前 6 后 4
check('sk-ant 命中且留头尾', () => {
  const s = 'ANTHROPIC_API_KEY=sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
  const r = redactSecrets(s);
  return r.hits.length === 1 && r.hits[0].kind === 'anthropic-key' && r.text.includes('sk-ant') && !r.text.includes('AbCdEfGhIjKlMnOp');
});

// 2. sk-proj 命中
check('sk-proj 命中', () => {
  const r = redactSecrets('export OPENAI_API_KEY="sk-proj-AbCdEfGhIjKlMnOpQrStUv0123456789"');
  return r.hits.length === 1 && r.hits[0].kind === 'openai-key' && r.text.includes('OPENAI_API_KEY');
});

// 3. ghp 命中
check('ghp 命中', () => {
  const r = redactSecrets('token: ghp_AbCdEfGhIjKlMnOpQrStUvWxYz012345');
  return r.hits.length === 1 && r.hits[0].kind === 'github-token';
});

// 4. github_pat 命中
check('github_pat 命中', () => {
  const r = redactSecrets('GH_TOKEN=github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG');
  return r.hits.length === 1 && r.hits[0].kind === 'github-token';
});

// 5. AKIA 命中
check('AKIA 命中', () => {
  const r = redactSecrets('aws_access_key_id = AKIAIOSFODNN7EXAMPLE');
  return r.hits.length === 1 && r.hits[0].kind === 'aws-access-key';
});

// 6. Bearer 只打 token，前缀保留
check('Bearer 打 token 不打前缀', () => {
  const r = redactSecrets('Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.abc');
  return r.hits.length === 1 && r.hits[0].kind === 'bearer-token' && r.text.startsWith('Authorization: Bearer ') && !r.text.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
});

// 7. PEM 私钥头命中
check('PEM 头命中', () => {
  const r = redactSecrets('-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----');
  return r.hits.length === 1 && r.hits[0].kind === 'private-key' && !r.text.includes('BEGIN RSA PRIVATE KEY');
});

// 8. .env 行结构不变（行数、键名、等号位置）
check('.env 行结构不变', () => {
  const s = 'PORT=8080\nANTHROPIC_API_KEY=sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789\nDEBUG=true\n';
  const r = redactSecrets(s);
  const lines = r.text.split('\n');
  return r.hits.length === 1 && lines.length === 4 && lines[0] === 'PORT=8080' && lines[2] === 'DEBUG=true' && /^ANTHROPIC_API_KEY=/.test(lines[1]);
});

// 9. UUID/hash/base64 零误伤
check('常见长串零误伤', () => {
  const s = [
    'commit 9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c',
    'id=550e8400-e29b-41d4-a716-446655440000',
    'sha256=3f786850e387550fdab836ed7e6dc881de23001b',
    'b64=aGVsbG8gd29ybGQgdGhpcyBpcyBub3QgYSBzZWNyZXQ=',
    'Authorization: Basic dXNlcjpwYXNzd29yZA==',
  ].join('\n');
  const r = redactSecrets(s);
  return r.hits.length === 0 && r.text === s;
});

// 10. 幂等 + 摘要不含原文
check('幂等且摘要干净', () => {
  const s = 'GH_TOKEN=ghp_AbCdEfGhIjKlMnOpQrStUvWxYz012345';
  const r1 = redactSecrets(s);
  const r2 = redactSecrets(r1.text);
  const notice = formatRedactionNotice(r1.hits);
  return r1.hits.length === 1 && r2.hits.length === 0 && r2.text === r1.text && !notice.includes('AbCdEfGhIjKlMnOp') && notice.includes('1');
});

// 11. 多类混合各计各的
check('混合计数', () => {
  const r = redactSecrets('AKIAIOSFODNN7EXAMPLE ghp_AbCdEfGhIjKlMnOpQrStUvWxYz012345 sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789');
  return r.hits.length === 3 && r.hits.map(h => h.kind).join(',') === 'anthropic-key,github-token,aws-access-key';
});

// 12. 空输入安全
check('空输入安全', () => {
  const r = redactSecrets('');
  return r.text === '' && r.hits.length === 0;
});

// 13. 长文本性能（约 500KB）
check('500KB 文本耗时 < 600ms', () => {
  const block = 'PORT=8080\nDEBUG=true\nname=hello world\n'.repeat(12000);
  const t0 = Date.now();
  const r = redactSecrets(block + 'GH_TOKEN=ghp_AbCdEfGhIjKlMnOpQrStUvWxYz012345');
  const ms = Date.now() - t0;
  return r.hits.length === 1 && ms < 600;
});

// 14. 短 Bearer token 不打（低于 20 字符阈值）
check('短 bearer 不误伤', () => {
  const r = redactSecrets('Authorization: Bearer short-token');
  return r.hits.length === 0 && r.text === 'Authorization: Bearer short-token';
});

// 15. 已打码文本重复扫描不二次命中
check('打码后不长出新命中', () => {
  const s = 'a=sk-ant-api03-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789 b=AKIAIOSFODNN7EXAMPLE';
  const r1 = redactSecrets(s);
  const r2 = redactSecrets(r1.text);
  return r1.hits.length === 2 && r2.hits.length === 0;
});

let passed = 0;
const results = [];
const t0 = Date.now();
for (const c of cases) {
  let ok = false; let msg = '';
  try { ok = c.fn() === true; } catch (e) { ok = false; msg = String(e && e.message); }
  if (ok) passed += 1;
  results.push({ name: c.name, ok, msg });
}
const elapsedMs = Date.now() - t0;
const out = {
  bench: 'secret-redaction',
  startedAt: new Date().toISOString(),
  elapsedMs,
  pass: passed,
  total: cases.length,
  checks: results,
};
const file = join(__dirname, `secret-redaction-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`${passed}/${cases.length} in ${elapsedMs}ms -> ${file}`);
for (const r of results) if (!r.ok) console.log('FAIL', r.name, r.msg);
process.exit(passed === cases.length ? 0 : 1);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
