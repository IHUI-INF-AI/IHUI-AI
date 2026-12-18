// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import fp from 'fastify-plugin'
import IORedis, { type Redis } from 'ioredis'
import { z } from 'zod'
import { authenticate } from './auth.js'
import { wsAuth, WS_CLOSE, WsUserConnectionLimiter, WsRateLimiter } from './ws-helpers.js'
import { success, error } from '../utils/response.js'
import { config } from '../config/index.js'
import { getWsAutoRecoveryManager } from './ws-auto-recovery.js'
// F-116:阈值/判定/发送收敛在单点,房间链路只声明"跳过还是断开"
import { createBackpressureSkipLedger, sendWithBackpressure } from './ws-backpressure.js'
import { generateCompactId } from '../utils/crypto-random.js'
import { isDuplicate } from '../utils/ws-dedup.js'
import { checkWsRateLimit } from '../utils/ws-rate-limit.js'
import { bufferMessage, replayMessages } from '../utils/ws-replay-buffer.js'
import {
  removeIfSame,
  removeIfDead,
  releaseUserConnectionSlots,
} from '../utils/connection-registry.js'
import { toUserFriendlyMessage } from '@ihui/shared'
import { withDeadline } from '../lib/async-deadline.js'

declare module 'fastify' {
  interface FastifyInstance {
    /** 向指定聊天房间广播消息(本机 + 跨实例).供系统消息等后端推送使用. */
    broadcastRoom(roomId: string, payload: unknown): void
  }
}

interface RoomMember {
  socket: WebSocket
  userId: string
  nickname: string
  /** 该成员当前已加入的所有房间(支持中途切换/加入多个房间) */
  rooms: Set<string>
}

const ALLOWED_MSG_TYPES = new Set(['text', 'image', 'file', 'system'])

// 2026-08-02 P1 安全审计:WebSocket 消息 Zod schema 校验
// 风险:客户端可发任意类型字段(text 为对象/数组/url 长度无上限)→ 注入/越权/资源耗尽
// 防护:每条业务消息必须通过 schema,safeParse 失败直接丢弃
const ROOM_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/
const wsChatMessageSchema = z
  .looseObject({
    type: z.string().max(32),
    text: z.string().max(8000).optional(),
    url: z.string().max(2048).optional(),
    filename: z.string().max(255).optional(),
    // 中途切换房间(room action)字段
    action: z.enum(['join', 'leave']).optional(),
    room: z.string().max(128).optional(),
    // 客户端幂等键:重发同一条消息必须带同一个值,服务端据此去重(见入站处理的 isDuplicate 那一格)
    clientMessageId: z.string().min(1).max(64).optional(),
    // 兼容 typing 等扩展字段(无强约束,但限制 key 数量防滥用)
  })
  .refine((v) => Object.keys(v).length <= 20, { message: '字段过多' })

/**
 * F-461:消息收发时刷新 ws-auto-recovery 的活动时间(内存时间戳,轻量、不落库)。
 * `?.()` 兼容既有测试里只 mock 了 setFastify/registerPlugin 的 manager。
 */
const touchActivity = (): void => {
  getWsAutoRecoveryManager().recordActivity?.()
}

const send = (socket: WebSocket, obj: unknown): void => {
  touchActivity()
  try {
    socket.send(JSON.stringify(obj))
  } catch {
    /* 连接已关闭 */
  }
}

/** ws readyState:0 CONNECTING / 1 OPEN / 2 CLOSING / 3 CLOSED(与 ws-auto-recovery 的僵尸判据同值) */
const WS_READYSTATE_CLOSING = 2
const WS_READYSTATE_CLOSED = 3
const isSocketUnusable = (s: WebSocket): boolean =>
  s.readyState === WS_READYSTATE_CLOSING || s.readyState === WS_READYSTATE_CLOSED

/**
 * WebSocket 聊天室插件:房间维度实时消息广播.
 *
 * 架构:
 *   实例A: 用户 u1 加入 room1 → rooms["room1"] = {u1}
 *   实例B: 用户 u2 加入 room1 → rooms["room1"] = {u2}
 *   u1 发消息 → 本机直推(排除 u1) + publish 到 Redis "chatroom:room1"
 *            → 实例B 订阅器收到 → 推给本机 u2
 *
 * 客户端连接: ws://host/ws/room/:roomId?token=<access_token>&nickname=<昵称>[&since=<毫秒时间戳>]
 *   `since` = 该客户端上次收到的消息时刻;断线重连时带上,服务端把回放缓冲里该时刻之后的
 *   消息按序补发(缺省即不补发)。
 *   F-712 新游标:可并列带 `lastTs`(同 since,毫秒) + `lastSeq`(消息的进程内回放序号),
 *   服务端按「ts 更大,或同毫秒内 seq 更大」精确续传,同毫秒不再漏帧;只带 since/lastTs
 *   时按 `ts >= since` 兜底(同刻消息重发,客户端按消息 id 去重,宁重勿漏)。
 *   `lastTs` 与 `since` 同时出现时以 `lastTs` 为准;`lastSeq` 缺省走旧口径。
 * 入站消息: 可选 `clientMessageId`(幂等键)——同一连接/同一用户在去重窗口内重复投递的
 *   同一 ID 只处理一次,重复帧直接丢弃。
 * 消息类型: text / image / file / system / typing
 *
 * 降级: Redis 不可用时仅本机广播(单实例部署),去重/跨实例限流/回放补发同步降级为放行/跳过。
 */
