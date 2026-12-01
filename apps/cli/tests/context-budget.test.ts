// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上下文预算分层 —— 判据测试（2026-11-30）。
 *
 * 钉住的是"分区预算 + 压力档 + 单条工具结果上限"的算术契约：
 * 输出预留先扣、份额固定、未采集标 unknown 不编造、地板不为 0、同输入同输出。
 */

import { describe, expect, it } from 'vitest';
import {
  BYTES_PER_TOKEN,
  MAX_OUTPUT_RESERVE_TOKENS,
  MIN_OUTPUT_RESERVE_TOKENS,
  TOOL_RESULT_CAP_MAX_BYTES,
  TOOL_RESULT_CAP_MIN_BYTES,
  bytesToTokens,
  planContextBudget,
  tokensToBytes,
} from '../src/context-budget.js';

describe('planContextBudget', () => {
  it('输出预留按窗口 15% 夹到 [1024, 8192]', () => {
    const big = planContextBudget({ contextLimitTokens: 128_000 });
    expect(big.outputReserveTokens).toBe(MAX_OUTPUT_RESERVE_TOKENS);
    expect(big.usableTokens).toBe(128_000 - MAX_OUTPUT_RESERVE_TOKENS);

    const small = planContextBudget({ contextLimitTokens: 4_000 });
    expect(small.outputReserveTokens).toBe(MIN_OUTPUT_RESERVE_TOKENS);
    expect(small.usableTokens).toBe(4_000 - MIN_OUTPUT_RESERVE_TOKENS);
  });

  it('显式输出预留为 0 时不再扣（合法值，不是"没传"）', () => {
    const plan = planContextBudget({ contextLimitTokens: 20_000, outputReserveTokens: 0 });
    expect(plan.outputReserveTokens).toBe(0);
    expect(plan.usableTokens).toBe(20_000);
  });

  it('未采集的分区标 unknown，不编造 token 数', () => {
    const plan = planContextBudget({ contextLimitTokens: 100_000, messagesTokens: 1_000 });
    expect(plan.sections.system).toMatchObject({ bytes: null, tokens: null, status: 'unknown' });
    expect(plan.sections.tools.status).toBe('unknown');
    expect(plan.sections.memory.status).toBe('unknown');
    expect(plan.sections.messages.status).toBe('ok');
  });

  it('分区目标额度 = 可用窗口 × 固定份额', () => {
    const plan = planContextBudget({ contextLimitTokens: 100_000, outputReserveTokens: 8_000 });
    expect(plan.usableTokens).toBe(92_000);
    expect(plan.sections.system.targetTokens).toBe(Math.floor(92_000 * 0.12));
    expect(plan.sections.tools.targetTokens).toBe(Math.floor(92_000 * 0.18));
    expect(plan.sections.memory.targetTokens).toBe(Math.floor(92_000 * 0.06));
    expect(plan.sections.messages.targetTokens).toBe(Math.floor(92_000 * 0.64));
  });

  it('系统提示远超份额 → over；略超 → tight', () => {
    const over = planContextBudget({
      contextLimitTokens: 100_000,
      systemPromptBytes: 200 * 1024, // ~64k tokens 对 11k 目标
    });
    expect(over.sections.system.status).toBe('over');

    const tight = planContextBudget({
      contextLimitTokens: 100_000,
      systemPromptBytes: Math.floor(11_040 * BYTES_PER_TOKEN * 1.1),
    });
    expect(tight.sections.system.status).toBe('tight');
  });

  it('压力档按 已用/可用 分级', () => {
    const base = { contextLimitTokens: 100_000, outputReserveTokens: 8_000 };
    expect(planContextBudget({ ...base, messagesTokens: 20_000 }).pressure).toBe('calm');
    expect(planContextBudget({ ...base, messagesTokens: 60_000 }).pressure).toBe('warm');
    expect(planContextBudget({ ...base, messagesTokens: 75_000 }).pressure).toBe('hot');
    expect(planContextBudget({ ...base, messagesTokens: 85_000 }).pressure).toBe('critical');
  });

  it('超用不产生负余量：freeTokens / freeBytes 归零', () => {
    const plan = planContextBudget({
      contextLimitTokens: 10_000,
      outputReserveTokens: 1_000,
      messagesTokens: 20_000,
    });
    expect(plan.freeTokens).toBe(0);
    expect(plan.freeBytes).toBe(0);
    expect(plan.pressure).toBe('critical');
  });

  it('单条工具结果上限：余量充足到天花板，余量耗尽落到地板（绝不为 0）', () => {
    const roomy = planContextBudget({ contextLimitTokens: 200_000, messagesTokens: 1_000 });
    expect(roomy.toolResultCapBytes).toBe(TOOL_RESULT_CAP_MAX_BYTES);

    const empty = planContextBudget({ contextLimitTokens: 10_000, messagesTokens: 9_500 });
    expect(empty.toolResultCapBytes).toBe(TOOL_RESULT_CAP_MIN_BYTES);
  });

  it('窗口未知（0 / NaN）不崩：按 1 token 保守并给出明确建议', () => {
    const zero = planContextBudget({ contextLimitTokens: 0 });
    expect(zero.windowTokens).toBe(1);
    expect(zero.advice.some((line) => line.includes('窗口未知'))).toBe(true);
    const nan = planContextBudget({ contextLimitTokens: Number.NaN });
    expect(Number.isFinite(nan.windowTokens)).toBe(true);
  });

  it('critical 时给出一条"先压缩"的建议', () => {
    const plan = planContextBudget({
      contextLimitTokens: 10_000,
      outputReserveTokens: 1_000,
      messagesTokens: 8_600,
    });
    expect(plan.pressure).toBe('critical');
    expect(plan.advice.some((line) => line.includes('压缩'))).toBe(true);
  });

  it('纯函数：同输入两次输出深度相等', () => {
    const input = { contextLimitTokens: 64_000, systemPromptBytes: 4_000, messagesTokens: 30_000 };
    expect(planContextBudget(input)).toEqual(planContextBudget(input));
  });

  it('字节 ↔ token 换算单调且往返不放大', () => {
    expect(bytesToTokens(0)).toBe(0);
    expect(bytesToTokens(-5)).toBe(0);
    expect(bytesToTokens(3_200)).toBe(1_000);
    expect(tokensToBytes(1_000)).toBe(3_200);
    expect(tokensToBytes(bytesToTokens(10_000))).toBeLessThanOrEqual(10_000);
  });
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
