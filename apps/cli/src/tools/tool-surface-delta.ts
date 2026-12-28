// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具面变更公告（WP2，设计借鉴自 Pi 的「工具清单变化在会话内显式公告」）。
 *
 * 问题：`runToolLoop` 每轮把「本轮可广告的工具」直接下发给模型，但从不告诉模型
 * 「这一轮和上一轮比，多了/少了哪些」。一旦工具面中途变化（权限档切换、MCP/插件增删、
 * 工具揭示），模型可能仍按上一轮的记忆去调一个已下架的工具，或不知道新工具已经可用。
 *
 * 做法：会话内只维护一份「模型已知的工具面快照」，每轮拿当轮工具名列表与它比对；
 * 确有变化时经既有 `frameSystemReminder` + `injectReminderSection` 唯一出口产出一条
 * 系统提醒，由 `runToolLoop` 与其它 reminder 同一注入点送进下一轮消息。
 *
 * 纪律：
 *   - 快照只放会话内存，不落盘；
 *   - 第一次观察到工具面时只记快照、不产出提醒（没有 prev 就无从谈变化）；
 *   - 提醒取走后快照才前移 —— 同一变化只报一次，且始终相对模型最后一次已知的面来报。
 */

import { frameSystemReminder } from '../utils/prompt-boundary.js';
import { injectReminderSection } from '../utils/prompt-injection-registry.js';

/** 提示注入登记 id（与 prompt-injection-registry.ts 登记项一致） */
export const TOOL_SURFACE_DELTA_INJECTION_ID = 'reminder_tool_surface_changed';

export interface ToolSurfaceDelta {
  /** 本轮新增的工具名（按本轮清单顺序） */
  added: string[];
  /** 本轮移除的工具名（按上一轮清单顺序） */
  removed: string[];
}

/**
 * 对比前后两轮工具名清单。无变化返回 `null`（调用方据此零输出、零 token）。
 * 名单内重复名按集合语义去重，保持首次出现顺序。
 */
export function diffToolSurface(
  prev: readonly string[],
  next: readonly string[],
): ToolSurfaceDelta | null {
  const prevSet = new Set(prev);
  const nextSet = new Set(next);
  const added: string[] = [];
  const seenNext = new Set<string>();
  for (const name of next) {
    if (seenNext.has(name)) continue;
    seenNext.add(name);
    if (!prevSet.has(name)) added.push(name);
  }
  const removed: string[] = [];
  const seenPrev = new Set<string>();
  for (const name of prev) {
    if (seenPrev.has(name)) continue;
    seenPrev.add(name);
    if (!nextSet.has(name)) removed.push(name);
  }
  if (added.length === 0 && removed.length === 0) return null;
  return { added, removed };
}

/**
 * 把一次工具面变化渲染成带 kind 的宿主级系统提醒。
 * 空变化返回空串；正文经 `frameSystemReminder` 中和边界并套 `<ihui-system-reminder>` 结构块，
 * 再经 `injectReminderSection` 记账（登记 id 见 `prompt-injection-registry.ts`）。
 */
export function renderToolSurfaceDeltaReminder(delta: ToolSurfaceDelta | null): string {
  if (!delta || (delta.added.length === 0 && delta.removed.length === 0)) return '';
  const lines: string[] = ['本轮可用工具清单相较此前发生了变化：'];
  if (delta.added.length > 0) {
    lines.push(`- 新增(${delta.added.length} 个)：${delta.added.join('、')}`);
  }
  if (delta.removed.length > 0) {
    lines.push(`- 移除(${delta.removed.length} 个)：${delta.removed.join('、')}`);
  }
  lines.push(
    delta.removed.length > 0
      ? '请以本轮下发的工具定义为准：已移除的工具不可再调用；新增工具可直接按名称调用。'
      : '新增工具现已可用，可直接按名称调用；其余工具面以本轮下发的定义为准。',
  );
  const framed = frameSystemReminder('tool_surface_changed', lines.join('\n'));
  if (framed === '') return '';
  return injectReminderSection(TOOL_SURFACE_DELTA_INJECTION_ID, framed);
}

/**
 * 会话级工具面追踪器（只放内存）。
 *
 * 三格状态：
 *   - `announced`：模型最后一次「已知」的工具面（首轮观察时初始化）；
 *   - `pendingReminder`：已算出但还没送进消息的提醒（等 runToolLoop 的 reminder 注入点取走）；
 *   - `pendingSnapshot`：取走提醒时要前移到的快照。
 *
 * 送出之前工具面连续变化时，始终相对 `announced` 重算，多次变化合并成一条提醒；
 * 若在送出前又变回原样则取消待发提醒（没有变化可报）。
 */
export interface ToolSurfaceTracker {
  announced: readonly string[] | null;
  pendingReminder: string | null;
  pendingSnapshot: readonly string[] | null;
}

export function createToolSurfaceTracker(): ToolSurfaceTracker {
  return { announced: null, pendingReminder: null, pendingSnapshot: null };
}

/** 每轮拿到当轮可广告工具名后调用。首轮只记快照不产出提醒。 */
export function observeToolSurface(tracker: ToolSurfaceTracker, names: readonly string[]): void {
  if (tracker.announced === null) {
    tracker.announced = [...names];
    tracker.pendingReminder = null;
    tracker.pendingSnapshot = null;
    return;
  }
  const delta = diffToolSurface(tracker.announced, names);
  if (delta === null) {
    tracker.pendingReminder = null;
    tracker.pendingSnapshot = null;
    return;
  }
  tracker.pendingReminder = renderToolSurfaceDeltaReminder(delta);
  tracker.pendingSnapshot = [...names];
}

/** 在 reminder 注入点取走待发提醒（取走后快照前移，同一变化不会报第二次）。 */
export function takeToolSurfaceReminder(tracker: ToolSurfaceTracker): string | null {
  if (tracker.pendingReminder === null) return null;
  const reminder = tracker.pendingReminder;
  if (tracker.pendingSnapshot !== null) tracker.announced = tracker.pendingSnapshot;
  tracker.pendingReminder = null;
  tracker.pendingSnapshot = null;
  return reminder;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
