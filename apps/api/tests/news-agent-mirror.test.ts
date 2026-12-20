// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  decodeNewsMirrorSyncCursor,
  decodeNewsSnapshotPageCursor,
  encodeNewsMirrorSyncCursor,
  encodeNewsSnapshotPageCursor,
  resolveNewsLedgerChanges,
  type NewsLedgerEvent,
  type NewsMirrorLookupEntry,
} from '../src/utils/news-agent-mirror.js'

const ID_A = '11111111-1111-4111-8111-111111111111'
const ID_B = '22222222-2222-4222-8222-222222222222'

function event(partial: Partial<NewsLedgerEvent> & Pick<NewsLedgerEvent, 'seq' | 'articleId'>) {
  return {
    changedAt: new Date('2026-12-20T08:00:00.000Z'),
    selectedBefore: false,
    selectedAfter: true,
    activeBefore: false,
    activeAfter: true,
    reason: 'insert',
    ...partial,
  } satisfies NewsLedgerEvent
}

function lookupEntry(partial: Partial<NewsMirrorLookupEntry> = {}): NewsMirrorLookupEntry {
  return {
    active: true,
    selected: true,
    article: { id: ID_A, title: '文章 A' },
    ...partial,
  }
}

describe('news-agent-mirror 游标', () => {
  it('同步水位游标编码后可原样解码，并锁定 fields/scope', () => {
    const raw = encodeNewsMirrorSyncCursor({ seq: 42, fields: 'minimal', scope: 'selected' })
    expect(raw).not.toContain('42')
    expect(decodeNewsMirrorSyncCursor(raw)).toEqual({
      seq: 42,
      fields: 'minimal',
      scope: 'selected',
    })
    expect(decodeNewsMirrorSyncCursor('')).toBeNull()
    expect(decodeNewsMirrorSyncCursor('not-a-cursor')).toBeNull()
    const badFields = Buffer.from(
      JSON.stringify({ v: 1, s: 1, f: 'full', c: 'selected' }),
      'utf8',
    ).toString('base64url')
    expect(decodeNewsMirrorSyncCursor(badFields)).toBeNull()
  })

  it('快照翻页游标锁定 asOfSeq、(时间, ID) 与 fields/scope', () => {
    const time = new Date('2026-12-20T09:10:11.123Z')
    const raw = encodeNewsSnapshotPageCursor({
      asOfSeq: 7,
      time,
      id: ID_A,
      fields: 'default',
      scope: 'all',
    })
    const decoded = decodeNewsSnapshotPageCursor(raw)
    expect(decoded).not.toBeNull()
    expect(decoded!.asOfSeq).toBe(7)
    expect(decoded!.time.toISOString()).toBe(time.toISOString())
    expect(decoded!.id).toBe(ID_A)
    expect(decoded!.fields).toBe('default')
    expect(decoded!.scope).toBe('all')
    expect(decodeNewsSnapshotPageCursor('')).toBeNull()
    expect(
      decodeNewsSnapshotPageCursor(
        Buffer.from(
          JSON.stringify({ v: 1, w: 1, t: 1, id: 'bad', f: 'default', c: 'all' }),
        ).toString('base64url'),
      ),
    ).toBeNull()
  })
})

describe('news-agent-mirror 账本事件折叠', () => {
  it('同页同一文章只保留最后一条事件，upsert 带当前文章', () => {
    const lookup = new Map<string, NewsMirrorLookupEntry>([[ID_A, lookupEntry()]])
    const result = resolveNewsLedgerChanges(
      [
        event({ seq: 1, articleId: ID_A }),
        event({ seq: 2, articleId: ID_A, reason: 'update', selectedBefore: true }),
        event({ seq: 3, articleId: ID_B }),
      ],
      lookup,
      { scope: 'selected' },
    )
    expect(result.nextSeq).toBe(3)
    expect(result.changes).toHaveLength(2)
    expect(result.changes[0]).toMatchObject({
      seq: 2,
      action: 'upsert',
      id: ID_A,
      article: { id: ID_A, title: '文章 A' },
    })
    expect(result.changes[1]).toMatchObject({ seq: 3, action: 'remove', id: ID_B })
  })

  it('取消精选在 selected 作用域生成 remove，在 all 作用域仍为 upsert', () => {
    const deselect = event({
      seq: 4,
      articleId: ID_A,
      selectedBefore: true,
      selectedAfter: false,
      activeBefore: true,
      activeAfter: true,
      reason: 'update',
    })
    const lookup = new Map<string, NewsMirrorLookupEntry>([
      [ID_A, lookupEntry({ selected: false })],
    ])
    expect(
      resolveNewsLedgerChanges([deselect], lookup, { scope: 'selected' }).changes[0],
    ).toMatchObject({ action: 'remove', id: ID_A })
    expect(resolveNewsLedgerChanges([deselect], lookup, { scope: 'all' }).changes[0]).toMatchObject(
      {
        action: 'upsert',
        article: { id: ID_A },
      },
    )
  })

  it('文章已被下架或删除时即使旧事件为 active 也生成 remove', () => {
    const lookup = new Map<string, NewsMirrorLookupEntry>([[ID_A, lookupEntry({ active: false })]])
    const result = resolveNewsLedgerChanges([event({ seq: 5, articleId: ID_A })], lookup, {
      scope: 'selected',
    })
    expect(result.changes[0]).toMatchObject({
      seq: 5,
      action: 'remove',
      id: ID_A,
      reason: 'insert',
    })
    expect(resolveNewsLedgerChanges([], lookup, { scope: 'selected' })).toEqual({
      changes: [],
      nextSeq: null,
    })
  })
})
