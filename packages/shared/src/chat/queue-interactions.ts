// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D38 队列语义完整交互 —— 判定层 + 纯函数编排(G-42,2026-09-24 立,遵循统一工程规范)
//
// **自证结论(改本文件前先读)**:
//   · D69 `input-notices.ts` 已落排队许可判定 `queueInteractionPerms`(canReorder/canUndo/
//     canInterject + deniedNotice 组合矩阵)与五条文案 —— 本模块**直接复用**该判定做许可门,
//     不另立第二套判定(纪律同 D69 注释)。
//   · 队列状态本体在 web chat store 的 `sideQueueByConversation`(D28 SideQueueItem:
//     id/text/createdAt),入队/消费三 action(enqueue/remove/shift)与 W27 预备消息优先
//     规则(message-input.tsx 流结束 effect + use-message-send.ts 短路)**已有**;
//     本模块补的是交互动作的纯函数编排与模式可配(steer vs queue)。
//
// 范式同 D69 input-notices / D71 turn-status:常量 + 纯函数 + 穷尽 switch 零 default +
// assertNever;端内不得再建第二套判定。
//
// **W27 不变式(专门用例锁死,见 __tests__/queue-interactions.test.ts)**:
//   本模块全部为纯函数,**不含队首选择语义** ——
//   · `reorderQueue` 输出与输入 length/元素引用集恒等(只重排,不增删);
//   · `applyQueueEdit` 只改目标项 text,入队时间戳 createdAt 等元数据字段引用不动;
//   · `interruptPlan` 不触碰任何队列数组,只产出 {stopFirst, thenRun} 计划,
//     队首由**调用方**以既有读取路径(queue[0])传入 —— 队首选择逻辑一行不动。

/**
 * 词包命名空间(web 侧 `useTranslations('ai.pane.queueOps')`)。
 * 注意:**拒绝提示不在本命名空间取词** —— deniedNotice 产出的 `denied.<action>`
 * 唯一文案本体在 D69 `ai.pane.inputNotices.queue.denied.*`(2026-09-24 单点消费收口,
 * 曾在 shared 包 ai.pane.queueOps.denied.* 留过一份同文副本,已删除,不得再加回)。
 */
export const QUEUE_OPS_NAMESPACE = 'ai.pane.queueOps' as const

/** 拼 queueOps 词包键(各端共用唯一命名空间前缀)。 */
export function queueOpsKey(key: string): string {
  return `${QUEUE_OPS_NAMESPACE}.${key}`
}

import type { QueueInteractionPerms, QueueDeniedAction, QueueDenyReason } from './input-notices'
import { deniedCauseNotice, deniedNotice, queueReasonKey } from './input-notices'

// ---------------------------------------------------------------------------
// ① 交互动词五种 + 交互描述类型
// ---------------------------------------------------------------------------

/**
 * 队列交互动词五种(取值即语义;与 D69 QUEUE_DENIED_ACTIONS 的映射见 interactionAllowed)。
 *   · reorder        —— 拖动调整排队顺序
 *   · undo           —— 撤回排队消息
 *   · edit           —— 编辑队列项文本(元数据不动)
 *   · interruptAndRun —— 「打断并执行」:先停当前流,再跑队首
 *   · setMode        —— 队列模式可配(steer vs queue,用户偏好,恒可切)
 */
export const QUEUE_INTERACTION_KINDS = [
  'reorder',
  'undo',
  'edit',
  'interruptAndRun',
  'setMode',
] as const
export type QueueInteractionKind = (typeof QUEUE_INTERACTION_KINDS)[number]

const QUEUE_INTERACTION_KIND_SET: ReadonlySet<string> = new Set<string>(QUEUE_INTERACTION_KINDS)

export function isQueueInteractionKind(value: string): value is QueueInteractionKind {
  return QUEUE_INTERACTION_KIND_SET.has(value)
}

/** 队列项文本编辑补丁:**只携带 text** —— 类型层面封死"编辑改元数据"的可能 */
interface QueueEditPatch {
  readonly text: string
}

/** 一次队列交互的完整描述(渲染层构造,store/编排层消费) */

// ---------------------------------------------------------------------------
// ② 许可门(复用 D69 queueInteractionPerms,不另立第二套判定)
// ---------------------------------------------------------------------------

/** 单次交互的许可结论;被拒时 deniedKey 非空(denied.<action> 族,与 D69 deniedNotice 同键) */
export interface InteractionVerdict {
  readonly allowed: boolean
  /** 拒绝提示键(`denied.<action>`,渲染层在 D69 命名空间下加 `queue.` 前缀消费,即 `ai.pane.inputNotices.queue.denied.<action>`);allowed=true 时恒 null */
  readonly deniedKey: string | null
  /**
   * **具体条件**文案键(`denied.cause.<reason>`,D162 ①)。allowed=true 时恒 null。
   * 渲染层禁止把 action 键与 cause 键合成一句"当前不可用" —— 那等于没写。
   */
  readonly causeKey: string | null
}

