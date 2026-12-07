// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程控制转发：同账号的"被控端"与"控制端"配对，服务端只做双向搬运，不解析视频内容。
 *
 * 路由：GET /ws/remote?token=<ws ticket 或 access token>&role=host|viewer
 *
 * 角色：
 *   host   = 被控端（桌面应用），推视频帧、收输入事件；可带 deviceId/name/platform/width/height
 *   viewer = 控制端（浏览器/手机），收视频帧、发输入事件；可带 deviceId 指定连哪台
 *
 * 配对键是 userId + deviceId：同一账号下可以同时有多台被控端在线，互不顶替。
 * 控制端不指定 deviceId 时落到第一台在线设备；指定了但设备还没上线就先挂起，
 * 等那台设备上线再自动配过去 —— 这样"手机先开着等电脑登录"也能连上。
 */
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import {
  WS_CLOSE,
  WsUserConnectionLimiter,
  wsAuth,
  wsUpgradeRequiresCredential,
} from './ws-helpers.js'

/** 一台在线被控端的对外画像，给控制端列表用。 */
export interface OnlineDevice {
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: number
}

interface DeviceRoom {
  socket: WebSocket
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: Set<WebSocket>
  /**
   * 多连接（lane）支持（2026-12-06）：被控端可以把视频帧轮转从多条 WS 连接发来，
   * 服务端按 frameId 重排后再按原协议（9 字节头 + 整帧负载）转给控制端 ——
   * 这样控制端零改动，而总吞吐能绕开单条 TCP 的带宽时延积。
   * lanesCount <= 1 时全部走原直通路径，行为与改造前逐字节一致。
   */
  lanes: Map<number, WebSocket>
  lanesCount: number
  /** frameId -> 整帧（含 9 字节头）与到达时刻；frameId 单调递增，按序 flush */
  reorder: Map<number, { frame: Buffer; at: number }>
  nextFrameId: number
  reorderTimer: ReturnType<typeof setInterval> | null
}

interface ViewerBinding {
  userId: string
  /** null = 不挑设备，谁先在线连谁 */
  wantedDeviceId: string | null
  room: DeviceRoom | null
}

/** userId -> deviceId -> 在线设备 */
const devicesByUser = new Map<string, Map<string, DeviceRoom>>()
/** 还没配上设备的控制端 */
const pendingViewers = new Map<WebSocket, ViewerBinding>()

function userDeviceMap(userId: string): Map<string, DeviceRoom> {
  let map = devicesByUser.get(userId)
  if (!map) {
    map = new Map()
    devicesByUser.set(userId, map)
  }
  return map
}

/**
 * 跨实例在线设备影子表（2026-12-07 立）。
 * 病灶：blue/green 两个 API 实例各持一份 devicesByUser 内存表，被控端 ws 落在 A 实例、
 * 控制端列表查询落到 B 实例时恒为空 —— 用户"看不到设备"。实测生产 8 连查全 0。
 * 出路：注册/下线时同步 Redis hash（字段 = deviceId），TTL 由各实例周期续期；
 * 列表接口合并「本地内存 + Redis」两路，Redis 不可用时静默降级为仅本地，不影响连接。
 */
const ONLINE_DEVICES_KEY = (userId: string): string => `remote:online:${userId}`
const ONLINE_DEVICES_TTL_SECONDS = 90

function publishRoom(server: FastifyInstance, userId: string, room: DeviceRoom): void {
  const payload = JSON.stringify({
    deviceId: room.deviceId,
    name: room.name,
    platform: room.platform,
    width: room.width,
    height: room.height,
    connectedAt: room.connectedAt,
  })
  const key = ONLINE_DEVICES_KEY(userId)
  server.redis
    .hset(key, room.deviceId, payload)
    .then(() => server.redis.expire(key, ONLINE_DEVICES_TTL_SECONDS))
    .catch(() => {
      // Redis 不可用：列表退化为单实例可见，连接与转发不受影响
    })
}

function unpublishRoom(server: FastifyInstance, userId: string, deviceId: string): void {
  server.redis.hdel(ONLINE_DEVICES_KEY(userId), deviceId).catch(() => {
    // 同 publishRoom：仅影响列表可见性
  })
}

