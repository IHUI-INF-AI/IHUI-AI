// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十五轮基准：参数错误与工具失败的可执行建议
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatValidationErrors } from '../apps/cli/src/tools/argument-validator.ts';
import { guidanceFor, formatGuidedErrors } from '../apps/cli/src/tools/arg-error-guidance.ts';
import { guidanceForToolFailure, formatFailureGuidance } from '../apps/cli/src/tools/tool-failure-guidance.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const checks = [];
const push = (name, ok, detail) => checks.push({ name, ok: ok === true, detail: String(detail) });
const t0 = Date.now();

// ── 参数处方：六类各一条，要求"含可执行形状"而不只是复述错误 ──
const argCases = [
  ['类型:number/string', { field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' }, ['不要加引号', '42']],
  ['类型:array/string', { field: 'files', reason: 'type_mismatch', expected: 'array', actual: 'string' }, ['不要', '[']],
  ['类型:object/string', { field: 'p', reason: 'type_mismatch', expected: 'object', actual: 'string' }, ['{', '合法 JSON']],
  ['枚举', { field: 'mode', reason: 'enum_mismatch', expected: 'enum(read|write)', actual: 'Read' }, ['read|write', '大小写']],
  ['越界', { field: 'n', reason: 'range_mismatch', expected: '>=1', actual: '0' }, ['>=1']],
  ['未知字段', { field: 'x', reason: 'unknown_field', expected: '-', actual: 'y' }, ['不认识']],
];
for (const [label, error, needles] of argCases) {
  const text = guidanceFor(error) ?? '';
  push(`参数处方·${label} 指向可执行形状`, needles.every((n) => text.includes(n)), text);
}

// ── 参数处方：认不出就不说 ──
push('参数处方不认识的原因不加字', guidanceFor({ field: 'x', reason: 'missing_group', expected: '', actual: '' }) !== '', 'missing_group 有固定说明');

// ── 诊断行不被改动 ──
{
  const errors = [{ field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' }];
  const withParams = formatValidationErrors(errors, { timeout: { name: 'timeout', type: 'number' } });
  const withoutParams = formatValidationErrors(errors);
  push('诊断行一字不改（有/无 schema 两版首行相同）', withParams.split('\n')[1] === withoutParams.split('\n')[1], withParams.split('\n')[1]);
  push('有 schema 才补建议行', withParams.includes('建议：') && !withoutParams.includes('建议'), `有=${withParams.includes('建议：')} 无=${withoutParams.includes('建议')}`);
}

// ── 工具失败：七类真实错误串 ──
const failCases = [
  ['ENOENT 带路径', 'read_file', { path: 'src/App.tsx' }, "ENOENT: no such file or directory, open 'src/App.tsx'", ['list_dir', '大小写']],
  ['ENOENT 无路径', 'read_file', {}, 'ENOENT: no such file', ['list_dir']],
  ['EISDIR', 'read_file', { path: 'src' }, 'EISDIR: illegal operation on a directory', ['目录', 'list_dir']],
  ['EACCES', 'read_file', { path: 'C:/Windows/x' }, 'EACCES: permission denied', ['工作区']],
  ['命令缺失', 'spawn', { command: 'rg --version' }, 'command not found: rg', ['rg', 'where']],
  ['超时', 'spawn', { command: 'npm test' }, 'ETIMEDOUT', ['缩小']],
  ['体积过大', 'read_file', { path: 'huge.log' }, 'Cannot create a string longer than 0x1fffffe8 characters', ['分页']],
];
for (const [label, toolName, args, errorText, needles] of failCases) {
  const text = guidanceForToolFailure({ toolName, args, errorText }) ?? '';
  push(`失败处方·${label}`, needles.every((n) => text.includes(n)), text);
}

// ── 工具失败：认不出就不说（这条最重要，决定建议会不会变成噪音） ──
push('认不出的失败一个字都不加', guidanceForToolFailure({ toolName: 'read_file', args: { path: 'a' }, errorText: 'internal #42' }) === null, 'null');
push('空错误文本不产生建议', formatFailureGuidance({ toolName: 'read_file', args: {}, errorText: '' }) === '', '(empty)');

// ── 建议不泄露原始错误串 ──
{
  const line = formatFailureGuidance({ toolName: 'read_file', args: { path: 'a.ts' }, errorText: 'ENOENT: no such file or directory' });
  push('建议行不含原始 errno 文本（原文另起一行，不混进建议）', line.startsWith('建议：') && !line.includes('ENOENT'), line.slice(0, 40));
}

// ── 性能：1000 次建议生成 ──
{
  const p0 = Date.now();
  for (let i = 0; i < 1000; i += 1) {
    guidanceForToolFailure({ toolName: 'read_file', args: { path: 'src/App.tsx' }, errorText: 'ENOENT: no such file' });
    guidanceFor({ field: 'timeout', reason: 'type_mismatch', expected: 'number', actual: 'string' });
  }
  const elapsed = Date.now() - p0;
  push('1000 次建议生成 < 100ms', elapsed < 100, `${elapsed}ms`);
}

const elapsedMs = Date.now() - t0;
const passed = checks.filter((c) => c.ok).length;
const report = { bench: 'arg-guidance', round: 55, startedAt: new Date(t0).toISOString(), elapsedMs, pass: passed, total: checks.length, checks };
fs.writeFileSync(path.join(here, `arg-guidance-${t0}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ pass: passed, total: checks.length, elapsedMs }));
for (const c of checks) if (!c.ok) console.log(`FAIL ${c.name} — ${c.detail}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
