// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Compaction V2 — 参考行业 Agent 框架上下文压缩设计理念的压缩模块。
 *
 * 平台独占:CLI 专用(不影响 API / Web / 其他端)。
 *
 * 核心策略(做减法,不引入新依赖,不扩展 ChatMessage 类型):
 *   - selectTurnsToCompact:反向遍历找 split point,tool-pair safe boundary 对齐
 *   - shouldCompact:百分比阈值触发(默认 0.88,跨端统一)
 *   - isDegenerateSummary:退化摘要检测(默认 < 500 字符视为退化)
 *   - reductionGuard:压缩后 token > before * 0.8 则拒绝
 *   - sampleWithRetry:瞬态错误重试(指数退避 1s/2s/4s),确定性错误不重试
 *   - CompactionSampler:host 注入的 LLM 调用接口
 *   - compressContextV2:主入口,失败时 fallback 到现有 compressContextIfNeeded
 *
 * 复用 context.ts 的 estimateTokens / estimateMessagesTokens / compressContextIfNeeded(只读 import,不修改)。
 */

import { sleep } from '@ihui/shared/utils/async'
import {
  estimateTokens,
  estimateMessagesTokens,
  compressContextIfNeeded,
  type ChatMessage,
  type CompressionResult,
} from './context.js';
// G-710:失败码判定的唯一出口(tools/failure-classification.ts)—— 结构化码先决,
// 文案只兜底且按站点计数;本文件不再持有任何文本判据字面量。
import { resolveFailureCode, isTransientFailureCode, compactionLabelOf } from './tools/failure-classification.js';
// 内部 import 的 type 不会自动对外可见;测试与调用方按本模块取词,故显式转导出。
export type { ChatMessage, CompressionResult, CompactionDecisionReason };
// 阈值常量从共享包引用(跨端统一 0.88,与 context.ts / API / ai-service 一致)
import {
  DEFAULT_KEEP_RECENT,
  DEFAULT_TRIGGER_RATIO,
  DEFAULT_TARGET_RATIO,
  reclaimStaleToolResults,
  // P1:压缩分母的唯一出口(共享窗口必须先扣输出预留),不在端内自拼第二份算式
  effectiveContextWindow,
  isSummaryMessage,
  materializeCompactionLayout,
  recompactWithSummary,
  type CompactionDecisionReason,
  type ReclaimResult,
} from '@ihui/context-compaction';

// ==================== 类型定义 ====================

type CompactionTrigger = 'ratio' | 'absolute' | 'none';

/** host 注入的 LLM 调用 callback(无则 fallback 到 compressContextIfNeeded) */
export interface CompactionSampler {
  sampleCompaction(
    messages: ChatMessage[],
    opts: { timeoutMs: number; customInstructions?: string },
  ): Promise<{ response: string; thinking?: string }>;
}

/** 观察者回调(用于埋点 / 日志,可选) */
export interface CompactionObserver {
  onSuccess(opts: {
    target: string;
    tokensBefore: number;
    tokensAfter: number;
    turnsCompacted: number;
    elapsedMs: number;
  }): void;
  onError(opts: { target: string; statusLabel: string; error?: Error }): void;
}

