// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { decodeNewsChangeCursor, encodeNewsChangeCursor } from '../src/utils/news-agent-cursor.js'

describe('news-agent-cursor', () => {
  const time = new Date('2026-12-20T08:30:15.123Z')
  const id = 'bcceea68-5761-413c-aaa3-107c5d7289d0'

  it('编码后可原样解码时间与文章 ID', () => {
    const raw = encodeNewsChangeCursor(time, id)
    expect(typeof raw).toBe('string')
    expect(raw).not.toContain(id)
    const decoded = decodeNewsChangeCursor(raw)
    expect(decoded).not.toBeNull()
    expect(decoded!.time.toISOString()).toBe(time.toISOString())
    expect(decoded!.id).toBe(id)
  })

  it('同一毫秒的不同文章生成不同游标', () => {
    const a = encodeNewsChangeCursor(time, id)
    const b = encodeNewsChangeCursor(time, '00000000-0000-4000-8000-000000000001')
    expect(a).not.toBe(b)
  })

  it('非法游标一律返回 null，不抛异常', () => {
    expect(decodeNewsChangeCursor('')).toBeNull()
    expect(decodeNewsChangeCursor('not-base64-cursor')).toBeNull()
    expect(
      decodeNewsChangeCursor(Buffer.from('{"t":1,"id":"bad"}', 'utf8').toString('base64url')),
    ).toBeNull()
    expect(
      decodeNewsChangeCursor(
        Buffer.from(
          '{"t":"not-number","id":"bcceea68-5761-413c-aaa3-107c5d7289d0"}',
          'utf8',
        ).toString('base64url'),
      ),
    ).toBeNull()
    expect(decodeNewsChangeCursor(Buffer.from('not-json', 'utf8').toString('base64url'))).toBeNull()
  })
})
