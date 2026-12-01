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

/** 依赖图调度的资源判据（与 `tool-resources.ts` 的指纹同形，此处不反向依赖它）。 */
export interface SchedulerCallResources {
  readonly read: readonly string[];
  readonly write: readonly string[];
}

/** 全局屏障键：与任何资源键相交。 */
const SCHEDULER_GLOBAL_KEY = '*';

function intersects(a: readonly string[], b: readonly string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  for (const left of a) {
    for (const right of b) {
      if (left === right || left === SCHEDULER_GLOBAL_KEY || right === SCHEDULER_GLOBAL_KEY) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 资源依赖图调度（2026-11-30）——把"读写分离"从全局档位细化到**同一份资源**。
 *
 * 立因：`executeToolCallsWithReadWriteGate` 的两个档位太粗。一次 `write_file a.ts`
 * 会把同批的 `edit_file b.ts`、`run_tests` 全串起来；而它真正需要保序的只是
 * "之后对 a.ts 的读"。多文件并行编辑是最常见的批量场景，全串行等于白扔并发。
 *
 * 语义：
 *  - 只有**涉及写**且资源键有交集的两条调用之间建边（i < j，边 i → j 保证先 i 后 j）；
 *  - 纯读 × 纯读永不建边（读不改状态，任意并行）；
 *  - 命令 / git / 浏览器族用全局键 `*`，与一切资源相交（保守串行，不做投机）；
 *  - 拓扑分层执行，层内并行受 `getLimit()` 约束；结果顺序与 `calls` 一致。
 *
 * 为什么一定无环：边只从下标小的指向下标大的（i < j），任何环都要求出边回溯下标，
 * 不可能成立；因此 Kahn 分层不会卡死，卡死即代码缺陷（抛错而不是静默死锁）。
 */
export async function executeToolCallsWithDependencyGraph<T, R>(
  calls: readonly T[],
  getLimit: () => number,
  worker: (call: T, index: number) => Promise<R>,
  resources: (call: T, index: number) => SchedulerCallResources,
): Promise<R[]> {
  const total = calls.length;
  const dependencies: number[][] = new Array<number[]>(total).fill([]).map(() => []);
  const fingerprints = calls.map((call, index) => resources(call, index));

  for (let earlier = 0; earlier < total; earlier += 1) {
    const a = fingerprints[earlier]!;
    for (let later = earlier + 1; later < total; later += 1) {
      const b = fingerprints[later]!;
      // 纯读 × 纯读：无副作用，任意并行，不建边。
      if (a.write.length === 0 && b.write.length === 0) continue;
      const conflict =
        intersects(a.write, b.read) ||
        intersects(a.write, b.write) ||
        intersects(a.read, b.write);
      if (conflict) dependencies[later]!.push(earlier);
    }
  }

  const results = new Array<R>(total);
  const done = new Set<number>();
  const started = new Set<number>();
  let guard = 0;
  while (done.size < total) {
    guard += 1;
    if (guard > total + 1) {
      throw new Error('tool-call-scheduler: 依赖图推进失败（环或状态不一致）');
    }
    const limit = batchLimit(getLimit());
    const ready: number[] = [];
    for (let index = 0; index < total; index += 1) {
      if (done.has(index) || started.has(index)) continue;
      if (dependencies[index]!.every((dependency) => done.has(dependency))) ready.push(index);
    }
    if (ready.length === 0) {
      throw new Error('tool-call-scheduler: 依赖图无就绪节点（环或状态不一致）');
    }
    const batch = ready.slice(0, limit);
    for (const index of batch) started.add(index);
    const batchResults = await Promise.all(batch.map((index) => worker(calls[index]!, index)));
    batchResults.forEach((result, offset) => {
      const index = batch[offset]!;
      results[index] = result;
      done.add(index);
    });
  }
  return results;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
