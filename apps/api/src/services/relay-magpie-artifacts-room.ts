/**
 * Magpie Artifacts 页面房间（2026-12-23 第 307 批，对标 internal/gateway/artifacts_room.go）。
 *
 * 同源页面标签页之间的实时房间：大厅 `""` 与命名房间；只做内存广播，不落盘。
 * 协议：客户端发 {t: join|leave|emit|presence, room, ref, topic, data, patch}；
 * 服务端发 hi / joined / peer / gone / msg / error。同一页的标签页都视为主人（isMe=true），
 * 用 sameTab 区分当前连接；每页最多 16 个房间、每房间 200 个连接；数据与在线状态 ≤4096 字节且 ≤8 层；
 * 单条消息 ≤64KiB；emit 限速约每秒 40 条、突发 80 条；连接断开自动退出所有房间并广播 gone。
 */
import { openRuntime } from './relay-magpie-artifacts-runtime-api.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'

export const ROOM_MAX_ROOMS = 16
export const ROOM_MAX_PEERS = 200
export const ROOM_MAX_DATA_BYTES = 4096
export const ROOM_MAX_DEPTH = 8
export const ROOM_MAX_MESSAGE_BYTES = 64 * 1024
export const ROOM_RATE_PER_SEC = 40
export const ROOM_RATE_BURST = 80
export const ROOM_NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/
export const ROOM_TOPIC_RE = /^[a-z][a-z0-9_.-]{0,47}$/

export interface ArtifactRoomPeer {
  peer: string
  by: string | null
  kind: 'viewer'
  presence: Record<string, unknown>
  sameTab: boolean
  isMe: boolean
  guest: boolean
}

export interface ArtifactRoomSender {
  send: (payload: Record<string, unknown>) => void
}

export interface ArtifactRoomConnection {
  id: string
  by: string | null
  rooms: Set<string>
  tokens: number
  lastRefill: number
  rateTold: boolean
  send: ArtifactRoomSender['send']
  presenceTimers: Map<string, ReturnType<typeof setTimeout>>
}

interface RoomEntry {
  peers: Map<string, ArtifactRoomConnection>
}

function jsonBytes(v: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(v), 'utf8')
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

function depthOf(v: unknown, depth = 0): number {
  if (v === null || typeof v !== 'object') return depth
  let max = depth + 1
  for (const child of Array.isArray(v) ? v : Object.values(v as Record<string, unknown>)) {
    if (child !== null && typeof child === 'object') {
      const d = depthOf(child, depth + 1)
      if (d > max) max = d
    }
  }
  return max
}

function jsonish(v: unknown, depth: number): boolean {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true
  if (typeof v === 'number') return Number.isFinite(v)
  if (depth > ROOM_MAX_DEPTH || typeof v !== 'object') return false
  if (Array.isArray(v)) return v.every((x) => jsonish(x, depth + 1))
  return Object.values(v as Record<string, unknown>).every((x) => jsonish(x, depth + 1))
}

function presenceClone(v: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(v)) as Record<string, unknown>
}

export class ArtifactRoomHub {
  private rooms = new Map<string, RoomEntry>()

  connect(
    send: ArtifactRoomSender['send'],
    by: string | null,
    id?: string,
  ): ArtifactRoomConnection {
    const conn: ArtifactRoomConnection = {
      id: id ?? `p-${Math.random().toString(36).slice(2, 12)}`,
      by,
      rooms: new Set(),
      tokens: ROOM_RATE_BURST,
      lastRefill: Date.now(),
      rateTold: false,
      send,
      presenceTimers: new Map(),
    }
    send({ t: 'hi', sid: conn.id })
    return conn
  }

  peerOf(
    conn: ArtifactRoomConnection,
    self: ArtifactRoomConnection,
    roomName = '',
  ): ArtifactRoomPeer {
    return {
      peer: conn.id,
      by: conn.by,
      kind: 'viewer',
      presence: presenceClone(this.presenceMap(conn).get(roomName) ?? {}),
      sameTab: conn.id === self.id,
      isMe: true,
      guest: false,
    }
  }

