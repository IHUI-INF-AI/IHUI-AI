/**
 * 办公文档实时协同房间(2026-12-25 立)。
 *
 * 作用域:工作区文件(fileId)。当前承载表格单元格级实时协同:
 *  - 在线成员心跳表(默认 15 秒过期),供同文件编辑者看到协作者;
 *  - 单元格覆盖表(同一 sheetName + A1 ref 保留最后一次写入),新加入者通过心跳响应直接拿到当前共享覆盖层;
 *  - 单调递增 seq,供客户端忽略迟到/重复帧。
 *
 * 边界:内存态、单进程房间;操作通过 `/ws/broadcast` 的 `office:collab` 事件实时广播,
 * 跨实例由广播插件既有 Redis 通道送达;服务重启后房间清空,协作者重新打开即可恢复基线文件内容。
 */

export const OFFICE_COLLAB_PEER_TTL_MS = 15_000
export const OFFICE_COLLAB_MAX_PEERS = 64
export const OFFICE_COLLAB_MAX_CELLS = 5_000
export const OFFICE_COLLAB_MAX_RAW_LENGTH = 4_000
export const OFFICE_COLLAB_REF_RE = /^[A-Z]{1,3}[1-9][0-9]{0,6}$/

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

export class OfficeCollabHub {
  private readonly rooms = new Map<string, OfficeCollabRoom>()
  private readonly ttlMs: number
  private readonly maxPeers: number
  private readonly maxCells: number

  constructor(options?: { ttlMs?: number; maxPeers?: number; maxCells?: number }) {
    this.ttlMs = options?.ttlMs ?? OFFICE_COLLAB_PEER_TTL_MS
    this.maxPeers = options?.maxPeers ?? OFFICE_COLLAB_MAX_PEERS
    this.maxCells = options?.maxCells ?? OFFICE_COLLAB_MAX_CELLS
  }

  private getRoom(fileId: string, create: boolean): OfficeCollabRoom | null {
    const existing = this.rooms.get(fileId)
    if (existing) return existing
    if (!create) return null
    const room: OfficeCollabRoom = { seq: 0, peers: new Map(), cells: new Map() }
    this.rooms.set(fileId, room)
    return room
  }

  private prune(room: OfficeCollabRoom, now: number): void {
    for (const [peerId, peer] of room.peers) {
      if (now - peer.lastSeen > this.ttlMs) room.peers.delete(peerId)
    }
  }

  private snapshotOf(room: OfficeCollabRoom): OfficeCollabSnapshot {
    return {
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
    const peerId = input.peerId.trim()
    if (!peerId || peerId.length > 80) throw new OfficeCollabInvalidOpError('协作者标识不合法')
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    const existing = room.peers.get(peerId)
    if (!existing && room.peers.size >= this.maxPeers) throw new OfficeCollabRoomFullError()
    room.peers.set(peerId, {
      peerId,
      name: sanitizeName(input.name),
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
    const peerId = input.peerId.trim()
    if (!peerId || peerId.length > 80) throw new OfficeCollabInvalidOpError('协作者标识不合法')
    const sheetName = normalizeSheetName(input.sheetName)
    const ref = normalizeRef(input.ref)
    const raw = normalizeRaw(input.raw)
    const room = this.getRoom(fileId, true)!
    this.prune(room, now)
    const existing = room.peers.get(peerId)
    if (!existing && room.peers.size >= this.maxPeers) throw new OfficeCollabRoomFullError()
    room.peers.set(peerId, {
      peerId,
      name: sanitizeName(input.name ?? existing?.name),
      sheetName,
      ref,
      lastSeen: now,
    })
    const key = cellKey(sheetName, ref)
    if (!room.cells.has(key) && room.cells.size >= this.maxCells) {
      const oldest = room.cells.keys().next().value
      if (oldest !== undefined) room.cells.delete(oldest)
    }
    room.seq += 1
    room.cells.set(key, { raw, seq: room.seq, peerId })
    return { seq: room.seq, sheetName, ref, raw }
  }

  leave(fileId: string, peerId: string): void {
    const room = this.rooms.get(fileId)
    if (!room) return
    room.peers.delete(peerId.trim())
    // 最后一个在线者离开即销毁房间,避免无人查看的覆盖层常驻内存。
    if (room.peers.size === 0) this.rooms.delete(fileId)
  }

  peek(fileId: string, now = Date.now()): OfficeCollabSnapshot {
    const room = this.rooms.get(fileId)
    if (!room) return { seq: 0, peers: [], cells: [] }
    this.prune(room, now)
    return this.snapshotOf(room)
  }

  reset(): void {
    this.rooms.clear()
  }
}

export const officeCollabHub = new OfficeCollabHub()
