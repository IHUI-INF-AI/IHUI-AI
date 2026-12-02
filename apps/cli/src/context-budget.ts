// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上下文预算分层（context budget plan，2026-11-30）。
 *
 * 为什么需要它：本仓已有压缩（V1/V2）、熔断、比例触发，但全仓**没有一个地方回答**
 * "这一轮的窗口被谁吃掉了" —— 系统提示、工具 schema、记忆注入、消息历史各占多少，
 * 是否已经进入紧张态，单条工具结果还能给多大。缺了这层，工具结果上限只能写死
 * （各工具 providerVisibleLimitBytes 固定 8K/16K/32K），窗口紧张时不会自己收紧。
 *
 * 本模块只做规划（纯函数、零副作用），不改任何既有预算契约：
 *   - 分区份额固定（system 12% / tools 18% / memory 6% / messages 64%）；
 *   - 输出预留优先从窗口里扣（provider 的 input 与 output 共享同一窗口）；
 *   - 压力档按"已用 / 可用"分级（calm < 0.60 ≤ warm < 0.75 ≤ hot < 0.88 ≤ critical）；
 *   - 单条工具结果建议上限由**剩余额度**派生（按每轮典型 4 次工具调用摊），
 *     并有 2KB 地板 —— 紧张也绝不给 0（给 0 等于让模型看不见工具结果）。
 *
 * 字节换 token 用 3.2（中文为主的项目取偏保守值；比英文 4.0 更悲观，宁可高估）。
 */

import { DEFAULT_TARGET_RATIO, DEFAULT_TRIGGER_RATIO } from '@ihui/context-compaction'

/** 分区份额（合计 1.0）。messages 实际值由调用方给，份额只用于判"是否超配"。 */
export const CONTEXT_SECTION_SHARES = {
  system: 0.12,
  tools: 0.18,
  memory: 0.06,
  messages: 0.64,
} as const;

/** 字节 → token 的保守换算（中文一字约 1.5~2 token，取 3.2 字节/token 偏悲观）。 */
export const BYTES_PER_TOKEN = 3.2;

/** 一轮里典型工具调用次数：剩余额度按它摊成"单条上限"。 */
export const TYPICAL_TOOL_CALLS_PER_TURN = 4;

/** 单条工具结果上限的地板与天花板（地板 > 0 是硬纪律：紧张不等于让模型看不见） */
export const TOOL_RESULT_CAP_MIN_BYTES = 2048;
export const TOOL_RESULT_CAP_MAX_BYTES = 32 * 1024;

/** 输出预留：窗口的 15%，夹在 [1024, 8192] */
export const OUTPUT_RESERVE_RATIO = 0.15;
export const MIN_OUTPUT_RESERVE_TOKENS = 1024;
export const MAX_OUTPUT_RESERVE_TOKENS = 8192;

/** 压力档阈值（已用 tokens / 可用 tokens） */
export const PRESSURE_WARM_RATIO = DEFAULT_TARGET_RATIO
export const PRESSURE_HOT_RATIO = 0.75
export const PRESSURE_CRITICAL_RATIO = DEFAULT_TRIGGER_RATIO

/** 超配判定容差：实际超出目标 35% 才判 over，超一点只是 tight */
export const SECTION_OVER_TOLERANCE = 1.35;

export type BudgetPressure = 'calm' | 'warm' | 'hot' | 'critical';
export type SectionStatus = 'ok' | 'tight' | 'over' | 'unknown';

export interface ContextBudgetInput {
  /** 模型窗口（tokens）。未知传 0 —— 计划会给 1 的窗口并明确标注"窗口未知" */
  contextLimitTokens: number;
  /** 输出预留；不传按窗口 15% 夹在 [1024,8192] */
  outputReserveTokens?: number;
  /** 系统提示字节数；null/不传 = 未采集（展示为 unknown，不编造） */
  systemPromptBytes?: number | null;
  /** 工具 schema 常驻面字节数；null/不传 = 未采集 */
  toolsSchemaBytes?: number | null;
  /** 记忆注入段字节数；null/不传 = 未采集 */
  memoryBytes?: number | null;
  /** 消息历史的实际 token 数（调用方用 estimateMessagesTokens 给） */
  messagesTokens?: number;
}

export interface SectionPlan {
  /** 字节数；null = 未采集 */
  bytes: number | null;
  /** token 数；null = 未采集 */
  tokens: number | null;
  /** 该分区份额（0~1） */
  share: number;
  /** 该分区本轮目标 token 额度 */
  targetTokens: number;
  status: SectionStatus;
}

