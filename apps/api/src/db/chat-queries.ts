// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  eq,
  ne,
  and,
  or,
  desc,
  asc,
  ilike,
  sql,
  lt,
  gt,
  lte,
  isNull,
  isNotNull,
  inArray,
  count,
  type SQL,
} from 'drizzle-orm'
import { randomBytes } from 'node:crypto'
// D35:游标存续性的类型与 web / 小程序 / RN 共用同一份定义(投影契约住在共享层)。
// 用 `import type` 是刻意的 —— 该值在 api 侧只出现在返回值形状里,不需要运行时依赖。
import type { HistoryCursorState } from '@ihui/shared/chat'
// 2026-11-23:标题入库前净化 —— 与 auto-title 生成侧同一份纯文本规则(单一真相源)。
import { plainTitleText } from '@ihui/shared'
import { asContainsTerm } from '../utils/like-escape.js'
import { db, dbRead } from './index.js'
import {
  chatConversations,
  chatMessages,
  chatFavorites,
  chatMessageFeedbacks,
  type ChatConversation,
  type ChatMessage,
} from '@ihui/database'
// F-300:绑定时刻权限档事实的读/合并口径与消息 metadata 键名同源(纯函数,不反向依赖本模块)。
import {
  readMessagePermissionStamp,
  withMessagePermissionStamp,
  type MessagePermissionStamp,
} from '../services/message-permission-stamp.js'
import { createClientId } from '@ihui/shared/utils/client-id'

// =============================================================================
// 对话
// =============================================================================

interface CreateConversationInput {
  userId: string
  title?: string
  model?: string
  systemPrompt?: string
  metadata?: unknown
  /** 录入端(web / rn / miniapp),缺省 web;只作展示,不参与归属鉴权 */
  source?: string
  /** 源系统记录 id(小程序 history.id),与 source 组成收编幂等键 */
  sourceRef?: string
}

export async function createConversation(
  input: CreateConversationInput,
): Promise<ChatConversation> {
  // 2026-11-23:标题在**入库前**过一遍纯文本净化 —— 创建方不止一个(新建会话 / D176
  // 交接摘要 / 导入),原来谁传什么就存什么,`**摘要**` 会原样进侧栏。净化后为空
  // (纯标记、纯空白)则落 undefined ⇒ 走表默认「新对话」,不留空名会话。
  const cleanTitle = input.title ? plainTitleText(input.title, 255) : null
  const rows = await db
    .insert(chatConversations)
    .values({
      userId: input.userId,
      title: cleanTitle ?? undefined,
      model: input.model,
      systemPrompt: input.systemPrompt,
      metadata: input.metadata as Record<string, unknown> | null,
      ...(input.source ? { source: input.source } : {}),
      ...(input.sourceRef ? { sourceRef: input.sourceRef } : {}),
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建对话失败')
  return row
}

interface ListConversationsOpts {
  page: number
  pageSize: number
  search?: string
  includeArchived?: boolean
  /** 仅返回已归档会话(侧栏归档视图);优先于 includeArchived 的默认排除规则 */
  archivedOnly?: boolean
}

export async function findConversationsByUser(
  userId: string,
  opts: ListConversationsOpts,
): Promise<{
  list: (ChatConversation & { messageCount: number; favorite: boolean })[]
  total: number
}> {
  const conds = [eq(chatConversations.userId, userId)]
  if (opts.search) {
    // 2026-11-23:转义 LIKE 通配符 —— 原来用户搜一个「%」会把全部会话都命中。
    // 2026-12-23:备注同样参与搜索，保证侧栏/历史页输入备注关键词能找到会话。
    const term = asContainsTerm(opts.search)
    conds.push(
      or(
        ilike(chatConversations.title, term),
        sql`coalesce(${chatConversations.metadata}->>'remark', '') ILIKE ${term}`,
      )!,
    )
  }
  if (opts.archivedOnly) conds.push(isNotNull(chatConversations.archivedAt))
  else if (!opts.includeArchived) conds.push(isNull(chatConversations.archivedAt))
  const where = and(...conds)

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: chatConversations.id,
        userId: chatConversations.userId,
        title: chatConversations.title,
        model: chatConversations.model,
        systemPrompt: chatConversations.systemPrompt,
        metadata: chatConversations.metadata,
        lastMessageAt: chatConversations.lastMessageAt,
        lastReadAt: chatConversations.lastReadAt,
        createdAt: chatConversations.createdAt,
        updatedAt: chatConversations.updatedAt,
        archivedAt: chatConversations.archivedAt,
        compressedAt: chatConversations.compressedAt,
        compressedContext: chatConversations.compressedContext,
        shareToken: chatConversations.shareToken,
        shareTokenExpiresAt: chatConversations.shareTokenExpiresAt,
        pinned: chatConversations.pinned,
        pinnedAt: chatConversations.pinnedAt,
        groupId: chatConversations.groupId,
        historyProjectionState: chatConversations.historyProjectionState,
        source: chatConversations.source,
        sourceRef: chatConversations.sourceRef,
      })
      .from(chatConversations)
      .where(where)
      // 2026-08-30 置顶排序:pinned=true 的置顶会话按 pinnedAt 倒序排最前;
      // 非置顶会话 pinnedAt 为 null 不影响,保持原有 lastMessageAt/updatedAt 排序(向后兼容)。
      .orderBy(
        desc(chatConversations.pinned),
        desc(chatConversations.pinnedAt),
        desc(chatConversations.lastMessageAt),
        desc(chatConversations.updatedAt),
      )
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(chatConversations)
      .where(where),
  ])

  // 2026-09-06 P0:消除 messageCount / favorite 两个"每行相关子查询"(曾造成 N+1 全表扫)。
  // 改为一次性聚合:对本页会话 id 一条 GROUP BY 取 count + 一条 IN 查收藏。
  const pageIds = rows.map((r) => r.id)
  const [countRows, favRows] = await Promise.all([
    pageIds.length
      ? db
          .select({
            conversationId: chatMessages.conversationId,
            messageCount: count(chatMessages.id),
          })
          .from(chatMessages)
          .where(inArray(chatMessages.conversationId, pageIds))
          .groupBy(chatMessages.conversationId)
      : Promise.resolve([] as { conversationId: string; messageCount: number }[]),
    pageIds.length
      ? db
          .select({ id: chatFavorites.conversationId })
          .from(chatFavorites)
          .where(
            and(eq(chatFavorites.userId, userId), inArray(chatFavorites.conversationId, pageIds)),
          )
      : Promise.resolve([] as { id: string }[]),
  ])
  const countMap = new Map(countRows.map((r) => [r.conversationId, Number(r.messageCount)]))
  const favSet = new Set(favRows.map((r) => r.id))

  const list = rows.map((r) => ({
    ...r,
    messageCount: countMap.get(r.id) ?? 0,
    favorite: favSet.has(r.id),
  }))

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

export async function findConversationById(id: string): Promise<ChatConversation | undefined> {
  const rows = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, id))
    .limit(1)
  return rows[0]
}

interface UpdateConversationInput {
  title?: string
  model?: string
  systemPrompt?: string
  metadata?: unknown
  pinned?: boolean
}

