// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, or, desc, asc, gt, sql, inArray, isNull, isNotNull, lt } from 'drizzle-orm'
import type { NotificationPartition } from '@ihui/types'
import { db } from './index.js'
import {
  notifications,
  messages,
  users,
  comments,
  eduOrders,
  eduPointRecords,
  lessons,
  liveChannels,
  resources,
  examPapers,
  type Notification,
  type Message,
} from '@ihui/database'
import { logger } from '../utils/logger.js'

// =============================================================================
// Notifications
// =============================================================================

/**
 * 站内通知创建后，异步推一份到用户的微信总管会话（2026-12-20 立）。
 *
 * 为什么放在这里而不是 notifyUser：通知有多个创建出口（notifyUser、通知队列 worker、
 * 广播、预算告警、登录异常、HR/教育/社交业务直建），全部最终落到本文件的三个创建函数。
 * 把推送挂在这条单一出口上，才能做到「本项目的所有通知」都像老板秘书一样进微信。
 * 用函数内动态 import 避开 db 层 ↔ wechat-hub 服务的循环依赖；失败只记日志、不抛，
 * 推送绝不拖垮通知本身。
 */
function pushCreatedNotificationsToWechatMaster(
  rows: ReadonlyArray<Pick<Notification, 'id' | 'userId' | 'title' | 'content'>>,
): void {
  if (rows.length === 0) return
  const inputs = rows
    .map((row) => ({
      id: row.id,
      userId: row.userId,
      title: row.title,
      content: row.content,
    }))
    .filter((row) =>
      [row.title, row.content].some((part) => typeof part === 'string' && part.trim()),
    )
  if (inputs.length === 0) return
  void import('../services/wechat-hub/master-push.js')
    .then(({ pushWechatMasterNotifications }) => pushWechatMasterNotifications(inputs))
    .catch((err) => {
      logger.warn('notification-queries: 微信总管推送失败', {
        err,
        notificationIds: inputs.map((row) => row.id),
      })
    })
}

/** D195 分区契约的声明在 @ihui/types(跨端唯一类型源),本文件只取用不再另写一份。 */