  // 每个连接一份可合并的在线状态；房间成员关系仍由 RoomEntry.peers 维护。
  private store = new Map<string, Map<string, Record<string, unknown>>>()

  private presenceMap(conn: ArtifactRoomConnection): Map<string, Record<string, unknown>> {
    let m = this.store.get(conn.id)
    if (!m) {
      m = new Map()
      this.store.set(conn.id, m)
    }
    return m
  }

  private sendError(
    conn: ArtifactRoomConnection,
    code: string,
    message: string,
    ref?: unknown,
  ): void {
    conn.send({
      t: 'error',
      ...(ref !== undefined ? { ref } : {}),
      code,
      message,
    })
  }

  private broadcast(roomName: string, payload: Record<string, unknown>, except?: string): void {
    const room = this.rooms.get(roomName)
    if (!room) return
    for (const peer of room.peers.values()) {
      if (except && peer.id === except) continue
      try {
        peer.send(payload)
      } catch {
        // 单个连接发送异常不影响其他人
      }
    }
  }

  private peerList(roomName: string, self: ArtifactRoomConnection): ArtifactRoomPeer[] {
    const room = this.rooms.get(roomName)
    if (!room) return []
    const out: ArtifactRoomPeer[] = []
    for (const conn of room.peers.values()) {
      const presence = presenceClone(this.presenceMap(conn).get(roomName) ?? {})
      out.push({
        peer: conn.id,
        by: conn.by,
        kind: 'viewer',
        presence,
        sameTab: conn.id === self.id,
        isMe: true,
        guest: false,
      })
    }
    return out
  }