export async function updateConversation(
  id: string,
  data: UpdateConversationInput,
): Promise<ChatConversation> {
  // 标题先过共享层纯文本净化;净化后无可读文字(null)则保留原标题,不写库。
  const cleanTitle = data.title !== undefined ? plainTitleText(data.title, 255) : null
  const rows = await db
    .update(chatConversations)
    .set({
      ...(cleanTitle !== null && { title: cleanTitle }),
      ...(data.model !== undefined && { model: data.model }),
      ...(data.systemPrompt !== undefined && { systemPrompt: data.systemPrompt }),
      ...(data.metadata !== undefined && {
        metadata: data.metadata as Record<string, unknown> | null,
      }),
      // 置顶/取消置顶:pinned=true 记录 pinnedAt 用于置顶排序,false 清空 pinnedAt
      ...(data.pinned !== undefined && {
        pinned: data.pinned,
        pinnedAt: data.pinned ? new Date() : null,
      }),
      updatedAt: new Date(),
    })
    .where(eq(chatConversations.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('更新对话失败')
  return row
}

/**
 * 仅更新对话标题(2026-09-15 立,四竞品对齐 V2 #15 会话标题自动生成):
 * 带 ownership 校验(非本人对话返回 undefined),供 /conversations/:id/auto-title 使用。
 * 与 updateConversation 的区别:updateConversation 无属主校验(内部端点用)。
 *
 * 2026-11-23 改为**单条原子 CAS**(标题多轮重估之后发现的覆盖漏洞):
 * 原实现先 select 属主、再无条件 set title —— 生成标题有 3 秒 LLM 窗口,这期间用户
 * 手动改写标题时,无条件 set 会把用户命名吞掉。现在 `title = expectedTitle` 进 where:
 * 期间标题变过 ⇒ 命中 0 行 ⇒ 返回 undefined ⇒ 调用方放弃覆盖。属主校验也并进同一条
 * 语句(少一次读,且没有先读后写的中间态)。
 */
export async function updateConversationTitle(
  id: string,
  userId: string,
  title: string,
  expectedTitle: string,
): Promise<ChatConversation | undefined> {
  const rows = await db
    .update(chatConversations)
    .set({ title, updatedAt: new Date() })
    .where(
      and(
        eq(chatConversations.id, id),
        eq(chatConversations.userId, userId),
        eq(chatConversations.title, expectedTitle),
      ),
    )
    .returning()
  return rows[0]
}

/**
 * 仅更新对话的 metadata 字段(merge 模式,不覆盖未传入的 key)。
 * 用于 AI 主动提问挂起状态持久化:在 chat_conversations.metadata.pendingQuestion 写入/清除挂起状态。
 *
 * 设计权衡(2026-07-21):
 * - 用 conversation.metadata 而非 message.metadata,因为前端 onQuestion 时 assistantMessageId
 *   是前端 UUID(占位),DB id 要等 ai-callback 完成后才落地,无法立即持久化到 message.metadata
 * - conversation.metadata 是对话级挂起状态,语义"该对话当前有未回答的提问"
 * - 用户回答后 /chat/answer 清除 pendingQuestion(merge 模式,不动其他 key)
 *
 * 与 updateConversation 的区别:
 * - updateConversation 是覆盖模式(metadata 整体替换)
 * - patchConversationMetadata 是 merge 模式(只更新传入的 key,保留其他 key)
 *
 * userId 用于 ownership 校验,防止越权修改他人对话的 metadata。
 * 返回更新后的对话;若对话不存在或不属于该用户则返回 undefined。
 */
/**
 * F-300(2026-11-13 立):把"绑定时刻的权限档事实"按 messageId 落到会话 metadata。
 *
 * 病灶(原 bindConversationWorkspace):只在会话级记一个 workspacePath,回调时才拿它
 * 去查**当前**档位 —— 档位不是生成时刻事实,并发两条流时先完成的回调会盖到后写入
 * 的路径,而且那个路径是客户端请求体原样。现在 {messageId, mode, workspacePath}
 * 由流式入口在请求处理时一次性落定(路径经登记根 realpath 归一,档位取服务端权限行),
 * 回调只按 messageId 读,客户端伪造路径不再影响徽章。
 *
 * 落点:会话既有 metadata(jsonb)的 `permissionStamps[messageId]` 子对象 —— 回调落库时
 * 助手消息行还不存在(worker 侧才 createMessage),不新增表/列。
 * 不可变:同一 messageId 已有章就不覆盖(首发即事实),返回 true 表示本次真的写了。
 */
export async function bindMessagePermissionStamp(
  id: string,
  userId: string,
  messageId: string,
  stamp: MessagePermissionStamp,
): Promise<boolean> {
  if (!messageId) return false
  const rows = await db
    .select({ metadata: chatConversations.metadata, owner: chatConversations.userId })
    .from(chatConversations)
    .where(eq(chatConversations.id, id))
    .limit(1)
  const row = rows[0]
  // 不属主 / 找不到 → 不写(调用方是流式主链路,绝不能因此报错打断对话)
  if (!row || row.owner !== userId) return false
  const meta = (row.metadata as Record<string, unknown> | null) ?? {}
  if (readMessagePermissionStamp(meta, messageId)) return false
  await db
    .update(chatConversations)
    .set({ metadata: withMessagePermissionStamp(meta, messageId, stamp), updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
  return true
}

/**
 * D201 多根工作区(2026-10-02):会话附加目录集**整表替换**写入口。
 * dirs 为空数组 = 清空(删键,不落空数组 —— 与 workspacePath 同款"无则键不存"口径)。
 * 返回 false = 会话不存在或非属主(调用方据此回 404,不做越权写)。
 */
export async function setConversationAdditionalDirectories(
  id: string,
  userId: string,
  dirs: string[],
): Promise<boolean> {
  const rows = await db
    .select({ metadata: chatConversations.metadata, owner: chatConversations.userId })
    .from(chatConversations)
    .where(eq(chatConversations.id, id))
    .limit(1)
  const row = rows[0]
  if (!row || row.owner !== userId) return false
  const meta = (row.metadata as Record<string, unknown> | null) ?? {}
  const next: Record<string, unknown> = { ...meta }
  if (dirs.length > 0) next.additionalDirectories = dirs
  else delete next.additionalDirectories
  await db
    .update(chatConversations)
    .set({ metadata: next, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
  return true
}

export async function patchConversationMetadata(
  id: string,
  userId: string,
  metadataMerge: Record<string, unknown>,
): Promise<ChatConversation | undefined> {
  // 2026-11-23 改为**单条原子 jsonb 合并**(原实现是"先读整份 metadata 再整体写回"):
  // 读-改-写在并发下会整体回滚对方刚写的键 —— 例:标题打标 titleSource 的 3 秒窗口里,
  // 用户正好回答了 AI 提问(清 pendingQuestion),后写者会把清掉的挂起态又写回来。
  // `||` 只在库里合并传入的键,没有中间态;null 值保留成 "key": null,
  // 读取端(pendingQuestion / issueBinding)一律按"无"判,与既有 merge 语义一致。
  const rows = await db
    .update(chatConversations)
    .set({
      metadata: sql`coalesce(${chatConversations.metadata}, '{}'::jsonb) || ${JSON.stringify(metadataMerge)}::jsonb`,
      updatedAt: new Date(),
    })
    .where(and(eq(chatConversations.id, id), eq(chatConversations.userId, userId)))
    .returning()
  return rows[0]
}

/**
 * 删除单条对话,回报**库侧确认删掉的那批 id**。
 * 2026-09-27 修「deleted:true 是代码常量而非数据库答复」:原来返回 void,调用方
 * (routes/chat.ts)只能在事后写死 true —— 那一行没删掉也与删掉了同形。
 */
export async function deleteConversation(id: string): Promise<string[]> {
  const rows = await db
    .delete(chatConversations)
    .where(eq(chatConversations.id, id))
    .returning({ id: chatConversations.id })
  return rows.map((r) => r.id)
}

// =============================================================================
// 批量操作(2026-07-31 立,对话历史批量删除/收藏/归档)
// 统一用 userId + inArray(ids) 一次过滤,防越权操作他人对话
// =============================================================================

/** 批量删除对话(级联删除消息 + 收藏,由 schema onDelete: cascade 保证) */
export async function deleteConversationsBatch(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const rows = await db
    .delete(chatConversations)
    .where(and(eq(chatConversations.userId, userId), inArray(chatConversations.id, ids)))
    .returning({ id: chatConversations.id })
  return rows.length
}

// =============================================================================
// 清空全部对话(2026-12-04 立,供 AI 工具 conversation_manage action=delete_all)
// 与批量删除的差别:没有 id 清单可传,按 userId 一次删;可保留一条正在进行的会话。
// =============================================================================

/**
 * 列出某用户名下全部对话 id(可排除一条)。
 * 为什么删前必须列:小程序回写引用 source_ref 在统一表那行删掉后查不到(同
 * `collectMiniappRefs` 的既有纪律),不能删完再补。
 */
export async function listConversationIdsForUser(
  userId: string,
  excludeConversationId?: string,
): Promise<string[]> {
  const where = excludeConversationId
    ? and(eq(chatConversations.userId, userId), ne(chatConversations.id, excludeConversationId))
    : eq(chatConversations.userId, userId)
  const rows = await db.select({ id: chatConversations.id }).from(chatConversations).where(where)
  return rows.map((r) => r.id)
}

/**
 * 清空某用户名下全部对话(可保留一条),回报**库侧确认删掉的那批 id**。
 * 返回值取库侧 RETURNING,不取请求侧条数 —— 与单条删除同一条诚实性纪律。
 */
export async function deleteAllConversations(
  userId: string,
  keepConversationId?: string,
): Promise<string[]> {
  const where = keepConversationId
    ? and(eq(chatConversations.userId, userId), ne(chatConversations.id, keepConversationId))
    : eq(chatConversations.userId, userId)
  const rows = await db
    .delete(chatConversations)
    .where(where)
    .returning({ id: chatConversations.id })
  return rows.map((r) => r.id)
}

/** 批量收藏对话(只收藏属于自己的对话,onConflictDoNothing 防重复) */
export async function favoriteConversationsBatch(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  // 先过滤属于自己的 ids,防止收藏他人对话
  const owned = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(and(eq(chatConversations.userId, userId), inArray(chatConversations.id, ids)))
  if (owned.length === 0) return 0
  await db
    .insert(chatFavorites)
    .values(owned.map((r) => ({ userId, conversationId: r.id })))
    .onConflictDoNothing({ target: [chatFavorites.userId, chatFavorites.conversationId] })
  return owned.length
}

/** 批量取消收藏(只删自己的 favorites 行,安全) */
export async function unfavoriteConversationsBatch(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const rows = await db
    .delete(chatFavorites)
    .where(and(eq(chatFavorites.userId, userId), inArray(chatFavorites.conversationId, ids)))
    .returning({ id: chatFavorites.id })
  return rows.length
}

/** 批量归档/取消归档对话(只更新自己的对话) */
export async function setConversationsArchivedBatch(
  userId: string,
  ids: string[],
  archived: boolean,
): Promise<number> {
  if (ids.length === 0) return 0
  const rows = await db
    .update(chatConversations)
    .set({ archivedAt: archived ? sql`now()` : null, updatedAt: new Date() })
    .where(and(eq(chatConversations.userId, userId), inArray(chatConversations.id, ids)))
    .returning({ id: chatConversations.id })
  return rows.length
}

export async function archiveConversation(id: string): Promise<ChatConversation> {
  const rows = await db
    .update(chatConversations)
    .set({ archivedAt: sql`now()`, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('归档对话失败')
  return row
}

export async function unarchiveConversation(id: string): Promise<ChatConversation> {
  const rows = await db
    .update(chatConversations)
    .set({ archivedAt: null, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('取消归档失败')
  return row
}

export async function findMessagesForExport(id: string): Promise<ChatMessage[]> {
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, id))
    .orderBy(asc(chatMessages.createdAt))
}

export async function saveCompressedContext(
  id: string,
  compressedContext: string,
): Promise<ChatConversation> {
  const rows = await db
    .update(chatConversations)
    .set({ compressedContext, compressedAt: sql`now()`, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('保存压缩上下文失败')
  return row
}

// =============================================================================
// 消息
// =============================================================================

interface ListMessagesOpts {
  page: number
  pageSize: number
  before?: string // 游标:返回此 message id 之前的消息(用于加载更早的历史)
  after?: string // 游标:返回此 message id 之后的消息(用于加载新消息)
}

// =============================================================================
// G-788(2026-09-30 立):复合 keyset 条件与排序的**唯一一份**实现
// 旧 findMessages 的 before/after(P1 #24 之前形态,游标是 message id)与
// findMessagesCursor(P1 #24,keyset 游标是 {createdAt,id})都必须走这里 ——
// 两处各写一遍必然漂移,而漂移的表现是"某条翻页路径又只看 createdAt"。
//
// 为什么双列不可省:conversation-import.ts 的落库路径把缺省/非法的 message createdAt
// 一律回退到同一个 conversationCreatedAt(:165-167 与 :198-208),所以"同一时间戳的兄弟行"
// 是常态而非边角。单列 lt/gt(created_at) 与游标同值的行**全部**被排除 ⇒ 向旧翻时被永久跳过。
//
// 方向必须同序:older 用 (lt, lt) + (desc, desc),newer 用 (gt, gt) + (asc, asc)。
// 混用(如主键 gt 而次级键 lt)会产出"翻不动"或"重复返回"。
//
// id 作为决胜键的稳定性:chat_messages.id 是 uuid 列(`uuid('id').defaultRandom()`),
// PG 对 uuid 按字节序比较、无 collation、全序且唯一;写入侧 id 由 gen_random_uuid() 生成,
// 恒为小写规范形,故 JS 侧字典序与 PG 字节序同结论(测试内存 mock 依赖这一点)。
// =============================================================================

/** keyset 比较方向:older=(createdAt,id) < 游标(向旧翻);newer=(createdAt,id) > 游标(向新翻)。 */
type KeysetDirection = 'older' | 'newer'

/** 把游标 (createdAt, id) 落成双列比较,并与调用方的会话过滤相与。 */
function keysetCursorCondition(
  scope: SQL<unknown>,
  direction: KeysetDirection,
  cursor: { createdAt: Date; id: string },
): SQL<unknown> | undefined {
  // 两列同向(older 全 lt / newer 全 gt)就是"比较必须同序"的落点 ——
  // 只有一个运算符旋钮是刻意的:留下两个必然被后来人调成反向。
  const op = direction === 'older' ? lt : gt
  return and(
    scope,
    or(
      op(chatMessages.createdAt, cursor.createdAt),
      and(eq(chatMessages.createdAt, cursor.createdAt), op(chatMessages.id, cursor.id)),
    ),
  )
}

/** 与 keysetCursorCondition 同序的 ORDER BY 键(两列同向,保证 keyset 切分稳定)。 */
function keysetCursorOrderBy(direction: KeysetDirection): [SQL<unknown>, SQL<unknown>] {
  return direction === 'older'
    ? [desc(chatMessages.createdAt), desc(chatMessages.id)]
    : [asc(chatMessages.createdAt), asc(chatMessages.id)]
}

export async function findMessages(
  conversationId: string,
  opts: ListMessagesOpts,
): Promise<{ list: ChatMessage[]; total: number; hasMore: boolean; nextCursor: string | null }> {
  const where = eq(chatMessages.conversationId, conversationId)
  const limit = Math.min(opts.pageSize, 100) // 上限 100

  let list: ChatMessage[]
  let hasMore = false
  let total = 0

  if (opts.before) {
    // 游标模式(before):不需要 total,仅用 hasMore 判断
    const cursorMsg = await findMessageById(opts.before)
    if (!cursorMsg) {
      return { list: [], total: 0, hasMore: false, nextCursor: null }
    }
    // G-788(2026-09-30):原来这里是单列 lt(chatMessages.createdAt, cursorMsg.createdAt)。
    // 导入路径(conversation-import.ts:165-167)把缺省/非法 createdAt 一律回退到**同一个**
    // 会话创建时刻,所以同值兄弟行成批存在;单列比较会把"与游标同一时间戳但排在它后面"
    // 的行一起排除(向旧翻时它们永不被读到),且全程零报错。
    // 修法是复用同文件已入库的复合 keyset 条件(createdAt,id),不新造第三套游标。
    const condition = keysetCursorCondition(where, 'older', {
      createdAt: cursorMsg.createdAt,
      id: cursorMsg.id,
    })
    if (!condition) throw new Error('unreachable: keyset condition builder')
    const rows = await db
      .select()
      .from(chatMessages)
      .where(condition)
      .orderBy(...keysetCursorOrderBy('older'))
      .limit(limit + 1)
    hasMore = rows.length > limit
    list = hasMore ? rows.slice(0, limit) : rows
    list.reverse()
  } else if (opts.after) {
    // 游标模式(after):不需要 total
    const cursorMsg = await findMessageById(opts.after)
    if (!cursorMsg) {
      return { list: [], total: 0, hasMore: false, nextCursor: null }
    }
    // G-788 同上:向新翻时次级键必须与主键同向(gt + asc),否则同值行要么被重复返回,
    // 要么"翻不动"(游标停在同一时间戳的中间,下一批取不到剩余兄弟行)。
    const condition = keysetCursorCondition(where, 'newer', {
      createdAt: cursorMsg.createdAt,
      id: cursorMsg.id,
    })
    if (!condition) throw new Error('unreachable: keyset condition builder')
    const rows = await db
      .select()
      .from(chatMessages)
      .where(condition)
      .orderBy(...keysetCursorOrderBy('newer'))
      .limit(limit + 1)
    hasMore = rows.length > limit
    list = hasMore ? rows.slice(0, limit) : rows
  } else {
    // offset 分页:按 (createdAt, id) desc 取页 + reverse 成正序,page=1 = 最新页(聊天 UI 行业惯例)
    // nextCursor = list[0]?.id(本页最旧一条),供前端 before 续传加载更早历史
    // G-788:排序必须带 id 决胜 —— before 分支现在按 (createdAt,id) 切,若这里只按 createdAt 排,
    // 同值行的先后由 PG 随意决定,页边界与游标就不在同一把序上(表现是翻页重复或跳过)。
    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(chatMessages)
        .where(where)
        .orderBy(...keysetCursorOrderBy('older'))
        .limit(limit)
        .offset((opts.page - 1) * opts.pageSize),
      db
        .select({ count: sql<number>`COUNT(*)` })
        .from(chatMessages)
        .where(where),
    ])
    list = rows.reverse()
    total = Number(totalRows[0]?.count ?? 0)
    hasMore = opts.page * opts.pageSize < total
  }

  // 计算 nextCursor(供前端 before 续传加载更早历史)
  let nextCursor: string | null = null
  if (hasMore) {
    // before / offset 模式:list[0] 是当前页最旧一条,作为下次 before 的 cursor
    // after 模式:list[length-1] 是当前页最新一条,作为下次 after 的 cursor
    if (opts.after) {
      nextCursor = list[list.length - 1]?.id ?? null
    } else {
      nextCursor = list[0]?.id ?? null
    }
  }

  return { list, total, hasMore, nextCursor }
}

// =============================================================================
// P1 #24(2026-09-16):消息 keyset 复合游标分页
// 复合游标 (createdAt, id) 严格 keyset,解决 createdAt 相同时 offset/单键游标分页
// 会重复或遗漏的问题。旧 findMessages 的 before/after/page 模式保持不变(向后兼容)。
// =============================================================================

/** keyset 游标:续传起点 = 已读取的"最旧一条"消息的 (createdAt, id)。
 * createdAt 为 ISO 字符串(便于 JSON 序列化与 base64 传输),id 为消息 UUID。 */
export interface MessageCursor {
  createdAt: string
  id: string
}

interface FindMessagesCursorOpts {
  /** 续传游标;initial 方向可省略(取最新一页) */
  cursor?: MessageCursor | null
  /** 单页条数(1..100) */
  limit: number
  /** initial=取最新 N 条(反转成时间正序);older=在 cursor 之前取更早的 N 条 */
  direction: 'initial' | 'older'
}

interface FindMessagesCursorResult {
  /** 时间正序的消息列表 */
  messages: ChatMessage[]
  /** 下一页续传游标(本页最旧一条的 createdAt+id);无更多时为 null */
  nextCursor: MessageCursor | null
  /** 是否还有更早的消息 */
  hasMore: boolean
}

/**
 * 将游标序列化为前端安全的字符串(base64url(JSON))。
 * 客户端透传此字符串,无需理解内部结构;服务端 decodeMessageCursor 还原。
 */
export function encodeMessageCursor(cursor: MessageCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url')
}

/**
 * 从 base64url(JSON) 还原游标;格式非法返回 null(路由层转 400)。
 * 严格校验 createdAt/id 均为字符串,防注入/越权读取。
 */
export function decodeMessageCursor(raw: string): MessageCursor | null {
  try {
    const json = Buffer.from(raw, 'base64url').toString('utf8')
    const parsed: unknown = JSON.parse(json)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as Record<string, unknown>).createdAt === 'string' &&
      typeof (parsed as Record<string, unknown>).id === 'string'
    ) {
      const obj = parsed as Record<string, unknown>
      return { createdAt: obj.createdAt as string, id: obj.id as string }
    }
  } catch {
    return null
  }
  return null
}

/**
 * keyset 复合游标分页:
 * - initial:WHERE conversation_id = ? ORDER BY created_at DESC LIMIT limit+1,
 *   取回后反转成时间正序;nextCursor = 本页最旧一条(供 older 续传)。
 * - older:严格 keyset WHERE (created_at, id) < (cursor.createdAt, cursor.id),
 *   即 created_at < c.createdAt OR (created_at = c.createdAt AND id < c.id),
 *   ORDER BY created_at DESC LIMIT limit+1,反转成时间正序。
 * - hasMore 用 limit+1 模式判定(多取 1 条)。
 */
export async function findMessagesCursor(
  conversationId: string,
  opts: FindMessagesCursorOpts,
): Promise<FindMessagesCursorResult> {
  const where = eq(chatMessages.conversationId, conversationId)
  const limit = Math.min(Math.max(opts.limit, 1), 100)

  let condition: SQL<unknown> = where
  if (opts.direction === 'older' && opts.cursor) {
    // G-788:这里原本是手写的双列比较,现与旧 findMessages 分支共用 keysetCursorCondition
    // 那一份实现(条件与排序同序这件事只能有一处定义,否则两条翻页路径会各自漂)。
    const combined = keysetCursorCondition(where, 'older', {
      createdAt: new Date(opts.cursor.createdAt),
      id: opts.cursor.id,
    })
    if (!combined) throw new Error('unreachable: keyset condition builder')
    condition = combined
  }

  const rows = await db
    .select()
    .from(chatMessages)
    .where(condition)
    // 复合排序:created_at DESC + id DESC(同时间戳用 id 字典序决胜,保证 keyset 切分稳定)
    .orderBy(...keysetCursorOrderBy('older'))
    .limit(limit + 1)

  const hasMore = rows.length > limit
  // 取前 limit 条(反转前先切片),反转成时间正序
  const slice = hasMore ? rows.slice(0, limit) : rows
  const messages = slice.reverse()

  let nextCursor: MessageCursor | null = null
  const oldest = messages.at(0)
  if (hasMore && oldest) {
    nextCursor = { createdAt: oldest.createdAt.toISOString(), id: oldest.id }
  }

  return { messages, nextCursor, hasMore }
}

/**
 * 取最近若干条“带文档附件元数据”的用户消息(2026-11-27 立,会话级文件上下文)。
 *
 * 只回用户消息,且只回 metadata.attachments 是非空数组的行:
 * - 附件 fileId 由前端在用户消息落库时写入 metadata.attachments;
 * - 网关在用户下一轮没有新增附件时,从这里找最近文件并重新提正文,
 *   让“继续”类追问仍能读到原文件;
 * - 用主库 db 而不是 dbRead:刚发送的 user 消息可能还在副本延迟窗口内。
 *
 * 这里不校验 fileId 归属(读面无 userId 参数);只做形状筛选,归属校验在
 * chat-attachment-context 的 findUploadedFile(ownerId) 统一完成。
 */
export async function findRecentUserAttachmentMessages(
  conversationId: string,
  limit = 8,
): Promise<ChatMessage[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 20)
  const rows = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        eq(chatMessages.role, 'user'),
        sql`jsonb_array_length(
          case
            when jsonb_typeof(${chatMessages.metadata}->'attachments') = 'array'
            then ${chatMessages.metadata}->'attachments'
            else '[]'::jsonb
          end
        ) > 0`,
      ),
    )
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(safeLimit)
  // 与 findMessagesCursor 的返回口径一致:查询按 DESC 取“最新 N 条”,返回前反转成时间正序。
  // collectPersistedAttachments 再从尾部向前扫,才能得到“新→旧”的优先级。
  return rows.reverse()
}

interface FindHistoryTurnPageOpts {
  /** 每页 turn 数;路由层已夹取,这里再兜底夹取 */
  limit: number
  /** 回放断点(turn 序号);direction=newest 时忽略 */
  cursorTurnOrdinal?: number | null
  /** newest=取最新 N turn;older=断点之前(上翻);newer=断点之后(增量续读) */
  direction: 'newest' | 'older' | 'newer'
}

interface HistoryTurnGroup {
  turnOrdinal: number
  messages: ChatMessage[]
}

interface FindHistoryTurnPageResult {
  /** turnOrdinal 升序 */
  turns: HistoryTurnGroup[]
  nextCursor: { turnOrdinal: number } | null
  hasMore: boolean
  /**
   * 本次游标的断点存续性结论。带游标时由 `historyTurnAnchorExists` 的一次索引探测得出;
   * 不带游标(含 direction=newest —— 该方向根本不消费游标)恒为 `{status:'ok'}`,
   * 含义是"本次没有需要存续性判定的断点",不是"断点已被验过"。
   * `stale` 时本页刻意不给数据(turns=[] / nextCursor=null / hasMore=false):
   * 从一个已消失的轮次往下切的窗口,其上沿与客户端已知最旧轮不再相邻,拼回去就是
   * D35 验收第二条要防的"上翻丢帧",所以宁可不给。
   */
  cursorState: HistoryCursorState
}

/**
 * 纯函数:把 SQL 取回的**候选轮次序列**折成本页窗口。
 *
 * 判据集中在 JS 而不是散在 SQL 里,和 `advanceHistoryProjection` 同一方针
 * (SQL 的 `> / <` 只是取数优化,窗口语义这一层要能脱离数据库被判)。
 * 入参顺序按方向不同:`newer` 是升序(ASC),`newest` / `older` 是降序(DESC + limit+1),
 * 与 `findHistoryTurnPage` 里两条 selectDistinct 的 orderBy 同形。
 */
export function selectHistoryTurnWindow(
  candidates: readonly number[],
  limit: number,
  direction: FindHistoryTurnPageOpts['direction'],
): { ordinals: number[]; hasMore: boolean } {
  const hasMore = candidates.length > limit
  const taken = hasMore ? candidates.slice(0, limit) : candidates
  return {
    // 尾部窗口(降序取 limit 条)要还原成升序输出;增量续读本就是升序,不再反转。
    ordinals: direction === 'newer' ? [...taken] : [...taken].reverse(),
    hasMore,
  }
}

/**
 * 纯函数:游标存续性判定。单独成函数是为了让"不带游标 ⇒ 不判"与"带游标而锚点已删 ⇒ stale"
 * 这两条各有正反用例,而不是被埋在 SQL 分支里。
 */
export function evaluateHistoryCursorState(input: {
  cursorConsumed: boolean
  anchorExists: boolean
}): HistoryCursorState {
  if (!input.cursorConsumed) return { status: 'ok' }
  return input.anchorExists ? { status: 'ok' } : { status: 'stale', reason: 'anchor-missing' }
}

/**
 * 游标锚点探测:该会话里"序号正好等于游标的那一轮"是否还有行。
 * 走 idx_chat_messages_by_turn(conversation_id, turn_ordinal)的等值前缀,limit 1,
 * 不数行、不排序 —— 每次带游标的请求多一条常量级查询,换掉"静默丢帧"这一整型故障。
 */
export async function historyTurnAnchorExists(
  conversationId: string,
  turnOrdinal: number,
): Promise<boolean> {
  const rows = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        eq(chatMessages.turnOrdinal, turnOrdinal),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/**
 * 按给定轮次序号集合一次取回全部消息行,并**按传入序号顺序**分组输出(无消息行的轮次剔除)。
 * findHistoryTurnPage 的第二步与 findHistoryTurnWindow 共用 —— 取数与分组口径同源,
 * 不维护第二份(同轮内顺序仍由 (created_at, id) 决胜,与消息级分页同款)。
 */
async function loadTurnGroups(
  conversationId: string,
  ordinals: readonly number[],
): Promise<HistoryTurnGroup[]> {
  if (ordinals.length === 0) return []
  const rows = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        inArray(chatMessages.turnOrdinal, [...ordinals]),
      ),
    )
    .orderBy(asc(chatMessages.turnOrdinal), asc(chatMessages.createdAt), asc(chatMessages.id))

  const byTurn = new Map<number, ChatMessage[]>()
  for (const row of rows) {
    // eslint eqeqeq:== null(含 undefined)改显式双判,语义不变
    if (row.turnOrdinal === null || row.turnOrdinal === undefined) continue
    const list = byTurn.get(row.turnOrdinal)
    if (list) list.push(row)
    else byTurn.set(row.turnOrdinal, [row])
  }
  return ordinals
    .map((turnOrdinal) => ({ turnOrdinal, messages: byTurn.get(turnOrdinal) ?? [] }))
    .filter((g) => g.messages.length > 0)
}

/**
 * turn 分片 keyset 分页(D35 第一段):
 * 1. 先用 DISTINCT turn_ordinal 的 keyset 窗口选出本页的 turn 集合(limit+1 判 hasMore);
 * 2. 再按 (turn_ordinal, created_at, id) 一次性取回这批 turn 的全部消息行,内存分组
 *    —— 两条轻查询,无 N+1;消息行数 = 响应体本身,不拉全量。
 * turn_ordinal 为 NULL 的存量行不可见(回填在第二段);分片语义与共享层
 * projectHistoryPage 同构(@ihui/shared/chat/history-projection)。
 * 窗口折叠的判据在 `selectHistoryTurnWindow`,断点存续性的判据在
 * `evaluateHistoryCursorState`(两条都是纯函数),本函数只做取数与编排。
 */
export async function findHistoryTurnPage(
  conversationId: string,
  opts: FindHistoryTurnPageOpts,
): Promise<FindHistoryTurnPageResult> {
  const limit = Math.min(Math.max(Math.trunc(opts.limit) || 1, 1), 100)
  const convEq = eq(chatMessages.conversationId, conversationId)
  const turnNotNull = isNotNull(chatMessages.turnOrdinal)

  // ---- 第零步:带游标时先探锚点是否还在;锚点已消失 ⇒ 不发窗口查询,直接回空页 + stale ----
  // direction=newest 结构上不消费游标(SQL 无界),故不判:此时传入的 cursor 被忽略,
  // 把它当"需要存续性判定的断点"会让一次无害的整段重建变成 stale。
  const cursorConsumed =
    opts.direction !== 'newest' &&
    opts.cursorTurnOrdinal !== null &&
    opts.cursorTurnOrdinal !== undefined
  if (cursorConsumed) {
    const anchorExists = await historyTurnAnchorExists(
      conversationId,
      opts.cursorTurnOrdinal as number,
    )
    if (!anchorExists) {
      return {
        turns: [],
        nextCursor: null,
        hasMore: false,
        cursorState: evaluateHistoryCursorState({ cursorConsumed: true, anchorExists: false }),
      }
    }
  }

  // ---- 第一步:选出本页 turn 集合 ----
  let turnRows: { turnOrdinal: number }[]
  let hasMore: boolean
  if (opts.direction === 'newer') {
    // 增量续读:断点之后的最小 N 个 turn(升序)
    const ahead = await db
      .selectDistinct({ turnOrdinal: chatMessages.turnOrdinal })
      .from(chatMessages)
      .where(
        // eslint eqeqeq:!= null(含 undefined)改显式双判,语义不变
        opts.cursorTurnOrdinal !== null && opts.cursorTurnOrdinal !== undefined
          ? and(convEq, turnNotNull, gt(chatMessages.turnOrdinal, opts.cursorTurnOrdinal))
          : and(convEq, turnNotNull),
      )
      .orderBy(asc(chatMessages.turnOrdinal))
      .limit(limit + 1)
    const window = selectHistoryTurnWindow(
      ahead.map((r) => Number(r.turnOrdinal)),
      limit,
      'newer',
    )
    hasMore = window.hasMore
    turnRows = window.ordinals.map((turnOrdinal) => ({ turnOrdinal }))
  } else {
    // newest / older:取尾部窗口(降序取 limit+1,反转成升序)
    const where =
      opts.direction === 'older' &&
      opts.cursorTurnOrdinal !== null &&
      opts.cursorTurnOrdinal !== undefined
        ? and(convEq, turnNotNull, lt(chatMessages.turnOrdinal, opts.cursorTurnOrdinal))
        : and(convEq, turnNotNull)
    const behind = await db
      .selectDistinct({ turnOrdinal: chatMessages.turnOrdinal })
      .from(chatMessages)
      .where(where)
      .orderBy(desc(chatMessages.turnOrdinal))
      .limit(limit + 1)
    const window = selectHistoryTurnWindow(
      behind.map((r) => Number(r.turnOrdinal)),
      limit,
      opts.direction,
    )
    hasMore = window.hasMore
    turnRows = window.ordinals.map((turnOrdinal) => ({ turnOrdinal }))
  }

  if (turnRows.length === 0) {
    return { turns: [], nextCursor: null, hasMore: false, cursorState: { status: 'ok' } }
  }

  // ---- 第二步:一次取回本页 turn 的全部消息,按 turn 分组 ----
  const turns = await loadTurnGroups(
    conversationId,
    turnRows.map((t) => t.turnOrdinal),
  )

  let nextCursor: { turnOrdinal: number } | null = null
  if (hasMore && turns.length > 0) {
    // newest/older → 页内最小 turn(供 older 上翻);newer → 页内最大 turn(供继续续读)
    const first = turns[0]
    const last = turns[turns.length - 1]
    if (first && last) {
      nextCursor = {
        turnOrdinal: opts.direction === 'newer' ? last.turnOrdinal : first.turnOrdinal,
      }
    }
  }

  return {
    turns,
    nextCursor,
    hasMore,
    // 走到这里:要么本次没消费游标,要么锚点探测已经通过 —— 两种都记 ok,
    // 但含义由上面的 cursorConsumed 决定,不由这里伪造"已验证"。
    cursorState: evaluateHistoryCursorState({ cursorConsumed, anchorExists: true }),
  }
}

interface FindHistoryTurnWindowOpts {
  /** 中心轮次序号(turnId);路由层已校验为整数 */
  around: number
  /** 中心前后各取几轮;路由层已夹取,这里再兜底夹取 */
  window: number
}

interface FindHistoryTurnWindowResult {
  /** turnOrdinal 升序,含中心轮 */
  turns: HistoryTurnGroup[]
  /** 该方向窗口外是否还有轮次(true ⇒ 对应 cursor 可续翻) */
  hasMoreBefore: boolean
  hasMoreAfter: boolean
  /** 向上翻页断点(窗口内最小轮,配 direction:'older');null = 头部已到头 */
  beforeCursor: { turnOrdinal: number } | null
  /** 向下翻页断点(窗口内最大轮,配 direction:'newer');null = 尾部已到尾 */
  afterCursor: { turnOrdinal: number } | null
}

/**
 * 居中窗口拉取(差距⑤网关侧,2026-10-30 立):以 around 轮为中心,前后各 window 轮。
 * 窗口折叠与边沿探测复用 `selectHistoryTurnWindow` 的 'older'/'newer' 两条既有判据
 * (DESC/ASC 各取 window+1,多出的那条只探边),不发明第二份窗口实现;
 * 锚点探测复用 `historyTurnAnchorExists` —— turn 不存在 ⇒ 返回 null(路由层转 404,
 * 客户端降级开会话顶部,不猜位置)。
 */
export async function findHistoryTurnWindow(
  conversationId: string,
  opts: FindHistoryTurnWindowOpts,
): Promise<FindHistoryTurnWindowResult | null> {
  const around = Math.trunc(opts.around)
  const window = Math.min(Math.max(Math.trunc(opts.window) || 1, 1), 50)

  const anchorExists = await historyTurnAnchorExists(conversationId, around)
  if (!anchorExists) return null

  const convEq = eq(chatMessages.conversationId, conversationId)
  const turnNotNull = isNotNull(chatMessages.turnOrdinal)

  // 上侧:断点之前 DESC 取 window+1(降序候选),'older' 折叠出升序窗口
  const behind = await db
    .selectDistinct({ turnOrdinal: chatMessages.turnOrdinal })
    .from(chatMessages)
    .where(and(convEq, turnNotNull, lt(chatMessages.turnOrdinal, around)))
    .orderBy(desc(chatMessages.turnOrdinal))
    .limit(window + 1)
  const beforeWin = selectHistoryTurnWindow(
    behind.map((r) => Number(r.turnOrdinal)),
    window,
    'older',
  )

  // 下侧:断点之后 ASC 取 window+1,'newer' 折叠(本就升序,不反转)
  const ahead = await db
    .selectDistinct({ turnOrdinal: chatMessages.turnOrdinal })
    .from(chatMessages)
    .where(and(convEq, turnNotNull, gt(chatMessages.turnOrdinal, around)))
    .orderBy(asc(chatMessages.turnOrdinal))
    .limit(window + 1)
  const afterWin = selectHistoryTurnWindow(
    ahead.map((r) => Number(r.turnOrdinal)),
    window,
    'newer',
  )

  const turns = await loadTurnGroups(conversationId, [
    ...beforeWin.ordinals,
    around,
    ...afterWin.ordinals,
  ])

  // cursor 只指向真正进了本页的轮:hasMore 为真而窗口为空不可能共存(候选即页),
  // 但头/尾 turn 的窗口侧为空时 hasMore 恒假 ⇒ null,两端各自到头。
  return {
    turns,
    hasMoreBefore: beforeWin.hasMore,
    hasMoreAfter: afterWin.hasMore,
    beforeCursor:
      beforeWin.hasMore && beforeWin.ordinals.length > 0
        ? { turnOrdinal: beforeWin.ordinals[0] as number }
        : null,
    afterCursor:
      afterWin.hasMore && afterWin.ordinals.length > 0
        ? { turnOrdinal: afterWin.ordinals[afterWin.ordinals.length - 1] as number }
        : null,
  }
}

/** D35:turn 游标序列化(base64url JSON {turnOrdinal}),与 encodeMessageCursor 同形态 */
export function encodeHistoryCursor(cursor: { turnOrdinal: number }): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url')
}

/** D35:turn 游标还原;格式非法(含非整数序号)返回 null,路由层转 400 */
export function decodeHistoryCursor(raw: string): { turnOrdinal: number } | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      Number.isInteger((parsed as Record<string, unknown>).turnOrdinal)
    ) {
      return { turnOrdinal: (parsed as { turnOrdinal: number }).turnOrdinal }
    }
  } catch {
    return null
  }
  return null
}