export async function findNotificationsByUser(
  userId: string,
  opts: {
    page: number
    pageSize: number
    type?: string
    unreadOnly?: boolean
    partition?: NotificationPartition
    /** 复合水位 (createdAt,id);方向固定 newer,只在成对传入时启用 */
    since?: { createdAt: Date; id: string }
  },
): Promise<{ list: Notification[]; total: number }> {
  const conds = [eq(notifications.userId, userId)]
  if (opts.type) conds.push(eq(notifications.type, opts.type))
  if (opts.unreadOnly) conds.push(eq(notifications.isRead, false))
  // 缺省 active:归档的语义是"从打扰我的流里收走",默认视图若混入归档行就等于没隐藏。
  const partition = opts.partition ?? 'active'
  conds.push(
    partition === 'archived'
      ? isNotNull(notifications.archivedAt)
      : isNull(notifications.archivedAt),
  )
  // 断点续读:(createdAt,id) 双列同向 gt —— 与 chat-queries 的 keyset 唯一实现同构。
  // 只比 createdAt 会把同一时刻的兄弟行整批跳过(通知批量插入时同刻很常见);
  // id 是 uuid 全序唯一,作决胜键稳定。这里不新建第三套游标实现。
  if (opts.since) {
    const { createdAt, id } = opts.since
    const newer = or(
      gt(notifications.createdAt, createdAt),
      and(eq(notifications.createdAt, createdAt), gt(notifications.id, id)),
    )
    // or() 在 drizzle 的类型里可能返回 undefined;判据失效方向必须是显式不放宽
    if (!newer) throw new Error('通知 keyset 条件构造失败,拒绝退回无水位全表查询')
    conds.push(newer)
  }
  const where = and(...conds)

  // since 模式从旧到新升序取「水位之后」的一页,供调用方以本页最后一条滚动续拉;
  // 普通模式保持原 desc + offset,逐字节不动既有分页语义。
  const base = db.select().from(notifications).where(where)
  const paged = opts.since
    ? base
        .orderBy(asc(notifications.createdAt), asc(notifications.id))
        .limit(opts.pageSize)
        .offset(0)
    : base
        .orderBy(desc(notifications.createdAt))
        .limit(opts.pageSize)
        .offset((opts.page - 1) * opts.pageSize)

  const [list, totalRows] = await Promise.all([
    paged,
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(notifications)
      .where(where),
  ])

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 创建单条通知。
 * data 字段为可选的 JSON 附加数据（存入 jsonb 列）。
 */
export async function createNotification(input: {
  userId: string
  type: string
  title: string
  content?: string
  data?: Record<string, unknown>
}): Promise<Notification> {
  const rows = await db
    .insert(notifications)
    .values({
      userId: input.userId,
      type: input.type,
      title: input.title,
      content: input.content ?? null,
      data: input.data ?? null,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建通知失败')
  pushCreatedNotificationsToWechatMaster([row])
  return row
}

/** SQLSTATE 取码(postgres-js 把错误码挂在 code 上;非 DB 异常返回 undefined)。 */
function pgErrorCode(err: unknown): string | undefined {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : undefined
}

let warnedMissingIdemSchema = false

/** F-512:迁移未执行时的降级只告警一次(每进程),避免刷屏。 */
function warnMissingIdemSchemaOnce(detail: string): void {
  if (warnedMissingIdemSchema) return
  warnedMissingIdemSchema = true
  console.warn(
    `[notification] 投递幂等结构未就绪(${detail}),降级为修复前行为;请执行 ` +
      'packages/database/drizzle/20261114120000_notifications_delivery_idempotency.sql',
  )
}

/**
 * F-512:带幂等键的创建通知 —— 队列重投不重复落库。
 *
 * `ON CONFLICT (user_id, idempotency_key) DO NOTHING`:
 * - 首投插入并 `created=true`;
 * - 重投命中唯一索引 ⇒ 不插入,回查既有行并 `created=false`(调用方据此跳过重复推送/发信)。
 *
 * 迁移未落地的库有两种退化(都**只告警一次**,保持投递可用 —— 宁可暂时不去重,
 * 也不能让"代码先上线、迁移后执行"的窗口把站内信全部打成 500):
 * - `42703` 缺列 idempotency_key ⇒ 按修复前的列集插入;
 * - `42P10` 有列无唯一索引 ⇒ 带键普通插入(键落库但暂不去重)。
 */
export async function createNotificationIdempotent(input: {
  userId: string
  type: string
  title: string
  content?: string
  data?: Record<string, unknown>
  idempotencyKey: string
}): Promise<{ notification: Notification; created: boolean }> {
  const baseValues = {
    userId: input.userId,
    type: input.type,
    title: input.title,
    content: input.content ?? null,
    data: input.data ?? null,
  }
  // 初值只为让"catch 里必 return/throw"的路径在类型层无歧义(TS 对 try 内赋值偏保守)
  let rows: Notification[] = []
  try {
    rows = await db
      .insert(notifications)
      .values({ ...baseValues, idempotencyKey: input.idempotencyKey })
      .onConflictDoNothing({
        target: [notifications.userId, notifications.idempotencyKey],
      })
      .returning()
  } catch (err) {
    const code = pgErrorCode(err)
    if (code === '42703') {
      // 列都没有 ⇒ 也无法按 idempotency_key 回查,直接按修复前的"首投"语义返回
      warnMissingIdemSchemaOnce('缺列 idempotency_key')
      const plain = await db.insert(notifications).values(baseValues).returning()
      const plainRow = plain[0]
      if (!plainRow) throw new Error('创建通知失败')
      pushCreatedNotificationsToWechatMaster([plainRow])
      return { notification: plainRow, created: true }
    }
    if (code !== '42P10') throw err
    warnMissingIdemSchemaOnce('缺唯一索引 notifications_user_idem_uq')
    rows = await db
      .insert(notifications)
      .values({ ...baseValues, idempotencyKey: input.idempotencyKey })
      .returning()
  }
  const row = rows[0]
  if (row) {
    pushCreatedNotificationsToWechatMaster([row])
    return { notification: row, created: true }
  }

  const existing = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, input.userId),
        eq(notifications.idempotencyKey, input.idempotencyKey),
      ),
    )
    .limit(1)
  const found = existing[0]
  if (!found) throw new Error('创建通知失败')
  return { notification: found, created: false }
}