interface CompactionV2Options {
  /** 模型上下文窗口大小(tokens) */
  contextLimit: number;
  /**
   * 本轮模型可用输出上限(tokens)。provider 的 context window 是 **input 与 output 共享**
   * 的同一个窗口,分母必须先扣掉它 —— 唯一出口是共享包 `effectiveContextWindow`。
   * 不传则按保守默认预留(仍然会扣,不会退回旧的分母)。
   */
  maxOutputTokens?: number;
  /** 分母的额外安全余量(估算误差等),默认 0 */
  contextBufferTokens?: number;
  /**
   * 关掉"输出预留"这一档 ⇒ 分母逐字回到 contextWindow 原值(旧行为)。
   * 也可用环境变量 `IHUI_COMPACTION_OUTPUT_RESERVE=0` 全局关。默认**开启**。
   * 之所以留开关:更早压缩是用户可感知的行为改变,需要一条可对照的回退路径。
   */
  outputReserveEnabled?: boolean;
  /** 触发压缩的占用率(0-1,默认 0.88,跨端统一) */
  triggerRatio?: number;
  /** 压缩后的目标占用率(0-1,默认 0.6) */
  targetRatio?: number;
  /** 尾部保留的 non-system 消息数(默认 6) */
  keepRecent?: number;
  /** 低于此消息数不压缩(默认 10) */
  minMessages?: number;
  /** 可压缩部分少于阈值不压(默认 1000 tokens) */
  minCompactableTokens?: number;
  /** 压完 token > before * ratio 则拒绝(默认 0.8) */
  maxReductionRatio?: number;
  /** 摘要 < 此长度视为退化(默认 500 字符) */
  minSummarySeedChars?: number;
  /** LLM 调用最大重试次数(默认 3) */
  maxAttempts?: number;
  /** 瞬态错误重试间隔(默认 1000ms,指数退避 1s/2s/4s) */
  retryDelayMs?: number;
  /** LLM 调用超时(默认 30000ms) */
  samplingTimeoutMs?: number;
  /** 可选 sampler,无则 fallback */
  sampler?: CompactionSampler;
  /**
   * 预压缩缓存命中的摘要(可选):提供且非空时跳过内部 sampler LLM 调用直接采用
   * (缓存产物与 sampler 实时生成同源——由 primeCompactionSummary 复用同一 sampler 路径生成)。
   */
  cachedSummary?: string;
  /** 用户自定义压缩要求（来自 /compact <instructions>）；非空时忽略预压缩缓存并透传给 sampler */
  customInstructions?: string;
  /** 可选观察者 */
  observer?: CompactionObserver;
  /** 透传给 fallback 的 compressContextIfNeeded */
  workspacePath?: string;
  sessionId?: string;
  /**
   * 关闭"回收先行"这一免费阶段(默认开)。关掉后行为与旧版逐字一致,
   * 用于对照实验或调用方自己已经做过回收的场景。
   */
  reclaimEnabled?: boolean;
  /** 会话最近一次活动时间戳(ms epoch)—— 回收的空闲触发用;不传则只按窗口比例触发 */
  lastActivityAtMs?: number;
  /** 判定时钟(默认 Date.now(),测试可注入) */
  nowMs?: number;
}

interface SelectTurnsResult {
  headToCompact: ChatMessage[];
  tailToKeep: ChatMessage[];
  splitIndex: number;
}

// ==================== 常量与默认值 ====================
// DEFAULT_KEEP_RECENT 引用 @ihui/context-compaction 单一真源(跨端统一 6,
// 与 ai-service tunables.py 对齐;GAP-PLAN P0-1 收敛二次写死)
const DEFAULT_MIN_MESSAGES = 10;
const DEFAULT_MIN_COMPACTABLE_TOKENS = 1000;
const DEFAULT_MAX_REDUCTION_RATIO = 0.8;
const DEFAULT_MIN_SUMMARY_SEED_CHARS = 500;
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 1000;
const DEFAULT_SAMPLING_TIMEOUT_MS = 30_000;

/**
 * 输出预留的总开关(默认开)。设为 `0` / `false` 即分母回到 contextWindow 原值。
 * 只在 CLI 入口层读 env(§"外部 I/O 边界收敛"),共享包不认环境变量。
 */
const OUTPUT_RESERVE_ENV = 'IHUI_COMPACTION_OUTPUT_RESERVE';

function outputReserveEnabledByDefault(): boolean {
  const raw = typeof process !== 'undefined' ? process.env?.[OUTPUT_RESERVE_ENV] : undefined;
  return raw !== '0' && raw !== 'false';
}

/** 识别 user 消息中嵌入的 tool 结果标记(IHUI-AI 约定) */
const TOOL_RESULT_MARKER_REGEX = /\[工具结果\s*[✓✗]\]/;

// ==================== 辅助纯函数 ====================

/** 判断消息是否为 tool 结果(IHUI-AI 中嵌入 user content) */
function isToolResultMessage(msg: ChatMessage): boolean {
  return msg.role === 'user' && TOOL_RESULT_MARKER_REGEX.test(msg.content);
}

