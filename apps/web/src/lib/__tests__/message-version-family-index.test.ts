// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { versionFamilyPosition } from '@/lib/message-version-family'
import { buildVersionInfoByMessageId } from '@/lib/message-version-family-index'

type Msg = {
  id: string
  role: string
  content: string
  parentMessageId?: string | null
  siblingIndex?: number | null
}

function legacyVersionInfo(messages: readonly Msg[]) {
  const map = new Map<
    string,
    {
      rootId: string
      index: number
      total: number
      entries: { id: string; ordinal: number; summary: string }[]
    }
  >()
  for (const m of messages) {
    const pos = versionFamilyPosition(messages, m.id)
    if (!pos) continue
    map.set(m.id, {
      rootId: pos.rootId,
      index: pos.index,
      total: pos.total,
      entries: pos.members.map((member, i) => ({
        id: member.id,
        ordinal: i + 1,
        summary: typeof member.content === 'string' ? member.content.slice(0, 60) : '',
      })),
    })
  }
  return map
}

describe('buildVersionInfoByMessageId', () => {
  it('与逐条 versionFamilyPosition 口径一致(含多族/平局/孤立族根/普通消息)', () => {
    const messages: Msg[] = [
      { id: 'u1', role: 'user', content: '普通问题' },
      { id: 'r1', role: 'assistant', content: '第一版回答 v1', parentMessageId: 'r1', siblingIndex: 0 },
      { id: 'r2', role: 'assistant', content: '第二版回答 v2，内容更长一些', parentMessageId: 'r1', siblingIndex: 1 },
      { id: 'u2', role: 'user', content: '继续' },
      // 平局 siblingIndex:取输入序更靠后者为 active;仍应全部出现在索引里
      { id: 'b1', role: 'assistant', content: 'B 第一版', parentMessageId: 'b-root', siblingIndex: 1 },
      { id: 'b2', role: 'assistant', content: 'B 第二版', parentMessageId: 'b-root', siblingIndex: 1 },
      { id: 'b0', role: 'assistant', content: 'B 前序', parentMessageId: 'b-root', siblingIndex: 0 },
      // 族根不在集合:成员 ≥2 时旧实现仍给出位置,保持一致
      { id: 'o1', role: 'assistant', content: '孤立 1', parentMessageId: 'missing-root', siblingIndex: 0 },
      { id: 'o2', role: 'assistant', content: '孤立 2', parentMessageId: 'missing-root', siblingIndex: 1 },
      // 单成员族不生成位置
      { id: 's1', role: 'assistant', content: '单版本', parentMessageId: 's1', siblingIndex: 0 },
    ]
    const actual = buildVersionInfoByMessageId(messages)
    const expected = legacyVersionInfo(messages)
    expect(new Set(actual.keys())).toEqual(new Set(expected.keys()))
    for (const [id, value] of expected) {
      expect(actual.get(id), `消息 ${id} 的版本族位置须与旧口径一致`).toEqual(value)
    }
    expect(actual.get('r2')).toMatchObject({ rootId: 'r1', index: 1, total: 2 })
    expect(actual.has('s1')).toBe(false)
    expect(actual.has('u1')).toBe(false)
  })

  it('大列表线性建索引耗时保持低量级(1200 条消息)', () => {
    const messages: Msg[] = []
    for (let i = 0; i < 600; i++) {
      messages.push({ id: `m${i}`, role: i % 2 === 0 ? 'user' : 'assistant', content: `内容 ${i}` })
    }
    // 200 个三成员版本族:每个族根 m0..m199 各挂 v{i}-{v}
    for (let i = 0; i < 200; i++) {
      for (let v = 0; v < 3; v++) {
        messages.push({
          id: `v${i}-${v}`,
          role: 'assistant',
          content: `版本 ${i}-${v}`,
          parentMessageId: `m${i}`,
          siblingIndex: v,
        })
      }
    }
    const t0 = performance.now()
    const map = buildVersionInfoByMessageId(messages)
    const elapsed = performance.now() - t0
    expect(map.size).toBeGreaterThan(0)
    // 线性实现实测 <5ms;旧 O(N²) 对比位给足余量,只防长行卡顿回潮
    expect(elapsed).toBeLessThan(200)
  })
  it('传入上一版索引时复用未改动版本族的引用,流式追加不击穿消息行 memo', () => {
    const base: Msg[] = [
      { id: 'r1', role: 'assistant', content: 'v1', parentMessageId: 'r1', siblingIndex: 0 },
      { id: 'r2', role: 'assistant', content: 'v2', parentMessageId: 'r1', siblingIndex: 1 },
    ]
    const first = buildVersionInfoByMessageId(base)
    const second = buildVersionInfoByMessageId(
      [...base, { id: 'stream', role: 'assistant', content: '流式追加中' }],
      first,
    )
    expect(second.get('r1')).toBe(first.get('r1'))
    expect(second.get('r2')).toBe(first.get('r2'))
    expect(second.get('r2')!.entries).toBe(first.get('r2')!.entries)
    const changed = base.map((m) => (m.id === 'r2' ? { ...m, content: '改过的 v2' } : m))
    const third = buildVersionInfoByMessageId(changed, second)
    expect(third.get('r2')).not.toBe(second.get('r2'))
    expect(third.get('r2')!.entries[1]!.summary).toBe('改过的 v2')
  })

})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
