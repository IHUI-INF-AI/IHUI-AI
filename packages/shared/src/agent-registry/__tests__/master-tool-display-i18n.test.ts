// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { getMasterToolDisplayName, MASTER_TOOL_ACTION_KEYS } from '../view'

/**
 * 总管工具动作名的共享词库守卫（2026-12-29 立）。
 *
 * 此前移动端/小程序总管对话里工具回执折叠条写死中文动作名，切英日韩繁仍是中文；
 * 现在统一走 `master.chatFeed.tool*`，逐语言钉死真文案。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const FALLBACK_KEY = 'toolCallFallback'
const KEYS = [...new Set([...Object.values(MASTER_TOOL_ACTION_KEYS), FALLBACK_KEY])]

function loadChatFeed(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  const parsed = JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { chatFeed?: Record<string, unknown> }
  }
  return parsed.master?.chatFeed ?? {}
}

describe('masterToolDisplayName 多语言守卫', () => {
  it('五个语言包都提供工具动作与兜底真文案', () => {
    for (const locale of LOCALES) {
      const feed = loadChatFeed(locale)
      for (const key of KEYS) {
        const value = feed[key]
        expect(typeof value, `${locale} ${key}`).toBe('string')
        expect((value as string).trim().length, `${locale} ${key}`).toBeGreaterThan(0)
        expect(value, `${locale} ${key}`).not.toBe(key)
      }
    }
  })

  it('已知工具走对应词条，未登记工具走兜底词条', () => {
    const seen: string[] = []
    const translate = (key: string) => {
      seen.push(key)
      return `translated:${key}`
    }
    expect(getMasterToolDisplayName('agent_ops', translate)).toBe(
      'translated:master.chatFeed.toolAgentOps',
    )
    expect(getMasterToolDisplayName('unknown_tool', translate)).toBe(
      'translated:master.chatFeed.toolCallFallback',
    )
    expect(getMasterToolDisplayName(null, translate)).toBe(
      'translated:master.chatFeed.toolCallFallback',
    )
    expect(seen).toEqual([
      'master.chatFeed.toolAgentOps',
      'master.chatFeed.toolCallFallback',
      'master.chatFeed.toolCallFallback',
    ])
  })
})