/**
 * snapToSafeBoundary — 若 split point 落在 tool 结果上,前移到该 tool-pair run 结束。
 * 确保尾部不从 tool 结果开始(避免 orphaned tool result,其 tool_call 已被压缩)。
 */
function snapToSafeBoundary(messages: ChatMessage[], splitIndex: number): number {
  let idx = splitIndex;
  while (idx < messages.length && isToolResultMessage(messages[idx]!)) {
    idx++;
  }
  return idx;
}

/**
 * 错误分类(G-710):结构化码先决 —— `ToolError`/errno/HTTP status 有码时读码不读措辞;
 * 无码才落**被计数的**文案表(站点 'compaction-sampling',字面量住在
 * `tools/failure-classification.ts` 的数据里)。口径纪律:只换判据来源,不改判据强度 ——
 * 瞬态集合与 `[label]` 词汇逐字沿用改前行为(5xx→driver、4xx→client_error 的历史标签见
 * `compactionLabelOf`);抛出方给码后 `cancelled`/`context_limit` 由此拿到"不重试"的正确结论。
 */
function classifyError(err: Error): { transient: boolean; label: string } {
  const { code } = resolveFailureCode(err, 'compaction-sampling');
  return { transient: isTransientFailureCode(code), label: compactionLabelOf(code) };
}

// ==================== 核心函数 ====================

/**
 * selectTurnsToCompact — 参考行业 Agent 框架的 select turns 实现。
 * 反向遍历找 split point,使尾部 token 总和 ≤ targetTokens 且至少保留 keepRecent 条。
 * split point 落在 tool 结果上时前移到该 tool-pair run 结束(snapToSafeBoundary)。
 */
export function selectTurnsToCompact(
  messages: ChatMessage[],
  targetTokens: number,
  opts: { keepRecent?: number } = {},
): SelectTurnsResult {
  const keepRecent = opts.keepRecent ?? DEFAULT_KEEP_RECENT;

  // 找到 system 段终点(连续 system 消息后第一条 non-system)
  let systemEnd = 0;
  while (systemEnd < messages.length && messages[systemEnd]!.role === 'system') {
    systemEnd++;
  }

  // 只有 system 消息:全部保留,不压缩
  if (systemEnd >= messages.length) {
    return { headToCompact: [], tailToKeep: messages, splitIndex: 0 };
  }

  const nonSystemLen = messages.length - systemEnd;
  let tailTokens = 0;
  let tailStartInNonSystem = nonSystemLen; // 默认全部压缩
  const minTailStart = Math.max(0, nonSystemLen - keepRecent);

  // 反向遍历:先强制保留 keepRecent 条,再按 token 预算决定
  for (let i = nonSystemLen - 1; i >= 0; i--) {
    const msg = messages[systemEnd + i]!;
    const msgTokens = estimateTokens(msg.content) + 4;
    if (i >= minTailStart) {
      // 强制保留尾部 keepRecent 条
      tailTokens += msgTokens;
      tailStartInNonSystem = i;
      continue;
    }
    // 超出 keepRecent 后,按 token 预算决定
    if (tailTokens + msgTokens > targetTokens) {
      break;
    }
    tailTokens += msgTokens;
    tailStartInNonSystem = i;
  }

  // 转换回原数组索引
  let splitIndex = systemEnd + tailStartInNonSystem;
  // snap to safe boundary(避免尾部从 tool 结果开始)
  splitIndex = snapToSafeBoundary(messages, splitIndex);

  return {
    headToCompact: messages.slice(0, splitIndex),
    tailToKeep: messages.slice(splitIndex),
    splitIndex,
  };
}

/**
 * shouldCompact — 参考行业 Agent 框架的 trigger 实现。
 * lastPromptTokens / contextLimit > triggerRatio(默认 0.88,跨端统一)→ 触发。
 *
 * ⚠️ 第二个参数必须是**已扣掉输出预留的分母**(见 `effectiveContextWindow`):
 * provider 的窗口是 input/output 共享的,直接除窗口原值算的是"占满整个共享窗口的 88%",
 * 而同一窗口里模型还要生成回复 ⇒ "压缩判过了还是 400 / context overflow"。
 */