/**
 * D69 动作 ← D38 动词映射(唯一派发点):
 *   · reorder        → 'reorder'
 *   · undo / edit    → 'undo'   (编辑与撤回同门:项仍在队列才可动;被拒同族「无法撤回排队消息」)
 *   · interruptAndRun → 'interject'(打断并执行属插话族;Runtime 不支持时降级为继续排队)
 *   · setMode        → 无对应(用户偏好,恒可切)
 */
function d69ActionOf(kind: QueueInteractionKind): QueueDeniedAction | null {
  switch (kind) {
    case 'reorder':
      return 'reorder'
    case 'undo':
    case 'edit':
      return 'undo'
    case 'interruptAndRun':
      return 'interject'
    case 'setMode':
      return null
  }
  return assertNeverKind(kind)
}

function assertNeverKind(kind: never): never {
  throw new Error(`unhandled queue interaction kind: ${String(kind)}`)
}

/**
 * 从 D69 perms 推导 (action, reason) 合法组合里的拒绝原因
 * (deniedNotice 只对合法组合出键;这里保证喂进去的组合必合法)。
 */
function denyReasonFor(action: QueueDeniedAction, perms: QueueInteractionPerms): QueueDenyReason {
  switch (action) {
    case 'reorder':
      // G-171a:队列并发变更(看到的是旧队列,重排会覆盖新顺序)优先于流式锁定;
      // 否则流式中锁定重排(W27 出队顺序预期);再否则唯一可能是队列空。
      if (perms.queueChanged) return 'queueChanged'
      return perms.reasonKey === queueReasonKey('turnRunning') ? 'streaming' : 'emptyQueue'
    case 'undo':
      // G-171a:目标项可能已被外部动过 ⇒ 并发变更;否则队列空。
      return perms.queueChanged ? 'queueChanged' : 'emptyQueue'
    case 'interject':
      // 优先级同六格:能力硬缺口最先(不得被后两个条件掩盖)> 审批待决让行 > 控制命令。
      if (!perms.runtimeSupportsInterjection) return 'runtimeNoInterject'
      if (perms.awaitingApproval) return 'awaitingApproval'
      if (perms.isControlCommand && perms.streaming) return 'controlCommand'
      return 'runtimeNoInterject'
  }
  return assertNeverDeniedAction(action)
}

function assertNeverDeniedAction(action: never): never {
  throw new Error(`unhandled queue denied action: ${String(action)}`)
}

/**
 * 交互动词 → 许可结论(**许可门唯一入口**,perms 必须来自 D69 `queueInteractionPerms`)。
 *
 * setMode 恒可切(模式是用户偏好;Runtime 不支持插话时的降级由 `effectiveMode` 处理,
 * 不在这里拦)。其余动词被拒时 deniedKey 与 D69 `deniedNotice` 同键(在 inputNotices
 * 命名空间下加 `queue.` 前缀取词,单一文案本体):
 *   reorder → denied.reorder / undo,edit → denied.undo / interruptAndRun → denied.interject
 */
/**
 * 具体条件文案键(D162 ①,G-937950):`denied.<action>` 只说"不能做什么",这一份说
 * "为什么不能"。唯一本体是 D69 `input-notices.ts` 的 `deniedCauseNotice`
 * (穷尽 switch + assertNever),本文件只消费不复制 —— 端内不得再抄第二张 reason→键表。
 */
export function interactionAllowed(
  kind: QueueInteractionKind,
  perms: QueueInteractionPerms,
): InteractionVerdict {
  const d69Action = d69ActionOf(kind)
  if (d69Action === null) return { allowed: true, deniedKey: null, causeKey: null }

  const allowed =
    d69Action === 'reorder'
      ? perms.canReorder
      : d69Action === 'undo'
        ? perms.canUndo
        : perms.canInterject
  if (allowed) return { allowed: true, deniedKey: null, causeKey: null }
  const reason = denyReasonFor(d69Action, perms)
  return {
    allowed: false,
    deniedKey: deniedNotice(d69Action, reason),
    // D162 ①:"不能做什么"之外必须同时给出"为什么不能"。原因只由本文件的 denyReasonFor 判一次,
    // 键由 D69 deniedCauseNotice 从同一个 reason 派生(端内不抄第二张 reason→文案表,必漂移)。
    causeKey: deniedCauseNotice(reason),
  }
}

