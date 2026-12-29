// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  OfficeCollabHub,
  OfficeCollabInvalidOpError,
  OfficeCollabRoomFullError,
} from '../src/services/office-collab-hub.js'
import { OFFICE_COLLAB_STATE_MAX_BYTES } from '@ihui/types'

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

describe('OfficeCollabHub · 状态补丁与磁盘恢复', () => {
  let hub: OfficeCollabHub

  beforeEach(() => {
    hub = new OfficeCollabHub({ persistDir: null })
  })

  it('状态补丁按 scope 顶层字段覆盖合并并递增 seq,快照可见', () => {
    expect(
      hub.applyState(
        'file-1',
        { peerId: 'p1', name: '张三', scope: 'xlsx', fields: { sheets: [{ id: 's1' }] } },
        100,
      ),
    ).toEqual({ seq: 1, scope: 'xlsx', fields: { sheets: [{ id: 's1' }] } })
    hub.applyState(
      'file-1',
      { peerId: 'p2', name: '李四', scope: 'docx', fields: { html: '<p>你好</p>' } },
      200,
    )
    const updated = hub.applyState(
      'file-1',
      { peerId: 'p2', scope: 'xlsx', fields: { charts: { drafts: [], removed: [] } } },
      300,
    )
    expect(updated.seq).toBe(3)
    const snap = hub.peek('file-1', 400)
    expect(snap.seq).toBe(3)
    expect(snap.states).toEqual({
      xlsx: { sheets: [{ id: 's1' }], charts: { drafts: [], removed: [] } },
      docx: { html: '<p>你好</p>' },
    })
    // op 与 state 共用同一单调序号
    const op = hub.applyOp(
      'file-1',
      { peerId: 'p1', sheetName: 'Sheet1', ref: 'A1', raw: 'x' },
      500,
    )
    expect(op.seq).toBe(4)
  })

  it('拒绝非法 scope、空补丁、身份键与超限补丁', () => {
    expect(() =>
      hub.applyState('file-1', { peerId: 'p1', scope: 'pdf' as never, fields: { a: 1 } }),
    ).toThrow(OfficeCollabInvalidOpError)
    expect(() => hub.applyState('file-1', { peerId: 'p1', scope: 'pptx', fields: {} })).toThrow(
      OfficeCollabInvalidOpError,
    )
    expect(() =>
      hub.applyState('file-1', {
        peerId: 'p1',
        scope: 'docx',
        fields: { nested: [{ userId: 'u1' }] },
      }),
    ).toThrow(OfficeCollabInvalidOpError)
    expect(() =>
      hub.applyState('file-1', {
        peerId: 'p1',
        scope: 'docx',
        fields: { html: 'x'.repeat(OFFICE_COLLAB_STATE_MAX_BYTES + 100) },
      }),
    ).toThrow(OfficeCollabInvalidOpError)
    expect(hub.peek('file-1').seq).toBe(0)
  })

  it('允许含多张图片数据的较大状态补丁(5MB 级)', () => {
    hub.heartbeat('file-large', { peerId: 'p1', name: '张三' }, 100)
    const large = 'x'.repeat(5_000_000)
    const result = hub.applyState(
      'file-large',
      { peerId: 'p1', scope: 'docx', fields: { images: [{ id: 'img-1', src: large }] } },
      110,
    )
    expect(result.seq).toBe(1)
    expect(hub.peek('file-large').states!.docx?.images).toEqual([{ id: 'img-1', src: large }])
  })

  it('最后一个在线者离开时落盘,新实例/重启后心跳快照恢复单元格与状态', () => {
    const dir = mkdtempSync(join(tmpdir(), 'office-collab-'))
    try {
      const writer = new OfficeCollabHub({ persistDir: dir })
      writer.heartbeat('file-p', { peerId: 'p1', name: '张三' }, 100)
      writer.applyOp('file-p', { peerId: 'p1', sheetName: '销售表', ref: 'B2', raw: '100' }, 110)
      writer.applyState(
        'file-p',
        { peerId: 'p1', scope: 'xlsx', fields: { sheets: [{ id: 's1', name: '销售表' }] } },
        120,
      )
      writer.applyState(
        'file-p',
        { peerId: 'p1', scope: 'pptx', fields: { slides: [{ key: 's0' }] } },
        130,
      )
      writer.leave('file-p', 'p1')
      expect(writer.peek('file-p', 140).peers).toEqual([])

      const reader = new OfficeCollabHub({ persistDir: dir })
      const snap = reader.heartbeat('file-p', { peerId: 'p2', name: '李四' }, 200)
      expect(snap.seq).toBe(3)
      expect(snap.cells).toEqual([
        { sheetName: '销售表', ref: 'B2', raw: '100', seq: 1, peerId: 'p1' },
      ])
      expect(snap.states).toEqual({
        xlsx: { sheets: [{ id: 's1', name: '销售表' }] },
        pptx: { slides: [{ key: 's0' }] },
      })
      reader.leave('file-p', 'p2')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