// =============================================================================
// D35 历史投影状态写入侧(投影器)
// 第一段(迁移 20260924100000)只立列,并写明"投影器写入与消费在后续段落接线";
// 本段就是把写入接上:读侧 GET /conversations/:id/history 透传的 projectionState
// 自此由真实推进产生,不再恒为 null。
// =============================================================================

/**
 * 会话投影状态。三个字段名与语义**逐字取自**立列迁移
 * `packages/database/drizzle/20260924100000_chat_history_projection.sql` 的注释:
 * 「null = 尚未投影过;形态 { nextRolloutByteOffset, nextRolloutOrdinal, lastRolledAt }
 *  byte_offset 为增量回放的字节断点(流式续读),ordinal 为 turn 级语义断点」。
 * 读侧只透传不解释(chat.ts 的 `projectionState`),共享层同样把它当 opaque
 * (`packages/shared/src/chat/history-projection.ts` 的 `HistoryPageWire.projectionState: unknown`)。
 */
export interface HistoryProjectionState {
  /** 增量回放的字节断点:已收口轮次消息正文的 UTF-8 字节累计 */
  nextRolloutByteOffset: number
  /** turn 级语义断点:最后一个已收口轮次的序号 */
  nextRolloutOrdinal: number
  /** 本次推进时间(ISO 8601) */
  lastRolledAt: string
}