function parseOnlineDevice(raw: string): OnlineDevice | null {
  try {
    const v = JSON.parse(raw) as Partial<OnlineDevice>
    if (!v || typeof v.deviceId !== 'string' || !v.deviceId) return null
    return {
      deviceId: v.deviceId,
      name: typeof v.name === 'string' && v.name ? v.name : '桌面端',
      platform: typeof v.platform === 'string' && v.platform ? v.platform : 'windows',
      width: typeof v.width === 'number' && Number.isFinite(v.width) && v.width > 0 ? v.width : null,
      height: typeof v.height === 'number' && Number.isFinite(v.height) && v.height > 0 ? v.height : null,
      connectedAt: typeof v.connectedAt === 'number' && Number.isFinite(v.connectedAt) ? v.connectedAt : Date.now(),
      viewers: 0,
    }
  } catch {
    return null
  }
}

function text(value: unknown, fallback: string): string {
  const s = typeof value === 'string' ? value.trim() : ''
  return s ? s.slice(0, 64) : fallback
}

function num(value: unknown): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null
}

function sendJson(socket: WebSocket, payload: unknown): void {
  if (socket.readyState === 1) {
    try {
      socket.send(JSON.stringify(payload))
    } catch {
      // 对端正在断开，close 事件会负责清理
    }
  }
}

/** 控制端列表接口用；本地内存 + 跨实例 Redis 影子合并，只读快照、不改连接状态。 */
export async function listOnlineDevices(
  userId: string,
  redis?: FastifyInstance['redis'] | null,
): Promise<OnlineDevice[]> {
  const merged = new Map<string, OnlineDevice>()
  const map = devicesByUser.get(userId)
  if (map) {
    for (const d of map.values()) {
      merged.set(d.deviceId, {
        deviceId: d.deviceId,
        name: d.name,
        platform: d.platform,
        width: d.width,
        height: d.height,
        connectedAt: d.connectedAt,
        viewers: d.viewers.size,
      })
    }
  }
  if (redis) {
    try {
      const remote = await redis.hgetall(ONLINE_DEVICES_KEY(userId))
      for (const [deviceId, raw] of Object.entries(remote ?? {})) {
        if (merged.has(deviceId)) continue // 本实例在线优先，viewers 更准
        const parsed = parseOnlineDevice(raw)
        if (parsed) merged.set(deviceId, parsed)
      }
    } catch {
      // Redis 不可用时只看本实例内存
    }
  }
  return [...merged.values()]
}

/** 把控制端挂到某台设备；返回是否挂上。 */
function attachViewer(binding: ViewerBinding, socket: WebSocket, room: DeviceRoom): void {
  room.viewers.add(socket)
  binding.room = room
  pendingViewers.delete(socket)
  sendJson(socket, { type: 'paired', hostOnline: true, deviceId: room.deviceId })
  sendJson(socket, { type: 'host_online', deviceId: room.deviceId })
  sendJson(room.socket, { type: 'viewer_joined' })
}

/** 设备上线时，把一直挂着的控制端一次性配过去。 */
function drainPendingViewers(userId: string, room: DeviceRoom): void {
  for (const [socket, binding] of pendingViewers) {
    if (binding.userId !== userId) continue
    if (binding.wantedDeviceId && binding.wantedDeviceId !== room.deviceId) continue
    if (socket.readyState !== 1) {
      pendingViewers.delete(socket)
      continue
    }
    attachViewer(binding, socket, room)
  }
}

/** 只有被控端自己断开时才允许从表里摘掉；控制端走光不代表设备下线。 */
function forgetDevice(userId: string, room: DeviceRoom): void {
  const map = devicesByUser.get(userId)
  if (!map) return
  if (map.get(room.deviceId) === room) map.delete(room.deviceId)
  if (map.size === 0) devicesByUser.delete(userId)
}

/** 把整帧发给所有控制端（原协议：9 字节头 + 负载），控制端无需感知分片。 */
function broadcastFrame(room: DeviceRoom, frame: Buffer): void {
  for (const viewer of room.viewers) {
    if (viewer.readyState !== 1) continue
    try {
      viewer.send(frame, { binary: true })
    } catch {
      // 对端正在断开，close 事件会负责清理
    }
  }
}

