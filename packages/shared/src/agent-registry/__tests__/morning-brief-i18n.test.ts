// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  MORNING_BRIEF_ALL_OK_KEY,
  MORNING_BRIEF_FAILED_KEY,
  MORNING_BRIEF_TITLE_KEY,
} from '../morning-brief'

/**
 * 总管晨报的共享词库守卫（2026-12-29 立）。
 *
 * 此前晨报标题与正文写死在代码里，Web/RN/小程序切到英日韩繁仍显示中文；
 * 现在三端都走 `master.body.morningBrief*`，逐语言钉死真文案与占位符。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const TITLE_KEYS = [MORNING_BRIEF_TITLE_KEY] as const
const BODY_KEYS = [MORNING_BRIEF_FAILED_KEY, MORNING_BRIEF_ALL_OK_KEY] as const

function loadLocale(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { body?: Record<string, unknown> }
  }
}

function readKey(locale: (typeof LOCALES)[number], fullKey: string): unknown {
  const body = loadLocale(locale).master?.body ?? {}
  return body[fullKey.split('.').pop() ?? fullKey]
}

describe('morning-brief 多语言守卫', () => {
  it('五个语言包都提供晨报标题与两段正文真文案', () => {
    for (const locale of LOCALES) {
      for (const fullKey of [...TITLE_KEYS, ...BODY_KEYS]) {
        const value = readKey(locale, fullKey)
        expect(typeof value, `${locale} ${fullKey}`).toBe('string')
        expect((value as string).trim().length, `${locale} ${fullKey}`).toBeGreaterThan(0)
        expect(value, `${locale} ${fullKey}`).not.toBe(fullKey)
      }
    }
  })

  it('带数字占位的正文两种语言形态都保留 {total}，失败版另带 {failed}', () => {
    for (const locale of LOCALES) {
      const failed = String(readKey(locale, MORNING_BRIEF_FAILED_KEY))
      const allOk = String(readKey(locale, MORNING_BRIEF_ALL_OK_KEY))
      expect(failed, `${locale} failed`).toContain('{total}')
      expect(failed, `${locale} failed`).toContain('{failed}')
      expect(allOk, `${locale} allOk`).toContain('{total}')
    }
  })
})