/** 一个轮次喂给投影器的切片:轮次序号 + 该轮全部消息正文的 UTF-8 字节数。 */
export interface HistoryTurnSlice {
  readonly turnOrdinal: number
  readonly byteLength: number
}

/** db 与事务内 tx 的共用形状(createMessage / replaceMessages 都在事务里推进)。 */
type ChatTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * jsonb 落的是 unknown,读回必须先过守卫再当断点用:形态不合一律按"尚未投影"
 * (null)处理,让下一次写入从 0 重算 —— 把一个残缺对象当断点会让断点永久卡死。
 */
export function parseHistoryProjectionState(raw: unknown): HistoryProjectionState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (typeof o.nextRolloutByteOffset !== 'number' || !Number.isFinite(o.nextRolloutByteOffset)) {
    return null
  }
  if (typeof o.nextRolloutOrdinal !== 'number' || !Number.isInteger(o.nextRolloutOrdinal)) {
    return null
  }
  if (typeof o.lastRolledAt !== 'string' || o.lastRolledAt.length === 0) return null
  return {
    nextRolloutByteOffset: o.nextRolloutByteOffset,
    nextRolloutOrdinal: o.nextRolloutOrdinal,
    lastRolledAt: o.lastRolledAt,
  }
}

/**
 * 纯函数:由「上一状态 + 断点之后的轮次切片」推出新状态。
 * 判据全部集中在这里(SQL 里的 `turn_ordinal > 断点` 只是同一规则的取数优化,
 * 不是判据本体 —— 因此本函数可脱离数据库单测,取数侧多给行也不会算错)。
 *
 * "已收口" = 序号严格小于本次看到的最大轮次。最新一轮**不**计入:assistant 占位行
 * 先建、正文与 reasoning 随后由 updateMessage 填,把还在变长的一轮写进断点,
 * 增量回放就会读到一个半截轮。用户发下一条消息时该轮才闭合,断点随之推进。
 *
 * 单调性:断点只前进不后退,没有新收口轮次时原样返回 prev(调用方据此跳过写入,
 * 不空刷 lastRolledAt);prev 为 null 且无收口轮次时返回 null —— 读侧保持可空语义。
 * 唯一合法的"后退"发生在 rollHistoryProjection 的 reset 档:那不是把本函数的返回值调小,
 * 而是换一个 prev(null)重算, ordinal 与字节量仍成对同源。读侧对断点变小不敏感:
 * projectionState 全程 opaque(chat.ts 透传 + 共享层 HistoryPageWire.projectionState: unknown),
 * 而客户端时间线合并 mergeHistoryTurnPages 按 turnOrdinal 用 Map 整轮替换(last-write-wins),
 * 所以"从更小的断点重放"只会重发已见过的轮次并覆盖同轮,不会重复累加。
 */
export function advanceHistoryProjection(
  prev: HistoryProjectionState | null,
  slices: readonly HistoryTurnSlice[],
  rolledAt: Date,
): HistoryProjectionState | null {
  const base = prev?.nextRolloutOrdinal ?? 0
  const closed = slices.filter((s) => Number.isInteger(s.turnOrdinal) && s.turnOrdinal > base)
  if (closed.length === 0) return prev
  // 用 reduce 而不是 Math.max(...spread):长会话轮次可能上千,展开成实参有栈上限风险
  const maxSeen = closed.reduce((m, s) => (s.turnOrdinal > m ? s.turnOrdinal : m), base)
  const rolled = closed.filter((s) => s.turnOrdinal < maxSeen)
  if (rolled.length === 0) return prev // 只看到最新一轮 ⇒ 尚无轮次收口
  const bytes = rolled.reduce((sum, s) => sum + Math.max(0, Math.trunc(s.byteLength)), 0)
  const rolledMax = rolled.reduce((m, s) => (s.turnOrdinal > m ? s.turnOrdinal : m), base)
  return {
    nextRolloutByteOffset: (prev?.nextRolloutByteOffset ?? 0) + bytes,
    // 断点落在**最后一个真正计入**的轮次上:轮次序号有缺口时不得越过缺口伪造断点
    nextRolloutOrdinal: rolledMax,
    lastRolledAt: rolledAt.toISOString(),
  }
}

