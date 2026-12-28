/**
 * 办公文档实时协同房间(2026-12-25 立,同日扩展状态补丁与落盘).
 *
 * 作用域:工作区文件(fileId),承载三类办公格式:
 *  - 表格(xlsx):单元格覆盖层(`cells`)+ 工作表/样式/结构/图表状态补丁(`states.xlsx`);
 *  - Word(docx):正文 HTML、图片、表格、批注等编辑态字段补丁(`states.docx`);
 *  - 演示文稿(pptx):幻灯片与全部草稿状态字段补丁(`states.pptx`);
 *  - 多维表格(ibase):整份表格文档状态补丁(`states.ibase`)。
 *
 * 语义:
 *  - 在线成员心跳表(默认 15 秒过期),供同文件编辑者看到协作者;
 *  - 状态补丁按 scope 做顶层字段覆盖合并,同一字段以服务端序号在后的写入为准;
 *  - 单调递增 seq,供客户端忽略迟到/重复帧;
 *  - 状态变更落盘到 data/office-collab/<sha256(fileId)>.json(仅非测试环境),
 *    服务重启或最后一个在线者离开后,新加入者仍能通过心跳快照恢复协同覆盖层。
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  OFFICE_COLLAB_STATE_MAX_BYTES,
  isOfficeCollabScope,
  type OfficeCollabScope,
} from '@ihui/types'

export const OFFICE_COLLAB_PEER_TTL_MS = 15_000
export const OFFICE_COLLAB_MAX_PEERS = 64
export const OFFICE_COLLAB_MAX_CELLS = 5_000
export const OFFICE_COLLAB_MAX_RAW_LENGTH = 4_000
export const OFFICE_COLLAB_REF_RE = /^[A-Z]{1,3}[1-9][0-9]{0,6}$/
export const OFFICE_COLLAB_MAX_ROOM_STATE_BYTES = 36_000_000

export interface OfficeCollabPeerView {
  peerId: string
  name: string
  sheetName: string | null
  ref: string | null
}

export interface OfficeCollabCellView {
  sheetName: string
  ref: string
  raw: string
  seq: number
  peerId: string
}

export interface OfficeCollabSnapshot {
  seq: number
  peers: OfficeCollabPeerView[]
  cells: OfficeCollabCellView[]
  /** 仅当房间存在状态补丁时出现,按 office 格式分区存字段补丁。 */
  states?: Partial<Record<OfficeCollabScope, Record<string, unknown>>>
}

interface OfficeCollabPeerState {
  peerId: string
  name: string
  sheetName: string | null
  ref: string | null
  lastSeen: number
}

interface OfficeCollabCellState {
  raw: string
  seq: number
  peerId: string
}

interface OfficeCollabRoom {
  seq: number
  peers: Map<string, OfficeCollabPeerState>
  cells: Map<string, OfficeCollabCellState>
  states: Map<OfficeCollabScope, Record<string, unknown>>
}

export class OfficeCollabRoomFullError extends Error {
  constructor() {
    super('协同编辑房间人数已达上限')
    this.name = 'OfficeCollabRoomFullError'
  }
}

export class OfficeCollabInvalidOpError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OfficeCollabInvalidOpError'
  }
}

function cellKey(sheetName: string, ref: string): string {
  return `${sheetName}\u0000${ref}`
}

function sanitizeName(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().slice(0, 40)
  return trimmed || '协作者'
}

function normalizePeerId(raw: string): string {
  const peerId = raw.trim()
  if (!peerId || peerId.length > 80) throw new OfficeCollabInvalidOpError('协作者标识不合法')
  return peerId
}

function normalizeSheetName(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 120) {
    throw new OfficeCollabInvalidOpError('工作表名称不合法')
  }
  return trimmed
}

function normalizeRef(raw: string): string {
  const ref = raw.trim().toUpperCase()
  if (!OFFICE_COLLAB_REF_RE.test(ref)) {
    throw new OfficeCollabInvalidOpError('单元格地址不合法')
  }
  return ref
}