/**
 * F-512:抢占邮件出口(跨实例互斥)。返回 true = 本次可发信。
 *
 * 条件:`email_sent_at IS NULL`(未送达)且 claim 为空或已过期(上次发信途中进程被杀)。
 * 同一条通知并发重投时只有一个 UPDATE 命中,其余拿到 0 行 ⇒ 不重复发信。
 * 缺列(迁移未执行)⇒ 放行并告警一次,等于回到修复前语义,不让发信整体不可用。
 */
export async function claimNotificationEmail(
  id: string,
  staleMs: number = 5 * 60_000,
): Promise<boolean> {
  const now = new Date()
  try {
    const rows = await db
      .update(notifications)
      .set({ emailClaimedAt: now })
      .where(
        and(
          eq(notifications.id, id),
          isNull(notifications.emailSentAt),
          or(
            isNull(notifications.emailClaimedAt),
            lt(notifications.emailClaimedAt, new Date(now.getTime() - staleMs)),
          ),
        ),
      )
      .returning({ id: notifications.id })
    return rows.length > 0
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
    warnMissingIdemSchemaOnce('缺列 email_claimed_at/email_sent_at')
    return true
  }
}

/** 释放本次抢占(发信失败/无可用通道):让下一次重投能再抢,而不是白等过期窗口。 */
export async function releaseNotificationEmailClaim(id: string): Promise<void> {
  try {
    await db.update(notifications).set({ emailClaimedAt: null }).where(eq(notifications.id, id))
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
  }
}

/** 标记邮件已送达:此后再重投只补站内信,不再发信。 */
export async function markNotificationEmailSent(id: string): Promise<void> {
  try {
    await db.update(notifications).set({ emailSentAt: new Date() }).where(eq(notifications.id, id))
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
  }
}

/**
 * 抢占移动推送出口（跨实例互斥）。返回 true = 本次可向 Expo/FCM 发。
 * 判据与邮件出口同构：push_sent_at 为空，且 claim 为空/已过期才命中。
 * 缺列（迁移未执行）⇒ 放行并告警一次，保持推送可用。
 */
export async function claimNotificationPush(
  id: string,
  staleMs: number = 5 * 60_000,
): Promise<boolean> {
  const now = new Date()
  try {
    const rows = await db
      .update(notifications)
      .set({
        pushClaimedAt: now,
        pushAttempts: sql`${notifications.pushAttempts} + 1`,
        pushError: null,
        pushNextRetryAt: null,
      })
      .where(
        and(
          eq(notifications.id, id),
          isNull(notifications.pushSentAt),
          or(
            isNull(notifications.pushClaimedAt),
            lt(notifications.pushClaimedAt, new Date(now.getTime() - staleMs)),
          ),
        ),
      )
      .returning({ id: notifications.id })
    return rows.length > 0
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
    warnMissingIdemSchemaOnce('缺列 push_claimed_at/push_sent_at')
    return true
  }
}

/** 释放移动推送抢占（上游失败/无通道）：保留失败原因与退避时间，让重投/巡检能再抢。 */
export async function releaseNotificationPushClaim(id: string): Promise<void> {
  try {
    await db.update(notifications).set({ pushClaimedAt: null }).where(eq(notifications.id, id))
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
  }
}

/**
 * 记录一次可重试失败：释放 claim，写最后错误与下次可重试时间。
 * 不让失败停在内存里 —— 进程重启/蓝绿切换后，巡检仍能从库里捡起来。
 */
export async function recordNotificationPushFailure(
  id: string,
  errorMessage: string,
  nextRetryAt: Date | null,
): Promise<void> {
  try {
    await db
      .update(notifications)
      .set({
        pushClaimedAt: null,
        pushError: errorMessage.slice(0, 500),
        pushNextRetryAt: nextRetryAt,
      })
      .where(eq(notifications.id, id))
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
  }
}