/**
 * 投影器写入:把会话的 rollout 断点推进到"已收口轮次"并落库,返回落库后的状态。
 *
 * `reset: true` 用于**现存行集已不能沿旧断点继续累加**的写入路径(压缩 replaceMessages、
 * 四条删除类路径)。语义是「以当前现存轮次为唯一依据重算,重算结果(哪怕是 null)即权威值」:
 * - 为什么只能重算,不能"把断点回退到不超过现存最大轮":投影状态不是单个游标,而是
 *   { ordinal 断点, 字节累计 } 一对,字节累计的定义就是"断点及之前所有轮次的字节和"
 *   (见 advanceHistoryProjection 的 `prev.nextRolloutByteOffset + bytes`)。只把 ordinal
 *   调小、字节量不动,下一次 roll 的取数窗口 `turn_ordinal > 新断点` 会把被删过又仍在表里的
 *   轮次**再计一遍**;而要把字节量也改对,就必须重读断点之前的全部行 —— 那已经是 reset。
 *   所以"回退"不是更省的选项,它是 reset 的一半再加一笔错账。
 * - 删除类路径里最硬的一格是 editMessageAndTruncateAfter:它**原地改**一条已被计入断点的
 *   用户消息正文,字节累计当场与真实行不符,而 roll 的取数窗口结构上永不回看
 *   `turn_ordinal <= 断点` 的行 ⇒ 不 reset 就是**永久**错账,不是"滞后到下一次开新轮"。
 * - reset 的代价:一次按 (turn_ordinal, content) 两列读该会话全部已分轮行。四个调用点都是
 *   每请求一次的用户动作(chat.ts:895/917/945/1093,无循环调用),与压缩路径已付的同一次扫描同档。
 * - 与不带 reset 的差别:不带 reset 时"无可推进"是常态(会话第一条消息),返回 null 且
 *   **不发 UPDATE**;带 reset 时"无可收口轮次"是一个**结论**(历史已清空 / 只剩仍开放的一轮),
 *   必须把 null 写回去,否则旧断点就永久指着一批已经不存在的轮次 —— 那正是本函数要消灭的形态。
 */
async function rollHistoryProjection(
  executor: ChatTx,
  conversationId: string,
  opts: { reset?: boolean; rolledAt?: Date } = {},
): Promise<HistoryProjectionState | null> {
  const rolledAt = opts.rolledAt ?? new Date()
  let prev: HistoryProjectionState | null = null
  if (!opts.reset) {
    const stateRows = await executor
      .select({ historyProjectionState: chatConversations.historyProjectionState })
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .limit(1)
    prev = parseHistoryProjectionState(stateRows[0]?.historyProjectionState)
  }

  // 只取断点之后的行:断点每轮递增,已收口轮次的正文不会再变,无需每轮重扫全量。
  const base = prev?.nextRolloutOrdinal ?? 0
  const convEq = eq(chatMessages.conversationId, conversationId)
  const rows = await executor
    .select({ turnOrdinal: chatMessages.turnOrdinal, content: chatMessages.content })
    .from(chatMessages)
    .where(
      base > 0
        ? and(convEq, gt(chatMessages.turnOrdinal, base))
        : and(convEq, isNotNull(chatMessages.turnOrdinal)),
    )

  const bytesByTurn = new Map<number, number>()
  for (const row of rows) {
    const ordinal = row.turnOrdinal
    if (typeof ordinal !== 'number' || typeof row.content !== 'string') continue
    // 字节数按 UTF-8 实际字节量,不是字符数:断点是"回放量"的度量,中文会话两者差 3 倍
    const byteLength = Buffer.byteLength(row.content, 'utf8')
    bytesByTurn.set(ordinal, (bytesByTurn.get(ordinal) ?? 0) + byteLength)
  }
  const slices: HistoryTurnSlice[] = [...bytesByTurn.entries()].map(
    ([turnOrdinal, byteLength]) => ({ turnOrdinal, byteLength }),
  )

  const next = advanceHistoryProjection(prev, slices, rolledAt)
  // 非 reset 档:next === prev 即"无事发生",不发空刷 lastRolledAt 的 UPDATE。
  // reset 档:prev 恒为 null(未读),next 为 null 时含义是"现存行集里没有可收口的轮次",
  // 这是要落库的结论而非可跳过的常态 —— 故照常 UPDATE(把陈旧断点清成 null)。
  if (next === prev && !opts.reset) return prev
  await executor
    .update(chatConversations)
    .set({ historyProjectionState: next })
    .where(eq(chatConversations.id, conversationId))
  return next
}

/** 分享页面专用：走只读副本，无数量上限 */
export async function findMessagesForShare(id: string): Promise<ChatMessage[]> {
  return dbRead
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, id))
    .orderBy(asc(chatMessages.createdAt))
}

export interface CreateMessageInput {
  conversationId: string
  /**
   * 客户端指定的消息 id(2026-11-27:号池腿收尾补写用)。
   * 缺省 = DB 按列默认生成;显式传入时必须与端侧占位 id 一致,否则 WS
   * chat_message 广播会被端侧判成另一条消息而重复渲染。
   */
  id?: string
  /**
   * 2026-11-27(A4 顺序倒置根治):本轮用户消息 id。
   * 助手回复落库时按它取**同一条用户消息的 turn**,而不是重新读 max ——
   * 否则同一会话在回调到达前又进来一条用户消息时,回复会被挂到后一轮。
   */
  userMessageId?: string
  role?: string
  content: string
  reasoning?: string
  tokens?: number
  metadata?: unknown
  // 票59(消息级版本切换 1/3):regenerate 的后续落新回复以 (rootId, next) 传两字段,
  // 使新回复以 sibling 身份入族;不传 = 普通消息(存量行为分毫不变)。
  parentMessageId?: string
  siblingIndex?: number
}

/**
 * 创建消息并同步更新 conversation.lastMessageAt / updatedAt。
 * 使用 DB 事务包裹，保证消息插入与对话时间更新原子性。
 */
export async function createMessage(input: CreateMessageInput): Promise<ChatMessage> {
  return db.transaction(async (tx) => {
    // D35(2026-09-24):turn 序号补齐 —— user 消息开启新轮(会话内 max+1),
    // assistant/system 沿用当前轮(无轮时归 turn 1)。
    // O82 续四(2026-09-28)收紧:真库实测"读 max 再 +1"在同会话并发双插下撞号率
    // 100%(60 对全撞,见 apps/api/tests/turn-ordinal-concurrency.test.ts),
    // "尽力而为"不再是可接受形态。先锁会话行(SELECT ... FOR UPDATE)再读 max,
    // 同会话插入按会话行粒度串行;跨会话互不影响。事务末尾本就 UPDATE 这行,
    // 锁序一致无死锁面。
    await tx
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(eq(chatConversations.id, input.conversationId))
      .for('update')

    // 2026-11-27(A4 顺序倒置根治):同一 client messageId 必须幂等。
    // 网关在流开始前先落用户消息,前端首个增量到达后还会补一次 POST;
    // 若这里第二次插入直接撞主键,会把一条已经成功的发送打成 500。
    // 只允许同会话/同角色复用,跨会话或角色不一致一律视为 ID 冲突。
    if (input.id) {
      const existingRows = await tx
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.id, input.id))
        .limit(1)
      const existing = existingRows[0]
      if (existing) {
        const existingRole = input.role ?? 'user'
        if (existing.conversationId !== input.conversationId || existing.role !== existingRole) {
          throw new Error('消息 ID 已属于另一条消息')
        }
        return existing
      }
    }

    const turnRows = await tx
      .select({ maxTurn: sql<number | null>`max(${chatMessages.turnOrdinal})` })
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, input.conversationId))
    const maxTurn = Number(turnRows[0]?.maxTurn ?? 0)
    const role = input.role ?? 'user'
    // 2026-11-28(A4 顺序倒置根治·第二层加固):版本混杂时,客户端补写既可能不带 id,
    // 也可能带一个与网关 barrier 不同的 id;两种都会在助手落库后到达,表现为
    // assistant 后紧跟一条同文 user(turn+1,界面变成 user→assistant→user)。
    // 不再要求 input.id 为空:同 id 已由上方幂等挡掉,不同 id 在这里按"最后一次写入
    // 的时间"折叠——最近一条是 assistant 且它前面是同文 user,或最近一条本身就是
    // 同文 user,只要最近写入发生在 3s 内,就视为同一轮补写并返回既有行。
    // 窗口从"前一条 user 的落库时间"改为"最后一条消息的落库时间":真实一轮模型耗时
    // 可能超过 2s,用前一条 user 计时会漏掉流尾补写(生产实测 2.35s)。
    // 2026-11-28(失败重发加固):若最近一条本身就是同文 user(它还没有得到 assistant
    // 回复),说明该轮仍在 pending;旧客户端在流失败后可能隔十几秒才补写,3s 窗口
    // 接不住。此时把 10 分钟内的同文重发归并到同一个 pending turn,避免 user+user;
    // 一旦该轮已有 assistant,后续同文消息就走上面的 3s 流尾窗口,不再无限折叠。
    if (role === 'user') {
      const tail = await tx
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, input.conversationId))
        .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
        .limit(2)
      const last = tail[0]
      const beforeLast = tail[1]
      const lastAgeMs = last
        ? Date.now() - new Date(last.createdAt).getTime()
        : Number.POSITIVE_INFINITY
      if (
        last?.role === 'user' &&
        last.content === input.content &&
        lastAgeMs >= 0 &&
        lastAgeMs <= 10 * 60 * 1000
      ) {
        return last
      }
      if (lastAgeMs >= 0 && lastAgeMs <= 3_000) {
        if (
          last?.role === 'assistant' &&
          beforeLast?.role === 'user' &&
          beforeLast.content === input.content
        ) {
          return beforeLast
        }
      }
    }
    // 2026-11-27(A4 顺序倒置根治):助手回复优先钉在**它回答的那条消息**的 turn 上。
    // 普通发送锚 userMessageId(用户消息),regenerate 锚 parentMessageId(版本族根)。
    // 只读 max 仍有一个窗口:回调到达前用户又发了一条,回复会被挂到后一轮 —— 消息都在,
    // 但分组错位,界面看起来仍是"回复不在自己那条下面"。两者都没有时退回 max,
    // 保持旧客户端行为。
    let turnOrdinalOverride: number | null = null
    const turnAnchorId = input.parentMessageId ?? input.userMessageId
    if (role === 'assistant' && turnAnchorId) {
      const expectedRole = input.parentMessageId ? 'assistant' : 'user'
      const anchorRows = await tx
        .select({
          conversationId: chatMessages.conversationId,
          role: chatMessages.role,
          turnOrdinal: chatMessages.turnOrdinal,
        })
        .from(chatMessages)
        .where(eq(chatMessages.id, turnAnchorId))
        .limit(1)
      const anchor = anchorRows[0]
      if (anchor) {
        if (anchor.conversationId !== input.conversationId || anchor.role !== expectedRole) {
          throw new Error('turn 锚点不属于当前会话的对应消息')
        }
        turnOrdinalOverride = Number(anchor.turnOrdinal ?? 0) || null
      }
    }
    const turnOrdinal =
      turnOrdinalOverride ?? (role === 'user' ? maxTurn + 1 : Math.max(maxTurn, 1))

    const rows = await tx
      .insert(chatMessages)
      .values({
        ...(input.id ? { id: input.id } : {}),
        conversationId: input.conversationId,
        role,
        content: input.content,
        reasoning: input.reasoning,
        tokens: input.tokens,
        metadata: input.metadata as Record<string, unknown> | null,
        turnOrdinal,
        // 票59:sibling 版本族挂接(undefined 时 Drizzle 落默认 null,与存量行为一致)
        parentMessageId: input.parentMessageId,
        siblingIndex: input.siblingIndex,
      })
      .returning()
    const row = rows[0]
    if (!row) throw new Error('创建消息失败')

    // 同步最近消息时间(仅当新消息时间晚于现有 lastMessageAt,避免并发倒置)
    // 注意: 必须用 lt() 运算符而非 sql`... ${date}` 模板
    // sql 模板绕过 Drizzle mapToDriverValue, 直接传 Date 给 postgres-js Bind,
    // 而 driver.js transparentParser 覆盖了 timestamp serializer 导致 Date 原样到达
    // Buffer.byteLength 报 ERR_INVALID_ARG_TYPE; lt() 会经过 mapToDriverValue 正确转换
    await tx
      .update(chatConversations)
      .set({ lastMessageAt: row.createdAt, updatedAt: new Date() })
      .where(
        and(
          eq(chatConversations.id, input.conversationId),
          lt(chatConversations.lastMessageAt, row.createdAt),
        ),
      )

    // D35 第二段接线(本票):同一事务内推进投影断点。用户消息开启新轮的瞬间,
    // 上一轮即已收口,所以写入与推进原子 —— 断点不会领先于已落库的轮次,也不会
    // 因"消息已写、状态未推"而停在旧值(停在旧值只是滞后,下一次写入会补上,
    // 但同事务可让读侧看到的断点从不错位)。
    await rollHistoryProjection(tx, input.conversationId)

    return row
  })
}

export async function findMessageById(
  id: string,
  userId?: string,
): Promise<ChatMessage | undefined> {
  // F-154(2026-11-08):带 userId 时按会话归属过滤(chat_messages 无 sender/receiver 列,
  // 归属在 chat_conversations);未传 userId 的内部调用保持旧形状。
  if (!userId) {
    const rows = await db.select().from(chatMessages).where(eq(chatMessages.id, id)).limit(1)
    return rows[0]
  }
  const rows = await db
    .select({ message: chatMessages })
    .from(chatMessages)
    .innerJoin(chatConversations, eq(chatConversations.id, chatMessages.conversationId))
    .where(and(eq(chatMessages.id, id), eq(chatConversations.userId, userId)))
    .limit(1)
  return rows[0]?.message
}

/**
 * 更新消息内容(用于 AI 回调填充占位 assistant 消息)。
 * userId 用于权限校验(确保只能更新自己会话的消息)。
 * 返回更新后的消息,若消息不存在或不属于该用户则返回 undefined。
 */
