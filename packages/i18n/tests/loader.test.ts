// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D101 loader 集成:translate() 经 ICU 路径渲染四形,无 params 也进 ICU(不吐语法原文)。

import { describe, expect, it } from 'vitest'

import {
  createMissingKeyReporter,
  getMessagesForLocale,
  getValueByPath,
  mergeMessages,
  resolveList,
  runtimeFallbackText,
  translate,
} from '../src/loader'
import type { Locale, Messages } from '../src/types'

const MESSAGES: Messages = {
  taskStatus: {
    syncState: '{state, select, running {RUN} completed {DONE} other {PEND}}',
  },
  plain: '你好{name}',
  list: ['a', 'b'],
}

describe('translate', () => {
  it('select 经 ICU 渲染', () => {
    expect(translate(MESSAGES, 'taskStatus.syncState', { params: { state: 'running' } })).toBe(
      'RUN',
    )
    expect(
      translate(MESSAGES, 'taskStatus.syncState', {
        params: { state: 'completed' },
        locale: 'en',
      }),
    ).toBe('DONE')
  })

  it('无 params 也走 ICU:不把语法原文吐给用户', () => {
    expect(translate(MESSAGES, 'taskStatus.syncState')).toBe('PEND')
  })

  it('普通插值保持旧行为', () => {
    expect(translate(MESSAGES, 'plain', { params: { name: 'IHUI' } })).toBe('你好IHUI')
    expect(translate(MESSAGES, 'plain')).toBe('你好{name}')
  })

  it('缺键默认仍回 key;fallback 生效;readableFallback 开启后回可读文案', () => {
    expect(translate(MESSAGES, 'no.such.key')).toBe('no.such.key')
    expect(translate(MESSAGES, 'no.such.key', { fallback: MESSAGES })).toBe('no.such.key')
    expect(
      translate({}, 'taskStatus.syncState', {
        fallback: MESSAGES,
        params: { state: 'running' },
      }),
    ).toBe('RUN')
    expect(translate(MESSAGES, 'no.such.key', { readableFallback: true, locale: 'en' })).toBe(
      'Text unavailable',
    )
  })
})

describe('运行期缺键可读兜底与轻量日志', () => {
  const PACK: Messages = {
    common: { textUnavailable: 'Text unavailable' },
    ok: 'Hello',
  }

  it('按当前词库 → fallback → 内置五语种硬兜底依次取可读文案', () => {
    expect(runtimeFallbackText(PACK, undefined, 'en')).toBe('Text unavailable')
    expect(runtimeFallbackText({}, PACK, 'ja')).toBe('Text unavailable')
    expect(runtimeFallbackText({}, undefined, 'ja')).toBe('テキストを表示できません')
    expect(runtimeFallbackText({}, undefined, 'ko')).toBe('텍스트를 표시할 수 없습니다')
    expect(runtimeFallbackText({}, undefined, 'zh-TW')).toBe('文案暫不可用')
    expect(runtimeFallbackText({}, undefined, 'fr-FR')).toBe('文案暂不可用')
  })

  it('readableFallback + onMissingKey:缺键且 fallback 也没有才报一次并去重', () => {
    const logs: string[] = []
    const reporter = createMissingKeyReporter('unit', { log: (line) => logs.push(line) })
    const opts = { fallback: PACK, readableFallback: true, onMissingKey: reporter, locale: 'en' }

    expect(translate(PACK, 'no.such.key', opts)).toBe('Text unavailable')
    expect(translate(PACK, 'no.such.key', { ...opts, params: { a: 1 } })).toBe('Text unavailable')
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('unit/en')
    expect(logs[0]).toContain('no.such.key')

    // 同键换语种是另一条缺键，单独记；已有译文时完全不报
    expect(translate(PACK, 'no.such.key', { ...opts, locale: 'ja' })).toBe('Text unavailable')
    expect(logs).toHaveLength(2)
    expect(translate(PACK, 'ok', opts)).toBe('Hello')
    expect(logs).toHaveLength(2)

    // 兼容既有动态模板键:带占位符的 key 仍按原文插值,不算缺键也不记日志
    expect(translate(PACK, 'hello {{name}}', { ...opts, params: { name: 'IHUI' } })).toBe(
      'hello IHUI',
    )
    expect(logs).toHaveLength(2)
  })

  it('createMissingKeyReporter 封顶并可通过 log 注入输出', () => {
    const logs: string[] = []
    const reporter = createMissingKeyReporter('cap', { maxKeys: 2, log: (l) => logs.push(l) })
    reporter('a', 'en')
    reporter('a', 'en')
    reporter('b', 'en')
    reporter('c', 'en')
    expect(logs).toHaveLength(2)
  })
})

describe('loader 工具函数', () => {
  it('getValueByPath 点分查找', () => {
    expect(getValueByPath(MESSAGES, 'taskStatus.syncState')).toContain('select')
    expect(getValueByPath(MESSAGES, 'no.key')).toBeUndefined()
    expect(getValueByPath(null, 'a')).toBeUndefined()
  })

  it('mergeMessages 深合并,端 override 优先', () => {
    const merged = mergeMessages({ a: { x: '1', y: '2' }, keep: 'k' }, { a: { y: 'override' } })
    expect(merged).toEqual({ a: { x: '1', y: 'override' }, keep: 'k' })
  })

  it('getMessagesForLocale 缺语言回 zh-CN;resolveList 只收字符串数组', () => {
    const packs = { 'zh-CN': MESSAGES, en: {} } as Record<'zh-CN' | 'en', Messages>
    expect(getMessagesForLocale('zh-CN', packs)).toBe(MESSAGES)
    expect(resolveList(MESSAGES, 'list')).toEqual(['a', 'b'])
    expect(resolveList(MESSAGES, 'plain')).toEqual([])
  })

  // DBG-28(2026-11-11 bug-hunt)回归锁:zh-CN 表也缺失时不得返回 undefined
  // (类型标注是 Messages,调用方按对象取键会直接崩)。
  it('DBG-28: 请求语言与 zh-CN 兜底均缺失时返回空 Messages 而非 undefined', () => {
    const packs = { en: MESSAGES } as unknown as Record<Locale, Messages>
    const got = getMessagesForLocale('ja', packs)
    expect(got).toBeDefined()
    expect(got).toEqual({})
    expect(translate(got, 'any.key')).toBe('any.key')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