/**
 * 标记移动推送已尝试送达：此后再重投不重复弹系统通知。
 * `delivered=true` 才写 push_delivered_at；被偏好/频控/无 token 抑制时写 reason，
 * 运营看板即可把"真送达"与"按规则没发"分开统计。
 */
export async function markNotificationPushSent(
  id: string,
  opts: { delivered?: boolean; reason?: string } = {},
): Promise<void> {
  const delivered = opts.delivered === true
  const reason = opts.reason?.slice(0, 500) ?? null
  try {
    await db
      .update(notifications)
      .set({
        pushSentAt: new Date(),
        pushClaimedAt: null,
        pushError: reason,
        pushNextRetryAt: null,
        pushDeliveredAt: delivered ? new Date() : null,
      })
      .where(eq(notifications.id, id))
  } catch (err) {
    if (pgErrorCode(err) !== '42703') throw err
  }
}

/**
 * 巡检候选：只取"已尝试过、尚未终态、退避时间已到"的通知。
 * push_attempts > 0 把从未走过推送的站内信排除在外，避免巡检给全表补发。
 */
export async function findNotificationPushRetryCandidates(
  limit = 20,
  now: Date = new Date(),
): Promise<Notification[]> {
  return db
    .select()
    .from(notifications)
    .where(
      and(
        isNull(notifications.pushSentAt),
        isNull(notifications.pushClaimedAt),
        isNotNull(notifications.pushNextRetryAt),
        lt(notifications.pushNextRetryAt, now),
        gt(notifications.pushAttempts, 0),
      ),
    )
    .orderBy(asc(notifications.pushNextRetryAt))
    .limit(Math.max(1, Math.min(100, limit)))
}

export async function findNotificationById(
  id: string,
  userId?: string,
): Promise<Notification | undefined> {
  // F-154(2026-11-08):详情读取必须带归属谓词;未传 userId 的内部调用保持旧形状。
  const where = userId
    ? and(eq(notifications.id, id), eq(notifications.userId, userId))
    : eq(notifications.id, id)
  const rows = await db.select().from(notifications).where(where).limit(1)
  return rows[0]
}

export async function countUnread(userId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
        // D195:已归档行不再计入红点 —— "隐藏一条动态"的语义就是它不该继续打扰我;
        // 若计数仍含归档行,"全部已读"与红点会互相掩盖对方的存在。
        isNull(notifications.archivedAt),
      ),
    )
  return Number(rows[0]?.count ?? 0)
}

/**
 * 重连权威状态快照(2026-11-24):按本地已知 ids 查它们此刻的真状态。
 * 用途:WS 帧不重放 —— 断线期别的设备把已知通知标已读/归档时,createdAt 水位只补新增行,
 * 拿不到翻转。重连后拿本地 ids 来这里对账,返回确实已读/归档的 id 子集。
 *
 * 零 migration:只用既有 isRead/archivedAt/userId 列。
 * 防越权:userId 显式入参并进 where,查询不到别人的行(AGENTS §5)。
 * ids 由调用方限制上限(路由层 max 500),返回体有界。
 */
export async function queryNotificationStateIds(
  userId: string,
  ids: string[],
): Promise<{ readIds: string[]; archivedIds: string[]; deletedIds: string[] }> {
  if (ids.length === 0) return { readIds: [], archivedIds: [], deletedIds: [] }
  const rows = await db
    .select({
      id: notifications.id,
      isRead: notifications.isRead,
      archivedAt: notifications.archivedAt,
    })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), inArray(notifications.id, ids)))
  const readIds: string[] = []
  const archivedIds: string[] = []
  const found = new Set<string>()
  for (const row of rows) {
    found.add(row.id)
    if (row.isRead) readIds.push(row.id)
    if (row.archivedAt) archivedIds.push(row.id)
  }
  // 删除翻转(2026-11-24 第二切片):传入的本地已知 ids 中,在本人库里已查不到的即为被删。
  // where 带 userId ⇒ 只在本人的行集里判存在;返回的是「传入但本人库查不到」的确切 ids,
  // 消费端据此本地移除。不泄露别人的任何字段(只回 id 本身,且是客户端自己传来的 id)。
  const deletedIds = ids.filter((id) => !found.has(id))
  return { readIds, archivedIds, deletedIds }
}