// ---------------------------------------------------------------------------
// ③ 纯函数编排:重排 / 编辑 / 打断计划
// ---------------------------------------------------------------------------

/**
 * 队列重排(W27 不变式:输出与输入 length/元素引用集恒等)。
 * 越界 / 同位 / 非整数索引一律返回**原数组**(同一引用,渲染层可据此跳过重渲染)。
 * 语义:先摘除 fromIndex 项,再插到 toIndex(HTML5 DnD 常规语义)。
 */
export function reorderQueue<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): readonly T[] {
  const len = items.length
  if (fromIndex === toIndex) return items
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return items
  if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len) return items
  const next = items.slice()
  const [moved] = next.splice(fromIndex, 1)
  if (moved === undefined) return items
  next.splice(toIndex, 0, moved)
  return next
}

/** 可编辑队列项的最小结构(SideQueueItem 同形:id/text/createdAt) */
export interface EditableQueueItem {
  readonly id: string
  readonly text: string
  readonly createdAt: number
}

/**
 * 编辑队列项(W27 纪律:编辑不得改变入队时间戳与优先级字段)。
 * patch 类型只携带 text(元数据在类型层面不可触碰);实现按 id 定位、浅展开替换,
 * 其余字段与**其他项的引用**全部原样保留。id 不存在 / trim 后空文本 ⇒ 返回原数组。
 */
export function applyQueueEdit<T extends EditableQueueItem>(
  items: readonly T[],
  id: string,
  patch: QueueEditPatch,
): readonly T[] {
  const text = patch.text.trim()
  if (!text) return items
  const idx = items.findIndex((it) => it.id === id)
  if (idx === -1) return items
  const target = items[idx]
  if (!target) return items
  const next = items.slice()
  next[idx] = { ...target, text }
  return next
}

/** 当前流式运行状态的最小描述(调用方从 store isStreaming / streamingAssistantId 取) */
interface QueueRunningState {
  readonly streaming: boolean
  readonly streamingMessageId: string | null
}

/**
 * 「打断并执行」计划 = 先停当前再跑队首。
 *   · stopFirst —— 是否需要先停当前流(W2 abort 通道;非流式时无需打断)
 *   · thenRun   —— 打断后要执行的项 id;null = 队列空,无可执行
 *
 * **不含队首选择语义**:queueHead 由调用方以既有读取路径(queue[0])传入,
 * 本函数不做任何队列数组操作(结构性用例锁死输出键集)。
 */
export function interruptPlan(
  runningState: QueueRunningState,
  queueHead: { readonly id: string } | null,
): { readonly stopFirst: boolean; readonly thenRun: string | null } {
  return {
    stopFirst: runningState.streaming,
    thenRun: queueHead?.id ?? null,
  }
}

// ---------------------------------------------------------------------------
// ④ 队列模式可配(steer vs queue,遵循统一工程规范)
// ---------------------------------------------------------------------------

/** 队列模式两种:steer = 插话优先(尽量注入运行中的 Turn)/ queue = 排队优先(顺序出队) */
export const FOLLOW_UP_MODES = ['steer', 'queue'] as const
export type FollowUpMode = (typeof FOLLOW_UP_MODES)[number]

const FOLLOW_UP_MODE_SET: ReadonlySet<string> = new Set<string>(FOLLOW_UP_MODES)

export function isFollowUpMode(value: string): value is FollowUpMode {
  return FOLLOW_UP_MODE_SET.has(value)
}

/**
 * 跟进方式本地持久化键(2026-12-25 李总定案:队列条不再放模式按钮,偏好移到设置页)。
 * Web 由 chat store 的 persist 承载,RN 用 AsyncStorage、小程序用 Taro storage;三端共用同一键名。
 */
export const FOLLOW_UP_MODE_STORAGE_KEY = 'ihui.chat.followUpMode' as const

/** 设置页展示顺序(默认排队在前、插话优先后):三端共用,端内不得各排一套。 */
export const FOLLOW_UP_MODE_UI_ORDER = ['queue', 'steer'] as const satisfies readonly FollowUpMode[]

/**
 * 把存储/外部读回的任意值收敛成合法 FollowUpMode。
 * 缺失、空串、坏值一律回落默认 'queue'(坏偏好不得改变发送行为),且不抛错。
 */
export function parseFollowUpMode(value: unknown): FollowUpMode {
  return typeof value === 'string' && isFollowUpMode(value) ? value : 'queue'
}

/** 模式文案键(`ai.pane.queueOps.mode.<mode>`) */
export function followUpModeKey(mode: FollowUpMode): string {
  return `mode.${mode}`
}