export async function updateMessage(
  id: string,
  userId: string,
  patch: { content: string; reasoning?: string; tokens?: number; metadata?: unknown },
): Promise<ChatMessage | undefined> {
  // 先校验消息所属会话属于该用户(通过 join conversations)
  const target = await db
    .select({ messageId: chatMessages.id, conversationId: chatMessages.conversationId })
    .from(chatMessages)
    .where(eq(chatMessages.id, id))
    .limit(1)
  const row = target[0]
  if (!row) return undefined

  const conv = await db
    .select({ userId: chatConversations.userId })
    .from(chatConversations)
    .where(eq(chatConversations.id, row.conversationId))
    .limit(1)
  if (!conv[0] || conv[0].userId !== userId) return undefined

  const updated = await db
    .update(chatMessages)
    .set({
      content: patch.content,
      ...(patch.reasoning !== undefined && { reasoning: patch.reasoning }),
      tokens: patch.tokens ?? null,
      metadata: patch.metadata as Record<string, unknown> | null,
    })
    .where(eq(chatMessages.id, id))
    .returning()
  return updated[0]
}

/**
 * 删除单条消息。删除与被删消息所属的会话都必须与投影断点同源:
 * 事务内先取 conversationId(删除后就问不出来了),再删,再 reset 重算该会话断点。
 * 为什么删一行也要 reset:被删的行可能落在**已计入断点**的轮次里 —— 那一轮的字节量当场变小,
 * 而 roll 的取数窗口永不回看断点之前 ⇒ 只有重算能把账对回来。
 */
/**
 * 票64(消息级 pin/书签):一次可撤销的标记写入。
 *
 * - 归属**不在本函数判**:调用方(路由层)必须先按"消息 → 会话 → 会话主人 === 请求主体"验完;
 *   本函数收的是已经过归属判据的 messageId(与 markAsRead/deleteMessage 同一分层,身份不从记录反推)。
 * - 两个键都是"给了才写":空补丁不得把两列一起清掉(那会让"只改钉选"顺带取消收藏)。
 * - 用时间戳而不是布尔:标记要能按"何时钉上"倒序回显,且 null 就是"未标记"的终态,不需要第二列存原因。
 */
export async function setMessageFlags(input: {
  messageId: string
  userId: string
  pinned?: boolean
  bookmarked?: boolean
}): Promise<ChatMessage | undefined> {
  const patch: { pinnedAt?: Date | null; bookmarkedAt?: Date | null } = {}
  if (input.pinned !== undefined) patch.pinnedAt = input.pinned ? new Date() : null
  if (input.bookmarked !== undefined) patch.bookmarkedAt = input.bookmarked ? new Date() : null
  // 归属预查询写在任何动作之前(门 163 的 pre-scoped 档):消息所在会话的主人 === 传入主体
  // 才放行,身份既不从被操作记录反推,也不信客户端自报。判不出归属 ⇒ undefined,零写。
  const owned = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .innerJoin(chatConversations, eq(chatConversations.id, chatMessages.conversationId))
    .where(and(eq(chatMessages.id, input.messageId), eq(chatConversations.userId, input.userId)))
    .limit(1)
  if (owned.length === 0) return undefined
  if (Object.keys(patch).length === 0) return findMessageById(input.messageId)
  const rows = await db
    .update(chatMessages)
    .set(patch)
    .where(eq(chatMessages.id, input.messageId))
    .returning()
  return rows[0]
}

/**
 * 票64(AI 消息可编辑):编辑**不覆写历史**,而是把新内容作为同一版本族里的下一个 sibling 落库
 * —— 与票59 的 regenerate 共用同一存储模型(`parent_message_id` + `sibling_index`),
 * 因此编辑前后的两个版本都能用既有的版本切换菜单来回对比与回退。
 *
 * 族规则(与 regenerateConversationMessages 逐条同口径,不另立第二套):
 *  - root = 目标自身已是再生版本(parentMessageId 非空)时取其 parentMessageId,否则取目标自身;
 *  - root 首次入族时补 sibling_index = 0(幂等:已标记就不动);
 *  - 新版本序号 = 族内现有最大值 + 1;
 *  - F-297:序号计算与写入在同一事务内,且先锁会话行 FOR UPDATE —— 与 createMessage /
 *    regenerate 同一并发纪律,同会话编辑按会话行粒度串行,不再依赖"调用方按会话串行"。
 * 只有 assistant 消息可编辑为版本:用户消息的编辑走既有的 edit-rerun(编辑并重跑),两格不混。
 */
/** 票64 编辑入口的拒绝身份:调用方按 `code` 分流成 400/404,不得回头比对错误文本
 *  (门 206 —— 文本判身份是最脆的一型:改一个字,分流就静默失效,而两端看起来都"还在报错")。 */
export class MessageEditRejectedError extends Error {
  readonly code: 'not_found' | 'not_assistant'
  constructor(code: 'not_found' | 'not_assistant') {
    super(
      code === 'not_assistant'
        ? '仅 AI 消息支持编辑为版本(用户消息请走编辑重跑)'
        : '消息不存在或不属于该主体',
    )
    this.name = 'MessageEditRejectedError'
    this.code = code
  }
}

export async function editAiMessageAsVersion(input: {
  messageId: string
  userId: string
  content: string
}): Promise<{ message: ChatMessage; rootId: string; siblingIndex: number }> {
  // 归属预查询在任何写之前:消息 → 会话 → 会话主人 === 传入主体(与 setMessageFlags 同一条判据)。
  const owned = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .innerJoin(chatConversations, eq(chatConversations.id, chatMessages.conversationId))
    .where(and(eq(chatMessages.id, input.messageId), eq(chatConversations.userId, input.userId)))
    .limit(1)
  if (owned.length === 0) throw new MessageEditRejectedError('not_found')
  const target = await findMessageById(input.messageId)
  if (!target) throw new MessageEditRejectedError('not_found')
  if (target.role !== 'assistant') throw new MessageEditRejectedError('not_assistant')

  return db.transaction(async (tx) => {
    // F-297:与 createMessage / regenerate 同一并发纪律 —— 先锁会话行,再读族内 max。
    // 无锁时两次并发编辑取到同一个 max,新版本序号撞号。
    await tx
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(eq(chatConversations.id, target.conversationId))
      .for('update')

    const rootId = target.parentMessageId ?? target.id
    if (target.parentMessageId) {
      const root = await findMessageById(target.parentMessageId)
      if (root && root.siblingIndex === null) {
        await tx.update(chatMessages).set({ siblingIndex: 0 }).where(eq(chatMessages.id, root.id))
      }
    } else if (target.siblingIndex === null) {
      await tx.update(chatMessages).set({ siblingIndex: 0 }).where(eq(chatMessages.id, target.id))
    }

    const family = await tx
      .select({ siblingIndex: chatMessages.siblingIndex })
      .from(chatMessages)
      .where(or(eq(chatMessages.id, rootId), eq(chatMessages.parentMessageId, rootId)))
    const nextIndex = family.reduce((maxIdx, row) => Math.max(maxIdx, row.siblingIndex ?? 0), 0) + 1

    const rows = await tx
      .insert(chatMessages)
      .values({
        conversationId: target.conversationId,
        role: target.role,
        content: input.content,
        reasoning: target.reasoning,
        turnOrdinal: target.turnOrdinal,
        parentMessageId: rootId,
        siblingIndex: nextIndex,
        // metadata 原样继承再补一条编辑来源:前端要能说明"这一版是从哪一版改出来的",
        // 而不是只剩一个匿名版本(丢来源就等于丢可追溯性)。
        metadata: { ...(target.metadata ?? {}), editedFromMessageId: target.id },
      })
      .returning()
    const created = rows[0]
    if (!created) throw new Error('编辑落库失败')
    // F-297:新版本与目标同轮次,已收口轮次的字节累计当场少算一条;
    // 现存行集已变,只能按全量重算(reset),不能沿旧断点续加。
    await rollHistoryProjection(tx, target.conversationId, { reset: true })
    return { message: created, rootId, siblingIndex: nextIndex }
  })
}

export async function deleteMessage(id: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    const owner = await tx
      .select({ conversationId: chatMessages.conversationId })
      .from(chatMessages)
      .where(eq(chatMessages.id, id))
      .limit(1)
    const conversationId = owner[0]?.conversationId
    // 2026-09-27 修「deleted:true 是代码常量而非数据库答复」:删除链必须回报命中集,
    // 否则调用方(routes/chat.ts)写死的 true 与"这条本就不存在"在响应上同形。
    const removed = await tx
      .delete(chatMessages)
      .where(eq(chatMessages.id, id))
      .returning({ id: chatMessages.id })
    if (typeof conversationId === 'string') {
      await rollHistoryProjection(tx, conversationId, { reset: true })
    }
    return removed.map((r) => r.id)
  })
}

/**
 * 清空对话所有消息，但保留对话记录本身。
 * 事务化:删除消息 + 同步将 conversation.lastMessageAt 置 null,保证状态一致。
 * D35 删除段:清空后现存轮次为 0,旧断点指向一批已不存在的行 ⇒ 必须 reset,
 * 且"无收口轮次"这里是要落库的结论(断点写回 null),不是可以跳过的写入。
 */
export async function clearMessages(conversationId: string): Promise<string[]> {
  return db.transaction(async (tx) => {
    // 第二十八批(布尔 ack 族):删除段带 .returning 回报实际删掉的行,
    // 路由侧的确认由该集合派生 —— 写链自身不回报就是没证据(0 行与成功同形)。
    const removed = await tx
      .delete(chatMessages)
      .where(eq(chatMessages.conversationId, conversationId))
      .returning({ id: chatMessages.id })
    await tx
      .update(chatConversations)
      .set({ lastMessageAt: null, updatedAt: new Date() })
      .where(eq(chatConversations.id, conversationId))
    await rollHistoryProjection(tx, conversationId, { reset: true })
    return removed.map((r) => r.id)
  })
}

/** 读取会话最近 N 条消息(标题多轮重估用),按时间正序返回。 */
export async function findRecentMessagesForTitle(
  conversationId: string,
  limit: number,
): Promise<Array<{ role: string; content: string }>> {
  const rows = await dbRead
    .select({ role: chatMessages.role, content: chatMessages.content })
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(desc(chatMessages.createdAt))
    .limit(limit)
  return rows.reverse()
}

// =============================================================================
// 重新生成 / 分支(2026-08-30 立,AI 对话 4 项交互能力之二/三)
// =============================================================================

/**
 * 重新生成(票59 消息级版本切换 1/3,2026-10-07 起 sibling 分支语义):
 * **不再物理删除** —— 目标 AI 消息保留,新旧回复共存为同一版本族,本函数只负责"开分支":
 *   · root 判定:目标自身已是再生版本(parentMessageId 非空)⇒ root = 其 parentMessageId;
 *     否则 root = 目标自身(原始消息即根);
 *   · root 标记:原始消息首次被 regenerate 时补 siblingIndex = 0(幂等,已标记则不动);
 *   · 返回 nextSiblingIndex = 族内现存最大序号 + 1,后续落新回复以
 *     (parentMessageId = rootId, siblingIndex = next) 写入(createMessage 已放通两字段),
 *     版本切换由前端复用 CanvasVersionMenu 交互(2/3、3/3)。
 * 并发纪律(O82 同款):先锁会话行 FOR UPDATE 再读 max(sibling_index) —— 同会话的
 * regenerate 与 createMessage 按会话行粒度串行,分支序号不撞号。
 * 不删消息 ⇒ 不动 lastMessageAt、不做投影 reset(现存行集未变,断点仍指向现存轮次)。
 * 返回 { regeneratedFrom, remainingCount, rootId, nextSiblingIndex } 由路由层包装。
 */
export async function regenerateConversationMessages(
  conversationId: string,
  messageId: string,
): Promise<{
  regeneratedFrom: string
  remainingCount: number
  rootId: string
  nextSiblingIndex: number
}> {
  const target = await findMessageById(messageId)
  if (!target || target.conversationId !== conversationId) {
    throw new Error('消息不存在或不属于该对话')
  }

  return db.transaction(async (tx) => {
    // O82 同款:会话行锁粒度串行,"读 max 再 +1"不再面对并发双插撞号
    await tx
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .for('update')

    // 版本族根:目标已是再生版本 ⇒ 沿 parent 回根;否则目标自身即根
    const rootId = target.parentMessageId ?? target.id

    // 原始消息首次被 regenerate:补 root 序号 0(幂等:已标记的行不动)
    if (target.parentMessageId === null && target.siblingIndex === null) {
      await tx.update(chatMessages).set({ siblingIndex: 0 }).where(eq(chatMessages.id, target.id))
    }

    const maxRows = await tx
      .select({ maxIdx: sql<number | null>`max(${chatMessages.siblingIndex})` })
      .from(chatMessages)
      .where(eq(chatMessages.parentMessageId, rootId))
    const nextSiblingIndex = Number(maxRows[0]?.maxIdx ?? 0) + 1

    // remainingCount 为路由层旧契约字段保留:本路径已不删行,读数即全量现存
    const remaining = await tx
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conversationId))
    return {
      regeneratedFrom: messageId,
      remainingCount: Number(remaining[0]?.count ?? 0),
      rootId,
      nextSiblingIndex,
    }
  })
}

