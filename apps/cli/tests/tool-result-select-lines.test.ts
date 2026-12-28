// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 进上下文前的行级筛选（第五轮）。
 *
 * 与 `tool-result-focus-block`（第三轮的"被裁段回捞 5 行"）的分工：
 *   - 那份管**单命中**的小补救；
 *   - 这份管**多命中**的主路径 —— 命中行直接进正文，不靠头 40 行撞运气。
 *
 * 六条守门：
 *  ① 多命中 ⇒ 正文直接是命中行 + 邻接上下文 + 头 3 行保护，并标注"已筛选"；
 *  ② 单命中 ⇒ 不筛（走旧回捞路径，逐字节语义不变）；
 *  ③ 无关键词 ⇒ 与不传关键词逐字相同（可回退）；
 *  ④ tail 档 ⇒ 不筛（那是留结局的档）；
 *  ⑤ 总字节 ≤ providerVisibleLimitBytes（硬上限优先于筛得多）；
 *  ⑥ 段间有"省略 N 行"标记（模型对跳过多少行有准确感知）。
 */
import { describe, expect, it } from 'vitest';
import type { ToolResultBudgetContract } from '@ihui/types';

import { applyToolResultBudget } from '../src/tools/index.js';

function budget(over: Partial<ToolResultBudgetContract> = {}): ToolResultBudgetContract {
  return {
    inlineLimitBytes: 3000,
    providerVisibleLimitBytes: 4000,
    policy: 'truncate',
    preview: { bytes: 3500, lines: 40, from: 'head' },
    ...over,
  };
}

/** 150 行、每 6 行一处 TODO（24 处），总字节 ≈ 9KB，必然超预算。 */
function multiHitOutput(): string {
  return Array.from({ length: 150 }, (_, index) =>
    index > 0 && index % 6 === 0
      ? `TODO handle case ${index} in src/module${index}.ts`
      : `line ${index} filler content for the build log output`,
  ).join('\n');
}

describe('tool-result：进上下文前的行级筛选', () => {
  it('多命中 ⇒ 命中行进正文，并标注已按关键词筛选', () => {
    const result = applyToolResultBudget(
      { success: true, output: multiHitOutput() },
      budget(),
      ['TODO'],
    );
    expect(result.output).toContain('已按本次调用关键词筛选最相关行');
    expect(result.output).toContain('TODO handle case 6 in src/module6.ts');
    // 不再附加"被裁剪段回捞"块（命中已在正文）
    expect(result.output).not.toContain('被裁剪段中与本次调用最相关');
  });

  it('命中行带 ±1 行上下文，且保留头 3 行（表头/回显）', () => {
    const result = applyToolResultBudget(
      { success: true, output: multiHitOutput() },
      budget(),
      ['TODO'],
    );
    expect(result.output).toContain('line 5 filler');
    expect(result.output).toContain('line 0 filler');
  });

  it('段间有"省略 N 行"标记', () => {
    const result = applyToolResultBudget(
      { success: true, output: multiHitOutput() },
      budget(),
      ['TODO'],
    );
    expect(result.output).toMatch(/…\[省略 \d+ 行\]/);
  });

  it('单命中 ⇒ 不筛，走旧的回捞路径', () => {
    const oneHit = Array.from({ length: 150 }, (_, index) =>
      index === 90 ? 'FAIL only one hit line' : `line ${index} filler for build`,
    ).join('\n');
    const result = applyToolResultBudget({ success: true, output: oneHit }, budget(), ['FAIL']);
    expect(result.output).toContain('被裁剪段中与本次调用最相关');
    expect(result.output).not.toContain('已按本次调用关键词筛选最相关行');
  });

  it('无关键词 ⇒ 与不传关键词逐字相同（可回退）', () => {
    const withEmpty = applyToolResultBudget({ success: true, output: multiHitOutput() }, budget(), []);
    const withoutArg = applyToolResultBudget({ success: true, output: multiHitOutput() }, budget());
    expect(withEmpty.output).toBe(withoutArg.output);
  });

  it('preview.from=tail ⇒ 不筛（留结局档语义不同）', () => {
    const result = applyToolResultBudget(
      { success: true, output: multiHitOutput() },
      budget({ preview: { bytes: 3500, lines: 40, from: 'tail' } }),
      ['TODO'],
    );
    expect(result.output).not.toContain('已按本次调用关键词筛选最相关行');
    expect(result.output.length).toBeGreaterThan(0);
  });

  it('硬上限优先：筛选路径的总字节（含注记）≤ providerVisibleLimitBytes', () => {
    for (const providerLimit of [1200, 2000, 3000, 4000]) {
      const result = applyToolResultBudget(
        { success: true, output: multiHitOutput() },
        budget({ providerVisibleLimitBytes: providerLimit, preview: { bytes: 3500, lines: 40, from: 'head' } }),
        ['TODO'],
      );
      // 筛选路径单独收口（note 也占字节）；旧裁剪路径维持既有契约（正文 ≤ 上限、note 另计）。
      expect(Buffer.byteLength(result.output, 'utf8')).toBeLessThanOrEqual(providerLimit);
    }
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
