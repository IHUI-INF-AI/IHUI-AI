/**
 * 中文名的 `@` 触发判据(2026-12-14 修)。
 *
 * 具体病灶:引擎的 `@` 触发正则原来写 `@([\w./-]*)$`,而 JS 的 `\w` 只有 `[A-Za-z0-9_]`。
 * 于是「@安」——第二个字一敲,整段就不算触发态,浮层当场关掉;
 * 我们的智能体全叫「安全审计专家」「前端开发专家」这种中文名,等于这个功能只活了半个字。
 * 这里把中文名、半截词、英文路径三条并列钉住,避免有人为了"精简正则"把它改回去。
 */
import { describe, expect, it } from 'vitest'

import { parseMentionTrigger, replaceTrailingTrigger } from '@ihui/shared/chat/mention-engine'

describe('@ 触发:中文名一路打到尾都算触发', () => {
  it('@ 本身是"光杆"触发', () => {
    expect(parseMentionTrigger('@')).toEqual({ sigil: '@', query: '', bare: true, start: 0 })
  })

  it('@安 / @安全 / @安全审计专家 都保持触发,query 逐字增长', () => {
    for (const q of ['安', '安全', '安全审计专家']) {
      const t = parseMentionTrigger('@' + q)
      expect(t?.sigil).toBe('@')
      expect(t?.query).toBe(q)
      expect(t?.bare).toBe(false)
    }
  })

  it('句子中间的 @ 也认,start 指向 @ 的位置', () => {
    const t = parseMentionTrigger('帮我看下 @安全审计专家')
    expect(t?.sigil).toBe('@')
    expect(t?.query).toBe('安全审计专家')
    expect(t?.start).toBe('帮我看下 '.length)
  })

  it('英文/路径的旧行为不变', () => {
    expect(parseMentionTrigger('@src/app.tsx')?.query).toBe('src/app.tsx')
    expect(parseMentionTrigger('@mention_wiring-and-chips.test.tsx')?.query).toBe(
      'mention_wiring-and-chips.test.tsx',
    )
  })

  it('词断了(尾部有空白)就不再是触发态 —— 不误开浮层', () => {
    expect(parseMentionTrigger('@安全审计专家 帮我看这个')).toBeNull()
  })
})

describe('选中后的替换:整段中文名一起顶掉', () => {
  it('@安 + 选「安全审计专家」 ⇒ 正文只剩完整名字和尾空格', () => {
    expect(replaceTrailingTrigger('@安', '@', '@安全审计专家 ')).toBe('@安全审计专家 ')
  })

  it('前置文字保留', () => {
    expect(replaceTrailingTrigger('帮我看 @前', '@', '@前端开发专家 ')).toBe('帮我看 @前端开发专家 ')
  })

  it('sigil 不匹配时原样返回(不静默改正文)', () => {
    expect(replaceTrailingTrigger('@安', '#', '#Codebase ')).toBe('@安')
  })
})
