// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具批次调度(W4-14 的 native 并发轴)。
 *
 * 只做一件事:把一轮模型返回的工具调用按**有上限的批次**执行,并保持输入顺序。
 * 不在这里做权限、超时、重试 —— 那些仍由 `executeToolCall` / `executeWithinExecBudget`
 * 的单点负责。`maxParallelToolCalls=1` 退化为串行;每个批次开始前重新读上限,所以
 * 运行中改环境变量从下一批生效,不追溯已在飞的批次。
 */

/** 对齐 dsh-agent-loop 的默认值:一轮最多 10 枚工具同时在飞。 */
export const DEFAULT_MAX_PARALLEL_TOOL_CALLS = 10;

/** 硬上限:批次再大也不把整轮工具一次性打出去;超过按 64 收口。 */
export const MAX_PARALLEL_TOOL_CALLS = 64;

/** 运行期覆盖入口。每批开始前读取,改值从下一批生效。 */
export const MAX_PARALLEL_TOOL_CALLS_ENV = 'IHUI_MAX_PARALLEL_TOOL_CALLS';

function clampLimit(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value < 1) return fallback;
  return Math.min(Math.floor(value), MAX_PARALLEL_TOOL_CALLS);
}

/**
 * 解析并行上限。优先级:显式 override > 环境变量 > 默认 10。
 * 非法值(0 / 负数 / 小数以外的非数 / 空串)一律退回默认,不把 0 静默当 1。
 */
export function resolveMaxParallelToolCalls(
  envValue: string | undefined,
  override?: number,
): number {
  if (override !== undefined) {
    return clampLimit(override, DEFAULT_MAX_PARALLEL_TOOL_CALLS);
  }
  const trimmed = envValue?.trim();
  if (trimmed === undefined || trimmed === '') return DEFAULT_MAX_PARALLEL_TOOL_CALLS;
  const parsed = Number(trimmed);
  return clampLimit(parsed, DEFAULT_MAX_PARALLEL_TOOL_CALLS);
}

function batchLimit(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.min(Math.floor(value), MAX_PARALLEL_TOOL_CALLS);
}

/**
 * 按批次执行,批次内 `Promise.all`,批次间串行。结果顺序与 `calls` 一致,
 * 不按完成先后重排。任一枚 reject 时整批 reject(与旧 `Promise.all` 语义一致),
 * 后续批次不再启动。
 */
export async function executeToolCallsInBatches<T, R>(
  calls: readonly T[],
  getLimit: () => number,
  worker: (call: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < calls.length; ) {
    const limit = batchLimit(getLimit());
    const batch = calls.slice(start, start + limit);
    const batchResults = await Promise.all(batch.map((call, offset) => worker(call, start + offset)));
    results.push(...batchResults);
    start += batch.length;
  }
  return results;
}

/**
 * 读写分离调度（2026-11-30，对齐 Codex / Claude Code 的 readonly gate）。
 *
 * 立因：`executeToolCallsInBatches` 是"一批一起飞"，写工具与读工具混在一批时，
 * 后发的 `edit_file` 可能先于前一枚 `read_file` 落盘，模型据此推断的"我读过再改"
 * 前提就不成立了；真冲突目前只能靠权限链/读后写校验兜，属于事后补救。
 *
 * 语义（三条，顺序即协议）：
 *  1) 连续的只读调用聚成一批**并行**（仍受 `getLimit()` 上限约束）；
 *  2) 任一非只读调用单独**串行**执行，且必须等它之前的全部只读批结束；
 *  3) 它之后的只读调用必须等它结束 —— 由"按输入顺序推进"天然保证，不做投机。
 *
 * 结果顺序与 `calls` 一致；错误语义与 `Promise.all` 相同（任一 reject 则该批 reject）。
 */
export async function executeToolCallsWithReadWriteGate<T, R>(
  calls: readonly T[],
  getLimit: () => number,
  worker: (call: T, index: number) => Promise<R>,
  isReadOnly: (call: T, index: number) => boolean,
): Promise<R[]> {
  const results: R[] = new Array<R>(calls.length);
  let cursor = 0;
  while (cursor < calls.length) {
    const limit = batchLimit(getLimit());
    if (isReadOnly(calls[cursor]!, cursor)) {
      const batch: number[] = [];
      while (
        cursor < calls.length &&
        batch.length < limit &&
        isReadOnly(calls[cursor]!, cursor)
      ) {
        batch.push(cursor);
        cursor += 1;
      }
      const batchResults = await Promise.all(
        batch.map((index) => worker(calls[index]!, index)),
      );
      batchResults.forEach((result, offset) => {
        results[batch[offset]!] = result;
      });
      continue;
    }
    // 非只读：一课一结，等前面所有只读完成，也让后面的只读等它。
    results[cursor] = await worker(calls[cursor]!, cursor);
    cursor += 1;
  }
  return results;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
