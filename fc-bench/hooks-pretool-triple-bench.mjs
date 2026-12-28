// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第六十二轮基准：preToolCall 面认三态应答（覆盖 + 保真同时拿到）
// 判的不只是"解析对不对"，还包括"不该被解析的 stdout（普通日志 / 无 decision 键的 JSON）
// 一根都不许被误判成应答"，以及"三态事件的默认落点仍是覆盖率更高的 preToolCall"。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePermissionAnswer } from '../apps/cli/src/hooks/index.ts';
import { normalizeHooksConfig } from '../apps/cli/src/hooks/interop.ts';
import { makeThunkCasePusher } from '../scripts/lib/selftest-registrant.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cases = [];
const check = makeThunkCasePusher(cases)

const J = (o) => JSON.stringify(o);

// ---------- 解析面：三态全形状 ----------
check('permission=deny → deny', () => {
  const r = parsePermissionAnswer(J({ permission: 'deny' }));
  return r.ok === true && r.decision === 'deny';
});

check('permission=allow → allow', () => {
  const r = parsePermissionAnswer(J({ permission: 'allow' }));
  return r.ok === true && r.decision === 'allow';
});

check('permission=ask → ask', () => {
  const r = parsePermissionAnswer(J({ permission: 'ask' }));
  return r.ok === true && r.decision === 'ask';
});

check('decision 与 permission 同时出现 → decision 优先', () => {
  const r = parsePermissionAnswer(J({ decision: 'deny', permission: 'allow' }));
  return r.ok === true && r.decision === 'deny';
});

check('permission=modify + modifiedInput → modify 带改后输入', () => {
  const r = parsePermissionAnswer(J({ permission: 'modify', modifiedInput: { command: 'echo safe' } }));
  return r.ok === true && r.decision === 'modify' && r.modifiedInput?.command === 'echo safe';
});

check('permission=modify 缺 modifiedInput → 判不可解析，不猜成 allow/deny', () => {
  const r = parsePermissionAnswer(J({ permission: 'modify' }));
  return r.ok === false;
});

check('闭集外的值 → 判不可解析', () => {
  const r = parsePermissionAnswer(J({ permission: 'maybe' }));
  return r.ok === false;
});

check('非 JSON stdout → 判不可解析（由调用方走上下文通道）', () => {
  const r = parsePermissionAnswer('a plain log line');
  return r.ok === false;
});

check('JSON 数组不是对象 → 判不可解析', () => {
  const r = parsePermissionAnswer(J(['deny']));
  return r.ok === false;
});

check('reason 随应答带出', () => {
  const r = parsePermissionAnswer(J({ permission: 'deny', reason: '禁止 shell' }));
  return r.ok === true && r.reason === '禁止 shell';
});

// ---------- 落点：覆盖优先仍是默认 ----------
check('三态事件默认落 preToolCall（覆盖率优先，覆盖窄的问题不靠换落点解决）', () => {
  const r = normalizeHooksConfig({ version: 1, hooks: { beforeShellExecution: [{ command: 'g.sh' }] } });
  return r.config.preToolCall?.length === 1 && r.config.permissionRequest === undefined;
});

check('显式开三态保真后仍可落 permissionRequest（旧开关不被本轮吞掉）', () => {
  const r = normalizeHooksConfig(
    { version: 1, hooks: { beforeShellExecution: [{ command: 'g.sh' }] } },
    undefined,
    { cursorTripleState: true },
  );
  return r.config.permissionRequest?.length === 1;
});

// ---------- 吞吐：解析本身不许成为热路径负担 ----------
check('10000 次 deny 解析 < 60ms', () => {
  const t0 = Date.now();
  for (let i = 0; i < 10000; i += 1) parsePermissionAnswer(J({ permission: 'deny' }));
  return Date.now() - t0 < 60;
});

check('10000 次普通日志解析 < 150ms（非应答路径不因新逻辑变慢）', () => {
  const t0 = Date.now();
  for (let i = 0; i < 10000; i += 1) parsePermissionAnswer('just a log');
  return Date.now() - t0 < 150;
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
const out = { bench: 'hooks-pretool-triple', startedAt: new Date().toISOString(), elapsedMs, pass: passed, total: cases.length, checks: results };
const file = join(__dirname, `hooks-pretool-triple-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`${passed}/${cases.length} in ${elapsedMs}ms -> ${file}`);
for (const r of results) if (!r.ok) console.log('FAIL', r.name, r.msg);
process.exit(passed === cases.length ? 0 : 1);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