export async function markAsRead(id: string, userId: string): Promise<Notification | undefined> {
  const rows = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 标记全部已读,返回**真正翻转的 id 列表**(不是 count):
 * 通知状态翻转事件要按 ids 精确同步别的设备,只有 count 就无从知道哪些行变了,
 * 只能让对端"无条件全量置读"—— 那会把对端本地尚未收到的新通知也洗成已读。
 * 零 migration:只用既有 id 列 + returning,不改表结构。
 */
export async function markAllAsRead(userId: string): Promise<string[]> {
  const rows = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
    .returning({ id: notifications.id })
  return rows.map((r) => r.id)
}

/**
 * D195 隐藏(归档)一条动态:写 archived_at,不删行 —— 归档必须可撤销,删了就无可追认。
 * 归属条件与 markAsRead/deleteNotification 同口径:userId 由承载层显式入参传入,
 * 不从被操作记录反推。查不到行(非本人或不存在)由路由层判 404。
 * 重复归档幂等:COALESCE 保住首次归档时刻,再点一次不会把它刷成新值。
 */
export async function archiveNotification(
  id: string,
  userId: string,
): Promise<Notification | undefined> {
  const rows = await db
    .update(notifications)
    .set({ archivedAt: sql`COALESCE(${notifications.archivedAt}, now())` })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning()
  return rows[0]
}

/** D195 恢复一条动态:清掉 archived_at 即回到 active 分区(位置按 createdAt 重排,不额外记状态)。 */
export async function restoreNotification(
  id: string,
  userId: string,
): Promise<Notification | undefined> {
  const rows = await db
    .update(notifications)
    .set({ archivedAt: null })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning()
  return rows[0]
}

export async function deleteNotification(
  id: string,
  userId: string,
): Promise<Notification | undefined> {
  const rows = await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 清空当前用户的全部通知(DELETE /notifications)。
 * 归属过滤是**唯一**的 where 条件 —— 漏掉 userId 就是把全表通知删光,
 * 所以这里与 markAllAsRead/deleteNotification 保持同口径:必须带 userId。
 */
export async function deleteAllNotifications(userId: string): Promise<string[]> {
  const rows = await db
    .delete(notifications)
    .where(eq(notifications.userId, userId))
    .returning({ id: notifications.id })
  // 返回被删的确切 ids:路由层据此广播 delete-all,消费端按 ids 精确移除,
  // 不把本地尚未收到的新通知一起洗掉(与 read-all 同口径)。
  return rows.map((r) => r.id)
}

// =============================================================================
// Messages / Conversations
// =============================================================================

export interface ConversationRow {
  id: string
  senderId: string
  receiverId: string
  content: string
  isRead: boolean
  createdAt: Date
  otherUserId: string
  otherNickname: string | null
  otherAvatar: string | null
}

/**
 * 查询当前用户的会话列表：每个对话对方取最近一条消息，按最后消息时间倒序。
 * 使用 ROW_NUMBER() 窗口函数取每个会话最近一条，再 join users 取对方信息。
 */
export async function findConversations(
  userId: string,
  page: number,
  pageSize: number,
): Promise<{ list: ConversationRow[]; total: number }> {
  const otherExpr = sql<string>`CASE WHEN ${messages.senderId} = ${userId} THEN ${messages.receiverId} ELSE ${messages.senderId} END`

  // 子查询：用 ROW_NUMBER() 窗口函数取每个会话最近一条消息
  // raw SQL 字段必须用 .as() 声明别名，否则 Drizzle 子查询引用时会报错
  const latest = db
    .select({
      id: messages.id,
      senderId: messages.senderId,
      receiverId: messages.receiverId,
      content: messages.content,
      isRead: messages.isRead,
      createdAt: messages.createdAt,
      otherUserId: otherExpr.as('otherUserId'),
      rn: sql<number>`row_number() over (partition by ${otherExpr} order by ${messages.createdAt} desc)`.as(
        'rn',
      ),
    })
    .from(messages)
    .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)))
    .as('latest')

  const involvedWhere = or(eq(messages.senderId, userId), eq(messages.receiverId, userId))

  const [list, totalRows] = await Promise.all([
    db
      .select({
        id: latest.id,
        senderId: latest.senderId,
        receiverId: latest.receiverId,
        content: latest.content,
        isRead: latest.isRead,
        createdAt: latest.createdAt,
        otherUserId: latest.otherUserId,
        otherNickname: users.nickname,
        otherAvatar: users.avatar,
      })
      .from(latest)
      .leftJoin(users, eq(users.id, latest.otherUserId))
      .where(eq(latest.rn, 1))
      .orderBy(desc(latest.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`COUNT(DISTINCT ${otherExpr})` })
      .from(messages)
      .where(involvedWhere),
  ])

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 查询当前用户与某用户的消息历史，按时间正序（分页）。
 */
