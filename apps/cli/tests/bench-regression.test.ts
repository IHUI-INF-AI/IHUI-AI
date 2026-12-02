// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest';
import {
  evaluateBenchHistory,
  evaluateBenchHistoryGrouped,
  evaluateReadings,
  formatRegressionReport,
  parseReading,
} from '../src/telemetry/bench-regression.js';
import type { BenchReading } from '../src/telemetry/bench-regression.js';

function reading(bench: string, pass: number, total: number, at: string, elapsedMs = 100): BenchReading {
  return { bench, pass, total, at, elapsedMs };
}

/** 带逐条断言的读数：用来验证"掉了哪一条"这条判据 */
function checked(bench: string, at: string, checks: Array<{ name: string; ok: boolean }>): BenchReading {
  const pass = checks.filter((c) => c.ok).length;
  return { bench, pass, total: checks.length, at, elapsedMs: 100, checks };
}

describe('parseReading（第五十三轮）', () => {
  it('兼容现有读数字段（bench/pass/total/elapsedMs/startedAt/round）', () => {
    const parsed = parseReading({ bench: 'freshness', pass: 13, total: 13, elapsedMs: 42, startedAt: '2026-12-01T10:00:00Z', round: 40 });
    expect(parsed).not.toBeNull();
    expect(parsed!.bench).toBe('freshness');
    expect(parsed!.round).toBe(40);
    expect(parsed!.at).toBe('2026-12-01T10:00:00Z');
  });

  it('字段缺失或越界一律返回 null（脏数据不当证据）', () => {
    expect(parseReading({ bench: '', pass: 1, total: 1 })).toBeNull();
    expect(parseReading({ bench: 'x', pass: 1 })).toBeNull();
    expect(parseReading({ bench: 'x', pass: 5, total: 3 })).toBeNull();
    expect(parseReading({ bench: 'x', pass: -1, total: 3 })).toBeNull();
    expect(parseReading({ bench: 'x', pass: 1, total: 0 })).toBeNull();
    expect(parseReading({ bench: 'x', pass: Number.NaN, total: 3 })).toBeNull();
    expect(parseReading(null)).toBeNull();
  });

  it('缺 startedAt 时按最旧参与排序（at 为空串）', () => {
    const parsed = parseReading({ bench: 'x', pass: 1, total: 2 });
    expect(parsed!.at).toBe('');
  });
});

describe('evaluateBenchHistory', () => {
  it('单条读数判 new，不是回归', () => {
    const verdict = evaluateBenchHistory([reading('a', 5, 6, '2026-12-01T00:00:00Z')]);
    expect(verdict.status).toBe('new');
    expect(verdict.detail).toContain('5/6');
  });

  it('比率持平判 ok', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 5, 6, '2026-12-01T00:00:00Z'),
      reading('a', 5, 6, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('ok');
  });

  it('比率上升判 improved，并给出条数差', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 4, 5, '2026-12-01T00:00:00Z'),
      reading('a', 5, 5, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('improved');
    expect(verdict.deltaChecks).toBe(1);
  });

  it('比率下降且分母未变判 regressed', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 13, 13, '2026-12-01T00:00:00Z'),
      reading('a', 11, 13, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('regressed');
    expect(verdict.detail).toContain('13/13 → 11/13');
  });

  it('分母变大、通过条数也增加 ⇒ 判 ok 而非回归（加了更严用例）', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 15, 15, '2026-12-01T00:00:00Z'),
      reading('a', 18, 20, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('ok');
    expect(verdict.scopeChanged).toBe(true);
    expect(verdict.detail).toContain('15→20');
    expect(verdict.detail).toContain('不算回归');
  });

  it('分母变小但比率不变 ⇒ ok', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 20, 20, '2026-12-01T00:00:00Z'),
      reading('a', 18, 18, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('ok');
  });

  it('分母变大且通过条数减少 ⇒ 仍判回归（真的掉了）', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 15, 15, '2026-12-01T00:00:00Z'),
      reading('a', 14, 20, '2026-12-02T00:00:00Z'),
    ]);
    expect(verdict.status).toBe('regressed');
  });

  it('变慢 3 倍以上且绝对值 ≥500ms 才在说明里提示，不改状态', () => {
    const slow = evaluateBenchHistory([
      reading('a', 5, 5, '2026-12-01T00:00:00Z', 100),
      reading('a', 5, 5, '2026-12-02T00:00:00Z', 900),
    ]);
    expect(slow.status).toBe('ok');
    expect(slow.detail).toContain('900ms');

    const fast = evaluateBenchHistory([
      reading('a', 5, 5, '2026-12-01T00:00:00Z', 100),
      reading('a', 5, 5, '2026-12-02T00:00:00Z', 400),
    ]);
    expect(fast.detail).not.toContain('耗时');
  });

  it('best 取"最早达到最高比率"的那条', () => {
    const verdict = evaluateBenchHistory([
      reading('a', 5, 5, '2026-12-03T00:00:00Z'),
      reading('a', 5, 5, '2026-12-01T00:00:00Z'),
      reading('a', 4, 5, '2026-12-04T00:00:00Z'),
    ]);
    expect(verdict.best!.at).toBe('2026-12-01T00:00:00Z');
    expect(verdict.current!.at).toBe('2026-12-04T00:00:00Z');
  });

  it('越界读数判 invalid', () => {
    const verdict = evaluateBenchHistory([reading('a', 5, 3, '2026-12-01T00:00:00Z')]);
    expect(verdict.status).toBe('invalid');
  });
});

