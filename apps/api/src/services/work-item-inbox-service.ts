// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢收件箱服务(2026-11-30 立,个人智能体批次 0)。
//
// 两件事:读(纯查询)与投影同步(幂等落库)。
// 同步是"读面板 → 折叠 → upsert",不是"重新算阶段":阶段来自 PanelTicket.stage,
// 由引擎的 ticketStage() 给出,本层只搬运。
//
// 安全(AGENTS §5「认证 ≠ 授权」):归属条件落在被发出的那条 SQL 上。
// 冲突键 ticket_id 全局唯一,理论上不会跨主体;仍加一道"外部票"预检 ——
// 若同一 ticket_id 已属于别人,直接跳过并计数告警,绝不覆盖他人行。

import { createHash } from 'node:crypto'
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { workItems, type WorkItem, type WorkItemChannel } from '@ihui/database'
import { projectPanelTicket, titleFromGoal, type PanelTicket } from './work-item-projector.js'

/** 单次读上限。批次 0 只做"今天的事",200 行足够;分页留给批次 4 的完整收件箱。 */
export const INBOX_READ_LIMIT = 200

export interface SyncResult {
  rows: WorkItem[]
  /** 因归属不符被跳过的工单数。>0 说明出现了不该出现的重号,调用方应记 warn。 */
  skippedForeign: number
}

/** 读当前主体的工作项(新的在前)。只按令牌主体过滤,没有第二个入参能改归属。 */
export async function listOwnerWorkItems(
  ownerUserId: string,
  limit: number = INBOX_READ_LIMIT,
): Promise<WorkItem[]> {
  return db
    .select()
    .from(workItems)
    .where(eq(workItems.ownerUserId, ownerUserId))
    .orderBy(desc(workItems.createdAt))
    .limit(limit)
}

/**
 * 把面板工单投影进 work_items(幂等)。
 *
 * - `unread` / `created_at` / `started_at` **不参与更新**,避免"读过的又变未读"和"建单时间漂移"。
 * - `result_summary` / `ended_at` 用 COALESCE:一旦有值就保留,不被后来的空值抹掉。
 * - `goal` / `title` 允许更新:扇入(并单)会把后续请求并进同一张单,范围应随之可见。
 */
export async function syncOwnerWorkItems(
  ownerUserId: string,
  tickets: PanelTicket[],
  now: number = Date.now(),
): Promise<SyncResult> {
  if (tickets.length === 0) {
    return { rows: await listOwnerWorkItems(ownerUserId), skippedForeign: 0 }
  }

  const projected = tickets.map((ticket) => ({
    ...projectPanelTicket(ticket, now),
    ownerUserId,
  }))
  const ticketIds = projected.map((row) => row.ticketId)

  // 预检:同一 ticket_id 已被别人占用的,整张跳过(不覆盖、不报错回显归属)。
  const foreign = await db
    .select({ ticketId: workItems.ticketId })
    .from(workItems)
    .where(and(inArray(workItems.ticketId, ticketIds), ne(workItems.ownerUserId, ownerUserId)))
  const foreignIds = new Set(foreign.map((row) => row.ticketId))
  const values = projected.filter((row) => !foreignIds.has(row.ticketId))

  if (values.length > 0) {
    await db
      .insert(workItems)
      .values(values)
      .onConflictDoUpdate({
        target: workItems.ticketId,
        set: {
          title: sql`excluded.title`,
          goal: sql`excluded.goal`,
          stage: sql`excluded.stage`,
          attention: sql`excluded.attention`,
          channel: sql`excluded.channel`,
          workspaceId: sql`excluded.workspace_id`,
          workspacePath: sql`excluded.workspace_path`,
          executor: sql`excluded.executor`,
          machineId: sql`excluded.machine_id`,
          conversationId: sql`excluded.conversation_id`,
          resultSummary: sql`COALESCE(excluded.result_summary, ${workItems.resultSummary})`,
          endedAt: sql`COALESCE(excluded.ended_at, ${workItems.endedAt})`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
  }

  return {
    rows: await listOwnerWorkItems(ownerUserId),
    skippedForeign: foreignIds.size,
  }
}

export interface NoteWorkItemInput {
  ownerUserId: string
  /** 幂等键(一轮一句话一个)。同一 key 重发只落一行,不产生两张笔记。 */
  noteKey: string
  text: string
  channel: WorkItemChannel
  /** record=记完即归档;defer=留成待办,不结束、也不派工。 */
  kind: 'record' | 'defer'
  now?: number
}

/**
 * 落一条"笔记工作项"。**不建引擎工单** —— 记一笔和先压着都不是要执行的事,
 * 硬给它们建票会占槽、会派工、会在面板里留下永远不动的单。
 *
 * 因此工作项在这里是"自己的一行",不是某张票的投影:
 *  - ticket_id 用 `note:<hash>`,与引擎票号(`ticket-*`)天然分开;
 *  - 投影同步只 upsert 引擎票,不会覆盖笔记行(它压根不在面板里);
 *  - hash 把 owner 与轮次号一起折进去,既保证同一轮重发同 id,又不撑爆 varchar(100)。
 */
export async function createNoteWorkItem(input: NoteWorkItemInput): Promise<WorkItem> {
  const now = new Date(input.now ?? Date.now())
  const goal = input.text.trim()
  const digest = createHash('sha1')
    .update(`${input.ownerUserId}\u0000${input.noteKey}`)
    .digest('hex')
    .slice(0, 24)
  const ticketId = `note:${digest}`

  const [inserted] = await db
    .insert(workItems)
    .values({
      ownerUserId: input.ownerUserId,
      ticketId,
      title: titleFromGoal(goal),
      goal,
      stage: input.kind === 'record' ? 'ended' : 'idle',
      attention: null,
      channel: input.channel,
      executor: 'local',
      unread: true,
      createdAt: now,
      endedAt: input.kind === 'record' ? now : null,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: workItems.ticketId })
    .returning()

  if (inserted) return inserted

  // 冲突只有一种来源:同一轮重发。读回那一行即可,不改它的已读/结束时刻。
  const [existing] = await db
    .select()
    .from(workItems)
    .where(eq(workItems.ticketId, ticketId))
    .limit(1)
  if (!existing) throw new Error('note work item vanished after conflict')
  return existing
}

/**
 * 把一条工作项标为已读。归属条件落在 SQL 上(id + owner 同时命中才更新),
 * 别人的行改不动,也读不出"存不存在"的差异 —— 路由统一回 404,不泄露归属。
 *
 * 只改 unread 与 updatedAt,不动 stage/endedAt:已读是"人看过了",
 * 不是"这件事结束了",两码事不能混在一个字段里。
 */
export async function markWorkItemRead(
  ownerUserId: string,
  itemId: string,
  now: number = Date.now(),
): Promise<WorkItem | null> {
  const [row] = await db
    .update(workItems)
    .set({ unread: false, updatedAt: new Date(now) })
    .where(and(eq(workItems.id, itemId), eq(workItems.ownerUserId, ownerUserId)))
    .returning()
  return row ?? null
}
