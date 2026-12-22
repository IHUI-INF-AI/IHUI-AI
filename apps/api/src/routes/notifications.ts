// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { users, notificationPreferences } from '@ihui/database'
import { notificationStateEvent, NOTIFICATION_MESSAGE_TYPES, type UnreadCount } from '@ihui/types'
import { authenticate } from '../plugins/auth.js'
import { db } from '../db/index.js'
import {
  findNotificationsByUser,
  countUnread,
  markAsRead,
  markAllAsRead,
  archiveNotification,
  restoreNotification,
  deleteNotification,
  deleteAllNotifications,
  findConversations,
  findMessagesBetween,
  createMessage,
  createNotification,
  findAllNotificationsForAdmin,
  broadcastNotification,
  attachTopicToList,
  queryNotificationStateIds,
} from '../db/notification-queries.js'
import { countUnreadEduMessages } from '../db/message-queries.js'
import { sendEmail } from '../services/email-service.js'
import { renderNoticeEmail } from '../services/email-templates.js'
import { sendSmsMessage } from '../services/sms.js'
import { deliverNotificationPush } from '../services/business-notify.js'
import { logAction } from '../services/audit-service.js'
import { success, error, emptyToUndefined } from '../utils/response.js'

const ADMIN_ROLE_ID = 1

const NOTIFICATION_TYPES = NOTIFICATION_MESSAGE_TYPES

/**
 * BUG-78:后端未读数响应与 @ihui/types 的 UnreadCount 契约对齐(单一真相源)。
 * 三路读数均为真实查询/计算:notification = 未读且未归档通知数,
 * message = 站内未读消息数,customerService 暂无未读统计维度按 0 计(不伪造),
 * total 为三者之和;count 与 notification 同值以兼容 /badge 历史语义与 web 角标消费点。
 */
async function buildUnreadCount(userId: string): Promise<UnreadCount> {
  const [notification, message] = await Promise.all([
    countUnread(userId),
    countUnreadEduMessages(userId),
  ])
  const customerService = 0
  return {
    count: notification,
    notification,
    message,
    customerService,
    total: notification + message + customerService,
  }
}

// =============================================================================
// Zod schemas
// =============================================================================

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}
import { buildResponseSchema, paginationQuerySchema } from '../utils/api-schemas.js'

// BUG-80:过滤键名与 @ihui/types 的 NotificationListFilters 收敛到唯一真相源 `unread`;
// 旧版 api-client 的 `isRead` 不在本 schema 内(z.object 默认 strip),不再被误当作过滤开关。
export const listNotificationsQuery = z
  .object({
    ...paginationQuery,
    type: z.transform(emptyToUndefined).pipe(z.enum(NOTIFICATION_TYPES).optional()),
    unread: z
      .transform((v) => (v === null || v === undefined || v === '' ? undefined : v === 'true'))
      .pipe(z.boolean().optional()),
    // D195 分区:closed enum + 缺省 active。缺省值必须是成员本身(不得把默认放宽成"全部"),
    // 否则不带参数的老客户端会突然看见归档行,"隐藏"这一维在默认视图里就失效了。
    partition: z
      .transform((v) => (v === null || v === '' ? undefined : v))
      .pipe(z.enum(['active', 'archived']).default('active')),
    // 关键词:去首尾空白,空串按未传;上限 100 字避免超长模式拖慢模糊匹配。
    q: z.preprocess(
      (v) => (typeof v === 'string' ? v.trim() : ''),
      z
        .string()
        .max(100)
        .transform((v) => (v ? v : undefined)),
    ),
    // 断点续读复合水位。refine 成对校验:半截参数(只给时间或只给 id)直接 400,
    // 绝不静默 strip 后退回普通分页——那会让调用方误以为"按水位对齐过了"。
    sinceCreatedAt: z.transform(emptyToUndefined).pipe(z.coerce.date().optional()),
    sinceId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
  })
  .refine((v) => Boolean(v.sinceCreatedAt) === Boolean(v.sinceId), {
    message: 'sinceCreatedAt 与 sinceId 必须成对提供',
    path: ['sinceId'],
  })

const listMessagesQuery = z.object(paginationQuery)