describe('分组与报表', () => {
  it('按 bench 名聚合，名字稳定排序', () => {
    const report = evaluateReadings([
      reading('zeta', 1, 2, '2026-12-01T00:00:00Z'),
      reading('alpha', 2, 2, '2026-12-01T00:00:00Z'),
      reading('alpha', 2, 2, '2026-12-02T00:00:00Z'),
    ]);
    expect(report.verdicts.map((v) => v.bench)).toEqual(['alpha', 'zeta']);
    expect(report.summary.ok).toBe(1);
    expect(report.summary.new).toBe(1);
  });

  it('任一条回归 ⇒ 整体 regressed', () => {
    const report = evaluateReadings([
      checked('a', '2026-12-01T00:00:00Z', [{ name: 'x', ok: true }, { name: 'y', ok: true }]),
      checked('a', '2026-12-02T00:00:00Z', [{ name: 'x', ok: true }, { name: 'y', ok: false }]),
      reading('b', 2, 2, '2026-12-02T00:00:00Z'),
    ]);
    expect(report.overallStatus).toBe('regressed');
    expect(report.summary.regressed).toBe(1);
    expect(report.verdicts.find((v) => v.bench === 'a')!.brokenChecks).toEqual(['y']);
  });

  it('有逐条证据时能指出掉的是哪一条，而不只是说比率变了', () => {
    const verdict = evaluateBenchHistory([
      checked('a', '2026-12-01T00:00:00Z', [
        { name: '基线引用', ok: true },
        { name: '越界拒绝', ok: true },
        { name: '水印豁免', ok: true },
      ]),
      checked('a', '2026-12-02T00:00:00Z', [
        { name: '基线引用', ok: true },
        { name: '越界拒绝', ok: false },
        { name: '水印豁免', ok: true },
      ]),
    ]);
    expect(verdict.status).toBe('regressed');
    expect(verdict.brokenChecks).toEqual(['越界拒绝']);
    expect(verdict.detail).toContain('越界拒绝');
  });

  it('空输入 ⇒ 零基准、干净', () => {
    const report = evaluateBenchHistoryGrouped({});
    expect(report.summary.benches).toBe(0);
    expect(report.overallStatus).toBe('clean');
  });

  it('报表把回归项排在最前，默认不列持平项', () => {
    const report = evaluateReadings([
      reading('okbench', 1, 1, '2026-12-01T00:00:00Z'),
      reading('okbench', 1, 1, '2026-12-02T00:00:00Z'),
      checked('badbench', '2026-12-01T00:00:00Z', [{ name: 'x', ok: true }]),
      checked('badbench', '2026-12-02T00:00:00Z', [{ name: 'x', ok: false }]),
    ]);
    const text = formatRegressionReport(report);
    const firstLine = text.split('\n')[1] ?? '';
    expect(firstLine).toContain('badbench');
    expect(text).not.toContain('okbench');
    expect(text).toContain('有回归');
  });

  it('改名表声明过就不再判回归（真实踩过的 freshness 改名）', () => {
    const verdict = evaluateBenchHistory(
      [
        checked('freshness', '2026-12-01T00:00:00Z', [{ name: '原子替换 → inode 变 ⇒ stale', ok: true }]),
        checked('freshness', '2026-12-02T00:00:00Z', [{ name: '原子替换（内容变）⇒ stale', ok: true }]),
      ],
      { aliases: { freshness: { '原子替换 → inode 变 ⇒ stale': '原子替换（内容变）⇒ stale' } } },
    );
    expect(verdict.status).toBe('ok');
    expect(verdict.brokenChecks).toEqual([]);
  });

  it('改名表只对声明过的名字生效，没声明的照样判回归', () => {
    const verdict = evaluateBenchHistory(
      [
        checked('m', '2026-12-01T00:00:00Z', [
          { name: '旧名A', ok: true },
          { name: '旧名B', ok: true },
        ]),
        checked('m', '2026-12-02T00:00:00Z', [
          { name: '新名A', ok: true },
          { name: '旧名B', ok: false },
        ]),
      ],
      { aliases: { m: { 旧名A: '新名A' } } },
    );
    expect(verdict.status).toBe('regressed');
    expect(verdict.brokenChecks).toEqual(['旧名B']);
  });

  it('showOk 打开时列全部', () => {
    const report = evaluateReadings([
      reading('okbench', 1, 1, '2026-12-01T00:00:00Z'),
      reading('okbench', 1, 1, '2026-12-02T00:00:00Z'),
    ]);
    expect(formatRegressionReport(report, { showOk: true })).toContain('okbench');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
