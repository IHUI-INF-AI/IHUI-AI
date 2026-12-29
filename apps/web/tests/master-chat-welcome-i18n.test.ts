// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 总管空态九句引导（master-chat-welcome.tsx）的标签键与提示词键必须在五语言词库里都有真值。
 *
 * 2026-12-29 立：此前 PROMPTS 引用了 welcomeTryPrompt / welcomeWriterPrompt 等 8 个提示词键，
 * 但五语言词库只写了短标签、没写提示词，next-intl 找不到键时把键名本身当文案发给了总管
 * （点「建一个写手」实际发出去的是字符串 welcomeWriterPrompt）。这里直接从组件源码抽键名，
 * 新增一句引导忘了补词库时立刻点名。
 */
const WEB_ROOT = join(process.cwd(), '..', '..', 'packages', 'i18n', 'messages', 'web')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const WELCOME_SOURCE = readFileSync(
  join(process.cwd(), 'src', 'components', 'master', 'master-chat-welcome.tsx'),
  'utf8',
)

const labelKeys = [...WELCOME_SOURCE.matchAll(/labelKey: '([^']+)'/g)].map((m) => m[1])
const promptKeys = [...WELCOME_SOURCE.matchAll(/promptKey: '([^']+)'/g)].map((m) => m[1])

describe('总管空态引导词库完整性', () => {
  it('组件源码里抽得到成对的标签键与提示词键', () => {
    expect(labelKeys.length).toBeGreaterThanOrEqual(8)
    expect(promptKeys.length).toBe(labelKeys.length)
  })

  for (const locale of LOCALES) {
    it(`${locale} 中每个引导标签与提示词都有真文案`, () => {
      const web = JSON.parse(readFileSync(join(WEB_ROOT, `${locale}.json`), 'utf8')) as {
        masterChat?: Record<string, unknown>
      }
      const masterChat = web.masterChat ?? {}
      for (const key of [...labelKeys, ...promptKeys]) {
        const value = masterChat[key]
        expect(typeof value, `${locale} 缺键 masterChat.${key}`).toBe('string')
        expect(
          (value as string).trim().length,
          `${locale} 的 masterChat.${key} 是空值`,
        ).toBeGreaterThan(0)
        expect(value, `${locale} 的 masterChat.${key} 把键名当文案`).not.toBe(key)
      }
    })
  }
})