/**
 * 编辑重跑(2026-09-12 立,四竞品对齐 P0-1,遵循统一工程规范):
 * 事务内完成两步 —— ① 更新目标用户消息的 content;
 * ② 删除该用户消息之后的所有消息(AI 回复及后续轮次全部作废)。
 * 前端随后以新内容复用 sendMessage(regenerate 模式)重新流式生成回复。
 * 校验:消息必须存在、属于该对话、且 role 为 user(只允许编辑用户消息)。
 * 返回更新后的消息;校验失败抛错由路由层转 400/404。
 */
export async function editMessageAndTruncateAfter(
  conversationId: string,
  messageId: string,
  content: string,
): Promise<ChatMessage> {
  const target = await findMessageById(messageId)
  if (!target || target.conversationId !== conversationId) {
    throw new Error('消息不存在或不属于该对话')
  }
  if (target.role !== 'user') {
    throw new Error('只能编辑用户消息')
  }

  return db.transaction(async (tx) => {
    // F-297:先锁会话行再删 —— 与流式回调(createMessage 同锁)按会话行串行,
    // 避免 DELETE 之后才落库的回复成为截断残留。
    await tx
      .select({ id: chatConversations.id })
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .for('update')

    const updated = await tx
      .update(chatMessages)
      .set({ content })
      .where(eq(chatMessages.id, messageId))
      .returning()
    const message = updated[0]
    if (!message) throw new Error('消息更新失败')

    // 删除该用户消息之后的所有消息(createdAt > target.createdAt,严格大于保留自身)
    await tx
      .delete(chatMessages)
      .where(
        and(
          eq(chatMessages.conversationId, conversationId),
          gt(chatMessages.createdAt, target.createdAt),
        ),
      )

    // 同步 lastMessageAt 到最后一条剩余消息(编辑消息自身必在,故非 null;仍按剩余最大值取)
    const last = await tx
      .select({ createdAt: chatMessages.createdAt })
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conversationId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(1)
    await tx
      .update(chatConversations)
      .set({ lastMessageAt: last[0]?.createdAt ?? null, updatedAt: new Date() })
      .where(eq(chatConversations.id, conversationId))

    // D35 删除段:本路径同时改了正文与删了后续,是四条里唯一**断点未越过现存最大轮也必须
    // 重算**的一格 —— 被编辑的那一轮很可能早已计入字节累计(断点 >= 它),改完正文后
    // 累计值与真实行不符,而 roll 的取数窗口 `turn_ordinal > 断点` 永不回看它 ⇒
    // 不 reset 就不是"滞后",是永久错账。
    await rollHistoryProjection(tx, conversationId, { reset: true })

    return message
  })
}

/**
 * 分叉被拒(源会话/分叉点不存在或不属于该主体)。路由层按类型分流成 404,不回头比对错误文本
 * (门 206:文本判身份改一个字就静默失效)。
 */
export class ForkSourceRejectedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ForkSourceRejectedError'
  }
}

/** 幂等键已绑定在另一个分叉点上(客户端 bug 或键复用)。路由层分流成 409。 */
export class ForkIdempotencyConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ForkIdempotencyConflictError'
  }
}

interface BranchForkInput {
  userId: string
  title?: string
  model?: string
  systemPrompt?: string
  /**
   * 幂等键(客户端生成 UUID)。同一 (userId, 源会话, clientRequestId) 重复提交只建一条分叉,
   * 重放返回首建那条(replayed = true)且零新行。不传 = 保持旧语义(每次调用都新建)。
   */
  clientRequestId?: string
}

export interface BranchForkResult {
  conversation: ChatConversation
  forkedFromMessageId: string
  /** 分叉点在其源会话里的版本族根 id(普通消息 = 自身)。 */
  sourceRootId: string
  /** 分叉点的版本序号(null = 未入族);与票59 sibling 语义同源,不另立第二套。 */
  sourceSiblingIndex: number | null
  /** 回库确认的复制条数(不是请求侧 length)。 */
  copiedMessageCount: number
  replayed: boolean
}

/** 分叉历史线性化只读这三列(纯函数入参形状,便于不连库测试)。 */
interface ForkHistoryRowShape {
  id: string
  parentMessageId: string | null
  siblingIndex: number | null
}

/** 版本族键:兄弟行挂在族根上;族根行以自身 id 为键;未入族的普通消息返回 null。 */
function forkFamilyKey(row: ForkHistoryRowShape): string | null {
  if (row.parentMessageId) return row.parentMessageId
  return row.siblingIndex !== null ? row.id : null
}

/** 同族两版择一:分叉点必胜(它是用户点的那一版);否则 siblingIndex 大者胜。 */
function pickForkVersion<T extends ForkHistoryRowShape>(prev: T, next: T, targetId: string): T {
  if (prev.id === targetId) return prev
  if (next.id === targetId) return next
  return (next.siblingIndex ?? -1) >= (prev.siblingIndex ?? -1) ? next : prev
}

/**
 * 分叉历史线性化(纯函数,无 IO):把"按 createdAt ≤ 分叉点"取出的行裁成**单一线性历史**。
 *
 * 为什么必须裁:票59/64 的版本族是"同一轮回复的多版共存",行集是树不是线。按 createdAt
 * 直接复制会把同族兄弟版本一起搬进新会话 —— 新会话里同一轮出现两三条 AI 回复,
 * 版本菜单却没跟着搬(复制行不带族标记),读起来就是"分叉把历史说重了"。
 *
 * 规则(与 regenerateConversationMessages 的族根判定同口径):
 *  - 族键 = parentMessageId ?? (siblingIndex !== null ? 自身 id : null);
 *  - 每族只留一版,占族根原来的位置(顺序仍按 createdAt 单调);
 *  - 分叉点所在的那一版必胜(用户点哪版分哪版);否则留 siblingIndex 最大的一版(最新);
 *  - 未入族的普通消息逐行保留。
 */
export function linearizeForkHistory<T extends ForkHistoryRowShape>(
  rows: readonly T[],
  targetId: string,
): T[] {
  const out: T[] = []
  const slotOf = new Map<string, number>()
  for (const row of rows) {
    const key = forkFamilyKey(row)
    if (key === null) {
      out.push(row)
      continue
    }
    const slot = slotOf.get(key)
    if (slot === undefined) {
      slotOf.set(key, out.length)
      out.push(row)
      continue
    }
    const kept = out[slot]
    if (kept) out[slot] = pickForkVersion(kept, row, targetId)
  }
  return out
}

/**
 * 分支/分叉:基于指定消息(含该消息)之前的内容创建新会话(事务),源会话原样保留。
 *
 * 与 W17(2026-09-14)版本相比的四处收口(票 60「服务端分叉」余格):
 *  ① **族语义**:历史按 `linearizeForkHistory` 只保留分叉点那一条线(见上),不再把
 *     同族兄弟版本按 createdAt 一起复制;
 *  ② **幂等**:带 clientRequestId 时,同 (userId, 源会话, 键) 重放返回首建会话,零新行;
 *     键已绑在别的分叉点 ⇒ ForkIdempotencyConflictError;
 *  ③ **并发**:先锁源会话行(FOR UPDATE,与 regenerate/createMessage 同锁序),幂等查询与
 *     "读历史 → 复制"都在锁内 ⇒ 双击/重试不会双插;
 *  ④ **计数诚实**:复制的消息以 `.returning({id})` 回库确认,条数不符整批回滚;
 *     metadata 里的 forkedFromMessageCount 写的是回库确认值,不是请求侧 length。
 *
 * 归属:userId 由承载层显式入参(路由层从令牌主体取),本函数在锁内再验一次源会话主人
 * === 入参主体,事务内不写任何东西就抛错 ⇒ 越权零副作用。
 */
export async function branchConversationFrom(
  conversationId: string,
  messageId: string,
  input: BranchForkInput,
): Promise<BranchForkResult> {
  return db.transaction(async (tx) => {
    // 源会话行锁:同源分叉/再生/追加消息按会话行粒度串行(锁序与会话内其它写路径一致)
    const lockedRows = await tx
      .select()
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .for('update')
    const source = lockedRows[0]
    if (!source) throw new ForkSourceRejectedError('对话不存在')
    if (source.userId !== input.userId) throw new ForkSourceRejectedError('无权操作该对话')

    // 事务内重读分叉点(路由预检只作快速拒绝,归属与存在性以锁内这份为准)
    const targetRows = await tx
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, messageId))
      .limit(1)
    const target = targetRows[0]
    if (!target || target.conversationId !== conversationId) {
      throw new ForkSourceRejectedError('消息不存在或不属于该对话')
    }

    const sourceRootId = target.parentMessageId ?? target.id
    const sourceSiblingIndex = target.siblingIndex

    // 幂等:锁内查同一主体在同一源会话下是否已有这个键的分叉
    if (input.clientRequestId) {
      const priorRows = await tx
        .select()
        .from(chatConversations)
        .where(
          and(
            eq(chatConversations.userId, input.userId),
            sql`${chatConversations.metadata}->>'forkClientRequestId' = ${input.clientRequestId}`,
            sql`${chatConversations.metadata}->>'originalConversationId' = ${conversationId}`,
          ),
        )
        .limit(1)
      const prior = priorRows[0]
      if (prior) {
        const priorMeta = (prior.metadata as Record<string, unknown> | null) ?? {}
        if (priorMeta.forkedFromMessageId !== messageId) {
          throw new ForkIdempotencyConflictError('同一 clientRequestId 已用于其它分叉点')
        }
        return {
          conversation: prior,
          forkedFromMessageId: messageId,
          sourceRootId,
          sourceSiblingIndex,
          copiedMessageCount: Number(priorMeta.forkedFromMessageCount ?? 0),
          replayed: true,
        }
      }
    }

    const sourceMeta = (source.metadata as Record<string, unknown> | null) ?? {}
    // 显式传入的分支标题先净化;净化后无可读文字回落源会话标题,不传则继承既有标题。
    const branchedTitle =
      input.title !== undefined ? (plainTitleText(input.title, 255) ?? source.title) : source.title
    const created = await tx
      .insert(chatConversations)
      .values({
        userId: input.userId,
        title: branchedTitle,
        model: input.model ?? source.model,
        systemPrompt: input.systemPrompt !== undefined ? input.systemPrompt : source.systemPrompt,
        metadata: {
          ...sourceMeta,
          originalConversationId: conversationId,
          forkedFromMessageId: messageId,
          forkedAt: new Date().toISOString(),
          forkSourceRootId: sourceRootId,
          forkSourceSiblingIndex: sourceSiblingIndex,
          ...(input.clientRequestId ? { forkClientRequestId: input.clientRequestId } : {}),
        },
      })
      .returning()
    const conv = created[0]
    if (!conv) throw new Error('创建分支对话失败')

    // 取分叉点及之前的行(时间正序 + id 次序,同刻批量行也有确定顺序),再线性化版本族
    const historyRows = await tx
      .select()
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.conversationId, conversationId),
          lte(chatMessages.createdAt, target.createdAt),
        ),
      )
      .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    const history = linearizeForkHistory(historyRows, messageId)

    let copiedMessageCount = 0
    if (history.length > 0) {
      const copied = await tx
        .insert(chatMessages)
        .values(
          history.map((m) => ({
            conversationId: conv.id,
            role: m.role,
            content: m.content,
            reasoning: m.reasoning ?? undefined,
            tokens: m.tokens,
            metadata: m.metadata as Record<string, unknown> | null,
            createdAt: m.createdAt,
            // D35:分支复制保留源消息的 turn 序号(分叉后的 turn 结构与源一致)
            turnOrdinal: m.turnOrdinal,
            // 刻意不复制 parentMessageId/siblingIndex:新会话是线性历史,版本族留在源会话。
            // 复制族标记会让新会话凭空长出一个"只有 1 版"的族根,版本菜单对不上。
          })),
        )
        .returning({ id: chatMessages.id })
      copiedMessageCount = copied.length
      if (copiedMessageCount !== history.length) {
        // 计数诚实:回库确认不足即整批回滚,绝不留半截分叉
        throw new Error(
          `分叉消息复制不完整:期望 ${history.length} 条,回库确认 ${copiedMessageCount} 条`,
        )
      }
    }

    // W17:分叉来源元数据(条数以回库确认值为准)
    const updated = await tx
      .update(chatConversations)
      .set({
        metadata: {
          ...((conv.metadata as Record<string, unknown> | null) ?? {}),
          forkedFromMessageCount: copiedMessageCount,
        },
        updatedAt: new Date(),
      })
      .where(eq(chatConversations.id, conv.id))
      .returning()
    const conversation = updated[0] ?? conv

    return {
      conversation,
      forkedFromMessageId: messageId,
      sourceRootId,
      sourceSiblingIndex,
      copiedMessageCount,
      replayed: false,
    }
  })
}

/**
 * 原子性地替换对话的所有消息(用于自动压缩后持久化压缩结果)。
 * 事务化:删除旧消息 + 批量插入新消息,保证前后一致。
 */