export function shouldCompact(
  lastPromptTokens: number,
  contextLimit: number,
  _currentStep?: number,
  opts: { triggerRatio?: number } = {},
): {
  shouldCompact: boolean;
  trigger: CompactionTrigger;
  percent: number;
  /** P2 闭集原因:below-threshold / above-threshold(分母无效时为 disabled) */
  reason: CompactionDecisionReason;
} {
  const triggerRatio = opts.triggerRatio ?? DEFAULT_TRIGGER_RATIO;
  if (contextLimit <= 0) {
    return { shouldCompact: false, trigger: 'none', percent: 0, reason: 'disabled' };
  }
  const percent = lastPromptTokens / contextLimit;
  if (percent > triggerRatio) {
    return { shouldCompact: true, trigger: 'ratio', percent, reason: 'above-threshold' };
  }
  return { shouldCompact: false, trigger: 'none', percent, reason: 'below-threshold' };
}

/** isDegenerateSummary — 摘要 trim 后长度 < minSummarySeedChars(默认 500)视为退化 */
export function isDegenerateSummary(summary: string, minSeedChars?: number): boolean {
  const threshold = minSeedChars ?? DEFAULT_MIN_SUMMARY_SEED_CHARS;
  return summary.trim().length < threshold;
}

/**
 * formatCompactSummary — 清理 <analysis>/<summary>/<thinking> 等控制标签并归一化 whitespace。
 *
 * 2026-09-02 改:归一化时保留换行(\n) —— 结构化四段式摘要(任务目标/已做决策/文件与工具
 * 变更/未完成事项)依赖 \n\n 段落分隔,旧版 \s+ → ' ' 会把段落拍平成一行不可读。
 * 空白归一:空格/tab 连续段 → 单空格;换行连换段(≥2 个 \n)→ \n\n;单换行保留。
 */
export function formatCompactSummary(rawSummary: string): string {
  return rawSummary
    .replace(/<\/?(?:analysis|summary|thinking|reflect|reasoning|scratchpad)[\s\S]*?>/gi, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

/** reductionGuard — tokensAfter > tokensBefore * maxReductionRatio(默认 0.8)则拒绝 */
export function reductionGuard(
  tokensBefore: number,
  tokensAfter: number,
  maxReductionRatio?: number,
): { accepted: boolean; ratio: number } {
  const ratio = maxReductionRatio ?? DEFAULT_MAX_REDUCTION_RATIO;
  if (tokensBefore <= 0) {
    return { accepted: true, ratio: 0 };
  }
  const afterRatio = tokensAfter / tokensBefore;
  return { accepted: afterRatio <= ratio, ratio: afterRatio };
}

/**
 * sampleWithRetry — 参考行业 Agent 框架的 sampler 实现。
 * 瞬态错误(Timeout/网络/5xx)→ 重试;确定性错误(4xx/解析错误)→ 不重试。
 * 指数退避:1s/2s/4s。最多 maxAttempts 次。
 */
export async function sampleWithRetry(
  messages: ChatMessage[],
  sampler: CompactionSampler,
  opts: { maxAttempts?: number; retryDelayMs?: number; samplingTimeoutMs?: number; customInstructions?: string },
): Promise<{ response: string; attempts: number; statusLabel: string }> {
  const maxAttempts = opts.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const retryDelayMs = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const samplingTimeoutMs = opts.samplingTimeoutMs ?? DEFAULT_SAMPLING_TIMEOUT_MS;

  let lastError: Error | null = null;
  let lastLabel = 'unknown';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await sampler.sampleCompaction(messages, {
        timeoutMs: samplingTimeoutMs,
        ...(opts.customInstructions?.trim() ? { customInstructions: opts.customInstructions } : {}),
      });
      return { response: result.response, attempts: attempt, statusLabel: 'ok' };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const classification = classifyError(lastError);
      lastLabel = classification.label;
      if (!classification.transient) {
        throw new Error(`[${classification.label}] ${lastError.message}`);
      }
      if (attempt < maxAttempts) {
        const delay = retryDelayMs * Math.pow(2, attempt - 1); // 1s, 2s, 4s
        await sleep(delay);
      }
    }
  }
  throw new Error(`[transient-exhausted:${lastLabel}] ${maxAttempts} attempts failed: ${lastError?.message ?? 'unknown'}`);
}

