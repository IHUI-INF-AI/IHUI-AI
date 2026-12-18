// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具调用的窗口级速率预算（第四十八轮）。
 *
 * 已有的三道闸都不管这件事：单次执行的时长预算（`executeWithinExecBudget`）管"一次跑多久"，
 * 批次并发上限（`resolveMaxParallelToolCalls`）管"同时飞几个"，读写分离 / 资源依赖图管"谁必须等谁"。
 * **没有一道闸管"这一分钟一共打了多少次"**。
 *
 * 失控的形状因此很长一段时间没人兜：模型陷进"再确认一次"的循环，每回合只发两三个调用、
 * 每次都在并发上限内、每次都在时长内 —— 三道闸全绿，而命令已经跑了上百次。
 *
 * 这一层按滑动窗口计配额，分三类分别记：
 *   read  只读查询（允许较多）
 *   write 落盘 / 命令 / git（必须少）
 *   spawn 派生子代理（最贵，要更少）
 *
 * 超限语义刻意不对称：**write / spawn 硬拒，read 放行但记"超限只读"**。
 * 理由很实际 —— 全拒会让模型连"看看还剩什么"都做不到，只能瞎猜；而只读再多也只是上下文成本，
 * 不会把工作区写坏。拒绝必须带 `retryAfterMs`，否则模型只会立刻重试，把预算烧得更快。
 */

export type ToolCallKind = 'read' | 'write' | 'spawn';

export interface RateBudgetLimits {
  windowMs: number;
  read: number;
  write: number;
  spawn: number;
}

/** 默认值按"正常人一分钟不可能打到这么多"取，只在真失控时咬人。 */
export const DEFAULT_RATE_BUDGET: RateBudgetLimits = Object.freeze({
  windowMs: 60_000,
  read: 120,
  write: 40,
  spawn: 8,
});

export interface RateBudgetSnapshot {
  limits: RateBudgetLimits;
  used: Record<ToolCallKind, number>;
  rejected: Record<ToolCallKind, number>;
  /** 窗口内最早一枚名额的释放时间（ms 后）；空窗口为 0 */
  nextFreeInMs: number;
}

export interface RateBudgetRejection {
  ok: false;
  kind: ToolCallKind;
  used: number;
  limit: number;
  retryAfterMs: number;
  message: string;
}

export interface RateBudgetGrant {
  ok: true;
  kind: ToolCallKind;
  /** read 在超限后仍放行时为 true —— 调用方应把这件事写进结果备注 */
  overLimitReadAllowed: boolean;
}

export type RateBudgetVerdict = RateBudgetGrant | RateBudgetRejection;

interface Stamp {
  at: number;
  kind: ToolCallKind;
}

const KIND_LABEL: Record<ToolCallKind, string> = {
  read: '只读',
  write: '写',
  spawn: '派生子代理',
};

const ENV_PREFIX = 'IHUI_TOOL_CALL_RATE_';
const ENV_KEYS = {
  windowMs: `${ENV_PREFIX}WINDOW_MS`,
  read: `${ENV_PREFIX}READ`,
  write: `${ENV_PREFIX}WRITE`,
  spawn: `${ENV_PREFIX}SPAWN`,
} as const;

function readPositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

/** env 覆盖只对"更宽"生效，收紧也允许 —— 但非法值一律回退默认，不静默变成 0。 */
export function resolveRateBudgetLimits(
  env: Record<string, string | undefined> = process.env,
): RateBudgetLimits {
  return {
    windowMs: readPositiveInt(env[ENV_KEYS.windowMs], DEFAULT_RATE_BUDGET.windowMs),
    read: readPositiveInt(env[ENV_KEYS.read], DEFAULT_RATE_BUDGET.read),
    write: readPositiveInt(env[ENV_KEYS.write], DEFAULT_RATE_BUDGET.write),
    spawn: readPositiveInt(env[ENV_KEYS.spawn], DEFAULT_RATE_BUDGET.spawn),
  };
}

/**
 * 一个窗口预算实例。
 *
 * 刻意不是模块级单例：测试要能互相隔离，也允许调用方按会话各建一个。
 * 生产侧的接线点自己持有实例（见 agent.ts 的 `toolCallBudget`）。
 */
export class ToolCallRateBudget {
  private readonly limits: RateBudgetLimits;
  private readonly stamps: Stamp[] = [];
  private readonly rejectedCount: Record<ToolCallKind, number> = { read: 0, write: 0, spawn: 0 };
  private readonly now: () => number;