export interface ContextBudgetPlan {
  windowTokens: number;
  outputReserveTokens: number;
  /** 扣掉输出预留后真正能放输入的上限 */
  usableTokens: number;
  sections: {
    system: SectionPlan;
    tools: SectionPlan;
    memory: SectionPlan;
    messages: SectionPlan;
  };
  /** 四个分区已用 token 合计 */
  usedTokens: number;
  freeTokens: number;
  freeBytes: number;
  pressure: BudgetPressure;
  /** 单条工具结果建议上限（字节，落在 [2048, 32768]） */
  toolResultCapBytes: number;
  /** 人话建议（按压力档与超配分区生成，最多 3 条） */
  advice: string[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeInt(value: number): number {
  return Number.isFinite(value) ? Math.floor(value) : 0;
}

/** 字节 → token（3.2 字节/token，四舍五入到整数） */
export function bytesToTokens(bytes: number): number {
  if (!Number.isFinite(bytes) || bytes <= 0) return 0;
  return Math.round(bytes / BYTES_PER_TOKEN);
}

/** token → 字节 */
export function tokensToBytes(tokens: number): number {
  if (!Number.isFinite(tokens) || tokens <= 0) return 0;
  return Math.floor(tokens * BYTES_PER_TOKEN);
}

function planSection(bytes: number | null | undefined, share: number, usableTokens: number): SectionPlan {
  const targetTokens = Math.floor(usableTokens * share);
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return { bytes: null, tokens: null, share, targetTokens, status: 'unknown' };
  }
  const tokens = bytesToTokens(bytes);
  let status: SectionStatus;
  if (tokens > targetTokens * SECTION_OVER_TOLERANCE) status = 'over';
  else if (tokens > targetTokens) status = 'tight';
  else status = 'ok';
  return { bytes, tokens, share, targetTokens, status };
}

/**
 * 规划本轮上下文预算。纯函数：同样的输入永远同样的输出，不读环境、不碰磁盘。
 */
export function planContextBudget(input: ContextBudgetInput): ContextBudgetPlan {
  const windowTokens = Math.max(1, normalizeInt(input.contextLimitTokens));
  const windowKnown = Number.isFinite(input.contextLimitTokens) && input.contextLimitTokens > 0;

  const requestedReserve = input.outputReserveTokens;
  const outputReserveTokens =
    typeof requestedReserve === 'number' && Number.isFinite(requestedReserve)
      ? Math.max(0, Math.floor(requestedReserve))
      : Math.floor(
          clamp(windowTokens * OUTPUT_RESERVE_RATIO, MIN_OUTPUT_RESERVE_TOKENS, MAX_OUTPUT_RESERVE_TOKENS),
        );

  const usableTokens = Math.max(1, windowTokens - outputReserveTokens);

  const system = planSection(input.systemPromptBytes, CONTEXT_SECTION_SHARES.system, usableTokens);
  const tools = planSection(input.toolsSchemaBytes, CONTEXT_SECTION_SHARES.tools, usableTokens);
  const memory = planSection(input.memoryBytes, CONTEXT_SECTION_SHARES.memory, usableTokens);
  const messageTokens = Math.max(0, normalizeInt(input.messagesTokens ?? 0));
  const messages: SectionPlan = {
    bytes: tokensToBytes(messageTokens),
    tokens: messageTokens,
    share: CONTEXT_SECTION_SHARES.messages,
    targetTokens: Math.floor(usableTokens * CONTEXT_SECTION_SHARES.messages),
    status:
      messageTokens > Math.floor(usableTokens * CONTEXT_SECTION_SHARES.messages) * SECTION_OVER_TOLERANCE
        ? 'over'
        : messageTokens > Math.floor(usableTokens * CONTEXT_SECTION_SHARES.messages)
          ? 'tight'
          : 'ok',
  };

  const usedTokens =
    (system.tokens ?? 0) + (tools.tokens ?? 0) + (memory.tokens ?? 0) + messageTokens;
  const freeTokens = Math.max(0, usableTokens - usedTokens);
  const freeBytes = tokensToBytes(freeTokens);

  const ratio = usableTokens > 0 ? usedTokens / usableTokens : 1;
  let pressure: BudgetPressure;
  if (ratio >= PRESSURE_CRITICAL_RATIO) pressure = 'critical';
  else if (ratio >= PRESSURE_HOT_RATIO) pressure = 'hot';
  else if (ratio >= PRESSURE_WARM_RATIO) pressure = 'warm';
  else pressure = 'calm';

  const toolResultCapBytes = clamp(
    Math.floor(freeBytes / TYPICAL_TOOL_CALLS_PER_TURN),
    TOOL_RESULT_CAP_MIN_BYTES,
    TOOL_RESULT_CAP_MAX_BYTES,
  );

  const advice: string[] = [];
  if (!windowKnown) {
    advice.push('模型窗口未知：容量按 1 token 保守计算，请确认模型 id 能解析到窗口后再依赖本计划。');
  }
  if (pressure === 'critical') {
    advice.push('已到压缩线附近：先压缩历史再继续，或把本轮工具结果收紧到 cap 以下。');
  } else if (pressure === 'hot') {
    advice.push('窗口已偏紧：工具结果按单条上限收口，避免一次性灌入整文件。');
  }
  for (const [label, section] of [
    ['系统提示', system],
    ['工具 schema', tools],
    ['记忆注入', memory],
  ] as const) {
    if (section.status === 'over') advice.push(`${label}超配（${section.tokens} tokens > 目标 ${section.targetTokens}）：优先瘦身这一块。`);
  }
  return {
    windowTokens,
    outputReserveTokens,
    usableTokens,
    sections: { system, tools, memory, messages },
    usedTokens,
    freeTokens,
    freeBytes,
    pressure,
    toolResultCapBytes,
    advice: advice.slice(0, 3),
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
