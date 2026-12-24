import { describe, it, expect, beforeEach } from 'vitest'
import {
  OfficeCollabHub,
  OfficeCollabInvalidOpError,
  OfficeCollabRoomFullError,
} from '../src/services/office-collab-hub.js'

describe('OfficeCollabHub · 表格单元格实时协同房间', () => {
  let hub: OfficeCollabHub

  beforeEach(() => {
    hub = new OfficeCollabHub({ ttlMs: 1000, maxPeers: 2, maxCells: 3 })
  })

  it('心跳创建房间并返回自身与已有协作者;离开后清理在线状态与房间', () => {
    const first = hub.heartbeat(
      'file-1',
      { peerId: 'p1', name: '张三', sheetName: 'Sheet1', ref: 'A1' },
      100,
    )
    expect(first.peers).toEqual([{ peerId: 'p1', name: '张三', sheetName: 'Sheet1', ref: 'A1' }])
    expect(first.seq).toBe(0)

    const second = hub.heartbeat('file-1', { peerId: 'p2', name: '李四' }, 200)
    expect(second.peers.map((p) => p.peerId).sort()).toEqual(['p1', 'p2'])

    hub.leave('file-1', 'p1')
    expect(hub.peek('file-1', 300).peers.map((p) => p.peerId)).toEqual(['p2'])
    hub.leave('file-1', 'p2')
    expect(hub.peek('file-1', 300)).toEqual({ seq: 0, peers: [], cells: [] })
  })

  it('应用单元格操作会单调递增 seq,并按工作表+单元格保留最后一次写入', () => {
    const a = hub.applyOp(
      'file-1',
      { peerId: 'p1', name: '张三', sheetName: 'Sheet1', ref: 'b2', raw: '42' },
      100,
    )
    expect(a).toEqual({ seq: 1, sheetName: 'Sheet1', ref: 'B2', raw: '42' })
    const b = hub.applyOp(
      'file-1',
      { peerId: 'p2', name: '李四', sheetName: 'Sheet1', ref: 'B2', raw: '=SUM(A1:A3)' },
      200,
    )
    expect(b.seq).toBe(2)
    const snap = hub.peek('file-1', 300)
    expect(snap.seq).toBe(2)
    expect(snap.cells).toEqual([
      { sheetName: 'Sheet1', ref: 'B2', raw: '=SUM(A1:A3)', seq: 2, peerId: 'p2' },
    ])
    expect(snap.peers.map((p) => p.peerId).sort()).toEqual(['p1', 'p2'])
  })

  it('拒绝非法单元格地址、超长内容与超员房间', () => {
    expect(() =>
      hub.applyOp('file-1', { peerId: 'p1', sheetName: 'Sheet1', ref: '1A', raw: 'x' }),
    ).toThrow(OfficeCollabInvalidOpError)
    expect(() =>
      hub.applyOp('file-1', {
        peerId: 'p1',
        sheetName: 'Sheet1',
        ref: 'A1',
        raw: 'x'.repeat(4001),
      }),
    ).toThrow(OfficeCollabInvalidOpError)
    hub.heartbeat('file-2', { peerId: 'p1' }, 100)
    hub.heartbeat('file-2', { peerId: 'p2' }, 100)
    expect(() => hub.heartbeat('file-2', { peerId: 'p3' }, 100)).toThrow(OfficeCollabRoomFullError)
    // 已在线成员续心跳不受人数上限影响
    expect(() => hub.heartbeat('file-2', { peerId: 'p1' }, 200)).not.toThrow()
  })

  it('过期协作者按 TTL 清理;单元格覆盖达到上限时淘汰最早条目', () => {
    hub.heartbeat('file-3', { peerId: 'p1' }, 100)
    expect(hub.peek('file-3', 1200).peers).toEqual([])

    for (let i = 1; i <= 4; i += 1) {
      hub.applyOp(
        'file-3',
        { peerId: 'p1', sheetName: 'Sheet1', ref: `A${i}`, raw: String(i) },
        100 + i,
      )
    }
    const cells = hub.peek('file-3', 200).cells
    expect(cells.map((c) => c.ref).sort()).toEqual(['A2', 'A3', 'A4'])
  })
})
