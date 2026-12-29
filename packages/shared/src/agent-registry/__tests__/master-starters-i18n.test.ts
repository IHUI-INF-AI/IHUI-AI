// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { getMasterStarterPrompts, MASTER_STARTER_PROMPT_KEYS } from '../master-starters'

/**
 * 总管空态三句开口示例的共享词库守卫（2026-12-29 立）。
 *
 * 此前三句写死在代码里，RN/小程序切到英日韩繁仍显示中文；现在三端都走
 * `master.starters.*`。漏任一语言键时 t() 会把键名原样显示出来，这里逐语言钉死。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function loadLocale(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { starters?: Record<string, unknown> }
  }
}

describe('master-starters 多语言守卫', () => {
  it('五个语言包都提供三句真文案，不能缺键或把键名当文案', () => {
    for (const locale of LOCALES) {
      const starters = loadLocale(locale).master?.starters ?? {}
      for (const fullKey of MASTER_STARTER_PROMPT_KEYS) {
        const key = fullKey.split('.').pop() ?? fullKey
        const value = starters[key]
        expect(typeof value, `${locale} ${fullKey}`).toBe('string')
        expect((value as string).trim().length, `${locale} ${fullKey}`).toBeGreaterThan(0)
        expect(value, `${locale} ${fullKey}`).not.toBe(fullKey)
      }
    }
  })

  it('按调用顺序把三条键交给当前语言翻译器', () => {
    const seen: string[] = []
    const prompts = getMasterStarterPrompts((key) => {
      seen.push(key)
      return `translated:${key}`
    })
    expect(seen).toEqual([...MASTER_STARTER_PROMPT_KEYS])
    expect(prompts).toEqual(MASTER_STARTER_PROMPT_KEYS.map((key) => `translated:${key}`))
  })
})