/** 按 frameId 单调顺序把已到达的整帧排出去。 */
function flushReorder(room: DeviceRoom): void {
  for (;;) {
    const entry = room.reorder.get(room.nextFrameId)
    if (!entry) return
    room.reorder.delete(room.nextFrameId)
    broadcastFrame(room, entry.frame)
    room.nextFrameId = room.nextFrameId >= 0xffffffff ? 1 : room.nextFrameId + 1
  }
}

/** 在途帧超时（丢包/断连）时跳过它，避免整条流被一帧卡死。 */
function sweepReorder(room: DeviceRoom): void {
  if (room.reorder.size === 0) return
  let minId = Number.POSITIVE_INFINITY
  let minAt = Date.now()
  for (const [id, entry] of room.reorder) {
    if (id < minId) {
      minId = id
      minAt = entry.at
    }
  }
  if (minId <= room.nextFrameId || Date.now() - minAt <= 2500) return
  for (const id of [...room.reorder.keys()]) {
    if (id < minId) room.reorder.delete(id)
  }
  room.nextFrameId = minId
  flushReorder(room)
}

/** 收到一条 lane 上的整帧：普通帧直通；带分片标记的按 frameId 重排保序。 */
function handleHostBinary(room: DeviceRoom, data: Buffer): void {
  // 分片帧标记：9 字节原头的最高位（原协议只用 bit0 表关键帧，bit7 空闲）。
  // 这样 fMP4 直通帧与被控端多连接帧可以安全共存在同一房间，不靠连接数猜。
  const tag = data.length > 0 ? data[0] : undefined
  if (tag === undefined || (tag & 0x80) === 0) {
    broadcastFrame(room, data)
    return
  }
  // 多连接帧头 = 原 9 字节头（清除标记位）+ frameId(uint32 LE) + 负载
  if (data.length < 13) return
  const frameId = data.readUInt32LE(9)
  if (frameId === 0) return
  const header = Buffer.from(data.subarray(0, 9))
  header[0] = (header[0] ?? 0) & 0x7f
  room.reorder.set(frameId, {
    frame: Buffer.concat([header, data.subarray(13)]),
    at: Date.now(),
  })
  flushReorder(room)
}

