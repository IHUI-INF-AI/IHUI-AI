/**
 * Magpie Artifacts 页面房间（2026-12-23 第 307 批，对标 internal/gateway/artifacts_room.go）。
 *
 * 同源页面标签页之间的实时房间：大厅 `""` 与命名房间；内存广播 + 可选跨进程文件事件总线
 * （同机多进程共用 `<制品目录>/room-bus.jsonl`，多机共享同一制品目录/挂载盘时同样生效）。
 * 协议：客户端发 {t: join|leave|emit|presence, room, ref, topic, data, patch}；
 * 服务端发 hi / joined / peer / gone / msg / error。同一页的标签页都视为主人（isMe=true），
 * 用 sameTab 区分当前连接；每页最多 16 个房间、每房间 200 个连接；数据与在线状态 ≤4096 字节且 ≤8 层；
 * 单条消息 ≤64KiB；emit 限速约每秒 40 条、突发 80 条；连接断开自动退出所有房间并广播 gone。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { openRuntime } from './relay-magpie-artifacts-runtime-api.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import { artifactsDir } from './relay-magpie-artifacts.js'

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
  artifact: string
  rooms: Set<string>
  tokens: number
  lastRefill: number
  rateTold: boolean
  guest: boolean
  send: ArtifactRoomSender['send']
  presenceTimers: Map<string, ReturnType<typeof setTimeout>>
}

interface RoomEntry {
  artifact: string
  name: string
  peers: Map<string, ArtifactRoomConnection>
}

interface RoomBusEvent {
  o: string
  k: 'peer' | 'msg' | 'presence' | 'gone' | 'ack'
  a: string
  r: string
  peer?: ArtifactRoomPeer
  peerId?: string
  topic?: string
  data?: unknown
  from?: Record<string, unknown>
  /** 跨进程 msg 的送达确认关联号与远端成功送达的连接数。 */
  id?: string
  n?: number
}

export interface ArtifactRoomHubOptions {
  /** 跨进程事件总线文件；null/缺省表示只用进程内广播（单元测试直接 new 不落盘）。 */
  busFile?: string | null
  pollMs?: number
  origin?: string
  /** 等待其它进程送达确认的上限；超时按已确认的远端送达数计。 */
  ackTimeoutMs?: number
}

const BUS_MAX_BYTES = 2 * 1024 * 1024

