// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 第五十三轮基准：基准读数的回归闸
// 跑法：pnpm -C apps/cli exec tsx '<绝对路径>\fc-bench\bench-regression-bench.mjs'
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  brokenChecksBetween,
  evaluateBenchHistory,
  evaluateReadings,
  formatRegressionReport,
  parseReading,
} from '../apps/cli/src/telemetry/bench-regression.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const checks = [];
const push = (name, ok, detail) => checks.push({ name, ok: ok === true, detail: String(detail) });
const t0 = Date.now();

// ── 真实读数：把 fc-bench 里的历史快照全部读进来 ──────────
const files = fs.readdirSync(here).filter((f) => f.endsWith('.json'));
const readings = [];
let unparsed = 0;
for (const file of files) {
  try {
    const json = JSON.parse(fs.readFileSync(path.join(here, file), 'utf8'));
    const parsed = parseReading(json, file);
    if (parsed) readings.push(parsed);
    else unparsed += 1;
  } catch {
    unparsed += 1;
  }
}
push('真实读数可解析', readings.length >= 18,
  `${files.length} 个 JSON → 解析成功 ${readings.length}，无法解析 ${unparsed}`);
push('解析后 bench 名唯一到个位数', new Set(readings.map((r) => r.bench)).size >= 10 && new Set(readings.map((r) => r.bench)).size <= 25,
  `${new Set(readings.map((r) => r.bench)).size} 个不同基准名`);

// ── 真实聚合判定 ─────────────────────────────────────────
{
  const report = evaluateReadings(readings);
  const line = formatRegressionReport(report, { showOk: false });
  push('真实历史能给出整体结论', (report.overallStatus === 'clean' || report.overallStatus === 'regressed') && line.startsWith('[基准回归]'),
    line.split('\n')[0]);
  push('报表标题计数自洽',
    report.summary.improved + report.summary.ok + report.summary.regressed + report.summary.new + report.summary.invalid === report.summary.benches,
    `改进 ${report.summary.improved} / 持平 ${report.summary.ok} / 回归 ${report.summary.regressed} / 新增 ${report.summary.new} / 非法 ${report.summary.invalid} = ${report.summary.benches}`);
  push('每个 verdict 都带得走的读数', report.verdicts.every((v) => v.current !== null || v.status === 'invalid'),
    `${report.verdicts.filter((v) => v.current === null).length} 条无当前读数`);
}

// ── 真实历史里的"疑似回归"经核实是改名 ───────────────────
{
  const before = evaluateReadings(readings);
  const after = evaluateReadings(readings, {
    aliases: { freshness: { '原子替换 → inode 变 ⇒ stale': '原子替换（内容变）⇒ stale' } },
  });
  push(
    '真实历史里唯一那条回归经核实是用例改名（别名表能消除）',
    before.summary.regressed >= 1 && after.summary.regressed === 0 && after.overallStatus === 'clean',
    `别名前 回归 ${before.summary.regressed}（${before.verdicts.find((v) => v.status === 'regressed')?.bench ?? '-'}），别名后 回归 ${after.summary.regressed}`,
  );
}

// ── 逐条证据：掉了哪一条 ──────────────────────────────────
{
  const base = { bench: 'x', pass: 3, total: 3, elapsedMs: 10, at: '2026-12-01T00:00:00Z',
    checks: [{ name: '基线引用', ok: true }, { name: '越界拒绝', ok: true }, { name: '水印豁免', ok: true }] };
  const now = { bench: 'x', pass: 2, total: 3, elapsedMs: 10, at: '2026-12-02T00:00:00Z',
    checks: [{ name: '基线引用', ok: true }, { name: '越界拒绝', ok: false }, { name: '水印豁免', ok: true }] };
  const broken = brokenChecksBetween(base, now);
  const verdict = evaluateBenchHistory([base, now]);
  push('逐条证据指出具体用例', broken.length === 1 && broken[0] === '越界拒绝' && verdict.status === 'regressed' && verdict.detail.includes('越界拒绝'),
    `${broken.join(',')} ／ ${verdict.detail}`);
}

