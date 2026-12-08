// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 子代理追加指令队列（双向消息的**子进程侧**接收端，2026-11-30）。
 *
 * 为什么不直接用数组：队列语义有四条硬约束，散在 worker-entry 里就会漂 ——
 *   ① 有界（默认 4 条）：追加指令是"补一句话"，不是第二任务队列，超了丢**最旧**；
 *   ② 去空 / 去空白：空指令不算指令，不能占位；
 *   ③ 消费即留痕：每次真正注入模型上下文时回调**一次**，父进程事件流据此看到"已生效"；
 *   ④ FIFO：先说的先注入，插队会改变指令顺序语义。
 *
 * 消费时机由调用方决定：worker-entry 在两处 take ——
 *   - 轮内（`drainInterjections`，每次模型调用前）⇒ 实时插话；
 *   - 轮次边界（一轮 agent 跑完后）⇒ 兜底，保证不漏。
 * 两处共用同一个队列与同一个 take，天然不重复注入。
 */

export const DEFAULT_FOLLOWUP_LIMIT = 4;

export interface FollowupQueueOptions {
  /** 队列上限，必须是 ≥1 的整数；非法值回落默认 4 */
  limit?: number;
  /** 每次 take 成功后的回调（用于往事件流写"已注入"一行）；抛错被吞，不影响队列 */
  onConsume?: (text: string) => void;
}

export interface FollowupPushResult {
  /** 是否入队（空字符串 / 全是空白 = false） */
  accepted: boolean;
  /** 因超限被挤掉的最旧一条（没有挤掉则为 null） */
  dropped: string | null;
}

export interface FollowupQueue {
  push(text: unknown): FollowupPushResult;
  take(): string | null;
  readonly size: number;
  readonly limit: number;
}

/**
 * 归一化：非字符串一律视为空；trim 后为空也视为空。
 * 不做截断 —— 追加指令长度由调用方（主 agent 的工具层）负责裁剪。
 */
function normalizeFollowup(text: unknown): string {
  if (typeof text !== 'string') return '';
  return text.trim();
}

export function createFollowupQueue(options: FollowupQueueOptions = {}): FollowupQueue {
  const rawLimit = options.limit;
  const limit =
    typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.floor(rawLimit)
      : DEFAULT_FOLLOWUP_LIMIT;
  const onConsume = options.onConsume;
  const items: string[] = [];

  return {
    push(text: unknown): FollowupPushResult {
      const normalized = normalizeFollowup(text);
      if (normalized === '') return { accepted: false, dropped: null };
      items.push(normalized);
      let dropped: string | null = null;
      while (items.length > limit) {
        dropped = items.shift() ?? null;
      }
      return { accepted: true, dropped };
    },
    take(): string | null {
      const text = items.shift();
      if (text === undefined) return null;
      if (onConsume !== undefined) {
        try {
          onConsume(text);
        } catch {
          // 事件流写失败不影响注入本身：模型该看到的话必须看到
        }
      }
      return text;
    },
    get size(): number {
      return items.length;
    },
    get limit(): number {
      return limit;
    },
  };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