  handleRaw(conn: ArtifactRoomConnection, raw: string | Buffer): void {
    const text = typeof raw === 'string' ? raw : raw.toString('utf8')
    if (Buffer.byteLength(text, 'utf8') > ROOM_MAX_MESSAGE_BYTES) {
      this.sendError(conn, 'invalid_argument', 'a room message is 64 KiB at most')
      return
    }
    let msg: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw new Error('not object')
      msg = parsed as Record<string, unknown>
    } catch {
      this.sendError(conn, 'invalid_argument', 'a room message must be a JSON object')
      return
    }
    const t = String(msg.t ?? '')
    const ref = msg.ref
    if (t === 'join') {
      const roomName = msg.room === undefined ? '' : msg.room
      if (typeof roomName !== 'string' || (roomName !== '' && !ROOM_NAME_RE.test(roomName))) {
        this.sendError(
          conn,
          'invalid_argument',
          "a room's name is ^[a-z0-9][a-z0-9_.-]{0,47}$",
          ref,
        )
        return
      }
      let room = this.rooms.get(roomName)
      if (!room) {
        room = { peers: new Map() }
        this.rooms.set(roomName, room)
      }
      if (!room.peers.has(conn.id)) {
        if (conn.rooms.size >= ROOM_MAX_ROOMS) {
          this.sendError(
            conn,
            'limit_reached',
            `a page is in ${ROOM_MAX_ROOMS} rooms at most: leave one first`,
            ref,
          )
          return
        }
        if (room.peers.size >= ROOM_MAX_PEERS) {
          this.sendError(conn, 'limit_reached', 'this room already has 200 pages', ref)
          return
        }
        room.peers.set(conn.id, conn)
        conn.rooms.add(roomName)
        this.presenceMap(conn).set(roomName, {})
        const selfPeer: ArtifactRoomPeer = {
          peer: conn.id,
          by: conn.by,
          kind: 'viewer',
          presence: {},
          sameTab: false,
          isMe: true,
          guest: false,
        }
        this.broadcast(roomName, { t: 'peer', room: roomName, peer: selfPeer }, conn.id)
      }
      conn.send({
        t: 'joined',
        ...(ref !== undefined ? { ref } : {}),
        room: roomName,
        peers: this.peerList(roomName, conn),
      })
      return
    }
    if (t === 'leave') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      this.leaveRoom(conn, roomName)
      return
    }
    if (t === 'emit') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      if (!conn.rooms.has(roomName)) {
        this.sendError(conn, 'invalid_argument', `join room ${JSON.stringify(roomName)} first`, ref)
        return
      }
      const topic = msg.topic
      if (typeof topic !== 'string' || !ROOM_TOPIC_RE.test(topic)) {
        this.sendError(conn, 'invalid_argument', 'a topic is ^[a-z][a-z0-9_.-]{0,47}$', ref)
        return
      }
      const data = msg.data
      if (data !== undefined && (!jsonish(data, 1) || depthOf(data) > ROOM_MAX_DEPTH)) {
        this.sendError(
          conn,
          'invalid_argument',
          `data is JSON, ${ROOM_MAX_DEPTH} deep at most`,
          ref,
        )
        return
      }
      if (data !== undefined && jsonBytes(data) > ROOM_MAX_DATA_BYTES) {
        this.sendError(
          conn,
          'invalid_argument',
          `data is ${ROOM_MAX_DATA_BYTES} bytes of JSON at most`,
          ref,
        )
        return
      }
      const now = Date.now()
      conn.tokens = Math.min(
        ROOM_RATE_BURST,
        conn.tokens + ((now - conn.lastRefill) * ROOM_RATE_PER_SEC) / 1000,
      )
      conn.lastRefill = now
      if (conn.tokens < 1) {
        if (!conn.rateTold) {
          conn.rateTold = true
          this.sendError(conn, 'rate_limited', 'emits past about 40 a second are dropped')
        }
        return
      }
      conn.rateTold = false
      conn.tokens -= 1
      const from = this.peerOf(conn, conn, roomName)
      const room = this.rooms.get(roomName)
      for (const peer of room?.peers.values() ?? []) {
        try {
          peer.send({
            t: 'msg',
            room: roomName,
            topic,
            ...(data !== undefined ? { data } : {}),
            from: { ...from, presence: presenceClone(from.presence), sameTab: peer.id === conn.id },
          })
        } catch {
          // 单个连接发送异常不影响其他人
        }
      }
      return
    }
    if (t === 'presence') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      if (!conn.rooms.has(roomName)) {
        this.sendError(conn, 'invalid_argument', `join room ${JSON.stringify(roomName)} first`, ref)
        return
      }
      const patch = msg.patch
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        this.sendError(conn, 'invalid_argument', 'a presence patch is a plain object', ref)
        return
      }
      const map = this.presenceMap(conn)
      const merged = presenceClone(map.get(roomName) ?? {})
      for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
        if (v === null) {
          delete merged[k]
          continue
        }
        if (!jsonish(v, 1)) {
          this.sendError(
            conn,
            'invalid_argument',
            `presence.${k} isn't JSON: plain objects, arrays, strings, finite numbers, booleans and null`,
            ref,
          )
          return
        }
        merged[k] = v
      }
      if (depthOf(merged) > ROOM_MAX_DEPTH) {
        this.sendError(
          conn,
          'invalid_argument',
          `presence nests ${ROOM_MAX_DEPTH} deep at most`,
          ref,
        )
        return
      }
      if (jsonBytes(merged) > ROOM_MAX_DATA_BYTES) {
        this.sendError(
          conn,
          'invalid_argument',
          `presence is ${ROOM_MAX_DATA_BYTES} bytes of JSON at most, merged`,
          ref,
        )
        return
      }
      map.set(roomName, merged)
      if (!conn.presenceTimers.has(roomName)) {
        const timer = setTimeout(() => {
          conn.presenceTimers.delete(roomName)
          if (conn.rooms.has(roomName)) this.broadcastPresence(conn, roomName)
        }, 33)
        timer.unref?.()
        conn.presenceTimers.set(roomName, timer)
      }
      return
    }
    this.sendError(conn, 'invalid_argument', `unknown room message type ${JSON.stringify(t)}`, ref)
  }

  /** 在线状态最多约每 33ms 广播一次，取窗口内最后一次合并结果。 */
  private broadcastPresence(conn: ArtifactRoomConnection, roomName: string): void {
    const merged = presenceClone(this.presenceMap(conn).get(roomName) ?? {})
    const room = this.rooms.get(roomName)
    for (const peer of room?.peers.values() ?? []) {
      try {
        peer.send({
          t: 'peer',
          room: roomName,
          peer: {
            ...this.peerOf(conn, peer, roomName),
            presence: presenceClone(merged),
          },
        })
      } catch {
        // 单个连接发送异常不影响其他人
      }
    }
  }

  private leaveRoom(conn: ArtifactRoomConnection, roomName: string): void {
    if (!conn.rooms.has(roomName)) return
    conn.rooms.delete(roomName)
    const pending = conn.presenceTimers.get(roomName)
    if (pending) {
      clearTimeout(pending)
      conn.presenceTimers.delete(roomName)
    }
    this.presenceMap(conn).delete(roomName)
    const room = this.rooms.get(roomName)
    if (room) {
      room.peers.delete(conn.id)
      if (room.peers.size === 0) this.rooms.delete(roomName)
      else this.broadcast(roomName, { t: 'gone', room: roomName, peer: conn.id })
    }
    if (conn.rooms.size === 0) this.store.delete(conn.id)
  }

  disconnect(conn: ArtifactRoomConnection): void {
    for (const timer of conn.presenceTimers.values()) clearTimeout(timer)
    conn.presenceTimers.clear()
    for (const roomName of [...conn.rooms]) this.leaveRoom(conn, roomName)
    this.store.delete(conn.id)
  }

  roomPeers(roomName: string): ArtifactRoomPeer[] {
    const room = this.rooms.get(roomName)
    if (!room) return []
    const self = room.peers.values().next().value as ArtifactRoomConnection | undefined
    return self ? this.peerList(roomName, self) : []
  }
}