const adminListNotificationsQuery = z.object({
  ...paginationQuery,
  type: z.transform(emptyToUndefined).pipe(z.enum(NOTIFICATION_TYPES).optional()),
  userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

// .strict():Fastify 的 params 只可能带路由声明的那一个键,收紧不改变任何行为,
// 但让"同一裸契约多一个消费点"这一型不再随新路由累积(门 161 判的正是消费点数)。
const idParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) }).strict()
const userIdParamSchema = z.object({ userId: z.uuid({ error: '无效的用户 ID' }) })

// 重连权威状态快照入参:本地已知 id 列表,id 必须是 uuid,上限 500(返回体有界,防滥用)。
// 空数组合法(本地还没有通知,无需对账)。
const stateQuerySchema = z.object({
  ids: z.array(z.uuid()).max(500, '单次最多查询 500 条通知状态'),
})

const sendMessageSchema = z.object({
  receiverId: z.uuid({ error: '无效的接收者 ID' }),
  content: z.string().min(1, '内容不能为空').max(5000, '内容过长'),
})

const broadcastSchema = z.object({
  title: z.string().min(1).max(255),
  content: z.string().min(1).max(5000),
  type: z.enum(NOTIFICATION_TYPES).default('system'),
})

const sendTargetedSchema = z
  .object({
    title: z.string().min(1).max(255),
    content: z.string().min(1).max(5000),
    userIds: z.array(z.uuid()).max(500).nullable(),
    roleFilter: z.array(z.string().min(1)).max(100).nullable(),
    channels: z
      .array(z.enum(['in_app', 'email', 'sms']))
      .min(1)
      .max(20),
    msgType: z.enum(NOTIFICATION_TYPES),
  })
  .refine(
    (data) =>
      (data.userIds !== null && data.userIds.length > 0) ||
      (data.roleFilter !== null && data.roleFilter.length > 0),
    { message: 'userIds 和 roleFilter 至少提供一个非空数组' },
  )

// =============================================================================
// 路由
// =============================================================================

