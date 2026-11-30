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

import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { workItems, type WorkItem } from '@ihui/database'
import { projectPanelTicket, type PanelTicket } from './work-item-projector.js'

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