// ── 分母变化不算回归（构造） ──────────────────────────────
{
  const verdict = evaluateBenchHistory([
    { bench: 'y', pass: 15, total: 15, elapsedMs: 10, at: '2026-12-01T00:00:00Z' },
    { bench: 'y', pass: 18, total: 20, elapsedMs: 10, at: '2026-12-02T00:00:00Z' },
  ]);
  push('分母变大、通过条数增加 ⇒ 不算回归', verdict.status === 'ok' && verdict.scopeChanged === true && verdict.detail.includes('不算回归'),
    verdict.detail);
}

// ── 基线取"最早达到最高比率"（构造） ─────────────────────
{
  const verdict = evaluateBenchHistory([
    { bench: 'z', pass: 5, total: 5, elapsedMs: 10, at: '2026-12-03T00:00:00Z' },
    { bench: 'z', pass: 5, total: 5, elapsedMs: 10, at: '2026-12-01T00:00:00Z' },
    { bench: 'z', pass: 4, total: 5, elapsedMs: 10, at: '2026-12-04T00:00:00Z' },
  ]);
  push('基线取最早达到最高比率的那条', verdict.best.at === '2026-12-01T00:00:00Z' && verdict.current.at === '2026-12-04T00:00:00Z',
    `best=${verdict.best.at} current=${verdict.current.at}`);
}

// ── 脏数据不进基线 ───────────────────────────────────────
{
  push('脏读数不进基线',
    parseReading({ bench: '', pass: 1, total: 1 }) === null &&
    parseReading({ bench: 'x', pass: 5, total: 3 }) === null &&
    parseReading({ bench: 'x', pass: 1, total: 0 }) === null,
    '空名/越界/分母 0 全部 null');
  const bad = evaluateBenchHistory([
    { bench: 'w', pass: 5, total: 3, elapsedMs: 10, at: '2026-12-01T00:00:00Z', checks: [{ name: 'a', ok: true }] },
  ]);
  push('越界读数判 invalid', bad.status === 'invalid', bad.detail);
}

// ── 报表排序 ─────────────────────────────────────────────
{
  const report = evaluateReadings([
    { bench: 'zzz-ok', pass: 1, total: 1, elapsedMs: 10, at: '2026-12-01T00:00:00Z' },
    { bench: 'zzz-ok', pass: 1, total: 1, elapsedMs: 10, at: '2026-12-02T00:00:00Z' },
    { bench: 'aaa-bad', pass: 1, total: 1, elapsedMs: 10, at: '2026-12-01T00:00:00Z', checks: [{ name: 'k', ok: true }] },
    { bench: 'aaa-bad', pass: 1, total: 1, elapsedMs: 10, at: '2026-12-02T00:00:00Z', checks: [{ name: 'k', ok: false }] },
  ]);
  const text = formatRegressionReport(report);
  const rows = text.split('\n').slice(1);
  push('回归项排在最前、持平项默认不列', rows[0].includes('aaa-bad') && !text.includes('zzz-ok'),
    rows[0] ?? '(空)');
}

// ── 性能：1000 条读数 ────────────────────────────────────
{
  const many = [];
  for (let i = 0; i < 1000; i += 1) {
    many.push({ bench: `b${i % 20}`, pass: 5 + (i % 3), total: 8, elapsedMs: 100 + (i % 50), at: new Date(2026, 0, 1 + (i % 30)).toISOString() });
  }
  const p0 = Date.now();
  for (let i = 0; i < 20; i += 1) evaluateReadings(many);
  const elapsed = Date.now() - p0;
  push('1000 条读数 × 20 次 < 400ms', elapsed < 400, `${elapsed}ms`);
}

const elapsedMs = Date.now() - t0;
const passed = checks.filter((c) => c.ok).length;
const report = { bench: 'bench-regression', round: 53, startedAt: new Date(t0).toISOString(), elapsedMs, pass: passed, total: checks.length, checks };
const out = path.join(here, `bench-regression-${t0}.json`);
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ pass: passed, total: checks.length, elapsedMs, out }));
for (const c of checks) if (!c.ok) console.log(`FAIL ${c.name} — ${c.detail}`);
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
