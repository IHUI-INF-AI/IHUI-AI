// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢工作项投影器(2026-11-30 立,个人智能体批次 0)。
//
// 只做一件事:把 super-agent 的 PanelTicket 折叠成用户面的 work_items 行。
// 四条纪律:
//  1. **单向**。判据仍在引擎的 ticketStage(),本层不复算阶段、不回写工单、不参与派单。
//  2. **幂等**。ticket_id 是唯一键,同一张单反复投影只更新派生列,不新增行。
//  3. **已读不回退**。unread 只在首次插入时 true,更新集合里刻意不含它。
//  4. **原文只进 goal**。title 只是从原文截出来的短句,不改写、不让模型重写授权范围
//     (对齐 roles.ts 的 scopeFromRequest:路由席笔记不得进入授权范围)。
//
// 本文件**不导入 db**,是纯函数层,可脱离数据库单测。

// 面板行类型取 PanelView 的元素,而不是从引擎深层路径 import:
// @ihui/shared 的 exports 映射只开 `./super-agent`(没有 `./super-agent/*` 子路径),
// 桶文件又没把 PanelTicket 这一行类型单独导出。用元素类型来派生,永远跟着引擎走,不会各自漂。
import type { PanelView } from '@ihui/shared/super-agent'
import type {
  NewWorkItem,
  WorkItem,
  WorkItemAttention,
  WorkItemChannel,
  WorkItemStage,
} from '@ihui/database'

/** 面板工单行。派生自引擎的 PanelView,不另立一份形状。 */
export type PanelTicket = PanelView['tickets'][number]

/** 投影结果:除归属主体外的一整行。ownerUserId 由调用方(已鉴权的路由)填。 */
export type ProjectedTicket = Omit<NewWorkItem, 'ownerUserId'>

/** 标题上限。卡片一眼能读完的长度,超出截断并加省略号。 */
const TITLE_MAX = 60
/** 目标上限。原文是范围唯一来源,但不允许一条请求把一行撑到几 MB。 */
const GOAL_MAX = 8000

/**
 * 来源串折叠成渠道档。
 * 来源串形如 `hub:web` / `chat:<sessionId>` / `github` / `cron:<jobId>` / `im:<chatId>`。
 * 认不出来的按 api 处理(不静默归到某个更"好看"的档位)。
 */
export function channelFromSource(sourceId: string): WorkItemChannel {
  const parts = sourceId
    .trim()
    .toLowerCase()
    .split(':')
    .map((part) => part.trim())
  const head = parts[0] ?? ''
  switch (head) {
    case 'hub': {
      // hub 的第二段是端(web/mobile/desktop)。端认不出来才退回 web,不替他端代填。
      const endpoint = parts[1] ?? ''
      if (endpoint === 'mobile' || endpoint === 'desktop' || endpoint === 'web') {
        return endpoint
      }
      return 'web'
    }
    case 'web':
      return 'web'
    case 'mobile':
    case 'rn':
      return 'mobile'
    case 'desktop':
      return 'desktop'
    case 'chat':
    case 'im':
    case 'lark':
    case 'feishu':
      return 'im'
    case 'cron':
    case 'schedule':
      return 'cron'
    case 'github':
      return 'github'
    default:
      return 'api'
  }
}

/**
 * 从原始请求里截一句人话当标题。
 * 只做去噪:# 标题符、列表符、引用符、行内代码标记、连续空白;不补主语、不改语气。
 */