function normalizeRaw(raw: string): string {
  if (typeof raw !== 'string') throw new OfficeCollabInvalidOpError('单元格内容不合法')
  if (raw.length > OFFICE_COLLAB_MAX_RAW_LENGTH) {
    throw new OfficeCollabInvalidOpError('单元格内容超过 4000 字符')
  }
  return raw
}

function hasForbiddenIdentityKey(value: unknown, depth = 0): boolean {
  if (depth > 14) return true
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenIdentityKey(item, depth + 1))
  }
  if (typeof value !== 'object' || value === null) return false
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'userId' || key === 'user_id') return true
    if (hasForbiddenIdentityKey(child, depth + 1)) return true
  }
  return false
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function defaultPersistDir(): string | null {
  if (process.env.VITEST || process.env.NODE_ENV === 'test') return null
  return resolve(process.cwd(), 'data', 'office-collab')
}

export class OfficeCollabHub {
  private readonly rooms = new Map<string, OfficeCollabRoom>()
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly ttlMs: number
  private readonly maxPeers: number
  private readonly maxCells: number
  private readonly persistDir: string | null

  constructor(options?: {
    ttlMs?: number
    maxPeers?: number
    maxCells?: number
    persistDir?: string | null
  }) {
    this.ttlMs = options?.ttlMs ?? OFFICE_COLLAB_PEER_TTL_MS
    this.maxPeers = options?.maxPeers ?? OFFICE_COLLAB_MAX_PEERS
    this.maxCells = options?.maxCells ?? OFFICE_COLLAB_MAX_CELLS
    this.persistDir =
      options && 'persistDir' in options ? (options.persistDir ?? null) : defaultPersistDir()
  }

  private roomPath(fileId: string): string {
    const digest = createHash('sha256').update(fileId).digest('hex')
    return join(this.persistDir!, `${digest}.json`)
  }