export const notificationRoutes: FastifyPluginAsync = async (server) => {
  // 统一鉴权：所有 notification / message 路由均需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  })

  // GET /notifications - 当前用户通知列表（分页 / type 筛选 / unread 只看未读）
  server.get(
    '/notifications',
    {
      schema: {
        summary: '通知列表',
        description: '分页查询当前用户通知列表,支持 type 筛选、unread 只看未读与 q 关键词搜索',
        tags: ['notifications'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
            type: {
              type: 'string',
              enum: [...NOTIFICATION_TYPES],
              description: '通知类型筛选(可选)',
            },
            unread: { type: 'boolean', description: '仅查看未读(可选)' },
            partition: {
              type: 'string',
              enum: ['active', 'archived'],
              description: '分区:active=动态流(缺省),archived=已归档(可选)',
              default: 'active',
            },
            q: {
              type: 'string',
              maxLength: 100,
              description: '关键词搜索(匹配标题或正文,大小写不敏感;可选)',
            },
            sinceCreatedAt: {
              type: 'string',
              format: 'date-time',
              description: '断点续读水位时间(须与 sinceId 成对;缺省=普通分页)',
            },
            sinceId: {
              type: 'string',
              format: 'uuid',
              description: '断点续读水位 id(须与 sinceCreatedAt 成对)',
            },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const parsed = listNotificationsQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, type, unread, partition, q, sinceCreatedAt, sinceId } = parsed.data
      const { list, total } = await findNotificationsByUser(request.userId!, {
        page,
        pageSize,
        type,
        unreadOnly: unread,
        partition,
        q,
        // schema 的 refine 已保证成对;这里再按 pair 组装,不传半截对象下去
        since: sinceCreatedAt && sinceId ? { createdAt: sinceCreatedAt, id: sinceId } : undefined,
      })
      const unreadCount = await countUnread(request.userId!)
      const listWithTopic = await attachTopicToList(list)
      return reply.send(
        success({ list: listWithTopic, total, page, pageSize, unread: unreadCount }),
      )
    },
  )

  // GET /notifications/unread-count - 未读统计(与 @ihui/types UnreadCount 对齐)
  server.get('/notifications/unread-count', async (request, reply) => {
    return reply.send(success(await buildUnreadCount(request.userId!)))
  })

  // POST /notifications/state-query - 重连权威状态快照(WS 帧不重放的兜底)。
  // 带本地已知 ids,只回这些 id 此刻真已读/真归档的子集;userId 由鉴权注入,不进 body。
  server.post(
    '/notifications/state-query',
    {
      schema: {
        summary: '查询已知通知的当前已读/归档状态',
        description: '重连时对账断线期状态翻转;仅返回本人通知,最多 500 条',
        tags: ['notifications'],
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const parsed = stateQuerySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const state = await queryNotificationStateIds(request.userId!, parsed.data.ids)
      return reply.send(success(state))
    },
  )

  // PATCH /notifications/:id/read - 标记单条已读（仅本人）
  server.patch('/notifications/:id/read', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const updated = await markAsRead(parsed.data.id, request.userId!)
    if (!updated) {
      return reply.status(404).send(error(404, '通知不存在'))
    }
    // 状态翻转广播:本端已乐观更新,别的设备靠这帧同步;构造出口在 @ihui/types 拒坏值。
    const evt = notificationStateEvent({
      op: 'read',
      ids: [updated.id],
      changedBy: request.userId!,
    })
    server.broadcastToUser(request.userId!, evt.event, evt.data)
    return reply.send(success({ notification: updated }))
  })

  // POST /notifications/read-all - 标记全部已读
  server.post(
    '/notifications/read-all',
    {
      schema: {
        summary: '标记全部通知已读',
        description: '将当前用户所有未读通知标记为已读',
        tags: ['notifications'],
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const changedIds = await markAllAsRead(request.userId!)
      // 只广播真正翻转的 ids;0 条时构造出口会拒空,故跳过(没有状态变化要同步)。
      if (changedIds.length > 0) {
        const evt = notificationStateEvent({
          op: 'read-all',
          ids: changedIds,
          changedBy: request.userId!,
        })
        server.broadcastToUser(request.userId!, evt.event, evt.data)
      }
      return reply.send(success({ updatedCount: changedIds.length }))
    },
  )

  // POST /notifications/:id/archive - D195 隐藏(归档)一条动态(仅本人)
  // 与 DELETE /notifications/:id 的分工:删除是物理移除、不可撤销;归档是可追认的一次状态迁移,
  // 因此这里只写 archived_at。红点随即不含该行(见 countUnread 的 isNull 维)。
  server.post(
    '/notifications/:id/archive',
    {
      schema: {
        summary: '隐藏(归档)一条通知',
        description: '为当前用户的一条通知写归档时刻;不删行,可用 /notifications/:id/restore 撤销',
        tags: ['notifications'],
        response: buildResponseSchema(400, 401, 404),
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const archived = await archiveNotification(parsed.data.id, request.userId!)
      if (!archived) {
        return reply.status(404).send(error(404, '通知不存在'))
      }
      const evt = notificationStateEvent({
        op: 'archive',
        ids: [archived.id],
        changedBy: request.userId!,
      })
      server.broadcastToUser(request.userId!, evt.event, evt.data)
      return reply.send(success({ notification: archived }))
    },
  )

  // POST /notifications/:id/restore - D195 从已归档分区恢复一条动态(仅本人)
  server.post(
    '/notifications/:id/restore',
    {
      schema: {
        summary: '恢复一条已归档通知',
        description: '清掉当前用户一条通知的归档时刻,使其回到动态流(active 分区)',
        tags: ['notifications'],
        response: buildResponseSchema(400, 401, 404),
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const restored = await restoreNotification(parsed.data.id, request.userId!)
      if (!restored) {
        return reply.status(404).send(error(404, '通知不存在'))
      }
      const evt = notificationStateEvent({
        op: 'restore',
        ids: [restored.id],
        changedBy: request.userId!,
      })
      server.broadcastToUser(request.userId!, evt.event, evt.data)
      return reply.send(success({ notification: restored }))
    },
  )

  // DELETE /notifications/:id - 删除通知（仅本人）
  server.delete('/notifications/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const deleted = await deleteNotification(parsed.data.id, request.userId!)
    if (!deleted) {
      return reply.status(404).send(error(404, '通知不存在'))
    }
    // 删除翻转广播:别的设备/标签页据这帧精确移除本地该 id;本端回声静默对账。
    const evt = notificationStateEvent({
      op: 'delete',
      ids: [deleted.id],
      changedBy: request.userId!,
    })
    server.broadcastToUser(request.userId!, evt.event, evt.data)
    return reply.send(success({ id: parsed.data.id }))
  })

  // DELETE /notifications - 清空当前用户全部通知
  // 前端 use-notification.ts clearAll() 在调;此前只有 DELETE /notifications/:id(单条)
  // 与 POST /notifications/read-all(标记已读),**没有**"物理删除全部"这条。
  // 与 /notifications/:id 同前缀不同路径(Fastify 静态段优先),不与之冲突。
  server.delete(
    '/notifications',
    {
      schema: {
        summary: '清空通知',
        description: '物理删除当前用户的全部通知(不影响其他用户)',
        tags: ['notifications'],
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const deletedIds = await deleteAllNotifications(request.userId!)
      // 0 条时构造出口会拒空 ids,故跳过(没有删除发生要同步);>0 按确切 ids 广播。
      if (deletedIds.length > 0) {
        const evt = notificationStateEvent({
          op: 'delete-all',
          ids: deletedIds,
          changedBy: request.userId!,
        })
        server.broadcastToUser(request.userId!, evt.event, evt.data)
      }
      return reply.send(success({ deletedCount: deletedIds.length }))
    },
  )

  // GET /conversations - 会话列表（每个对方最近一条 + 对方用户信息）
  server.get('/conversations', async (request, reply) => {
    const parsed = listMessagesQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const { list, total } = await findConversations(request.userId!, page, pageSize)
    return reply.send(success({ list, total, page, pageSize }))
  })

  // GET /conversations/:userId - 与某用户的消息历史（分页，时间正序）
  server.get('/conversations/:userId', async (request, reply) => {
    const parsed = userIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (parsed.data.userId === request.userId) {
      return reply.status(400).send(error(400, '不能查询与自己的会话'))
    }
    const parsedQ = listMessagesQuery.safeParse(request.query)
    if (!parsedQ.success) {
      return reply.status(400).send(error(400, parsedQ.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsedQ.data
    const { list, total } = await findMessagesBetween(
      request.userId!,
      parsed.data.userId,
      page,
      pageSize,
    )
    return reply.send(success({ list, total, page, pageSize }))
  })

  // POST /messages - 发送消息
  server.post('/conversations', async (request, reply) => {
    const parsed = sendMessageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { receiverId, content } = parsed.data
    if (receiverId === request.userId) {
      return reply.status(400).send(error(400, '不能给自己发消息'))
    }
    const message = await createMessage(request.userId!, receiverId, content)
    return reply.status(201).send(success({ message }))
  })

  // ===== Admin =====

  // GET /admin/notifications - 管理员分页查询所有通知
  server.get('/admin/notifications', async (request, reply) => {
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
    const parsed = adminListNotificationsQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, type, userId } = parsed.data
    const { list, total } = await findAllNotificationsForAdmin(page, pageSize, { type, userId })
    return reply.send(success({ list, total, page, pageSize }))
  })

  // POST /admin/notifications/broadcast - 管理员群发系统通知
  server.post(
    '/admin/notifications/broadcast',
    {
      schema: {
        summary: '群发系统通知',
        description: '管理员向所有用户群发系统通知(需 admin)',
        tags: ['notifications'],
        body: {
          type: 'object',
          required: ['title', 'content'],
          properties: {
            type: {
              type: 'string',
              enum: [...NOTIFICATION_TYPES],
              default: 'system',
              description: '通知类型(默认 system)',
            },
            title: { type: 'string', maxLength: 255, description: '通知标题' },
            content: { type: 'string', maxLength: 5000, description: '通知内容' },
          },
        },
        response: buildResponseSchema(400, 401, 403),
      },
    },
    async (request, reply) => {
      const roleId = request.jwtPayload?.roleId ?? 0
      if (roleId < ADMIN_ROLE_ID) {
        return reply.status(403).send(error(403, '需要管理员权限'))
      }
      const parsed = broadcastSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      // 异步广播策略:先查出所有用户,然后批量入队 notification 队列
      // 由 Worker 异步完成 DB 落库 + WebSocket 推送,避免大用户量时阻塞请求
      // 队列不可用时降级为同步直写(向后兼容)
      // F-639:收件人只看 status=1(排除 0=禁用 / 3=注销),不再向注销账号投递。
      let syncWriteStarted = false
      try {
        const allUsers = await db
          .select({ id: users.id, email: users.email, nickname: users.nickname })
          .from(users)
          .where(eq(users.status, 1))
        if (allUsers.length === 0) {
          return reply.send(success({ sentCount: 0 }))
        }

        // 尝试异步入队(生产者)
        const notificationQueue = (
          server as unknown as {
            notificationQueue?: {
              addBulk: (
                jobs: { name: string; data: unknown; opts?: { jobId?: string } }[],
              ) => Promise<unknown>
            }
          }
        ).notificationQueue
        if (notificationQueue) {
          // F-512:每条目标一个确定性 jobId(本次广播批次 × 收件人)—— addBulk 内部重试
          // 或生产侧重放同批次时,BullMQ 直接按 jobId 去重,不再产生第二条投递。
          // 注意:BullMQ 禁止 jobId 含 ':',故用 '-' 连接。
          const broadcastBatchId = randomUUID()
          // 批量入队,Worker 会异步完成 DB 落库 + WebSocket 推送
          await notificationQueue.addBulk(
            allUsers.map((u) => ({
              name: 'broadcast',
              opts: { jobId: `notif-broadcast-${broadcastBatchId}-${u.id}` },
              data: {
                userId: u.id,
                type: parsed.data.type,
                title: parsed.data.title,
                content: parsed.data.content,
                email: u.email ?? undefined,
                userName: u.nickname ?? u.email ?? '',
              },
            })),
          )
          return reply.send(success({ sentCount: allUsers.length, async: true }))
        }

        // 降级:队列不可用时同步直写(原逻辑)
        syncWriteStarted = true
        const created = await broadcastNotification(parsed.data)
        for (const n of created) {
          server.pushNotification(n.userId, n)
          void deliverNotificationPush(n).catch((err) =>
            request.log.warn({ err, notificationId: n.id }, 'broadcast mobile push failed'),
          )
        }
        return reply.send(success({ sentCount: created.length, async: false }))
      } catch (e) {
        // F-639:同步直写已开始后仍抛错 ⇒ 已有部分批次落库,不能再无幂等键地重跑一遍全量
        // (会重复投递)。如实 500,让调用方看到真实失败。
        if (syncWriteStarted) throw e
        request.log.warn({ err: e }, 'broadcast notification failed, fallback to sync')
        // 最终降级:同步直写
        const created = await broadcastNotification(parsed.data)
        for (const n of created) {
          server.pushNotification(n.userId, n)
          void deliverNotificationPush(n).catch((err) =>
            request.log.warn(
              { err, notificationId: n.id },
              'broadcast fallback mobile push failed',
            ),
          )
        }
        return reply.send(success({ sentCount: created.length, async: false, fallback: true }))
      }
    },
  )

  // POST /admin/notifications/send-targeted - 定向分群多渠道派发通知
  server.distributedRateLimit.addRule({
    name: 'notification-send-targeted',
    limit: 1,
    windowSec: 60,
    scope: 'user',
  })
  server.post(
    '/admin/notifications/send-targeted',
    {
      preHandler: [server.distributedRateLimit.preHandler('notification-send-targeted')],
      schema: {
        summary: '定向分群多渠道派发通知',
        description: '管理员向指定用户或按角色筛选的用户派发通知,支持 in_app/email/sms 多渠道',
        tags: ['notifications'],
        body: {
          type: 'object',
          // G-261(同 G-257 口径):JSON Schema 只声明类型;required/enum/maxLength/minItems/
          // format:'uuid' 一律交 sendTargetedSchema(Zod:title 1-255,content 1-5000,
          // userIds uuid 数组≤500 可空,channels enum 1-20,msgType enum + 二选一 refine)。
          // 此前任一非法值被 ajv 先拒 ⇒ 默认错误体 code 为字符串,与 400 响应 schema(code:number)
          // 序列化不匹配 ⇒ 400 被掩盖成 500(探针已证,见 tests/g261-validation.test.ts)。
          properties: {
            title: { type: 'string', description: '标题(1-255 字符,服务端 Zod 校验)' },
            content: { type: 'string', description: '正文(1-5000 字符,服务端 Zod 校验)' },
            userIds: {
              type: 'array',
              items: { type: 'string', description: 'UUID(服务端 Zod 校验)' },
              nullable: true,
              description: '指定用户 ID 列表(为 null 时按 roleFilter)',
            },
            roleFilter: {
              type: 'array',
              items: { type: 'string' },
              nullable: true,
              description: '按角色筛选(角色名如 admin/teacher,或 legacy 数值角色 ID 字符串)',
            },
            channels: {
              type: 'array',
              items: {
                type: 'string',
                description: 'in_app / email / sms(服务端 Zod 校验)',
              },
              description: '派发渠道(1-20 个,服务端 Zod 校验)',
            },
            msgType: {
              type: 'string',
              description: 'system/order/project/comment/mention/follow(服务端 Zod 校验)',
            },
          },
        },
        response: buildResponseSchema(400, 401, 403),
      },
    },
    async (request, reply) => {
      const roleId = request.jwtPayload?.roleId ?? 0
      if (roleId < ADMIN_ROLE_ID) {
        return reply.status(403).send(error(403, '需要管理员权限'))
      }
      const parsed = sendTargetedSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { title, content, userIds, roleFilter, channels, msgType } = parsed.data

      // 1. 确定目标用户列表
      let targetUsers: {
        id: string
        email: string | null
        phone: string | null
        nickname: string | null
      }[]

      if (userIds !== null) {
        // F-639:显式指定收件人同样只认有效账号(status=1),禁用/注销用户不投递。
        targetUsers = await db
          .select({
            id: users.id,
            email: users.email,
            phone: users.phone,
            nickname: users.nickname,
          })
          .from(users)
          .where(and(inArray(users.id, userIds), eq(users.status, 1)))
      } else {
        const rolesList = roleFilter!
        const numericRoleIds = rolesList.filter((r) => /^\d+$/.test(r)).map(Number)
        const roleNames = rolesList.filter((r) => !/^\d+$/.test(r))
        const rows = await db.execute(sql`
          SELECT DISTINCT u.id, u.email, u.phone, u.nickname
          FROM users u
          WHERE u.status = 1
            AND (
              ${
                numericRoleIds.length > 0
                  ? sql`u.role_id IN (${sql.join(
                      numericRoleIds.map((id) => sql`${id}`),
                      sql.raw(', '),
                    )})`
                  : sql`FALSE`
              }
              OR EXISTS (
                SELECT 1 FROM user_roles ur
                JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = u.id AND ${
                  roleNames.length > 0
                    ? sql`r.name IN (${sql.join(
                        roleNames.map((name) => sql`${name}`),
                        sql.raw(', '),
                      )})`
                    : sql`FALSE`
                }
              )
            )
        `)
        targetUsers = rows as unknown as typeof targetUsers
      }

      if (targetUsers.length === 0) {
        return reply.send(success({ sent: 0, failed: 0, skipped: 0, queued: 0 }))
      }

      // 2. 批量查询用户通知偏好(避免 N+1)
      // 必须用 Drizzle 的 inArray 绑定 uuid 数组：postgres.js 把单元素 JS 数组
      // 直接塞进 ANY(($1)::uuid[]) 时会降成字符串，报 malformed array literal。
      const allUserIds = targetUsers.map((u) => u.id)
      const prefRows = await db
        .select({
          userId: notificationPreferences.userId,
          emailEnabled: notificationPreferences.emailEnabled,
          smsEnabled: notificationPreferences.smsEnabled,
          inAppEnabled: notificationPreferences.inAppEnabled,
          types: notificationPreferences.types,
        })
        .from(notificationPreferences)
        .where(inArray(notificationPreferences.userId, allUserIds))
      const prefMap = new Map<
        string,
        {
          emailEnabled: boolean
          smsEnabled: boolean
          inAppEnabled: boolean
          types: string[] | null
        }
      >()
      for (const row of prefRows) {
        prefMap.set(row.userId, {
          emailEnabled: row.emailEnabled,
          smsEnabled: row.smsEnabled,
          inAppEnabled: row.inAppEnabled,
          types: row.types,
        })
      }

      // 3. 逐用户逐渠道派发
      let sent = 0
      let failed = 0
      let skipped = 0
      let queued = 0
      const dispatchQueue = server.notificationDispatchQueue
      const logEntries: {
        userId: string
        channel: string
        status: string
        errorMessage: string | null
      }[] = []

      for (const user of targetUsers) {
        const pref = prefMap.get(user.id)
        const isTypeAllowed = !pref?.types || pref.types.includes(msgType)

        for (const channel of channels) {
          if (pref) {
            if (channel === 'in_app' && !pref.inAppEnabled) {
              skipped++
              continue
            }
            if (channel === 'email' && !pref.emailEnabled) {
              skipped++
              continue
            }
            if (channel === 'sms' && !pref.smsEnabled) {
              skipped++
              continue
            }
          }
          if (!isTypeAllowed) {
            skipped++
            continue
          }

          try {
            if (channel === 'in_app') {
              const notification = await createNotification({
                userId: user.id,
                type: msgType,
                title,
                content,
              })
              server.pushNotification(user.id, notification)
              void deliverNotificationPush(notification).catch((err) =>
                request.log.warn(
                  { err, notificationId: notification.id, userId: user.id },
                  'targeted mobile push failed',
                ),
              )
              sent++
              logEntries.push({
                userId: user.id,
                channel: 'in_app',
                status: 'sent',
                errorMessage: null,
              })
            } else if (channel === 'email') {
              if (!user.email) {
                skipped++
                continue
              }
              if (dispatchQueue) {
                await dispatchQueue.add('send-targeted', {
                  userId: user.id,
                  channel: 'email',
                  email: user.email,
                  phone: user.phone,
                  nickname: user.nickname,
                  title,
                  content,
                  msgType,
                })
                queued++
              } else {
                // 降级:与 notification-dispatch-worker 队列路径同一「智汇通报」品牌模板
                const rendered = renderNoticeEmail({
                  tag: 'SYSTEM // NOTICE',
                  title,
                  userName: user.nickname ?? undefined,
                  content,
                })
                const result = await sendEmail({
                  to: user.email,
                  subject: rendered.subject,
                  html: rendered.html,
                  text: rendered.text,
                })
                if (result.sent || result.stub) {
                  sent++
                  logEntries.push({
                    userId: user.id,
                    channel: 'email',
                    status: result.stub ? 'stub' : 'sent',
                    errorMessage: null,
                  })
                } else {
                  failed++
                  logEntries.push({
                    userId: user.id,
                    channel: 'email',
                    status: 'failed',
                    errorMessage: result.error ?? null,
                  })
                }
              }
            } else if (channel === 'sms') {
              if (!user.phone) {
                skipped++
                continue
              }
              if (dispatchQueue) {
                await dispatchQueue.add('send-targeted', {
                  userId: user.id,
                  channel: 'sms',
                  email: user.email,
                  phone: user.phone,
                  nickname: user.nickname,
                  title,
                  content,
                  msgType,
                })
                queued++
              } else {
                const result = await sendSmsMessage(user.phone, content)
                if (result.success) {
                  sent++
                  logEntries.push({
                    userId: user.id,
                    channel: 'sms',
                    status: 'sent',
                    errorMessage: null,
                  })
                } else {
                  failed++
                  logEntries.push({
                    userId: user.id,
                    channel: 'sms',
                    status: 'failed',
                    errorMessage: result.error ?? null,
                  })
                }
              }
            }
          } catch (e) {
            failed++
            logEntries.push({
              userId: user.id,
              channel,
              status: 'failed',
              errorMessage: (e as Error).message,
            })
          }
        }
      }

      // 4. 批量记录发送日志(in_app + 降级同步; 队列任务由 Worker 写入)
      if (logEntries.length > 0) {
        try {
          const values = logEntries.map(
            (e) =>
              sql`(${e.userId}::uuid, ${msgType}, ${title}, ${content}, ${e.channel}, ${e.status}, ${e.errorMessage}, NOW())`,
          )
          await db.execute(sql`
            INSERT INTO notification_logs (user_id, type, title, content, channel, status, error_message, created_at)
            VALUES ${sql.join(values, sql`, `)}
          `)
        } catch (e) {
          request.log.warn({ err: e }, '批量写入 notification_logs 失败')
        }
      }

      // 5. 审计日志(业务级,记录管理员定向通知操作)
      await logAction({
        userId: request.userId,
        action: 'notification.send_targeted',
        resourceType: userIds !== null ? 'user' : 'role',
        details: { userIds, roleFilter, title, channels, sent, failed, skipped, queued },
        ip: request.ip,
        userAgent: request.headers['user-agent']?.slice(0, 512),
      })

      return reply.send(success({ sent, failed, skipped, queued }))
    },
  )

  // GET /notifications/badge - 未读统计角标(与 /unread-count 同形,路径别名供前端不同模块调用)
  server.get('/notifications/badge', async (request, reply) => {
    return reply.send(success(await buildUnreadCount(request.userId!)))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