/**
 * 模式降级提示键(文案对齐 D69 「当前 Runtime 不支持插话,消息将继续排队」原句,
 * 键值落本命名空间 ai.pane.queueOps.degraded.runtimeNoInterject)。
 */
export const FOLLOW_UP_DEGRADE_KEY = 'degraded.runtimeNoInterject' as const

/** 模式解析结论:degraded=true 时 degradedKey 非空(渲染层必须显式渲染降级句) */
export interface FollowUpModeResolution {
  readonly mode: FollowUpMode
  readonly degraded: boolean
  readonly degradedKey: string | null
}

/**
 * 生效模式(**纯函数**):Runtime 不支持插话时,steer 请求降级为 queue 且给出降级文案键;
 * queue 请求不受 Runtime 能力影响(排队本就是插话的降级路径,无需再降)。
 */
export function effectiveMode(
  preference: FollowUpMode,
  runtimeSupport: boolean,
): FollowUpModeResolution {
  if (preference === 'steer' && !runtimeSupport) {
    return { mode: 'queue', degraded: true, degradedKey: FOLLOW_UP_DEGRADE_KEY }
  }
  return { mode: preference, degraded: false, degradedKey: null }
}

/** 流结束时能不能自动把队首发出去。暂停,或暂停态没量到,都不发。 */
export function followUpAutoFlushAllowed(paused: boolean | null): boolean {
  return paused === false
}

const CAPACITY_QUEUE_OPS = ['pause', 'resume', 'delete', 'move', 'sendNow'] as const
export type CapacityQueueOp = (typeof CAPACITY_QUEUE_OPS)[number]

export type CapacityQueuePlan = {
  readonly disposition: 'admitted' | 'refused' | 'unjudged'
  readonly reason:
    | 'paused'
    | 'resumed'
    | 'already-paused'
    | 'not-paused'
    | 'deleted'
    | 'moved'
    | 'sent-now'
    | 'already-front'
    | 'op-unrecognized'
    | 'queue-unmeasured'
    | 'queue-invalid'
    | 'pause-unmeasured'
    | 'item-absent'
    | 'index-invalid'
  readonly order: readonly string[]
}

function capacityItemIdOk(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !/[\s\0]/.test(value)
}

/**
 * 限流队列的五个用户动词。
 * 队列名单没量到时不改顺序,也不把「没量到」说成空队列。
 * 要删、要挪、要立即发的那一条必须在量到的名单里。
 */
export function admitCapacityQueueOp(input: {
  op: unknown
  queueIds: readonly string[] | null
  paused: boolean | null
  itemId?: unknown
  toIndex?: unknown
}): CapacityQueuePlan {
  const plan = (
    disposition: CapacityQueuePlan['disposition'],
    reason: CapacityQueuePlan['reason'],
    order: readonly string[],
  ): CapacityQueuePlan => ({ disposition, reason, order })
  if (
    typeof input.op !== 'string' ||
    !(CAPACITY_QUEUE_OPS as readonly string[]).includes(input.op)
  ) {
    return plan('unjudged', 'op-unrecognized', [])
  }
  if (input.queueIds === null) return plan('unjudged', 'queue-unmeasured', [])
  const ids = input.queueIds
  if (ids.some((id) => !capacityItemIdOk(id)) || new Set(ids).size !== ids.length) {
    return plan('unjudged', 'queue-invalid', [])
  }
  const op = input.op as CapacityQueueOp
  if (op === 'pause' || op === 'resume') {
    if (typeof input.paused !== 'boolean') return plan('unjudged', 'pause-unmeasured', ids)
    if (op === 'pause' && input.paused) return plan('refused', 'already-paused', ids)
    if (op === 'resume' && !input.paused) return plan('refused', 'not-paused', ids)
    return plan('admitted', op === 'pause' ? 'paused' : 'resumed', ids)
  }
  if (!capacityItemIdOk(input.itemId) || !ids.includes(input.itemId)) {
    return plan('unjudged', 'item-absent', ids)
  }
  const itemId = input.itemId
  if (op === 'delete')
    return plan(
      'admitted',
      'deleted',
      ids.filter((id) => id !== itemId),
    )
  if (op === 'sendNow') {
    if (ids[0] === itemId) return plan('admitted', 'already-front', ids)
    return plan('admitted', 'sent-now', [itemId, ...ids.filter((id) => id !== itemId)])
  }
  if (
    typeof input.toIndex !== 'number' ||
    !Number.isInteger(input.toIndex) ||
    input.toIndex < 0 ||
    input.toIndex >= ids.length
  ) {
    return plan('unjudged', 'index-invalid', ids)
  }
  const next = ids.filter((id) => id !== itemId)
  next.splice(input.toIndex, 0, itemId)
  return plan('admitted', 'moved', next)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