  private loadRoomFromDisk(fileId: string): OfficeCollabRoom | null {
    if (!this.persistDir) return null
    try {
      const path = this.roomPath(fileId)
      if (!existsSync(path)) return null
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      const cells = new Map<string, OfficeCollabCellState>()
      if (Array.isArray(parsed.cells)) {
        for (const item of parsed.cells) {
          if (typeof item !== 'object' || item === null) continue
          const c = item as Record<string, unknown>
          if (
            typeof c.sheetName !== 'string' ||
            typeof c.ref !== 'string' ||
            typeof c.raw !== 'string' ||
            typeof c.peerId !== 'string' ||
            typeof c.seq !== 'number' ||
            !Number.isInteger(c.seq) ||
            c.seq < 0
          ) {
            continue
          }
          cells.set(cellKey(c.sheetName, c.ref), {
            raw: c.raw,
            seq: c.seq,
            peerId: c.peerId,
          })
        }
      }
      const states = new Map<OfficeCollabScope, Record<string, unknown>>()
      if (typeof parsed.states === 'object' && parsed.states !== null) {
        for (const [scope, value] of Object.entries(parsed.states as Record<string, unknown>)) {
          if (
            isOfficeCollabScope(scope) &&
            typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value)
          ) {
            states.set(scope, value as Record<string, unknown>)
          }
        }
      }
      const seq =
        typeof parsed.seq === 'number' && Number.isInteger(parsed.seq) && parsed.seq >= 0
          ? parsed.seq
          : 0
      return { seq, peers: new Map(), cells, states }
    } catch {
      return null
    }
  }

  private getRoom(fileId: string, create: boolean): OfficeCollabRoom | null {
    const existing = this.rooms.get(fileId)
    if (existing) return existing
    if (this.persistDir) {
      const loaded = this.loadRoomFromDisk(fileId)
      if (loaded) {
        this.rooms.set(fileId, loaded)
        return loaded
      }
    }
    if (!create) return null
    const room: OfficeCollabRoom = {
      seq: 0,
      peers: new Map(),
      cells: new Map(),
      states: new Map(),
    }
    this.rooms.set(fileId, room)
    return room
  }

  private prune(room: OfficeCollabRoom, now: number): void {
    for (const [peerId, peer] of room.peers) {
      if (now - peer.lastSeen > this.ttlMs) room.peers.delete(peerId)
    }
  }

  private snapshotOf(room: OfficeCollabRoom): OfficeCollabSnapshot {
    const snapshot: OfficeCollabSnapshot = {
      seq: room.seq,
      peers: Array.from(room.peers.values())
        .map((peer) => ({
          peerId: peer.peerId,
          name: peer.name,
          sheetName: peer.sheetName,
          ref: peer.ref,
        }))
        .sort((a, b) => a.peerId.localeCompare(b.peerId)),
      cells: Array.from(room.cells.entries()).map(([key, cell]) => {
        const [sheetName = '', ref = ''] = key.split('\u0000')
        return { sheetName, ref, raw: cell.raw, seq: cell.seq, peerId: cell.peerId }
      }),
    }
    if (room.states.size > 0) {
      const states: Partial<Record<OfficeCollabScope, Record<string, unknown>>> = {}
      for (const [scope, fields] of room.states) states[scope] = cloneJson(fields)
      snapshot.states = states
    }
    return snapshot
  }

  private ensurePeer(
    room: OfficeCollabRoom,
    peerId: string,
    name: string | undefined,
    now: number,
  ): OfficeCollabPeerState {
    const existing = room.peers.get(peerId)
    if (!existing && room.peers.size >= this.maxPeers) throw new OfficeCollabRoomFullError()
    const peer: OfficeCollabPeerState = {
      peerId,
      name: sanitizeName(name ?? existing?.name),
      sheetName: existing?.sheetName ?? null,
      ref: existing?.ref ?? null,
      lastSeen: now,
    }
    room.peers.set(peerId, peer)
    return peer
  }

  private schedulePersist(fileId: string): void {
    if (!this.persistDir) return
    const existing = this.timers.get(fileId)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      this.timers.delete(fileId)
      this.flushPersist(fileId)
    }, 300)
    if (typeof timer.unref === 'function') timer.unref()
    this.timers.set(fileId, timer)
  }

  private flushPersist(fileId: string): void {
    if (!this.persistDir) return
    const pending = this.timers.get(fileId)
    if (pending) {
      clearTimeout(pending)
      this.timers.delete(fileId)
    }
    const room = this.rooms.get(fileId)
    if (!room) return
    try {
      mkdirSync(this.persistDir, { recursive: true })
      const path = this.roomPath(fileId)
      const payload = {
        version: 1,
        seq: room.seq,
        cells: Array.from(room.cells.entries()).map(([key, cell]) => {
          const [sheetName = '', ref = ''] = key.split('\u0000')
          return {
            sheetName,
            ref,
            raw: cell.raw,
            seq: cell.seq,
            peerId: cell.peerId,
          }
        }),
        states: Object.fromEntries(room.states),
      }
      const tmp = `${path}.${process.pid}.tmp`
      writeFileSync(tmp, JSON.stringify(payload))
      renameSync(tmp, path)
    } catch {
      // 磁盘持久化失败不阻断内存协同;下一次状态变更会重试。
    }
  }

  heartbeat(
    fileId: string,
    input: {
      peerId: string
      name?: string
      sheetName?: string | null
      ref?: string | null
    },
    now = Date.now(),
  ): OfficeCollabSnapshot {
    const peerId = normalizePeerId(input.peerId)
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    const existing = room.peers.get(peerId)
    if (!existing && room.peers.size >= this.maxPeers) throw new OfficeCollabRoomFullError()
    room.peers.set(peerId, {
      peerId,
      name: sanitizeName(input.name ?? existing?.name),
      sheetName: input.sheetName ? input.sheetName.slice(0, 120) : null,
      ref: input.ref ? input.ref.trim().toUpperCase().slice(0, 16) : null,
      lastSeen: now,
    })
    return this.snapshotOf(room)
  }

  applyOp(
    fileId: string,
    input: {
      peerId: string
      name?: string
      sheetName: string
      ref: string
      raw: string
    },
    now = Date.now(),
  ): { seq: number; sheetName: string; ref: string; raw: string } {
    const peerId = normalizePeerId(input.peerId)
    const sheetName = normalizeSheetName(input.sheetName)
    const ref = normalizeRef(input.ref)
    const raw = normalizeRaw(input.raw)
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    const peer = this.ensurePeer(room, peerId, input.name, now)
    peer.sheetName = sheetName
    peer.ref = ref
    const key = cellKey(sheetName, ref)
    if (!room.cells.has(key) && room.cells.size >= this.maxCells) {
      const oldest = room.cells.keys().next().value
      if (oldest !== undefined) room.cells.delete(oldest)
    }
    room.seq += 1
    room.cells.set(key, { raw, seq: room.seq, peerId })
    this.schedulePersist(fileId)
    return { seq: room.seq, sheetName, ref, raw }
  }

  applyState(
    fileId: string,
    input: {
      peerId: string
      name?: string
      scope: OfficeCollabScope
      fields: Record<string, unknown>
    },
    now = Date.now(),
  ): { seq: number; scope: OfficeCollabScope; fields: Record<string, unknown> } {
    const peerId = normalizePeerId(input.peerId)
    if (!isOfficeCollabScope(input.scope)) {
      throw new OfficeCollabInvalidOpError('办公格式范围不合法')
    }
    const fields = input.fields
    if (
      typeof fields !== 'object' ||
      fields === null ||
      Array.isArray(fields) ||
      Object.keys(fields).length === 0
    ) {
      throw new OfficeCollabInvalidOpError('状态补丁必须是非空对象')
    }
    if (hasForbiddenIdentityKey(fields)) {
      throw new OfficeCollabInvalidOpError('状态补丁不得携带用户身份键')
    }
    let serialized: string
    try {
      serialized = JSON.stringify(fields)
    } catch {
      throw new OfficeCollabInvalidOpError('状态补丁无法序列化')
    }
    if (serialized.length > OFFICE_COLLAB_STATE_MAX_BYTES) {
      throw new OfficeCollabInvalidOpError('状态补丁超过大小上限')
    }
    const cloned = cloneJson(fields)
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    this.ensurePeer(room, peerId, input.name, now)
    const existing = room.states.get(input.scope) ?? {}
    const merged = { ...existing, ...cloned }
    if (JSON.stringify(merged).length > OFFICE_COLLAB_MAX_ROOM_STATE_BYTES) {
      throw new OfficeCollabInvalidOpError('协同房间状态超过总大小上限')
    }
    room.states.set(input.scope, merged)
    room.seq += 1
    this.schedulePersist(fileId)
    return { seq: room.seq, scope: input.scope, fields: cloned }
  }

  leave(fileId: string, peerId: string): void {
    const room = this.rooms.get(fileId)
    if (!room) return
    room.peers.delete(peerId.trim())
    // 最后一个在线者离开即持久化并释放内存;磁盘保留覆盖层,下次加入可恢复。
    if (room.peers.size === 0) {
      this.flushPersist(fileId)
      this.rooms.delete(fileId)
    }
  }

  peek(fileId: string, now = Date.now()): OfficeCollabSnapshot {
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    return this.snapshotOf(room)
  }

  /** 测试或运维清理内存态;不删除磁盘持久化文件。 */
  reset(): void {
    for (const timer of this.timers.values()) clearTimeout(timer)
    this.timers.clear()
    this.rooms.clear()
  }
}

export const officeCollabHub = new OfficeCollabHub()