function roomKey(artifact: string, name: string): string {
  return artifact + '\u0000' + name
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
  private remote = new Map<string, Map<string, ArtifactRoomPeer>>()
  private remoteOrigins = new Map<string, Map<string, number>>()
  private pendingAcks = new Map<
    string,
    {
      remaining: Set<string>
      count: number
      resolve: (n: number) => void
      timer: ReturnType<typeof setTimeout>
    }
  >()
  private busFile: string | null
  private ackTimeoutMs: number
  private busOrigin: string
  private busOffset = 0
  private busTimer: ReturnType<typeof setInterval> | null = null
  private busDirReady = false

  constructor(opts: ArtifactRoomHubOptions = {}) {
    this.busFile = opts.busFile ?? null
    this.ackTimeoutMs = Math.max(10, opts.ackTimeoutMs ?? 500)
    this.busOrigin = opts.origin ?? `p-${process.pid}-${Math.random().toString(36).slice(2, 10)}`
    if (this.busFile) {
      try {
        this.busOffset = existsSync(this.busFile) ? statSync(this.busFile).size : 0
      } catch {
        this.busOffset = 0
      }
      const pollMs = Math.max(5, Math.floor(opts.pollMs ?? 100))
      this.busTimer = setInterval(() => this.pollBus(), pollMs)
      this.busTimer.unref?.()
    }
  }

  close(): void {
    if (this.busTimer) clearInterval(this.busTimer)
    this.busTimer = null
    for (const pending of this.pendingAcks.values()) {
      clearTimeout(pending.timer)
      pending.resolve(pending.count)
    }
    this.pendingAcks.clear()
  }

  private emitBus(ev: Omit<RoomBusEvent, 'o'>): void {
    if (!this.busFile) return
    try {
      if (!this.busDirReady) {
        mkdirSync(dirname(this.busFile), { recursive: true })
        this.busDirReady = true
      }
      const line = JSON.stringify({ o: this.busOrigin, ...ev }) + '\n'
      if (Buffer.byteLength(line, 'utf8') > ROOM_MAX_MESSAGE_BYTES + 4096) return
      appendFileSync(this.busFile, line)
    } catch {
      // 总线写失败不回滚本进程广播
    }
  }

  private pollBus(): void {
    if (!this.busFile) return
    let buf: Buffer
    try {
      const size = statSync(this.busFile).size
      if (size <= this.busOffset) {
        if (size < this.busOffset) this.busOffset = size
        return
      }
      if (size > BUS_MAX_BYTES) {
        this.busOffset = Math.max(this.busOffset, size - 256 * 1024)
      }
      buf = readFileSync(this.busFile)
    } catch {
      return
    }
    const start = Math.min(this.busOffset, buf.length)
    const end = buf.lastIndexOf(0x0a) + 1
    if (end <= start) return
    this.busOffset = end
    const lines = buf.subarray(start, end).toString('utf8').split('\n')
    for (const line of lines) {
      if (!line) continue
      let ev: RoomBusEvent
      try {
        const parsed = JSON.parse(line) as RoomBusEvent
        if (!parsed || typeof parsed !== 'object' || parsed.o === this.busOrigin) continue
        if (typeof parsed.o !== 'string' || typeof parsed.a !== 'string') continue
        if (typeof parsed.r !== 'string') continue
        ev = parsed
      } catch {
        continue
      }
      this.applyBus(ev)
    }
  }

  private remoteMap(key: string): Map<string, ArtifactRoomPeer> {
    let m = this.remote.get(key)
    if (!m) {
      m = new Map()
      this.remote.set(key, m)
    }
    return m
  }

  private addRemoteOrigin(key: string, origin: string): void {
    let counts = this.remoteOrigins.get(key)
    if (!counts) {
      counts = new Map()
      this.remoteOrigins.set(key, counts)
    }
    counts.set(origin, (counts.get(origin) ?? 0) + 1)
  }

  private removeRemoteOrigin(key: string, origin: string): void {
    const counts = this.remoteOrigins.get(key)
    if (!counts) return
    const next = (counts.get(origin) ?? 0) - 1
    if (next > 0) counts.set(origin, next)
    else counts.delete(origin)
    if (counts.size === 0) this.remoteOrigins.delete(key)
  }

  private remoteOriginsOf(key: string): string[] {
    return [...(this.remoteOrigins.get(key)?.keys() ?? [])]
  }

  private applyBus(ev: RoomBusEvent): void {
    const key = roomKey(ev.a, ev.r)
    const room = this.rooms.get(key)
    if (ev.k === 'peer' && ev.peer && typeof ev.peer.peer === 'string') {
      const existed = this.remoteMap(key).has(ev.peer.peer)
      this.remoteMap(key).set(ev.peer.peer, ev.peer)
      if (!existed) this.addRemoteOrigin(key, ev.o)
      if (room) this.broadcast(key, { t: 'peer', room: ev.r, peer: ev.peer })
      return
    }
    if (ev.k === 'presence' && typeof ev.peerId === 'string' && ev.peer) {
      const existed = this.remoteMap(key).has(ev.peerId)
      this.remoteMap(key).set(ev.peerId, ev.peer)
      if (!existed) this.addRemoteOrigin(key, ev.o)
      if (room) this.broadcast(key, { t: 'peer', room: ev.r, peer: ev.peer })
      return
    }
    if (ev.k === 'msg' && typeof ev.topic === 'string') {
      const from =
        ev.from && typeof ev.from === 'object' ? { ...ev.from, sameTab: false } : undefined
      let delivered = 0
      if (room) {
        const payload = {
          t: 'msg',
          room: ev.r,
          topic: ev.topic,
          ...(ev.data !== undefined ? { data: ev.data } : {}),
          ...(from ? { from } : {}),
        }
        for (const peer of room.peers.values()) {
          try {
            peer.send(payload)
            delivered++
          } catch {
            // 单个连接发送异常不影响计数与其它连接
          }
        }
      }
      if (typeof ev.id === 'string' && ev.id) {
        this.emitBus({ k: 'ack', a: ev.a, r: ev.r, id: ev.id, n: delivered })
      }
      return
    }
    if (ev.k === 'ack' && typeof ev.id === 'string' && typeof ev.n === 'number') {
      const pending = this.pendingAcks.get(ev.id)
      if (!pending || !pending.remaining.has(ev.o)) return
      pending.remaining.delete(ev.o)
      pending.count += Math.max(0, Math.floor(ev.n))
      if (pending.remaining.size === 0) {
        clearTimeout(pending.timer)
        this.pendingAcks.delete(ev.id)
        pending.resolve(pending.count)
      }
      return
    }
    if (ev.k === 'gone' && typeof ev.peerId === 'string') {
      if (this.remoteMap(key).delete(ev.peerId)) this.removeRemoteOrigin(key, ev.o)
      if (room) this.broadcast(key, { t: 'gone', room: ev.r, peer: ev.peerId })
    }
  }

  connect(
    send: ArtifactRoomSender['send'],
    by: string | null,
    id?: string,
    artifact = '',
    guest = false,
  ): ArtifactRoomConnection {
    const conn: ArtifactRoomConnection = {
      id: id ?? `p-${Math.random().toString(36).slice(2, 12)}`,
      by,
      artifact,
      rooms: new Set(),
      tokens: ROOM_RATE_BURST,
      lastRefill: Date.now(),
      rateTold: false,
      guest,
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
      guest: conn.guest,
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

  private broadcast(roomKeyName: string, payload: Record<string, unknown>, except?: string): void {
    const room = this.rooms.get(roomKeyName)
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

  private peerList(roomKeyName: string, self: ArtifactRoomConnection): ArtifactRoomPeer[] {
    const room = this.rooms.get(roomKeyName)
    if (!room) return []
    const out: ArtifactRoomPeer[] = []
    for (const conn of room.peers.values()) {
      const presence = presenceClone(this.presenceMap(conn).get(roomKeyName) ?? {})
      out.push({
        peer: conn.id,
        by: conn.by,
        kind: 'viewer',
        presence,
        sameTab: conn.id === self.id,
        isMe: conn.artifact === self.artifact,
        guest: conn.guest,
      })
    }
    for (const peer of this.remoteMap(roomKeyName).values()) {
      out.push({
        ...peer,
        kind: 'viewer',
        presence: presenceClone(peer.presence || {}),
        sameTab: false,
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
      const key = roomKey(conn.artifact, roomName)
      let room = this.rooms.get(key)
      if (!room) {
        room = { artifact: conn.artifact, name: roomName, peers: new Map() }
        this.rooms.set(key, room)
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
        if (room.peers.size + this.remoteMap(key).size >= ROOM_MAX_PEERS) {
          this.sendError(conn, 'limit_reached', 'this room already has 200 pages', ref)
          return
        }
        room.peers.set(conn.id, conn)
        conn.rooms.add(key)
        this.presenceMap(conn).set(key, {})
        const selfPeer: ArtifactRoomPeer = {
          peer: conn.id,
          by: conn.by,
          kind: 'viewer',
          presence: {},
          sameTab: false,
          isMe: true,
          guest: conn.guest,
        }
        this.broadcast(key, { t: 'peer', room: roomName, peer: selfPeer }, conn.id)
        this.emitBus({ k: 'peer', a: conn.artifact, r: roomName, peer: selfPeer })
      }
      conn.send({
        t: 'joined',
        ...(ref !== undefined ? { ref } : {}),
        room: roomName,
        peers: this.peerList(key, conn),
      })
      return
    }
    if (t === 'leave') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      this.leaveRoom(conn, roomKey(conn.artifact, roomName))
      return
    }
    if (t === 'emit') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      const key = roomKey(conn.artifact, roomName)
      if (!conn.rooms.has(key)) {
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
      const from = this.peerOf(conn, conn, key)
      const room = this.rooms.get(key)
      const baseMsg = {
        t: 'msg',
        room: roomName,
        topic,
        ...(data !== undefined ? { data } : {}),
      }
      for (const peer of room?.peers.values() ?? []) {
        try {
          peer.send({
            ...baseMsg,
            from: {
              ...from,
              presence: presenceClone(from.presence),
              sameTab: peer.id === conn.id,
            },
          })
        } catch {
          // 单个连接发送异常不影响其他人
        }
      }
      this.emitBus({
        k: 'msg',
        a: conn.artifact,
        r: roomName,
        topic,
        ...(data !== undefined ? { data } : {}),
        from: { ...from, presence: presenceClone(from.presence), sameTab: false },
      })
      return
    }
    if (t === 'presence') {
      const roomName = typeof msg.room === 'string' ? msg.room : ''
      const key = roomKey(conn.artifact, roomName)
      if (!conn.rooms.has(key)) {
        this.sendError(conn, 'invalid_argument', `join room ${JSON.stringify(roomName)} first`, ref)
        return
      }
      const patch = msg.patch
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        this.sendError(conn, 'invalid_argument', 'a presence patch is a plain object', ref)
        return
      }
      const map = this.presenceMap(conn)
      const merged = presenceClone(map.get(key) ?? {})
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
      map.set(key, merged)
      if (!conn.presenceTimers.has(key)) {
        const timer = setTimeout(() => {
          conn.presenceTimers.delete(key)
          if (conn.rooms.has(key)) this.broadcastPresence(conn, key, roomName)
        }, 33)
        timer.unref?.()
        conn.presenceTimers.set(key, timer)
      }
      return
    }
    this.sendError(conn, 'invalid_argument', `unknown room message type ${JSON.stringify(t)}`, ref)
  }

  /** 在线状态最多约每 33ms 广播一次，取窗口内最后一次合并结果；同时写入跨进程总线。 */
  private broadcastPresence(conn: ArtifactRoomConnection, key: string, roomName: string): void {
    const merged = presenceClone(this.presenceMap(conn).get(key) ?? {})
    const room = this.rooms.get(key)
    const peer: ArtifactRoomPeer = {
      ...this.peerOf(conn, conn, key),
      presence: presenceClone(merged),
      sameTab: false,
    }
    for (const to of room?.peers.values() ?? []) {
      try {
        to.send({
          t: 'peer',
          room: roomName,
          peer: { ...this.peerOf(conn, to, key), presence: presenceClone(merged) },
        })
      } catch {
        // 单个连接发送异常不影响其他人
      }
    }
    this.emitBus({ k: 'presence', a: conn.artifact, r: roomName, peerId: conn.id, peer })
  }

  private leaveRoom(conn: ArtifactRoomConnection, key: string): void {
    if (!conn.rooms.has(key)) return
    conn.rooms.delete(key)
    const pending = conn.presenceTimers.get(key)
    if (pending) {
      clearTimeout(pending)
      conn.presenceTimers.delete(key)
    }
    this.presenceMap(conn).delete(key)
    const room = this.rooms.get(key)
    if (room) {
      room.peers.delete(conn.id)
      if (room.peers.size === 0) {
        this.rooms.delete(key)
        this.remote.delete(key)
        this.remoteOrigins.delete(key)
      } else {
        this.broadcast(key, { t: 'gone', room: room.name, peer: conn.id })
      }
      this.emitBus({ k: 'gone', a: conn.artifact, r: room.name, peerId: conn.id })
    }
    if (conn.rooms.size === 0) this.store.delete(conn.id)
  }

  disconnect(conn: ArtifactRoomConnection): void {
    for (const timer of conn.presenceTimers.values()) clearTimeout(timer)
    conn.presenceTimers.clear()
    for (const key of [...conn.rooms]) this.leaveRoom(conn, key)
    this.store.delete(conn.id)
  }

  roomPeers(roomName: string): ArtifactRoomPeer[] {
    const key = roomKey('', roomName)
    const room = this.rooms.get(key)
    if (!room) return []
    const self = room.peers.values().next().value as ArtifactRoomConnection | undefined
    return self ? this.peerList(key, self) : []
  }

  /** 按制品汇总房间内所有在线页面（本地 + 跨进程远端），供 agent_room peers 工具读取。 */
  artifactRoomPeers(artifactId: string, roomName: string): ArtifactRoomPeer[] {
    const key = roomKey(artifactId, roomName)
    const room = this.rooms.get(key)
    const out: ArtifactRoomPeer[] = []
    if (room) {
      for (const conn of room.peers.values()) {
        out.push({
          peer: conn.id,
          by: conn.by,
          kind: 'viewer',
          presence: presenceClone(this.presenceMap(conn).get(key) ?? {}),
          sameTab: false,
          isMe: false,
          guest: conn.guest,
        })
      }
    }
    for (const peer of this.remoteMap(key).values()) {
      out.push({
        ...peer,
        kind: 'viewer',
        presence: presenceClone(peer.presence || {}),
        sameTab: false,
        isMe: false,
        guest: false,
      })
    }
    return out
  }

  /** 服务端 agent 向房间广播一条消息；返回本地与其它进程确认成功送达的连接总数。 */
  async artifactRoomBroadcast(
    artifactId: string,
    roomName: string,
    topic: string,
    data: unknown,
    hasData: boolean,
    agent: string,
  ): Promise<number> {
    validateArtifactRoomBroadcast(roomName, topic, data, hasData)
    const key = roomKey(artifactId, roomName)
    const from = {
      peer: 'agent',
      by: agent || 'agent',
      kind: 'agent',
      presence: {},
      sameTab: false,
      isMe: false,
      guest: false,
    }
    const room = this.rooms.get(key)
    let reached = 0
    if (room) {
      for (const peer of room.peers.values()) {
        try {
          peer.send({
            t: 'msg',
            room: roomName,
            topic,
            ...(hasData ? { data } : {}),
            from,
          })
          reached++
        } catch {
          // 单个连接发送异常不影响其他连接
        }
      }
    }
    const expected = this.remoteOriginsOf(key)
    const event: Omit<RoomBusEvent, 'o'> = {
      k: 'msg',
      a: artifactId,
      r: roomName,
      topic,
      ...(hasData ? { data } : {}),
      from,
    }
    if (expected.length === 0) {
      this.emitBus(event)
      return reached
    }
    const id = `m-${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const remote = await new Promise<number>((resolve) => {
      const pending = {
        remaining: new Set(expected),
        count: 0,
        resolve,
        timer: undefined as unknown as ReturnType<typeof setTimeout>,
      }
      pending.timer = setTimeout(() => {
        this.pendingAcks.delete(id)
        resolve(pending.count)
      }, this.ackTimeoutMs)
      pending.timer.unref?.()
      this.pendingAcks.set(id, pending)
      this.emitBus({ ...event, id })
    })
    return reached + remote
  }
}

/** 校验 agent 房间广播参数：房间名、主题、JSON 深度与 4096 字节上限（与页面 emit 同口径）。 */
export function validateArtifactRoomBroadcast(
  roomName: string,
  topic: string,
  data: unknown,
  hasData: boolean,
): void {
  if (roomName !== '' && !ROOM_NAME_RE.test(roomName)) {
    throw new Error('room name must match ^[a-z0-9][a-z0-9_.-]{0,47}$')
  }
  if (!ROOM_TOPIC_RE.test(topic)) {
    throw new Error('a topic is ^[a-z][a-z0-9_.-]{0,47}$')
  }
  if (hasData) {
    if (!jsonish(data, 1) || depthOf(data) > ROOM_MAX_DEPTH) {
      throw new Error(`data is JSON, ${ROOM_MAX_DEPTH} deep at most`)
    }
    if (jsonBytes(data) > ROOM_MAX_DATA_BYTES) {
      throw new Error(`data is ${ROOM_MAX_DATA_BYTES} bytes of JSON at most`)
    }
  }
}

let sharedHub: ArtifactRoomHub | null = null

/** 进程内单例：所有 /a/<id>/_api/live 连接共享同一批房间，并通过制品目录下的总线跨进程广播。 */
export function artifactRoomHub(): ArtifactRoomHub {
  if (!sharedHub) {
    try {
      sharedHub = new ArtifactRoomHub({ busFile: join(artifactsDir(), 'room-bus.jsonl') })
    } catch {
      sharedHub = new ArtifactRoomHub()
    }
  }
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
    undefined,
    opened.id,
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