export async function replaceMessages(
  conversationId: string,
  messages: Array<{
    id?: string
    role: string
    content: string
    reasoning?: string | null
    createdAt?: Date | string
    tokens?: number | null
    metadata?: Record<string, unknown> | null
  }>,
  /**
   * F-03(2026-11-08):调用方的认证主体。传入时先校验会话属主,
   * 不属于本人则整体跳过(不删、不写),堵住按 conversationId 跨用户清空/覆写。
   */
  expectedUserId?: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    if (expectedUserId) {
      const [owned] = await tx
        .select({ id: chatConversations.id })
        .from(chatConversations)
        .where(
          and(
            eq(chatConversations.id, conversationId),
            eq(chatConversations.userId, expectedUserId),
          ),
        )
        .limit(1)
      if (!owned) return
    }
    await tx.delete(chatMessages).where(eq(chatMessages.conversationId, conversationId))
    if (messages.length > 0) {
      // D35(2026-09-24):重插流按 role 重算 turn 序号 —— user 消息开启新轮,
      // assistant/system 沿用当前轮;压缩摘要(通常 system/user 开头)自然归入 turn 1。
      let turnCounter = 0
      await tx.insert(chatMessages).values(
        messages.map((m) => {
          if (m.role === 'user') turnCounter += 1
          return {
            id: m.id ?? createClientId(),
            conversationId,
            role: m.role,
            content: m.content,
            reasoning: m.reasoning ?? undefined,
            tokens: m.tokens ?? null,
            metadata: m.metadata ?? null,
            createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
            turnOrdinal: m.role === 'user' ? turnCounter : Math.max(turnCounter, 1),
          }
        }),
      )
    }
    // D35 投影断点:整段历史已被重写(压缩后的消息集),旧的字节累计指向的是一批
    // 已经不存在的行 ⇒ 必须 reset 从 0 重算,不能在旧断点上继续累加。
    await rollHistoryProjection(tx, conversationId, { reset: true })
  })
}

// =============================================================================
// 收藏
// =============================================================================

/**
 * 收藏对话。幂等：已收藏则返回 false(未实际插入),新收藏返回 true。
 * 使用 ON CONFLICT DO NOTHING 依赖 (user_id, conversation_id) 唯一约束,消除 check-then-act 竞态。
 */
export async function favoriteConversation(
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const rows = await db
    .insert(chatFavorites)
    .values({ userId, conversationId })
    .onConflictDoNothing({
      target: [chatFavorites.userId, chatFavorites.conversationId],
    })
    .returning()
  return rows.length > 0
}

export async function unfavoriteConversation(
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const rows = await db
    .delete(chatFavorites)
    .where(and(eq(chatFavorites.userId, userId), eq(chatFavorites.conversationId, conversationId)))
    .returning()
  return rows.length > 0
}

/**
 * D49①(2026-09-23):消息点赞/点踩落库 —— upsert 语义(一人一消息一票,改票覆盖)。
 * 归属校验前置:消息必须存在且其会话属于该用户,否则 not-found(不区分不存在/无权)。
 *
 * D64⑤(2026-09-26):反馈问卷化扩展 —— reason(五类原因)/comment(≤500)结构化落库。
 * 零迁移硬约束:chat_message_feedbacks 无对应列,packages/database 本票禁改,
 * 故借 chat_messages.metadata jsonb(既有可写字段)单语句 `||` 原子合并写入
 * `feedbackSurvey` 键(不读改写,不覆盖他人键;重复提交按键覆盖 = 最新一票为准)。
 * 残余边界:updateMessage(patch.metadata) 是整体替换式写 metadata,流式刚结束的
 * 短窗口内理论上可覆盖本键;评分行(chat_message_feedbacks)不受影响,仅问卷附言可能丢。
 */
export type MessageRating = 'like' | 'dislike'

/** D64⑤ 问卷结构化答案(均可选;reason 五类点踩细分,comment 用户补充说明) */
interface MessageFeedbackSurvey {
  reason?: 'inaccurate' | 'incomplete' | 'offTopic' | 'style' | 'other'
  comment?: string
}

export async function rateChatMessage(
  userId: string,
  messageId: string,
  rating: MessageRating,
  survey?: MessageFeedbackSurvey,
): Promise<{ ok: boolean; reason?: 'not-found' }> {
  const owned = await db
    .select({ conversationId: chatMessages.conversationId })
    .from(chatMessages)
    .innerJoin(chatConversations, eq(chatMessages.conversationId, chatConversations.id))
    .where(and(eq(chatMessages.id, messageId), eq(chatConversations.userId, userId)))
    .limit(1)
  const conv = owned[0]
  if (!conv) return { ok: false, reason: 'not-found' }
  await db
    .insert(chatMessageFeedbacks)
    .values({ userId, messageId, conversationId: conv.conversationId, rating })
    .onConflictDoUpdate({
      target: [chatMessageFeedbacks.userId, chatMessageFeedbacks.messageId],
      set: { rating, updatedAt: new Date() },
    })
  // D64⑤:只在确实带了结构化答案时追加写入(旧载荷零额外语句,行为与 D49① 逐字节一致)
  if (survey?.reason || survey?.comment) {
    const patch: Record<string, unknown> = { rating, answeredAt: new Date().toISOString() }
    if (survey.reason) patch.reason = survey.reason
    if (survey.comment) patch.comment = survey.comment
    await db
      .update(chatMessages)
      .set({
        metadata: sql`coalesce(${chatMessages.metadata}, '{}'::jsonb) || ${JSON.stringify({ feedbackSurvey: patch })}::jsonb`,
      })
      .where(eq(chatMessages.id, messageId))
  }
  return { ok: true }
}

/**
 * 2026-10-28(读完回):消息评分**批量读回**出口 —— 治"点了赞,重开对话就没了"。
 *
 * 背景:rateChatMessage 自 D49① 起就把一票落了库(chat_message_feedbacks),
 * 可读面一直没有出口,web 侧 👍/👎 只能靠组件本地态回显 ⇒ 刷新、换端、重进会话后
 * 选中态一律丢失,用户看到的是"这票到底记住没有"。本函数一次 `IN (...)` 取整页,
 * 不做逐条查询(N+1 会把这个便宜的键读放大成整页往返)。
 *
 * 契约:键 = messageId;无票的消息**不写进 Map**,调用方按"未表态"渲染 ——
 * "从未投"与"投过但行已被撤销"对外语义相同(当前无票),不额外编码第三种状态。
 * 库里若出现契约外的第三个 rating 值,同样按无票处理,不把它当成新档位透给前端。
 */
export async function listMessageFeedbackRatings(
  userId: string,
  messageIds: string[],
): Promise<Map<string, MessageRating>> {
  const out = new Map<string, MessageRating>()
  if (messageIds.length === 0) return out
  const rows = await db
    .select({ messageId: chatMessageFeedbacks.messageId, rating: chatMessageFeedbacks.rating })
    .from(chatMessageFeedbacks)
    .where(
      and(
        eq(chatMessageFeedbacks.userId, userId),
        inArray(chatMessageFeedbacks.messageId, messageIds),
      ),
    )
  for (const row of rows) {
    if (row.rating === 'like' || row.rating === 'dislike') out.set(row.messageId, row.rating)
  }
  return out
}

/**
 * 2026-10-28(读完回):撤销一票 —— rateChatMessage 的逆操作。
 *
 * 幂等:本来就无行也返回 ok(界面上"再点一次已选中的键"必须安静成功,
 * 不能因为客户端时序撞了重复请求就报错给用户看)。
 * 归属校验与 rateChatMessage 同一把尺子(消息存在且会话属主),不区分不存在/无权。
 *
 * D64⑤ 问卷附言(D64⑤ 借 chat_messages.metadata.feedbackSurvey 落库)随之一起撤回:
 * 一票撤回后还留着"为什么点踩 + 附言",就是一条没有任何票可依附的孤儿记录。
 * 只减这一个键(`- 'feedbackSurvey'`),不动 metadata 里其他键 —— 不做读改写,
 * 也就不存在覆盖他人并发写入的窗口(与 rateChatMessage 的 `||` 同一取向)。
 * metadata 为 NULL 时保持 NULL(不趁撤销把列从 NULL 洗成 '{}')。
 */
export async function clearChatMessageRating(
  userId: string,
  messageId: string,
): Promise<{ ok: boolean; reason?: 'not-found' }> {
  const owned = await db
    .select({ conversationId: chatMessages.conversationId })
    .from(chatMessages)
    .innerJoin(chatConversations, eq(chatMessages.conversationId, chatConversations.id))
    .where(and(eq(chatMessages.id, messageId), eq(chatConversations.userId, userId)))
    .limit(1)
  if (!owned[0]) return { ok: false, reason: 'not-found' }

  await db
    .delete(chatMessageFeedbacks)
    .where(
      and(eq(chatMessageFeedbacks.userId, userId), eq(chatMessageFeedbacks.messageId, messageId)),
    )
  await db
    .update(chatMessages)
    .set({
      metadata: sql`case when ${chatMessages.metadata} is null then null else ${chatMessages.metadata} - 'feedbackSurvey' end`,
    })
    .where(eq(chatMessages.id, messageId))
  return { ok: true }
}

export async function findFavoriteConversations(
  userId: string,
  opts: { page: number; pageSize: number },
): Promise<{
  list: (ChatConversation & {
    messageCount: number
    favorite: boolean
    favoriteId: string
    favoriteCreatedAt: Date
  })[]
  total: number
}> {
  const where = and(eq(chatFavorites.userId, userId), eq(chatConversations.userId, userId))

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: chatConversations.id,
        userId: chatConversations.userId,
        title: chatConversations.title,
        model: chatConversations.model,
        systemPrompt: chatConversations.systemPrompt,
        metadata: chatConversations.metadata,
        lastMessageAt: chatConversations.lastMessageAt,
        lastReadAt: chatConversations.lastReadAt,
        createdAt: chatConversations.createdAt,
        updatedAt: chatConversations.updatedAt,
        archivedAt: chatConversations.archivedAt,
        compressedAt: chatConversations.compressedAt,
        compressedContext: chatConversations.compressedContext,
        shareToken: chatConversations.shareToken,
        shareTokenExpiresAt: chatConversations.shareTokenExpiresAt,
        pinned: chatConversations.pinned,
        pinnedAt: chatConversations.pinnedAt,
        groupId: chatConversations.groupId,
        historyProjectionState: chatConversations.historyProjectionState,
        source: chatConversations.source,
        sourceRef: chatConversations.sourceRef,
        favorite: sql<boolean>`TRUE`,
        favoriteId: chatFavorites.id,
        favoriteCreatedAt: chatFavorites.createdAt,
      })
      .from(chatFavorites)
      .innerJoin(chatConversations, eq(chatFavorites.conversationId, chatConversations.id))
      .where(where)
      .orderBy(desc(chatFavorites.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(chatFavorites)
      .innerJoin(chatConversations, eq(chatFavorites.conversationId, chatConversations.id))
      .where(where),
  ])

  // 2026-09-06 P0:与 findConversationsByUser 一致,消除 messageCount 每行相关子查询(N+1),
  // 改对本页会话 id 一次性 GROUP BY 取 count。
  const pageIds = rows.map((r) => r.id)
  const countRows = pageIds.length
    ? await db
        .select({
          conversationId: chatMessages.conversationId,
          messageCount: count(chatMessages.id),
        })
        .from(chatMessages)
        .where(inArray(chatMessages.conversationId, pageIds))
        .groupBy(chatMessages.conversationId)
    : []
  const countMap = new Map(countRows.map((r) => [r.conversationId, Number(r.messageCount)]))

  const list = rows.map((r) => ({
    ...r,
    messageCount: countMap.get(r.id) ?? 0,
  }))

  return { list, total: Number(totalRows[0]?.count ?? 0) }
}

export async function setConversationShareToken(
  id: string,
  userId: string,
  expiresInDays = 30,
): Promise<{ conversation: ChatConversation; token: string; expiresAt: Date }> {
  const existing = await findConversationById(id)
  if (!existing) throw new Error('对话不存在')
  if (existing.userId !== userId) throw new Error('无权操作该对话')
  // 强制生成新的随机 token，不复用已有的 shareToken
  const token = randomBytes(8).toString('hex')
  // BUG-50:分享链接必须带有限期,杜绝"拿到 token 永久可查"。
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
  const rows = await db
    .update(chatConversations)
    .set({ shareToken: token, shareTokenExpiresAt: expiresAt, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
    .returning()
  const row = rows[0]
  if (!row) throw new Error('设置分享 token 失败')
  return { conversation: row, token, expiresAt }
}

// BUG-50:撤销分享。清空 token 与过期时间,使公开查看端点立即 404。
export async function removeConversationShareToken(id: string, userId: string): Promise<void> {
  const existing = await findConversationById(id)
  if (!existing) throw new Error('对话不存在')
  if (existing.userId !== userId) throw new Error('无权操作该对话')
  // G-998153 出口形态:先取现值、按键比较,只有真变化才写(重复撤销不再空转 updatedAt)。
  const changed: Partial<typeof chatConversations.$inferInsert> = {}
  if (existing.shareToken !== null) changed.shareToken = null
  if (existing.shareTokenExpiresAt !== null) changed.shareTokenExpiresAt = null
  if (Object.keys(changed).length === 0) return
  await db
    .update(chatConversations)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(chatConversations.id, id))
}

export async function findConversationByShareToken(
  token: string,
): Promise<ChatConversation | undefined> {
  // BUG-50:仅返回未过期(token 存在 且 过期时间 > 当前)的分享,过期链接视为不存在。
  // 历史存量 NULL 过期时间在迁移中已统一回填为有限期,故此处不把 NULL 当成永久有效。
  const rows = await dbRead
    .select()
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.shareToken, token),
        gt(chatConversations.shareTokenExpiresAt, sql`now()`),
      ),
    )
    .limit(1)
  return rows[0]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