export const wsRemote: FastifyPluginAsync = async (server) => {
  // 同一账号允许若干条连接。12 = 一台被控端最多 4 条 lane（多连接分片）
  // + 手机/电脑/平板等多个控制端各一条；纯单连接模式仍只用 2 条。
  const limiter = new WsUserConnectionLimiter(12)

  // 在线设备 Redis 影子 TTL 续期：各实例只续期自己内存里真实在线的用户，
  // 实例进程死掉后影子最多 ONLINE_DEVICES_TTL_SECONDS 秒自行消失。
  const heartbeat = setInterval(() => {
    for (const [userId, map] of devicesByUser) {
      if (map.size === 0) continue
      server.redis.expire(ONLINE_DEVICES_KEY(userId), ONLINE_DEVICES_TTL_SECONDS).catch(() => {
        // TTL 续期失败不影响转发
      })
    }
  }, 30_000)
  ;(heartbeat as { unref?: () => void }).unref?.()

  server.get(
    '/ws/remote',
    { websocket: true, preValidation: wsUpgradeRequiresCredential(['token']) },
    async (socket, request) => {
      const query = request.query as Record<string, string | undefined>
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      if (!limiter.acquire(userId)) {
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '连接数超限')
        return
      }

      const role = query.role === 'host' ? 'host' : 'viewer'

      if (role === 'host') {
        const deviceId = text(query.deviceId, 'default')
        // lane = 第几条物理连接（0 为主连接），lanes = 本次分了几条
        const lane = Math.max(0, Math.min(7, Math.trunc(Number(query.lane) || 0)))
        const lanesCount = Math.max(1, Math.min(8, Math.trunc(Number(query.lanes) || 1)))

        if (lane > 0) {
          // 分流连接：只登记到已有房间，不新建房间、不重复发配对通知
          const room = userDeviceMap(userId).get(deviceId)
          if (!room) {
            socket.close(4001, '主连接尚未就绪')
            return
          }
          room.lanes.set(lane, socket)
          socket.on('message', (data: Buffer, isBinary: boolean) => {
            if (isBinary) handleHostBinary(room, data)
          })
          socket.on('close', () => {
            room.lanes.delete(lane)
            limiter.release(userId)
          })
          socket.on('error', () => {
            // close 紧随其后，清理只在 close 里做一次
          })
          sendJson(socket, { type: 'lane_ready', lane, deviceId })
          return
        }

        const name = text(query.name, '桌面端')
        const platform = text(query.platform, 'windows')
        const map = userDeviceMap(userId)
        const prev = map.get(deviceId)
        if (prev && prev.socket !== socket) {
          try {
            prev.socket.close(4000, '同一设备的新连接接管')
          } catch {
            // 旧连接已死
          }
          if (prev.reorderTimer) {
            clearInterval(prev.reorderTimer)
            prev.reorderTimer = null
          }
        }
        const room: DeviceRoom = {
          socket,
          deviceId,
          name,
          platform,
          width: num(query.width),
          height: num(query.height),
          connectedAt: Date.now(),
          viewers: prev ? new Set(prev.viewers) : new Set(),
          lanes: new Map([[0, socket]]),
          lanesCount,
          reorder: new Map(),
          nextFrameId: 1,
          reorderTimer: null,
        }
        if (lanesCount > 1) {
          const timer = setInterval(() => sweepReorder(room), 1000)
          ;(timer as { unref?: () => void }).unref?.()
          room.reorderTimer = timer
        }
        map.set(deviceId, room)
        publishRoom(server, userId, room)
        sendJson(socket, { type: 'host_ready', viewers: room.viewers.size, deviceId, lanes: lanesCount })
        // 已经在等的控制端立刻配过来（否则它们以为对面一直不在，永远不发 start）
        drainPendingViewers(userId, room)
        for (const viewer of room.viewers) {
          if (viewer.readyState === 1) sendJson(viewer, { type: 'host_online', deviceId })
        }
        if (room.viewers.size > 0) sendJson(socket, { type: 'viewer_joined' })

        socket.on('message', (data: Buffer, isBinary: boolean) => {
          if (isBinary) {
            handleHostBinary(room, data)
            return
          }
          for (const viewer of room.viewers) {
            if (viewer.readyState === 1) viewer.send(data, { binary: false })
          }
        })

        socket.on('close', () => {
          limiter.release(userId)
          for (const [n, ws] of room.lanes) {
            try {
              if (n !== 0 && ws.readyState === 1) ws.close(4000, '主连接已断开')
            } catch {
              // 已死
            }
          }
          room.lanes.clear()
          if (room.reorderTimer) {
            clearInterval(room.reorderTimer)
            room.reorderTimer = null
          }
          room.reorder.clear()
          forgetDevice(userId, room)
          unpublishRoom(server, userId, deviceId)
          for (const viewer of room.viewers) {
            sendJson(viewer, { type: 'host_offline', deviceId })
          }
          for (const [pendingSocket, binding] of pendingViewers) {
            if (binding.userId === userId && binding.wantedDeviceId === deviceId) {
              sendJson(pendingSocket, { type: 'host_offline', deviceId })
            }
          }
        })

        socket.on('error', () => {
          // close 紧随其后，清理只在 close 里做一次
        })
        return
      }

      // 控制端
      const binding: ViewerBinding = {
        userId,
        wantedDeviceId: query.deviceId ? text(query.deviceId, '') || null : null,
        room: null,
      }
      const map = userDeviceMap(userId)
      const target = binding.wantedDeviceId ? map.get(binding.wantedDeviceId) : [...map.values()][0]
      if (target) {
        attachViewer(binding, socket, target)
      } else {
        pendingViewers.set(socket, binding)
        sendJson(socket, {
          type: 'paired',
          hostOnline: false,
          deviceId: binding.wantedDeviceId,
        })
      }

      socket.on('message', (data: Buffer, isBinary: boolean) => {
        const room = binding.room
        if (room && room.socket.readyState === 1) {
          room.socket.send(data, { binary: isBinary })
        }
      })

      socket.on('close', () => {
        limiter.release(userId)
        pendingViewers.delete(socket)
        const room = binding.room
        if (room) {
          room.viewers.delete(socket)
          if (room.socket.readyState === 1) sendJson(room.socket, { type: 'viewer_left' })
        }
      })

      socket.on('error', () => {
        // close 紧随其后，清理只在 close 里做一次
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
