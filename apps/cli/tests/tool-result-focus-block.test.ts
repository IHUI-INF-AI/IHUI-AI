// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 相关性回收（2026-11-30）的四条守门。
 *
 * 背景：`applyToolResultBudget` 是工具结果进模型上下文的唯一裁剪点，此前只留头
 * （preview.from='head'）。build 日志/大 grep 的关键行常在中段，一刀裁掉后模型只能重跑。
 * 现在按「本次调用的短字符串参数」从被裁段回收 ≤5 行 / ≤512B，并如实标注。
 *
 * 四条：
 *  ① 有关键词 + 中段命中 ⇒ 回收；被裁段太小 / 无命中 ⇒ 不回收（不猜片段）；
 *  ② 无关键词 ⇒ 输出与旧行为逐字相同（可回退性）；
 *  ③ 回收块计入 `providerVisibleLimitBytes` 硬上限，绝不越界；
 *  ④ `preview.from='tail'` 不回收（那是留结局的档，语义不同）。
 */

import { describe, expect, it } from 'vitest';
import type { ToolResultBudgetContract } from '@ihui/types';

import { applyToolResultBudget } from '../src/tools/index.js';

function budget(over: Partial<ToolResultBudgetContract> = {}): ToolResultBudgetContract {
  return {
    inlineLimitBytes: 1500,
    providerVisibleLimitBytes: 1200,
    policy: 'truncate',
    preview: { bytes: 1400, lines: 40, from: 'head' },
    ...over,
  };
}

/** 100 行填充 + 第 50 行埋一条失败行，总字节必然远超预算。 */
function bigOutput(): string {
  const filler = 'plain line of build output with nothing interesting';
  const lines = Array.from({ length: 100 }, (_, index) =>
    index === 50 ? 'FAIL src/foo.test.ts: expected 1 to be 2' : filler,
  );
  return lines.join('\n');
}

describe('tool-result：相关性回收', () => {
  it('有关键词且中段命中 ⇒ 回收该行，并标注仍是部分视图', () => {
    const result = applyToolResultBudget({ success: true, output: bigOutput() }, budget(), ['FAIL']);
    expect(result.output).toContain('FAIL src/foo.test.ts: expected 1 to be 2');
    expect(result.output).toContain('被裁剪段中与本次调用最相关');
    expect(result.output).toContain('仍是部分视图');
    // 主文本仍然只有头部（回收块是额外标注，不是把中段全放回来）
    expect(result.output.split('\n').length).toBeLessThan(80);
  });

  it('无关键词 ⇒ 与不传关键词逐字相同（旧行为可回退）', () => {
    const withEmpty = applyToolResultBudget({ success: true, output: bigOutput() }, budget(), []);
    const withoutArg = applyToolResultBudget({ success: true, output: bigOutput() }, budget());
    expect(withEmpty.output).toBe(withoutArg.output);
    expect(withEmpty.output).not.toContain('被裁剪段中与本次调用最相关');
  });

  it('关键词在中段无命中 ⇒ 不回收（不猜片段）', () => {
    const result = applyToolResultBudget({ success: true, output: bigOutput() }, budget(), [
      'zzz-not-present-anywhere',
    ]);
    expect(result.output).not.toContain('被裁剪段中与本次调用最相关');
  });

  it('回收块计入硬上限：输出总字节 ≤ providerVisibleLimitBytes', () => {
    for (const providerLimit of [600, 900, 1200, 2000]) {
      const result = applyToolResultBudget(
        { success: true, output: bigOutput() },
        budget({ providerVisibleLimitBytes: providerLimit, preview: { bytes: 1400, lines: 40, from: 'head' } }),
        ['FAIL'],
      );
      expect(Buffer.byteLength(result.output, 'utf8')).toBeLessThanOrEqual(providerLimit);
    }
  });

  it('preview.from=tail ⇒ 不回收（留结局档语义不同）', () => {
    const result = applyToolResultBudget(
      { success: true, output: bigOutput() },
      budget({ preview: { bytes: 1400, lines: 40, from: 'tail' } }),
      ['FAIL'],
    );
    expect(result.output).not.toContain('被裁剪段中与本次调用最相关');
    expect(result.output.length).toBeGreaterThan(0);
  });

  it('被裁段小于 2KB ⇒ 不回收（小尾巴不值得多一段标注）', () => {
    const small = `${'a'.repeat(1000)}\n${'b'.repeat(300)}`;
    const result = applyToolResultBudget(
      { success: true, output: small },
      budget({ inlineLimitBytes: 1000, providerVisibleLimitBytes: 1200, preview: { bytes: 1100, lines: 5, from: 'head' } }),
      ['b'.repeat(10)],
    );
    expect(result.output).not.toContain('被裁剪段中与本次调用最相关');
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
