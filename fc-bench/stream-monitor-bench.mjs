// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十七轮基准：后台输出的逐行回喂（Monitor 语义）
// 目标：证明"大批量日志在限额下逐行回喂、增量读取不重复、窗口滑走如实报 gap"。
// 运行：pnpm -C apps/cli exec tsx '<abs>/fc-bench/stream-monitor-bench.mjs'
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clampLine, createLineStream } from '../apps/cli/src/tools/stream-monitor.ts';
import { readTaskDelta, zeroCursor } from '../apps/cli/src/tools/task-delta.ts';
import { makeThunkCasePusher } from '../scripts/lib/selftest-registrant.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cases = [];
const check = makeThunkCasePusher(cases)

// 1. 5000 行按批切完，总行数不丢
check('5000 行批切完整', () => {
  const s = createLineStream({ maxLinesPerBatch: 50 });
  const input = Array.from({ length: 5000 }, (_, i) => `row-${i}`).join('\n') + '\n';
  s.push(input);
  let got = (s.stats().emittedLines);
  let guard = 0;
  while (got < 5000 && guard < 1000) {
    const b = s.flush();
    if (!b) break;
    got = s.stats().emittedLines;
    guard += 1;
  }
  return s.stats().totalLines === 5000 && got === 5000;
});

// 2. 进度条 1000 帧只出 1 行
check('进度条折叠', () => {
  const s = createLineStream();
  const frames = Array.from({ length: 1000 }, (_, i) => `${i}%`).join('\r') + '\n';
  const b = s.push(frames);
  return b !== null && b.lines.length === 1 && b.lines[0] === '999%';
});

// 3. 500KB 单行截断到头尾
check('超长行截断到头尾', () => {
  const r = clampLine('Q'.repeat(500_000), 2000);
  return r.truncated && r.text.length <= 2040 && r.text.includes('[截断');
});

// 4. 增量读取：只出新增 100 行
check('增量只出新增', () => {
  const buf = 'a\n';
  const src1 = { id: 't', status: 'running', totalStdoutChars: buf.length, stdoutBuf: buf, totalStderrChars: 0, stderrBuf: '' };
  const d1 = readTaskDelta(src1, zeroCursor());
  const buf2 = 'a\n' + Array.from({ length: 100 }, (_, i) => `n${i}`).join('\n') + '\n';
  const src2 = { ...src1, totalStdoutChars: buf2.length, stdoutBuf: buf2 };
  const d2 = readTaskDelta(src2, d1.nextCursor, { maxLinesPerBatch: 200 });
  return d2.stdoutLines.length === 100 && d2.stdoutLines[0] === 'n0';
});

// 5. 窗口滑走如实报 gap
check('窗口滑走报 gap', () => {
  const full = 'A'.repeat(1024 * 1024) + '\nlast\n';
  const src = {
    id: 't', status: 'running',
    totalStdoutChars: full.length,
    stdoutBuf: full.slice(-1024 * 1024),
    totalStderrChars: 0, stderrBuf: '',
  };
  const d = readTaskDelta(src, { stdout: 0, stderr: 0 });
  return d.gapStdoutChars > 0 && d.stdoutLines.length >= 0;
});

// 6. 半行不出、补齐后出
check('半行不提前出', () => {
  const src1 = { id: 't', status: 'running', totalStdoutChars: 5, stdoutBuf: 'a\npar', totalStderrChars: 0, stderrBuf: '' };
  const d1 = readTaskDelta(src1, zeroCursor());
  if (d1.stdoutLines.length !== 1) return false;
  const src2 = { ...src1, totalStdoutChars: 10, stdoutBuf: 'a\npartial\n' };
  const d2 = readTaskDelta(src2, d1.nextCursor);
  return d2.stdoutLines.length === 1 && d2.stdoutLines[0] === 'partial';
});

// 7. stderr 独立游标
check('stderr 独立游标', () => {
  const src = { id: 't', status: 'running', totalStdoutChars: 2, stdoutBuf: 'o\n', totalStderrChars: 4, stderrBuf: 'e1\ne2\n' };
  const d = readTaskDelta(src, zeroCursor());
  return d.stdoutLines.length === 1 && d.stderrLines.length === 2;
});

// 8. 幂等：同 cursor 两次结果一致
check('同 cursor 幂等', () => {
  const src = { id: 't', status: 'running', totalStdoutChars: 9, stdoutBuf: 'a\nb\nc\nd\n', totalStderrChars: 0, stderrBuf: '' };
  const c = zeroCursor();
  return JSON.stringify(readTaskDelta(src, c)) === JSON.stringify(readTaskDelta(src, c));
});

// 9. 性能：5000 行切分 < 50ms
check('5000 行切分 < 50ms', () => {
  const t0 = Date.now();
  const s = createLineStream({ maxLinesPerBatch: 100 });
  s.push(Array.from({ length: 5000 }, (_, i) => `line-${i}`).join('\n') + '\n');
  for (let i = 0; i < 60; i += 1) s.flush();
  return Date.now() - t0 < 50;
});

// 10. 限额后游标接得上（不丢不重）
check('限额后游标连续', () => {
  const lines = Array.from({ length: 120 }, (_, i) => `v${i}`).join('\n') + '\n';
  const src = { id: 't', status: 'running', totalStdoutChars: lines.length, stdoutBuf: lines, totalStderrChars: 0, stderrBuf: '' };
  const d1 = readTaskDelta(src, zeroCursor(), { maxLinesPerBatch: 60 });
  const d2 = readTaskDelta(src, d1.nextCursor, { maxLinesPerBatch: 60 });
  return d1.stdoutLines.length === 60 && d2.stdoutLines[0] === 'v60' && d2.stdoutLines.length === 60;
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
const out = { bench: 'stream-monitor', startedAt: new Date().toISOString(), elapsedMs, pass: passed, total: cases.length, checks: results };
const file = join(__dirname, `stream-monitor-${Date.now()}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`${passed}/${cases.length} in ${elapsedMs}ms -> ${file}`);
for (const r of results) if (!r.ok) console.log('FAIL', r.name, r.msg);
process.exit(passed === cases.length ? 0 : 1);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