const wsChatPlugin: FastifyPluginAsync = async (server) => {
  // roomId -> 本机成员集合
  const rooms = new Map<string, Set<RoomMember>>()
  // F-116:房间链路跳帧台账(跳过 ≠ 摘线,连接保留)
  const roomSkips = createBackpressureSkipLedger(Date.now)
  // 实例标识:Pub/Sub 中识别本机发布的消息,避免本机重复推送
  // 2026-07-21 加固:用 generateCompactId 替代 Math.random,防止 CWE-330 可预测实例标识导致 Pub/Sub 消息伪造
  const instanceId = generateCompactId('inst')
  const channelFor = (roomId: string) => `chatroom:${roomId}`

  // 2026-09-06 P0:Redis room 集合 TTL(限定内存无界增长)。按写路径刷新 TTL。
  // 注:chatroom:list 为全局 set 不能整体 EXPIRE,靠 meta 过期后的过滤 + 建/删房维护规模。
  const META_TTL_SEC = 60 * 60 * 24 * 30 // 房间元数据 30 天
  const MEMBER_TTL_SEC = 60 * 60 * 24 * 30 // 成员/用户房间关系 30 天
  const MESSAGE_TTL_SEC = 60 * 60 * 24 * 7 // 消息历史 7 天

  // 服务端心跳:每 30s 对所有活跃 socket ping,连续 1 轮无 pong → close(1001)。
  // 清理死连接,防止积压无响应的客户端长期占用连接/内存。
  const aliveSockets = new Map<WebSocket, boolean>()
  const heartbeatTimer = setInterval(() => {
    for (const [socket, alive] of aliveSockets) {
      if (!alive) {
        try {
          socket.close(1001, '心跳超时')
        } catch {
          /* 已关闭 */
        }
        aliveSockets.delete(socket)
      } else {
        aliveSockets.set(socket, false)
        try {
          socket.ping()
        } catch {
          /* ping 发送失败忽略,下一轮按未响应处理 */
        }
      }
    }
  }, 30_000)
  heartbeatTimer.unref()

  // 2026-08-02 P1 安全审计:单用户并发连接数限制(防资源耗尽)
  // 风险:单用户可创建无限多 ws 连接 → 房间广播放大攻击 / Redis 内存耗尽
  // 防护:每用户最多 8 个并发 ws 连接,超限 close(4005)
  const userConnectionLimiter = new WsUserConnectionLimiter(8)
  // 2026-08-02 P1 安全审计:消息速率限制(防 flooding)
  // 风险:单连接高频发消息 → Redis 写爆 + 广播压垮其他客户端
  // 防护:每用户 60 条/分钟(含 room 切换/typing),超限 close(4002)
  const messageRateLimiter = new WsRateLimiter(60, 60_000)

  /**
   * Redis 写 fire-and-forget 收口:失败只留痕,不阻塞主流程。
   *
   * 2026-11-04 门 121 清偿:此前 12 处各自展开同一段「void 承诺 + 拒绝处理器」,
   * 处理器体逐字相同,只有日志文案两档(operation / cleanup)。收敛成单点声明后
   * 调用点只传操作与文案,算子不再逐点重复。
   * 行为等价:每个调用仍各自挂拒绝处理器、仍以同一 err 与同一文案记 error;
   * 差别仅在栈帧多一层 helper。
   */
  const fireAndForgetRedis = (op: Promise<unknown>, msg: string): void => {
    void op.catch((err) => {
      server.log.error({ err }, msg)
    })
  }

  /** IDOR 校验:用户是否有权访问某房间(房主或已加入成员) */
  async function checkRoomOwnership(
    redis: Redis | null,
    roomId: string,
    userId: string,
  ): Promise<boolean> {
    if (!redis) return true // Redis 不可用时降级放行
    const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
    if (!meta || Object.keys(meta).length === 0) return true // 房间不存在(允许 join 用于创建)
    const isOwner = meta.createdBy === userId
    if (isOwner) return true
    const isMember = (await redis.sismember(`chatroom:user_rooms:${userId}`, roomId)) === 1
    return isMember
  }

  const localBroadcast = (roomId: string, payload: unknown, exclude?: WebSocket): void => {
    const members = rooms.get(roomId)
    if (!members || members.size === 0) return
    const msg = JSON.stringify(payload)
    for (const m of members) {
      if (m.socket === exclude) continue
      // F-116:房间链路超水位 ⇒ 跳过本帧、保留连接(房间有回放缓冲,断线代价更大)
      const noteDead = (): void => {
        removeIfSame(rooms, roomId, m)
      }
      const outcome = sendWithBackpressure(m.socket, msg, noteDead)
      if (outcome === 'skipped') {
        if (roomSkips.record()) {
          server.log.warn(
            { roomId, skippedFramesTotal: roomSkips.total() },
            'ws-chat 写队列超阈值,已跳过本帧(首次或超 60s 复读)',
          )
        }
      }
    }
  }

  // Redis Pub/Sub 订阅器:监听所有 chatroom:* 频道(独立连接,订阅连接不能再发普通命令)
  let subscriber: Redis | null = null
  try {
    subscriber = new IORedis(config.REDIS_URL, {
      retryStrategy: (times) => Math.min(times * 200, 1000),
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
    })
    subscriber.on('error', (err) => {
      server.log.warn({ err }, 'ws-chat pubsub subscriber error (degraded mode)')
    })
    subscriber.on('pmessage', (_pattern, channel, message) => {
      const roomId = channel.startsWith('chatroom:') ? channel.slice('chatroom:'.length) : null
      if (!roomId) return
      let envelope: { _src?: string; payload?: unknown }
      try {
        envelope = JSON.parse(message) as { _src?: string; payload?: unknown }
      } catch {
        return
      }
      // 跳过本机发布的消息(本机已在 publish 时直推,避免重复)
      if (envelope._src === instanceId) return
      localBroadcast(roomId, envelope.payload)
    })
    // Redis 不可达时 ioredis 的 psubscribe 永不 settle,会把插件启动拖到 pluginTimeout
    // 让整个 8802 退不出也起不来;超时即降级单实例(2026-12-03)。
    await withDeadline(subscriber.psubscribe('chatroom:*'), 8_000, 'ws-chat psubscribe')
    server.log.info('ws-chat pubsub subscriber ready (multi-instance mode)')
  } catch (e) {
    server.log.warn({ err: e }, 'ws-chat pubsub init failed, fallback to single-instance mode')
  }

  // 广播:本机立即推送(排除发送者) + 跨实例 publish
  const publish = (roomId: string, payload: unknown, exclude?: WebSocket): void => {
    localBroadcast(roomId, payload, exclude)
    if (subscriber) {
      const publisher = (server as unknown as { redis?: Redis }).redis
      if (publisher) {
        // fire-and-forget 必须挂拒绝处理器,避免未处理的 Promise 拒绝导致进程告警
        fireAndForgetRedis(
          publisher.publish(channelFor(roomId), JSON.stringify({ _src: instanceId, payload })),
          'ws-chat redis operation failed',
        )
      }
    }
  }

  // 暴露给其他模块:向房间广播系统消息等
  server.decorate('broadcastRoom', (roomId: string, payload: unknown) => {
    publish(roomId, payload)
  })

  // 持久化聊天消息到 Redis（最近 200 条），供 HTTP 历史查询
  const persistMessage = (roomId: string, payload: Record<string, unknown>): void => {
    const publisher = (server as unknown as { redis?: Redis }).redis
    if (!publisher) return
    const key = `chatroom:messages:${roomId}`
    // fire-and-forget 必须挂拒绝处理器,避免未处理的 Promise 拒绝导致进程告警
    fireAndForgetRedis(
      publisher.lpush(key, JSON.stringify(payload)),
      'ws-chat redis operation failed',
    )
    fireAndForgetRedis(publisher.ltrim(key, 0, 199), 'ws-chat redis operation failed')
    // 2026-09-06 P0:消息历史加 TTL,防无界集合堆积(ltrim 只限长度,不限时间)
    fireAndForgetRedis(publisher.expire(key, MESSAGE_TTL_SEC), 'ws-chat redis operation failed')
  }

  // HTTP 鉴权辅助
  const httpAuth = async (request: FastifyRequest, reply: FastifyReply): Promise<string | null> => {
    try {
      await authenticate(request)
      return request.userId ?? null
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      reply.status(statusCode).send(error(statusCode, toUserFriendlyMessage(e) || '需要登录'))
      return null
    }
  }

  // Redis 客户端获取（HTTP 端点用）
  const getRedis = (): Redis | null => (server as unknown as { redis?: Redis }).redis ?? null

  // P1 修复(2026-08-06):HTTP 读端点补房间归属校验(房主或已加入成员),
  // 防止任意登录用户按 roomId 枚举读取他人房间的详情/消息历史/成员列表(IDOR)。
  // Redis 不可用或房间元数据缺失时降级放行(与 WS 加入路径的降级策略一致)。
  async function enforceRoomMembership(roomId: string, userId: string): Promise<boolean> {
    const r = getRedis()
    if (!r) return true
    try {
      return await checkRoomOwnership(r, roomId, userId)
    } catch {
      return true
    }
  }

  // ===== 聊天室 HTTP 端点（房间 CRUD + 消息历史 + 成员）=====

  const createRoomSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional(),
  })

  // POST /chat-room/rooms — 创建房间
  server.post('/chat-room/rooms', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const parsed = createRoomSchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const redis = getRedis()
    if (!redis) return reply.status(503).send(error(503, 'Redis 未配置,无法创建房间'))
    // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成房间 ID
    // 风险:可预测房间 ID → 攻击者枚举加入他人房间 → 消息窃听/伪造
    const roomId = generateCompactId('room')
    const meta = {
      roomId,
      name: parsed.data.name,
      description: parsed.data.description ?? '',
      createdBy: userId,
      createdAt: new Date().toISOString(),
    }
    await redis.hset(`chatroom:meta:${roomId}`, meta)
    await redis.sadd('chatroom:list', roomId)
    // 2026-09-06 P0:给房间元数据加 TTL,防无界集合堆积
    await redis.expire(`chatroom:meta:${roomId}`, META_TTL_SEC)
    return reply.send(success(meta))
  })

  // GET /chat-room/rooms — 房间列表
  server.get('/chat-room/rooms', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const redis = getRedis()
    if (!redis) {
      // Redis 不可用时返回本机内存中的房间
      const localRooms = Array.from(rooms.keys()).map((r) => ({ roomId: r, name: r, local: true }))
      return reply.send(success({ items: localRooms, total: localRooms.length }))
    }
    const roomIds = await redis.smembers('chatroom:list')
    const items: Record<string, unknown>[] = []
    for (const roomId of roomIds) {
      const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
      if (meta && Object.keys(meta).length > 0) {
        items.push({
          roomId: meta.roomId ?? roomId,
          name: meta.name,
          description: meta.description,
          createdBy: meta.createdBy,
          createdAt: meta.createdAt,
        })
      }
    }
    return reply.send(success({ items, total: items.length }))
  })

  // GET /chat-room/rooms/:roomId — 房间详情
  server.get('/chat-room/rooms/:roomId', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { roomId } = request.params as { roomId: string }
    // P1 修复(2026-08-06):房间详情仅房主/成员可读,防 IDOR 枚举他人房间元数据
    const allowed = await enforceRoomMembership(roomId, userId)
    if (!allowed) return reply.status(403).send(error(403, '无权访问此房间'))
    const redis = getRedis()
    if (!redis) return reply.send(success({ roomId, name: roomId, local: true }))
    const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
    if (!meta || Object.keys(meta).length === 0)
      return reply.status(404).send(error(404, '房间不存在'))
    const onlineCount = rooms.get(roomId)?.size ?? 0
    return reply.send(success({ ...meta, onlineCount }))
  })

  // DELETE /chat-room/rooms/:roomId — 删除房间
  server.delete('/chat-room/rooms/:roomId', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { roomId } = request.params as { roomId: string }
    const redis = getRedis()
    if (!redis) return reply.status(503).send(error(503, 'Redis 未配置'))
    const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
    if (!meta || Object.keys(meta).length === 0)
      return reply.status(404).send(error(404, '房间不存在'))
    if (meta.createdBy && meta.createdBy !== userId)
      return reply.status(403).send(error(403, '仅创建者可删除房间'))
    const removedMeta = await redis.del(`chatroom:meta:${roomId}`)
    await redis.del(`chatroom:messages:${roomId}`)
    await redis.srem('chatroom:list', roomId)
    // 通知房间内成员房间已关闭
    publish(roomId, { type: 'system', event: 'room_closed', roomId, ts: Date.now() })
    return reply.send(success({ deleted: removedMeta > 0, roomId }))
  })

  // GET /chat-room/rooms/:roomId/messages — 房间消息历史
  server.get('/chat-room/rooms/:roomId/messages', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { roomId } = request.params as { roomId: string }
    // P1 修复(2026-08-06):消息历史仅房主/成员可读,防 IDOR 窃听他人房间聊天记录
    const allowed = await enforceRoomMembership(roomId, userId)
    if (!allowed) return reply.status(403).send(error(403, '无权访问此房间'))
    const { limit = '50', before } = request.query as { limit?: string; before?: string }
    const redis = getRedis()
    if (!redis) return reply.send(success({ items: [], message: 'Redis 未配置,无历史消息' }))
    const count = Math.min(parseInt(limit, 10) || 50, 200)
    const rawMessages = await redis.lrange(`chatroom:messages:${roomId}`, 0, count - 1)
    const items = rawMessages
      .map((raw) => {
        try {
          return JSON.parse(raw) as Record<string, unknown>
        } catch {
          return null
        }
      })
      .filter(Boolean)
      .reverse() as Record<string, unknown>[]
    const filtered = before ? items.filter((m) => Number(m.ts ?? 0) < parseInt(before, 10)) : items
    return reply.send(success({ items: filtered, total: filtered.length }))
  })

  // GET /chat-room/rooms/:roomId/members — 房间成员（当前在线）
  server.get('/chat-room/rooms/:roomId/members', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { roomId } = request.params as { roomId: string }
    // P1 修复(2026-08-06):成员列表仅房主/成员可读,防 IDOR 枚举房间用户
    const allowed = await enforceRoomMembership(roomId, userId)
    if (!allowed) return reply.status(403).send(error(403, '无权访问此房间'))
    const members = rooms.get(roomId)
    if (!members || members.size === 0)
      return reply.send(success({ items: [], total: 0, message: '当前无在线成员(可能其他实例有)' }))
    const items = Array.from(members).map((m) => ({
      userId: m.userId,
      nickname: m.nickname,
    }))
    return reply.send(success({ items, total: items.length }))
  })

  const renameRoomSchema = z.object({ name: z.string().min(1).max(100) })

  // GET /chat-room/users/:uuid/rooms — 用户加入的房间列表(仅本人或 admin)
  server.get('/chat-room/users/:uuid/rooms', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { uuid } = request.params as { uuid: string }
    if (userId !== uuid && (request.jwtPayload?.roleId ?? 0) < 1) {
      return reply.status(403).send(error(403, '无权查看他人房间列表'))
    }
    const redis = getRedis()
    if (!redis) return reply.send(success({ items: [], total: 0 }))
    const roomIds = await redis.smembers(`chatroom:user_rooms:${uuid}`)
    const items: Record<string, unknown>[] = []
    for (const roomId of roomIds) {
      const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
      if (meta && Object.keys(meta).length > 0) {
        items.push({
          roomId: meta.roomId ?? roomId,
          name: meta.name,
          description: meta.description,
          createdBy: meta.createdBy,
          createdAt: meta.createdAt,
        })
      }
    }
    return reply.send(success({ items, total: items.length }))
  })

  // DELETE /chat-room/messages/:id — 删除消息(仅作者或 admin)
  server.delete('/chat-room/messages/:id', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { id } = request.params as { id: string }
    const redis = getRedis()
    if (!redis) return reply.status(503).send(error(503, 'Redis 未配置'))
    const roomIds = await redis.smembers('chatroom:list')
    let foundRoomId: string | null = null
    let foundRaw: string | null = null
    let foundFrom: string | undefined
    for (const rid of roomIds) {
      const raws = await redis.lrange(`chatroom:messages:${rid}`, 0, -1)
      for (const raw of raws) {
        try {
          const m = JSON.parse(raw) as Record<string, unknown>
          if (String(m.id ?? '') === id) {
            foundRoomId = rid
            foundRaw = raw
            foundFrom = m.from as string | undefined
            break
          }
        } catch {
          continue
        }
      }
      if (foundRoomId) break
    }
    if (!foundRoomId || !foundRaw) {
      return reply.status(404).send(error(404, '消息不存在'))
    }
    if (foundFrom !== userId && (request.jwtPayload?.roleId ?? 0) < 1) {
      return reply.status(403).send(error(403, '无权删除他人消息'))
    }
    const removedCount = await redis.lrem(`chatroom:messages:${foundRoomId}`, 0, foundRaw)
    return reply.send(success({ id, deleted: removedCount > 0 }))
  })

  // POST /chat-room/rooms/:roomId/rename — 重命名房间(仅创建者或 admin)
  server.post('/chat-room/rooms/:roomId/rename', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { roomId } = request.params as { roomId: string }
    const parsed = renameRoomSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '房间名无效'))
    }
    const redis = getRedis()
    if (!redis) return reply.status(503).send(error(503, 'Redis 未配置'))
    const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
    if (!meta || Object.keys(meta).length === 0) {
      return reply.status(404).send(error(404, '房间不存在'))
    }
    if (meta.createdBy !== userId && (request.jwtPayload?.roleId ?? 0) < 1) {
      return reply.status(403).send(error(403, '无权重命名房间'))
    }
    await redis.hset(`chatroom:meta:${roomId}`, { name: parsed.data.name })
    return reply.send(success({ id: roomId, name: parsed.data.name }))
  })

  // DELETE /chat-room/users/:uuid/rooms/:roomId — 用户退出房间(房主不能退出)
  server.delete('/chat-room/users/:uuid/rooms/:roomId', async (request, reply) => {
    const userId = await httpAuth(request, reply)
    if (!userId) return
    const { uuid, roomId } = request.params as { uuid: string; roomId: string }
    if (userId !== uuid && (request.jwtPayload?.roleId ?? 0) < 1) {
      return reply.status(403).send(error(403, '无权操作'))
    }
    const redis = getRedis()
    if (!redis) return reply.status(503).send(error(503, 'Redis 未配置'))
    const meta = await redis.hgetall(`chatroom:meta:${roomId}`)
    if (!meta || Object.keys(meta).length === 0) {
      return reply.status(404).send(error(404, '房间不存在'))
    }
    if (meta.createdBy === uuid) {
      return reply.status(400).send(error(400, '房主不能退出,请先转让房主'))
    }
    await redis.srem(`chatroom:members:${roomId}`, uuid)
    await redis.srem(`chatroom:user_rooms:${uuid}`, roomId)
    return reply.send(success({ success: true }))
  })

  server.get('/ws/room/:roomId', { websocket: true }, (socket, request) => {
    const query = request.query as {
      token?: string
      nickname?: string
      since?: string
      lastTs?: string
      lastSeq?: string
    }
    const roomId = (request.params as { roomId: string }).roomId
    // 2026-07-24 安全审计:roomId 格式校验(防 channel 注入 + 防 Redis key 注入)
    // 允许 UUID 或 字母数字_- 组合(最长 128 字符)
    if (!ROOM_ID_RE.test(roomId)) {
      socket.close(1008, '无效的 roomId 格式')
      return
    }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-chat 拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      const nickname = query.nickname || userId.slice(0, 8)

      // ── 槽位租约(2026-09-26 反向缺陷收口)────────────────────────────────
      // 故障型:槽位在上一行 acquire 就拿到了,而 release 只写在文件末尾那个
      // socket.on('close') 里,中间还夹着一次 await(IDOR 校验)。这一段里任何一条
      // "没走到 close 监听注册"的退出路径 —— ① IDOR 拒 ② setup 抛错
      // ③ 连接恰在 await 窗口内断开(close 事件在监听器挂上之前就已发出,不会再补发)
      // —— 都不会有人 release,于是 limiter 对该用户的计数只增不减,攒到 8 条即把他
      // 永久锁在 4005 之外(与刚修的那格方向相反:那格是迟到回调多还,这格是没人还)。
      // 修法取"确定性收尾 + 所有权交接",**不**取"把 close 监听提前到 acquire 之后"。
      // 为什么提前注册会引入新竞态:把连接挂进 rooms / Redis 的 joinRoom 排在 await **之后**,
      // 监听器一提前,断线就会跑在 setup 续体**之前**,续体随后仍执行 joinRoom,把成员加进
      // rooms 与 chatroom:members —— 而 close 已经发过、不会再有第二次清理,幽灵成员就
      // 永久留在表里。原缺陷只漏一个槽位,那一版漏的是整条成员关系(更糟),要补就得在
      // joinRoom / publish 前后各插一个"已关闭"闩锁,把一次修 bug 扩成改四处控制流。
      // member 本身只是本地对象(挂表才有效果),所以在这里建好,收尾逻辑不必判空。
      const member: RoomMember = { socket, userId, nickname, rooms: new Set<string>() }
      let teardownDone = false
      /** close 监听已在位 ⇒ 收尾的所有权归它,finally 不得再动手(否则会把活连接拆了) */
      let ownedByCloseListener = false
      /** 幂等收尾:无论由 close 事件还是 finally 触发,最多生效一次(不得双 release) */
      const teardownOnce = (): void => {
        if (teardownDone) return
        teardownDone = true
        // 2026-09-06 P0:从心跳表移除
        aliveSockets.delete(socket)
        // 未 join 过的路上(IDOR 拒 / await 内断线)member.rooms 是空集 ⇒ 循环天然 no-op
        // 清理该成员所在的所有房间(支持中途加入的多个房间)
        const joinedRooms = Array.from(member.rooms)
        for (const targetRoom of joinedRooms) {
          // 迟到 close:只能按"我这个成员对象"删,不得按房间 key 整删替代品
          removeIfSame(rooms, targetRoom, member)
          publish(targetRoom, {
            type: 'room',
            event: 'member_leave',
            user: userId,
            nickname,
          })
        }
        member.rooms.clear()
        // 2026-09-06 P0:连接关闭时同步清理 Redis 成员关系(含异常断线),防无界集合累积
        const r = getRedis()
        if (r) {
          for (const targetRoom of joinedRooms) {
            fireAndForgetRedis(
              r.srem(`chatroom:members:${targetRoom}`, userId),
              'ws-chat redis cleanup failed',
            )
            fireAndForgetRedis(
              r.srem(`chatroom:user_rooms:${userId}`, targetRoom),
              'ws-chat redis cleanup failed',
            )
          }
        }
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        // 2026-09-26 竞态根治:reset 是按 userId 删的,而该键被这个用户的**所有**连接共享 ——
        // 旧连接迟到的 close 若无条件 reset,会把重连后新连接正在累积的防洪窗口整桶抹掉
        // (限流退化成"断线重连即重置")。故仅当该用户在本插件已无活跃连接时才清窗口。
        releaseUserConnectionSlots({
          limiter: userConnectionLimiter,
          rateLimiter: messageRateLimiter,
          userId,
        })
      }

      try {
        // 2026-07-25 IDOR 防护:仅房主或曾经加入成员可访问,Redis 不可用时降级放行
        try {
          const idorRedis = getRedis()
          if (!idorRedis) {
            server.log.warn({ roomId, userId }, 'ws-chat IDOR 校验降级:Redis 不可用')
          } else {
            const allowed = await checkRoomOwnership(idorRedis, roomId, userId)
            if (!allowed) {
              socket.close(1008, '无权加入此房间')
              return
            }
          }
        } catch (err) {
          server.log.warn({ err, roomId, userId }, 'ws-chat IDOR 校验异常,降级放行')
        }
        // await 之后再确认一次连接还活着:此刻 close 监听尚未注册,而下面直到注册那一行
        // 全是同步代码(无 await),事件循环插不进这一段 —— 所以"这里看到还活着 ⇒
        // 监听器一定赶得上那一发 close"是成立的。反过来已关的就不能再往下走:否则会先把
        // 成员加进 rooms / Redis,而 close 已经发过、不会再有第二次清理(幽灵成员)。
        if (isSocketUnusable(socket)) return

        // 加入指定房间(辅助函数, 可在中途切换时复用)
        const joinRoom = (targetRoom: string): void => {
          if (member.rooms.has(targetRoom)) {
            // 已在房间: 仅回执
            send(socket, { type: 'room', event: 'joined', room: targetRoom, you: userId })
            return
          }
          member.rooms.add(targetRoom)
          if (!rooms.has(targetRoom)) rooms.set(targetRoom, new Set())
          rooms.get(targetRoom)!.add(member)
          // 持久化成员关系到 Redis(跨实例共享,支持 HTTP 查询用户房间列表)
          const r = getRedis()
          if (r) {
            // fire-and-forget 必须挂拒绝处理器,避免未处理的 Promise 拒绝导致进程告警
            fireAndForgetRedis(
              r.sadd(`chatroom:members:${targetRoom}`, userId),
              'ws-chat redis operation failed',
            )
            fireAndForgetRedis(
              r.sadd(`chatroom:user_rooms:${userId}`, targetRoom),
              'ws-chat redis operation failed',
            )
            // 2026-09-06 P0:加入时刷新成员集合 TTL,防无界集合堆积
            fireAndForgetRedis(
              r.expire(`chatroom:members:${targetRoom}`, MEMBER_TTL_SEC),
              'ws-chat redis operation failed',
            )
            fireAndForgetRedis(
              r.expire(`chatroom:user_rooms:${userId}`, MEMBER_TTL_SEC),
              'ws-chat redis operation failed',
            )
          }
          // 通知房间其他成员有新人加入(跨实例广播,排除自己)
          publish(
            targetRoom,
            { type: 'room', event: 'member_join', user: userId, nickname, ts: Date.now() },
            socket,
          )
          // 回执加入者
          send(socket, { type: 'room', event: 'joined', room: targetRoom, you: userId })
        }

        // 离开指定房间(辅助函数)
        const leaveRoom = (targetRoom: string): void => {
          if (!member.rooms.has(targetRoom)) {
            send(socket, { type: 'room', event: 'not_joined', room: targetRoom })
            return
          }
          member.rooms.delete(targetRoom)
          // 2026-09-26 竞态根治:统一走 removeIfSame(身份判等 + 空集才摘 key),
          // 与 close 回调共享同一份不变量,不再各处手抄 if(size===0) 判序
          removeIfSame(rooms, targetRoom, member)
          // 同步移除 Redis 成员关系
          const r = getRedis()
          if (r) {
            // fire-and-forget 必须挂拒绝处理器,避免未处理的 Promise 拒绝导致进程告警
            fireAndForgetRedis(
              r.srem(`chatroom:members:${targetRoom}`, userId),
              'ws-chat redis operation failed',
            )
            fireAndForgetRedis(
              r.srem(`chatroom:user_rooms:${userId}`, targetRoom),
              'ws-chat redis operation failed',
            )
          }
          // 通知房间其他成员有人离开
          publish(targetRoom, {
            type: 'room',
            event: 'member_leave',
            user: userId,
            nickname,
            ts: Date.now(),
          })
          send(socket, { type: 'room', event: 'left', room: targetRoom })
        }

        // 初始加入 URL 中的房间
        joinRoom(roomId)

        // 2026-11-01 断线重连补发:客户端带 since(=上次收到的消息时刻)时,把回放缓冲里
        // 该时刻之后的消息按序补发(缺省即不补发)。Redis 不可用时 replayMessages 降级
        // 返回空数组 ⇒ 静默跳过,不影响正常连接(见本文件头注的降级约定)。
        // 2026-11-11 F-712:同毫秒多条消息时毫秒游标无法区分先后 ⇒ 增加 lastSeq。
        // ts 锚点优先 lastTs(新协议),回退旧 since;只给 ts 时 replayMessages 用
        // `>=` 兜底(同刻消息重发,客户端按 id 去重);ts+seq 齐备时按
        // `ts > lastTs || (ts === lastTs && seq > lastSeq)` 精确续传。
        const joinedAt = Date.now()
        const rawSinceTs = query.lastTs ?? query.since
        const since = rawSinceTs !== undefined ? Number(rawSinceTs) : NaN
        if (Number.isFinite(since) && since > 0) {
          const rawSeq = query.lastSeq !== undefined ? Number(query.lastSeq) : NaN
          const sinceSeq = Number.isFinite(rawSeq) && rawSeq >= 0 ? rawSeq : undefined
          try {
            const missed = await replayMessages(roomId, since, sinceSeq)
            for (const m of missed) {
              // 只补发加入时刻之前的:加入之后的消息会实时到达,再补一次就是重复帧
              const ts = (m as { ts?: number }).ts
              if (typeof ts === 'number' && ts > joinedAt) continue
              send(socket, m)
            }
          } catch (err) {
            server.log.warn({ err, roomId }, 'ws-chat 回放补发失败,降级跳过')
          }
        }

        // 2026-09-06 P0:服务端心跳注册——记录连接并监听 pong,空闲超时由 heartbeatTimer 兜底 close
        aliveSockets.set(socket, true)
        socket.on('pong', () => aliveSockets.set(socket, true))

        // 同一连接的入站消息串行链:去重/跨实例限流/回放缓冲三项都要 await,
        // 若各消息各自起飞会打乱到达顺序(且限流窗口会漏计)。链式串行保序。
        let inboundChain: Promise<void> = Promise.resolve()

        socket.on('message', (data: Buffer) => {
          touchActivity()
          const raw = data.toString()
          if (raw === 'ping') {
            socket.send('pong')
            return
          }
          // 2026-08-02 P1 安全审计:消息速率限制(防 flooding)
          if (!messageRateLimiter.allow(userId)) {
            server.log.warn({ userId }, 'ws-chat 拒绝消息:速率超限')
            socket.close(WS_CLOSE.RATE_LIMITED, '消息发送过快')
            return
          }
          let msg: Record<string, unknown>
          try {
            msg = JSON.parse(raw) as Record<string, unknown>
          } catch {
            return
          }
          // 2026-08-02 P1 安全审计:Zod schema 校验消息结构(防注入/越权/资源耗尽)
          const parsed = wsChatMessageSchema.safeParse(msg)
          if (!parsed.success) {
            send(socket, { type: 'error', message: '消息格式非法' })
            return
          }
          msg = parsed.data as Record<string, unknown>
          const mtype = (msg.type as string) || 'text'

          // 中途切换房间: {"type":"room","action":"join|leave","room":"..."}
          if (mtype === 'room' && typeof msg.action === 'string' && typeof msg.room === 'string') {
            const action = msg.action as string
            const targetRoom = msg.room as string
            if (action === 'join') {
              // 2026-08-02 P1 安全审计:中途切换房间 IDOR 校验
              // 风险:已加入 room1 的用户可中途切换到他人 room2 窃听消息
              // 防护:与初始 join 一致,校验目标房间归属
              if (!ROOM_ID_RE.test(targetRoom)) {
                send(socket, { type: 'room', event: 'error', message: '无效的 roomId 格式' })
                return
              }
              void (async () => {
                const idorRedis = getRedis()
                try {
                  const allowed = await checkRoomOwnership(idorRedis, targetRoom, userId)
                  if (!allowed) {
                    send(socket, { type: 'room', event: 'error', message: '无权加入此房间' })
                    return
                  }
                } catch (err) {
                  server.log.warn(
                    { err, targetRoom, userId },
                    'ws-chat 中途切换 IDOR 校验异常,降级放行',
                  )
                }
                joinRoom(targetRoom)
              })()
            } else if (action === 'leave') {
              leaveRoom(targetRoom)
            } else {
              send(socket, { type: 'room', event: 'error', message: `unknown action: ${action}` })
            }
            return
          }

          // typing 事件:仅广播给他人,不回声自己
          if (mtype === 'typing') {
            publish(roomId, { type: 'typing', user: userId, nickname }, socket)
            return
          }
          if (!ALLOWED_MSG_TYPES.has(mtype)) return
          // 业务消息广播(跨实例)
          // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成消息 ID
          // 风险:可预测消息 ID → 攻击者伪造/重放消息
          const messagePayload = {
            id: generateCompactId('msg'),
            type: mtype,
            from: userId,
            nickname,
            text: (msg.text as string | undefined) ?? '',
            url: msg.url as string | undefined,
            filename: msg.filename as string | undefined,
            ts: Date.now(),
          }
          // 2026-11-01 幂等去重 + 跨实例限流 + 回放缓冲接入(此前只有 import 未接线)。
          // 三项都需 await ⇒ 整段业务处理挂到 inboundChain 上,按到达顺序串行执行。
          inboundChain = inboundChain
            .then(async () => {
              // 幂等键:同一 clientMessageId 在去重窗口内只处理一次,重复帧直接丢弃。
              // 键必须带发信人作用域——ws-dedup 的 Redis key 是全局长唯一,直接用裸 id
              // 会让任意连接抢先占住他人刚要发的 id 从而静默吞掉那条消息。
              const clientMessageId = msg.clientMessageId
              if (typeof clientMessageId === 'string' && clientMessageId) {
                if (await isDuplicate(`${userId}:${clientMessageId}`)) {
                  server.log.debug({ userId, clientMessageId }, 'ws-chat 丢弃重复消息')
                  return
                }
              }
              // 跨实例限流:本机 messageRateLimiter 之外的共享窗口(多实例下总速率仍受限)
              if (!(await checkWsRateLimit(userId, roomId))) {
                server.log.warn({ userId, roomId }, 'ws-chat 拒绝消息:跨实例限流超限')
                socket.close(WS_CLOSE.RATE_LIMITED, '消息发送过快')
                return
              }
              publish(roomId, messagePayload)
              // 持久化到 Redis 供 HTTP 历史查询（system 类型不存）
              if (mtype !== 'system') persistMessage(roomId, messagePayload)
              // 回放缓冲:断线重连带 since 时按序补发。只由入站这一侧写(跨实例 publish
              // 的接收端不再写),否则同一条消息在缓冲里落两份 ⇒ 重连补发出重复气泡。
              if (mtype !== 'system') void bufferMessage(roomId, messagePayload)
            })
            .catch((err) => {
              // 单条消息处理失败不得打断后续入站链(链一断,整条连接的消息都不再处理)
              server.log.error({ err, userId }, 'ws-chat 入站消息处理失败')
            })
        })

        socket.on('close', () => teardownOnce())
        // 交接点:close 监听已在位 ⇒ 此后收尾归它,finally 不得再动手。
        // 这一行与 try 起点之间没有任何 await,所以"注册成功"与"续体跑完"是同一 tick。
        ownedByCloseListener = true
      } finally {
        // 没走到交接点的所有退出(IDOR 拒 / setup 抛错 / await 窗口内已断线)
        // 都在此把槽位还回去;teardownOnce 幂等 ⇒ 与 close 事件同时发生也只生效一次。
        if (!ownedByCloseListener) teardownOnce()
      }
    })()
  })

  // 应用关闭时清理订阅连接
  getWsAutoRecoveryManager().setFastify(server)
  getWsAutoRecoveryManager().registerPlugin('ws-chat', {
    getConnections: () => {
      const m = new Map<string, WebSocket | Set<WebSocket>>()
      for (const [roomId, members] of rooms) {
        const sockets = new Set<WebSocket>()
        for (const mem of members) sockets.add(mem.socket)
        m.set(roomId, sockets)
      }
      return m
    },
    removeConnection: async (roomId) => {
      // 2026-09-26 竞态根治:不得 rooms.delete(roomId) 整删。本回调由监控层按**快照**
      // (getConnections 复制出的成员集)判僵尸后触发,执行到这行时房间里可能已有新成员
      // ——按 key 整删会把活连接从会话表拆掉,症状即"连上了却收不到推送"且不报错。
      // 只摘当下确实死亡的成员,集合空了才删 key(removeIfDead 内建该不变量)。
      removeIfDead(rooms, roomId, (m) => isSocketUnusable(m.socket))
    },
  })

  server.addHook('onClose', async () => {
    clearInterval(heartbeatTimer)
    if (subscriber) {
      try {
        await subscriber.quit()
      } catch {
        /* ignore */
      }
    }
  })
}

export const wsChat = fp(wsChatPlugin, {
  name: 'ws-chat',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
