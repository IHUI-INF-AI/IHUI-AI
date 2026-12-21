// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const LABEL_KEYS = ['streak', 'monthlyDays', 'totalDays'] as const

describe('签到页统计标签', () => {
  for (const locale of LOCALES) {
    it(`${locale} 不向共享签到屏泄漏 {count} 占位符`, () => {
      const file = resolve(
        __dirname,
        '../../..',
        'packages/i18n/messages/mobile-rn',
        `${locale}.json`,
      )
      const data = JSON.parse(readFileSync(file, 'utf8')) as {
        checkIn?: Record<string, string>
      }
      for (const key of LABEL_KEYS) {
        const label = data.checkIn?.[key]
        expect(label, `${locale} checkIn.${key}`).toBeTruthy()
        expect(label, `${locale} checkIn.${key}`).not.toContain('{count}')
      }
    })
  }
})