export function titleFromGoal(goal: string): string {
  const firstLine =
    goal
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ''
  const cleaned = firstLine
    .replace(/^[#>*\-\s]+/, '')
    .replace(/^\d+[.)、]\s*/, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned.length === 0) return '未命名工作项'
  return cleaned.length > TITLE_MAX ? `${cleaned.slice(0, TITLE_MAX)}…` : cleaned
}

/** person 阶段的行动档直接取 stage.action;其余阶段没有"要人做什么",一律 null。 */
export function attentionOf(stage: PanelTicket['stage']): WorkItemAttention | null {
  return stage.stage === 'person' ? stage.action : null
}

/**
 * 单张工单 → 一行工作项。
 *
 * `now` 显式传入(默认取当前时刻),让单测能钉住时间;插入后不再更新 createdAt。
 */
export function projectPanelTicket(ticket: PanelTicket, now: number = Date.now()): ProjectedTicket {
  const goal = (
    ticket.inputs
      .map((input) => input.text)
      .filter(Boolean)
      .join('\n\n') || ticket.scope
  )
    .slice(0, GOAL_MAX)
    .trim()
  const createdAtMs = typeof ticket.createdAt === 'number' ? ticket.createdAt : now
  const ended = ticket.stage.stage === 'ended'
  // 引擎的面板行不带"最后一次上报时刻"(只有 ended{by,outcome}),所以没有真实结束时间可搬。
  // 批次 0 以"首次观察到它结束"的投影时刻记 ended_at;库侧 upsert 用 COALESCE 保住第一次,
  // 后续同步不会把这个时刻往后推。要精确的结束时刻,得等批次 1 让执行器上报。
  const endedAtMs = ended ? now : null

  return {
    ticketId: ticket.ticketId,
    title: titleFromGoal(goal || ticket.scope),
    goal: goal || ticket.scope,
    stage: ticket.stage.stage as WorkItemStage,
    attention: attentionOf(ticket.stage),
    channel: channelFromSource(ticket.sourceId),
    workspaceId: null,
    workspacePath: ticket.directory ? ticket.directory.slice(0, 512) : null,
    // 批次 0 只有本地执行体;批次 2 起由中枢/订阅模板指定 cloud。
    executor: 'local',
    machineId: null,
    conversationId: ticket.sessionId ? ticket.sessionId.slice(0, 100) : null,
    resultSummary: ticket.report?.text ?? null,
    artifacts: [],
    unread: true,
    createdAt: new Date(createdAtMs),
    // 批次 0 不推断开工时刻:没有真实执行器上报之前,startedAt 保持 null 比猜一个更诚实。
    startedAt: null,
    endedAt: endedAtMs === null ? null : new Date(endedAtMs),
    updatedAt: new Date(now),
  }
}

export interface InboxView {
  /** 要人处理(person 阶段,按 attention 分组不拆,统一进这一档)。 */
  needsPerson: WorkItem[]
  working: WorkItem[]
  idle: WorkItem[]
  ended: WorkItem[]
  counts: {
    needsPerson: number
    working: number
    idle: number
    ended: number
    unread: number
    total: number
  }
}

/**
 * 收件箱分组。四档与 TicketStage 一一对应,不新增第五档:
 * person → needsPerson / working → working / idle → idle / ended → ended。
 * 组内按创建时间倒序(新的在上面);已读计数只算 needsPerson 与 working 档。
 */
export function groupInbox(rows: WorkItem[]): InboxView {
  const needsPerson: WorkItem[] = []
  const working: WorkItem[] = []
  const idle: WorkItem[] = []
  const ended: WorkItem[] = []

  for (const row of rows) {
    if (row.stage === 'person') needsPerson.push(row)
    else if (row.stage === 'working') working.push(row)
    else if (row.stage === 'idle') idle.push(row)
    else ended.push(row)
  }

  const byCreatedDesc = (a: WorkItem, b: WorkItem): number =>
    b.createdAt.getTime() - a.createdAt.getTime()
  needsPerson.sort(byCreatedDesc)
  working.sort(byCreatedDesc)
  idle.sort(byCreatedDesc)
  ended.sort(byCreatedDesc)

  const unread = rows.filter((row) => row.unread && row.stage !== 'ended').length

  return {
    needsPerson,
    working,
    idle,
    ended,
    counts: {
      needsPerson: needsPerson.length,
      working: working.length,
      idle: idle.length,
      ended: ended.length,
      unread,
      total: rows.length,
    },
  }
}