// ==================== 主入口 ====================

/** 给一份压缩结果补上闭集原因(V1 fallback 不设 reason,这里如实标注 V2 的决策依据) */
function withReason(result: CompressionResult, reason: CompactionDecisionReason): CompressionResult {
  return { ...result, reason };
}

/** fallback 到现有 compressContextIfNeeded(只读复用 context.ts) */
function fallbackToV1(messages: ChatMessage[], opts: CompactionV2Options): CompressionResult {
  return compressContextIfNeeded(messages, {
    contextLimit: opts.contextLimit,
    triggerRatio: opts.triggerRatio,
    targetRatio: opts.targetRatio,
    keepRecent: opts.keepRecent,
    minMessages: opts.minMessages,
    workspacePath: opts.workspacePath,
    sessionId: opts.sessionId,
  });
}

/** 回收结果的对外形态(与 CompressionResult 对齐,trigger 固定 'reclaim') */
function reclaimAsCompression(
  reclaim: ReclaimResult,
  originalTokens: number,
  contextLimit: number,
): CompressionResult {
  return {
    messages: reclaim.messages,
    compressed: true,
    originalTokens,
    compressedTokens: reclaim.afterTokens,
    removedCount: reclaim.reclaimedCount,
    trigger: 'reclaim',
    reason: 'above-threshold',
    usageRatio: contextLimit > 0 ? originalTokens / contextLimit : 0,
  };
}

/**
 * compressContextV2 — 主入口。
 * 流程:reclaim(零模型请求,免费体积先拿回来)→ shouldCompact → selectTurnsToCompact →
 *       sampler → isDegenerateSummary → formatCompactSummary → reductionGuard,
 *       任一步失败 fallback 到 compressContextIfNeeded。
 */
