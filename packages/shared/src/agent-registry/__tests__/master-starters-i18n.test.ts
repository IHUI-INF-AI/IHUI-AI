// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  getMasterStarterPromptItems,
  getMasterStarterPrompts,
  MASTER_STARTER_PROMPT_KEYS,
  MASTER_STARTER_SPECS,
} from '../master-starters'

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
  it('五个语言包都提供三句真文案，且每句都有独立短标签', () => {
    for (const locale of LOCALES) {
      const starters = loadLocale(locale).master?.starters ?? {}
      for (const { promptKey, labelKey } of MASTER_STARTER_SPECS) {
        const promptName = promptKey.split('.').pop() ?? promptKey
        const labelName = labelKey.split('.').pop() ?? labelKey
        const value = starters[promptName]
        const label = starters[labelName]
        expect(typeof value, `${locale} ${promptKey}`).toBe('string')
        expect((value as string).trim().length, `${locale} ${promptKey}`).toBeGreaterThan(0)
        expect(value, `${locale} ${promptKey}`).not.toBe(promptKey)
        expect(typeof label, `${locale} ${labelKey}`).toBe('string')
        expect((label as string).trim().length, `${locale} ${labelKey}`).toBeGreaterThan(0)
        expect(label, `${locale} ${labelKey}`).not.toBe(labelKey)
        expect(label, `${locale} ${labelKey}`).not.toBe(value)
        // 中文简繁与日韩看得见的标签控制在 2-3 个字；英文用单个短词。
        if (locale !== 'en')
          expect((label as string).length, `${locale} ${labelKey}`).toBeLessThanOrEqual(3)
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

  it('短标签与完整示例成对返回，点按钮仍能拿到完整句子', () => {
    const items = getMasterStarterPromptItems((key) => `translated:${key}`)
    expect(items).toEqual(
      MASTER_STARTER_SPECS.map(({ labelKey, promptKey }) => ({
        label: `translated:${labelKey}`,
        prompt: `translated:${promptKey}`,
      })),
    )
  })
})