let sharedHub: ArtifactRoomHub | null = null

/** 进程内单例：所有 /a/<id>/_api/live 连接共享同一批房间。 */
export function artifactRoomHub(): ArtifactRoomHub {
  if (!sharedHub) sharedHub = new ArtifactRoomHub()
  return sharedHub
}

export interface ArtifactRoomSocket {
  send: (data: string) => void
  close: (code?: number, reason?: string) => void
  on: (event: string, listener: (...args: unknown[]) => void) => void
}

/**
 * WebSocket 入口：先按页面 _api 相同口径校验回环 Host、页面令牌与版本声明的 room 能力，
 * 再接入房间 hub；鉴权失败发 error 帧并关闭。
 */
export async function attachArtifactRoomSocket(
  socket: ArtifactRoomSocket,
  request: {
    headers: Record<string, unknown>
    hostname: string
    params: unknown
    query: unknown
  },
): Promise<void> {
  const params = (request.params ?? {}) as { ref?: string }
  const query = (request.query ?? {}) as { t?: string }
  let opened
  try {
    opened = await openRuntime(request as never, String(params.ref ?? ''), String(query.t ?? ''), [
      'room',
    ])
  } catch (e) {
    const code =
      e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : 'error'
    const message = e instanceof Error ? e.message : 'artifact room refused'
    try {
      socket.send(JSON.stringify({ t: 'error', code, message }))
      socket.close(code === 'not_granted' ? 4403 : 4404, message.slice(0, 120))
    } catch {
      // 连接已断开
    }
    return
  }
  const hub = artifactRoomHub()
  const conn = hub.connect(
    (payload) => socket.send(JSON.stringify(payload)),
    opened.capabilities.user ? 'owner' : null,
  )
  let closed = false
  let unsubscribe = () => {}
  const cleanup = () => {
    if (closed) return
    closed = true
    unsubscribe()
    hub.disconnect(conn)
  }
  unsubscribe = subscribeArtifactEvents(opened.id, (event) => {
    if (!event.deleted) return
    hub.disconnect(conn)
    try {
      socket.close(4001, 'artifact deleted')
    } catch {
      // 连接已断开
    }
  })
  socket.on('message', (raw) => {
    if (closed) return
    if (typeof raw === 'string') hub.handleRaw(conn, raw)
    else if (raw instanceof Buffer) hub.handleRaw(conn, raw)
    else if (raw && typeof raw === 'object' && 'toString' in raw) {
      hub.handleRaw(conn, String(raw))
    }
  })
  socket.on('close', cleanup)
  socket.on('error', cleanup)
}