export async function compressContextV2(
  inputMessages: ChatMessage[],
  opts: CompactionV2Options,
): Promise<CompressionResult> {
  // P1:分母 = 共享窗口 − 输出预留(封顶)− 余量。**只会 ≤ 旧分母 ⇒ 压缩更早触发**,
  // 这是本票唯一的行为变化(用户可感知),回退路径见 `outputReserveEnabled` /
  // 环境变量 IHUI_COMPACTION_OUTPUT_RESERVE=0。下方所有除法与阈值乘法都用这一份,
  // 不再出现第二处"除窗口原值"。
  const contextLimit = effectiveContextWindow({
    contextWindow: opts.contextLimit,
    ...(typeof opts.maxOutputTokens === 'number' ? { maxOutputTokens: opts.maxOutputTokens } : {}),
    ...(typeof opts.contextBufferTokens === 'number' ? { buffer: opts.contextBufferTokens } : {}),
    enabled: opts.outputReserveEnabled ?? outputReserveEnabledByDefault(),
  });
  const triggerRatio = opts.triggerRatio ?? DEFAULT_TRIGGER_RATIO;
  const targetRatio = opts.targetRatio ?? DEFAULT_TARGET_RATIO;
  const keepRecent = opts.keepRecent ?? DEFAULT_KEEP_RECENT;
  const minMessages = opts.minMessages ?? DEFAULT_MIN_MESSAGES;
  const minCompactableTokens = opts.minCompactableTokens ?? DEFAULT_MIN_COMPACTABLE_TOKENS;
  const maxReductionRatio = opts.maxReductionRatio ?? DEFAULT_MAX_REDUCTION_RATIO;
  const minSummarySeedChars = opts.minSummarySeedChars ?? DEFAULT_MIN_SUMMARY_SEED_CHARS;
  const maxAttempts = opts.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const retryDelayMs = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  const samplingTimeoutMs = opts.samplingTimeoutMs ?? DEFAULT_SAMPLING_TIMEOUT_MS;

  const originalTokens = estimateMessagesTokens(inputMessages);

  // 0. 回收先行(不请求模型):旧工具结果占的体积是"免费"的,先就地拿回来。
  //    单靠回收就回到触发线以下时,整条摘要路径都不必走 —— 省一次 LLM 调用,
  //    且不损失推理链(摘要会把决策压掉,回收只压掉已经有结论的原始输出)。
  const reclaim =
    opts.reclaimEnabled === false
      ? null
      : reclaimStaleToolResults(inputMessages, {
          contextLimit,
          currentTokens: originalTokens,
          ...(typeof opts.lastActivityAtMs === 'number'
            ? { lastActivityAtMs: opts.lastActivityAtMs }
            : {}),
          ...(typeof opts.nowMs === 'number' ? { nowMs: opts.nowMs } : {}),
        });
  const messages = reclaim?.applied ? reclaim.messages : inputMessages;
  const currentTokens = reclaim?.applied ? reclaim.afterTokens : originalTokens;
  if (reclaim?.applied) {
    opts.observer?.onSuccess({
      target: 'compaction-reclaim',
      tokensBefore: reclaim.beforeTokens,
      tokensAfter: reclaim.afterTokens,
      turnsCompacted: reclaim.reclaimedCount,
      elapsedMs: 0,
    });
  }

  // 1. 检查触发条件(以回收后的真实体量为基准,不把回收算成"仍需摘要")
  const trigger = shouldCompact(currentTokens, contextLimit, undefined, { triggerRatio });
  if (!trigger.shouldCompact) {
    if (reclaim?.applied) {
      // 免费回收已足够:如实报 compressed,trigger='reclaim' 标明零模型请求
      return reclaimAsCompression(reclaim, originalTokens, contextLimit);
    }
    return {
      messages,
      compressed: false,
      originalTokens,
      compressedTokens: currentTokens,
      removedCount: 0,
      trigger: 'none',
      reason: trigger.reason,
      usageRatio: contextLimit > 0 ? currentTokens / contextLimit : 0,
    };
  }

  // 2. 消息数过少 → fallback
  if (messages.length < minMessages) {
    return withReason(fallbackToV1(messages, opts), 'not-enough');
  }

  // 3. sampler 未提供且无缓存摘要 → fallback(缓存命中时无需 sampler)
  if (!opts.sampler && !(typeof opts.cachedSummary === 'string' && opts.cachedSummary.trim().length > 0)) {
    return withReason(fallbackToV1(messages, opts), 'disabled');
  }

  // 4. 分割 head/tail
  //    cachedSummary 命中时:强制按"非 system 除最后 6 条"切分,保证 head 与缓存摘要
  //    的 toCompress 范围一致(prime 与 getCached 均用同一 keepRecent=6 序列化),条数标记准确。
  const hasCustomInstructions = typeof opts.customInstructions === 'string' && opts.customInstructions.trim().length > 0;
  const hasCachedSummary = !hasCustomInstructions && typeof opts.cachedSummary === 'string' && opts.cachedSummary.trim().length > 0;
  let headToCompact: ChatMessage[];
  let tailToKeep: ChatMessage[];
  if (hasCachedSummary) {
    const systemMsgsAll = messages.filter((m) => m.role === 'system');
    const nonSystem = messages.filter((m) => m.role !== 'system');
    const split = Math.max(0, nonSystem.length - keepRecent);
    headToCompact = nonSystem.slice(0, split);
    tailToKeep = [...systemMsgsAll, ...nonSystem.slice(split)];
  } else {
    const targetTokens = Math.floor(contextLimit * targetRatio);
    ({ headToCompact, tailToKeep } = selectTurnsToCompact(messages, targetTokens, { keepRecent }));
  }

  // 5. head 过小 → fallback
  const headNonSystem = headToCompact.filter((m) => m.role !== 'system');
  const headTokens = estimateMessagesTokens(headNonSystem);
  if (headNonSystem.length < 1 || (!hasCachedSummary && (headNonSystem.length < minMessages || headTokens < minCompactableTokens))) {
    return withReason(fallbackToV1(messages, opts), 'not-enough');
  }

  const startTime = Date.now();

  // 6. 摘要生成:cachedSummary 命中 → 零 LLM 调用(70% 阶段已预生成);
  //    未命中 → sampler 实时生成(带重试)。两种产物同源(prime 复用同一 sampler 路径)。
  let sampleResult: { response: string; attempts: number; statusLabel: string };
  if (hasCachedSummary) {
    sampleResult = { response: opts.cachedSummary!, attempts: 0, statusLabel: 'cache-hit' };
  } else {
    // 步骤 3 已守卫:走到这里 sampler 必然存在
    const sampler = opts.sampler!;
    try {
      sampleResult = await sampleWithRetry(headNonSystem, sampler, {
        maxAttempts,
        retryDelayMs,
        samplingTimeoutMs,
        ...(opts.customInstructions?.trim() ? { customInstructions: opts.customInstructions } : {}),
      });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      opts.observer?.onError({ target: 'compaction-v2', statusLabel: 'sampler-failed', error });
      return withReason(fallbackToV1(messages, opts), 'sampler-failed');
    }
  }

  // 7. 退化检测
  if (isDegenerateSummary(sampleResult.response, minSummarySeedChars)) {
    opts.observer?.onError({ target: 'compaction-v2', statusLabel: 'degenerate-summary' });
    return withReason(fallbackToV1(messages, opts), 'sampler-failed');
  }

  // 8. 清理控制标签
  const cleaned = formatCompactSummary(sampleResult.response);

  // 9. 拼装 [systemMsgs, summaryMsg, ...tail(non-system)]
  const systemMsgs = messages.filter((m) => m.role === 'system');
  const tailNonSystem = tailToKeep.filter((m) => m.role !== 'system');
  const summaryMsg: ChatMessage = {
    role: 'user',
    content: `[上下文摘要 — 之前 ${headNonSystem.length} 条消息已压缩]\n${cleaned}`,
  };
  // 2026-11-26 第七轮增补:cachedSummary 命中且历史里已有摘要 ⇒ 增量路径:
  // 旧摘要节点原地换正文(seq/nodeId 保留),只对压缩区其余消息追加 remove;
  // 没有旧摘要或实时生成 ⇒ 走会话面物化,不再手拼数组。
  const previousSummary = hasCachedSummary ? messages.find((m) => isSummaryMessage(m)) : undefined;
  let result: ChatMessage[];
  let removedCount = headNonSystem.length;
  if (previousSummary !== undefined && headNonSystem.includes(previousSummary)) {
    const remove = headNonSystem.filter((m) => m !== previousSummary);
    result = recompactWithSummary({
      messages,
      summary: summaryMsg,
      remove,
      opId: `v2-${startTime}-${headNonSystem.length}`,
    }).messages;
    removedCount = remove.length;
  } else {
    result = materializeCompactionLayout({
      system: systemMsgs,
      anchors: [],
      summary: summaryMsg,
      keep: tailNonSystem,
    }).messages;
  }
  const compressedTokens = estimateMessagesTokens(result);

  // 10. reduction guard
  const guard = reductionGuard(originalTokens, compressedTokens, maxReductionRatio);
  if (!guard.accepted) {
    opts.observer?.onError({ target: 'compaction-v2', statusLabel: 'reduction-rejected' });
    return withReason(fallbackToV1(messages, opts), 'guard-rejected');
  }

  // 11. 成功
  const elapsedMs = Date.now() - startTime;
  opts.observer?.onSuccess({
    target: 'compaction-v2',
    tokensBefore: originalTokens,
    tokensAfter: compressedTokens,
    turnsCompacted: headNonSystem.length,
    elapsedMs,
  });

  return {
    messages: result,
    compressed: true,
    originalTokens,
    compressedTokens,
    removedCount,
    trigger: trigger.trigger,
    reason: 'above-threshold',
    usageRatio: contextLimit > 0 ? originalTokens / contextLimit : 0,
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