  constructor(limits: Partial<RateBudgetLimits> = {}, now: () => number = () => Date.now()) {
    const merged = { ...DEFAULT_RATE_BUDGET, ...resolveRateBudgetLimits({}), ...limits };
    this.limits = {
      windowMs: merged.windowMs,
      read: merged.read,
      write: merged.write,
      spawn: merged.spawn,
    };
    this.now = now;
  }

  /** 清掉窗口外的戳。返回清理前的窗口内条数（按 kind 分开数）。 */
  private prune(nowMs: number): Record<ToolCallKind, number> {
    const cutoff = nowMs - this.limits.windowMs;
    while (this.stamps.length > 0 && this.stamps[0]!.at <= cutoff) this.stamps.shift();
    const used: Record<ToolCallKind, number> = { read: 0, write: 0, spawn: 0 };
    for (const stamp of this.stamps) used[stamp.kind] += 1;
    return used;
  }

  private nextFreeIn(nowMs: number, kind: ToolCallKind): number {
    // 名额按 kind 独立算：最早一枚同类戳滚出窗口，就腾出一个位置
    const cutoff = nowMs - this.limits.windowMs;
    const sameKind = this.stamps.filter((stamp) => stamp.kind === kind && stamp.at > cutoff);
    if (sameKind.length < this.limits[kind]) return 0;
    const overflow = sameKind.length - this.limits[kind] + 1;
    const freeing = sameKind[overflow - 1];
    if (freeing === undefined) return 0;
    return Math.max(0, freeing.at + this.limits.windowMs - nowMs);
  }

  /** 申请一次调用名额 */
  tryAcquire(kind: ToolCallKind): RateBudgetVerdict {
    const nowMs = this.now();
    const used = this.prune(nowMs);
    const limit = this.limits[kind];

    if (used[kind] < limit) {
      this.stamps.push({ at: nowMs, kind });
      return { ok: true, kind, overLimitReadAllowed: false };
    }

    // 只读超限放行：只读不改工作区，拒了只会让模型瞎猜
    if (kind === 'read') {
      this.stamps.push({ at: nowMs, kind });
      this.rejectedCount.read += 1;
      return { ok: true, kind, overLimitReadAllowed: true };
    }

    this.rejectedCount[kind] += 1;
    const retryAfterMs = Math.max(1, this.nextFreeIn(nowMs, kind));
    return {
      ok: false,
      kind,
      used: used[kind],
      limit,
      retryAfterMs,
      message:
        `[编排预算] ${KIND_LABEL[kind]}类调用在本窗口已达上限 ${limit} 次` +
        `（窗口 ${Math.round(this.limits.windowMs / 1000)} 秒，最早一个名额约 ${Math.ceil(retryAfterMs / 1000)} 秒后释放）。` +
        '本次调用未执行。下一步：先汇总已有结果或改走更省的路径，不要立刻重试同一调用。',
    };
  }

  snapshot(): RateBudgetSnapshot {
    const nowMs = this.now();
    const used = this.prune(nowMs);
    const freeing = [
      this.nextFreeIn(nowMs, 'read'),
      this.nextFreeIn(nowMs, 'write'),
      this.nextFreeIn(nowMs, 'spawn'),
    ].filter((value) => value > 0);
    return {
      limits: { ...this.limits },
      used,
      rejected: { ...this.rejectedCount },
      nextFreeInMs: freeing.length === 0 ? 0 : Math.min(...freeing),
    };
  }
}

/** 把工具名 + 危险档折算成预算类别 */
export function classifyToolCallKind(name: string, dangerLevel: string | undefined): ToolCallKind {
  if (name === 'dispatch_subagent' || name === 'spawn_parallel' || name === 'subagent_message') {
    return 'spawn';
  }
  // 档位判定沿用权限链的同一套词汇：read 以外的都按写处理（保守，不猜）
  return (dangerLevel ?? 'read') === 'read' ? 'read' : 'write';
}

/** 一行读数（诊断用） */
export function formatRateBudgetSnapshot(snapshot: RateBudgetSnapshot): string {
  const { limits, used, rejected } = snapshot;
  return (
    `[编排预算] 窗口 ${Math.round(limits.windowMs / 1000)}s ｜ ` +
    `只读 ${used.read}/${limits.read} ｜ 写 ${used.write}/${limits.write} ｜ 派生 ${used.spawn}/${limits.spawn} ｜ ` +
    `被拒 只读${rejected.read} 写${rejected.write} 派生${rejected.spawn}`
  );
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