export async function findMessagesBetween(
  userId: string,
  otherUserId: string,
  page: number,
  pageSize: number,
): Promise<{ list: Message[]; total: number }> {
  const where = or(
    and(eq(messages.senderId, userId), eq(messages.receiverId, otherUserId)),
    and(eq(messages.senderId, otherUserId), eq(messages.receiverId, userId)),
  )

  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(where)
      .orderBy(asc(messages.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(messages)
      .where(where),
  ])

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/**
 * 只把「对端 peerId 发给本人」的未读消息置已读,返回实际更新条数(F-211)。
 * 原实现按 userId 全量清未读,会把与其它会话的未读一并吞掉。
 */
export async function markMessagesReadWithPeer(userId: string, peerId: string): Promise<number> {
  const updated = await db
    .update(messages)
    .set({ isRead: true })
    .where(
      and(
        eq(messages.receiverId, userId),
        eq(messages.senderId, peerId),
        eq(messages.isRead, false),
      ),
    )
    .returning({ id: messages.id })
  return updated.length
}

export async function createMessage(
  senderId: string,
  receiverId: string,
  content: string,
): Promise<Message> {
  const rows = await db.insert(messages).values({ senderId, receiverId, content }).returning()
  const row = rows[0]
  if (!row) {
    throw new Error('创建消息失败')
  }
  return row
}

// =============================================================================
// Admin
// =============================================================================

export async function findAllNotificationsForAdmin(
  page: number,
  pageSize: number,
  opts: { type?: string; userId?: string },
): Promise<{ list: Notification[]; total: number }> {
  const conds = []
  if (opts.type) conds.push(eq(notifications.type, opts.type))
  if (opts.userId) conds.push(eq(notifications.userId, opts.userId))
  const where = conds.length > 0 ? and(...conds) : undefined

  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(where)
      .orderBy(desc(notifications.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(notifications)
      .where(where),
  ])

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

/** F-639:群发写入单批行数上限 —— 每行 4 个绑定参数,500 行远低于 PG 的 65535 参数上限。 */
export const BROADCAST_INSERT_CHUNK_SIZE = 500

/**
 * 群发系统通知给有效用户(status=1,排除 0=禁用 / 3=注销)。
 * 返回创建的通知列表（含 userId，便于路由层逐条推送 WebSocket）。
 * F-639:按 BROADCAST_INSERT_CHUNK_SIZE 分批写入;任一批失败立即抛出(带批次与已写入行数),
 * 不再把整批失败静默当成成功 —— 调用方必须看到真实结果。
 */
export async function broadcastNotification(input: {
  title: string
  content: string
  type: string
}): Promise<Notification[]> {
  const recipients = await db.select({ id: users.id }).from(users).where(eq(users.status, 1))
  if (recipients.length === 0) return []

  const created: Notification[] = []
  for (let offset = 0; offset < recipients.length; offset += BROADCAST_INSERT_CHUNK_SIZE) {
    const batch = recipients.slice(offset, offset + BROADCAST_INSERT_CHUNK_SIZE)
    try {
      const rows = await db
        .insert(notifications)
        .values(
          batch.map((u) => ({
            userId: u.id,
            title: input.title,
            content: input.content,
            type: input.type,
          })),
        )
        .returning()
      created.push(...rows)
      pushCreatedNotificationsToWechatMaster(rows)
    } catch (e) {
      const batchNo = Math.floor(offset / BROADCAST_INSERT_CHUNK_SIZE) + 1
      throw new Error(
        `群发通知分批写入失败(第 ${batchNo} 批,已写入 ${created.length}/${recipients.length} 行):${(e as Error).message}`,
      )
    }
  }
  return created
}

// =============================================================================
// Topic Aggregation — 通知列表业务标题/图标聚合
// =============================================================================

/**
 * 支持业务聚合的通知类型联合。
 * 10 种业务映射：
 * - order → edu_orders.order_no
 * - follow → users.nickname
 * - comment → comments.content（摘要 50 字符）
 * - like → resources.title
 * - system → 无业务查询
 * - point → edu_point_records.description
 * - course → lessons.title
 * - live → live_channels.title
 * - resource → resources.title
 * - exam → exam_papers.title
 */
export type NotificationTopicType =
  | 'order'
  | 'follow'
  | 'comment'
  | 'like'
  | 'system'
  | 'point'
  | 'course'
  | 'live'
  | 'resource'
  | 'exam'

const TOPIC_ICONS: Record<NotificationTopicType, string> = {
  order: 'order',
  follow: 'user',
  comment: 'comment',
  like: 'like',
  system: 'system',
  point: 'point',
  course: 'course',
  live: 'live',
  resource: 'resource',
  exam: 'exam',
}

const TOPIC_SUMMARY_MAX = 50

export interface NotificationTopic {
  topicTitle: string | null
  topicIcon: string | null
}

/**
 * 从通知 data 字段提取业务对象 ID。
 * 兼容多种 key 命名：bizId / businessId / targetId / orderId / commentId / userId / courseId / lessonId / liveId / examId / paperId / pointId / resourceId。
 */
function extractBizId(n: Notification): string | null {
  if (!n.data) return null
  const data = n.data as Record<string, unknown>
  const keys = [
    'bizId',
    'businessId',
    'targetId',
    'orderId',
    'commentId',
    'userId',
    'courseId',
    'lessonId',
    'liveId',
    'examId',
    'paperId',
    'pointId',
    'resourceId',
  ]
  for (const k of keys) {
    const v = data[k]
    if (typeof v === 'string' && v.length > 0) return v
  }
  return null
}

function truncateSummary(text: string | null): string | null {
  if (text === null) return null
  return text.length > TOPIC_SUMMARY_MAX ? text.slice(0, TOPIC_SUMMARY_MAX) + '...' : text
}

/**
 * 批量查询辅助：执行 IN 查询并构造 id → title 映射。
 * 查询失败时优雅降级返回空 Map（不抛错）。
 */
async function batchQuery(
  ids: Set<string> | undefined,
  query: (ids: string[]) => Promise<{ id: string; title: string | null }[]>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (!ids || ids.size === 0) return map
  try {
    const rows = await query([...ids])
    for (const r of rows) {
      const title = truncateSummary(r.title)
      if (title !== null) map.set(r.id, title)
    }
  } catch {
    // 优雅降级：业务记录被删除或查询失败时返回空 Map
  }
  return map
}

/**
 * 通知列表业务标题聚合（批量查询优化，避免 N+1）。
 *
 * 实现思路：
 * 1. 按 type 分组，从 data 字段提取业务 ID
 * 2. 对每种类型用 IN 批量查询对应业务表
 * 3. 内存映射回 notification.id → { topicTitle, topicIcon }
 * 4. 业务记录缺失时返回 null（优雅降级）
 *
 * @param list 通知列表
 * @returns Map<notificationId, NotificationTopic>
 */
export async function getTopicMap(list: Notification[]): Promise<Map<string, NotificationTopic>> {
  const topicMap = new Map<string, NotificationTopic>()
  if (list.length === 0) return topicMap

  // 按 type 分组业务 ID
  const idsByType: Partial<Record<NotificationTopicType, Set<string>>> = {}
  for (const n of list) {
    const icon = TOPIC_ICONS[n.type as NotificationTopicType]
    if (n.type === 'system') {
      topicMap.set(n.id, { topicTitle: null, topicIcon: icon ?? null })
      continue
    }
    if (!icon) {
      // 未知类型直接返回 null（向前兼容）
      topicMap.set(n.id, { topicTitle: null, topicIcon: null })
      continue
    }
    const bizId = extractBizId(n)
    if (!bizId) {
      topicMap.set(n.id, { topicTitle: null, topicIcon: icon })
      continue
    }
    const bucket = idsByType[n.type as NotificationTopicType]
    if (bucket) bucket.add(bizId)
    else idsByType[n.type as NotificationTopicType] = new Set([bizId])
  }

  // 各类型批量查询（并行执行，每类型仅 1 次 SQL，避免 N+1）
  const [
    orderMap,
    followMap,
    commentMap,
    likeMap,
    pointMap,
    courseMap,
    liveMap,
    resourceMap,
    examMap,
  ] = await Promise.all([
    batchQuery(idsByType.order, (ids) =>
      db
        .select({ id: eduOrders.id, title: eduOrders.orderNo })
        .from(eduOrders)
        .where(inArray(eduOrders.id, ids)),
    ),
    batchQuery(idsByType.follow, (ids) =>
      db.select({ id: users.id, title: users.nickname }).from(users).where(inArray(users.id, ids)),
    ),
    batchQuery(idsByType.comment, (ids) =>
      db
        .select({ id: comments.id, title: comments.content })
        .from(comments)
        .where(inArray(comments.id, ids)),
    ),
    batchQuery(idsByType.like, (ids) =>
      db
        .select({ id: resources.id, title: resources.title })
        .from(resources)
        .where(inArray(resources.id, ids)),
    ),
    batchQuery(idsByType.point, (ids) =>
      db
        .select({ id: eduPointRecords.id, title: eduPointRecords.description })
        .from(eduPointRecords)
        .where(inArray(eduPointRecords.id, ids)),
    ),
    batchQuery(idsByType.course, (ids) =>
      db
        .select({ id: lessons.id, title: lessons.title })
        .from(lessons)
        .where(inArray(lessons.id, ids)),
    ),
    batchQuery(idsByType.live, (ids) =>
      db
        .select({ id: liveChannels.id, title: liveChannels.title })
        .from(liveChannels)
        .where(inArray(liveChannels.id, ids)),
    ),
    batchQuery(idsByType.resource, (ids) =>
      db
        .select({ id: resources.id, title: resources.title })
        .from(resources)
        .where(inArray(resources.id, ids)),
    ),
    batchQuery(idsByType.exam, (ids) =>
      db
        .select({ id: examPapers.id, title: examPapers.title })
        .from(examPapers)
        .where(inArray(examPapers.id, ids)),
    ),
  ])

  const titleLookup: Partial<Record<NotificationTopicType, Map<string, string>>> = {
    order: orderMap,
    follow: followMap,
    comment: commentMap,
    like: likeMap,
    point: pointMap,
    course: courseMap,
    live: liveMap,
    resource: resourceMap,
    exam: examMap,
  }

  // 回填每条通知的 topicTitle（system 与缺 ID 已在首轮设置）
  for (const n of list) {
    if (topicMap.has(n.id)) continue
    const type = n.type as NotificationTopicType
    const icon = TOPIC_ICONS[type] ?? null
    const bizId = extractBizId(n)
    if (!bizId) {
      topicMap.set(n.id, { topicTitle: null, topicIcon: icon })
      continue
    }
    const titleMap = titleLookup[type]
    const title = titleMap ? (titleMap.get(bizId) ?? null) : null
    topicMap.set(n.id, { topicTitle: truncateSummary(title), topicIcon: icon })
  }

  return topicMap
}

/**
 * 将通知列表附加 topicTitle / topicIcon 字段（基于 getTopicMap）。
 * 返回新数组，不修改入参。
 */
export async function attachTopicToList<T extends Notification>(
  list: T[],
): Promise<(T & NotificationTopic)[]> {
  const topicMap = await getTopicMap(list)
  return list.map((n) => {
    const t = topicMap.get(n.id)
    return {
      ...n,
      topicTitle: t?.topicTitle ?? null,
      topicIcon: t?.topicIcon ?? null,
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
