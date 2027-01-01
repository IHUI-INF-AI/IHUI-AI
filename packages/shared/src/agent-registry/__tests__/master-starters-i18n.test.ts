// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  getMasterStarterPromptItems,
  getMasterStarterPrompts,
  MASTER_STARTER_ALL_SPECS,
  MASTER_STARTER_PROMPT_KEYS,
  MASTER_STARTER_ROLE_LABEL_KEYS,
  normalizeMasterStarterRole,
  resolveMasterStarterSlot,
} from '../master-starters'

/**
 * 总管开口示例（角色 + 时段场景化）的共享词库守卫（2026-12-29 立，2027-01-01 Y1-Q3-03 扩面）。
 *
 * 任何语言漏键时 t() 会把键名原样显示出来，这里逐语言逐键钉死；
 * 同时钉住三条组合规则：两条来自角色、一条来自时段。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function loadLocale(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { starters?: Record<string, unknown> }
  }
}

const shortText = (value: unknown) => typeof value === 'string' ? value : ''

describe('master-starters 多语言守卫', () => {
  it('五个语言包都提供角色、时段与每个示例的真文案和短标签', () => {
    for (const locale of LOCALES) {
      const starters = loadLocale(locale).master?.starters ?? {}
      for (const key of ['roleLabel', 'roleAria', ...Object.keys(MASTER_STARTER_ROLE_LABEL_KEYS).map((role) => MASTER_STARTER_ROLE_LABEL_KEYS[role as keyof typeof MASTER_STARTER_ROLE_LABEL_KEYS].split('.').pop() ?? '')]) {
        const roleText = starters[key]
        expect(typeof roleText, `${locale} ${key}`).toBe('string')
        expect(shortText(roleText).trim().length, `${locale} ${key}`).toBeGreaterThan(0)
        expect(roleText, `${locale} ${key}`).not.toBe(key)
      }
      for (const { promptKey, labelKey } of MASTER_STARTER_ALL_SPECS) {
        const promptName = promptKey.split('.').pop() ?? promptKey
        const labelName = labelKey.split('.').pop() ?? labelKey
        const value = starters[promptName]
        const label = starters[labelName]
        expect(typeof value, `${locale} ${promptKey}`).toBe('string')
        expect(shortText(value).trim().length, `${locale} ${promptKey}`).toBeGreaterThan(0)
        expect(value, `${locale} ${promptKey}`).not.toBe(promptKey)
        expect(typeof label, `${locale} ${labelKey}`).toBe('string')
        expect(shortText(label).trim().length, `${locale} ${labelKey}`).toBeGreaterThan(0)
        expect(label, `${locale} ${labelKey}`).not.toBe(labelKey)
        expect(label, `${locale} ${labelKey}`).not.toBe(value)
        // 中文简繁与日韩看得见的标签控制在 2-3 个字；英文用单个短词。
        if (locale !== 'en')
          expect(shortText(label).length, `${locale} ${labelKey}`).toBeLessThanOrEqual(3)
      }
      for (const roleKey of Object.values(MASTER_STARTER_ROLE_LABEL_KEYS)) {
        const name = roleKey.split('.').pop() ?? ''
        const label = starters[name]
        if (locale !== 'en') {
          expect(shortText(label).length, `${locale} ${roleKey}`).toBeLessThanOrEqual(3)
        }
      }
    }
  })

  it('时段只分早上（05:00–11:59）与傍晚（其余）两档', () => {
    expect(resolveMasterStarterSlot(5)).toBe('morning')
    expect(resolveMasterStarterSlot(9)).toBe('morning')
    expect(resolveMasterStarterSlot(11)).toBe('morning')
    expect(resolveMasterStarterSlot(12)).toBe('evening')
    expect(resolveMasterStarterSlot(18)).toBe('evening')
    expect(resolveMasterStarterSlot(2)).toBe('evening')
  })

  it('按角色和时段拼三条：两条角色专属 + 一条时段专属，切角色换前两条、切时段换第三条', () => {
    const t = (key: string) => `translated:${key}`
    const devMorning = getMasterStarterPromptItems(t, { role: 'developer', hour: 9 })
    const opsMorning = getMasterStarterPromptItems(t, { role: 'operations', hour: 9 })
    const opsEvening = getMasterStarterPromptItems(t, { role: 'operations', hour: 19 })
    expect(devMorning).toEqual([
      { label: 'translated:master.starters.developerFirstLabel', prompt: 'translated:master.starters.developerFirst' },
      { label: 'translated:master.starters.developerSecondLabel', prompt: 'translated:master.starters.developerSecond' },
      { label: 'translated:master.starters.morningLabel', prompt: 'translated:master.starters.morning' },
    ])
    expect(opsMorning.slice(0, 2).map((item) => item.prompt)).toEqual([
      'translated:master.starters.operationsFirst',
      'translated:master.starters.operationsSecond',
    ])
    expect(opsMorning.slice(0, 2).map((item) => item.prompt)).not.toEqual(
      devMorning.slice(0, 2).map((item) => item.prompt),
    )
    expect(opsMorning[2].prompt).toBe('translated:master.starters.morning')
    expect(opsEvening[2].prompt).toBe('translated:master.starters.evening')
    expect(opsEvening.slice(0, 2).map((item) => item.prompt)).toEqual(
      opsMorning.slice(0, 2).map((item) => item.prompt),
    )
  })

  it('未知角色与坏值回落开发者，不抛错', () => {
    expect(normalizeMasterStarterRole('finance')).toBe('finance')
    expect(normalizeMasterStarterRole('unknown')).toBe('developer')
    expect(normalizeMasterStarterRole(null)).toBe('developer')
    const items = getMasterStarterPromptItems((key) => key, { role: 'unknown', hour: 9 })
    expect(items).toHaveLength(3)
    expect(items[0].prompt).toBe('master.starters.developerFirst')
  })

  it('兼容旧调用：完整示例与短标签成对、键数一致', () => {
    const t = (key: string) => `translated:${key}`
    const seen: string[] = []
    const prompts = getMasterStarterPrompts((key) => {
      seen.push(key)
      return `translated:${key}`
    }, { role: 'finance', hour: 18 })
    expect(prompts).toEqual([
      'translated:master.starters.financeFirst',
      'translated:master.starters.financeSecond',
      'translated:master.starters.evening',
    ])
    expect(seen).toHaveLength(3)
    expect(MASTER_STARTER_PROMPT_KEYS).toHaveLength(8)
    expect(MASTER_STARTER_ALL_SPECS).toHaveLength(8)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
