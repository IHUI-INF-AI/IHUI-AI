// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
/**
 * 扩编套件五语言守卫（2026-12-29）：
 * 5 套班组 / 25 个岗位 / 提示词按当前语言输出；任一种语言建过的岗位跨语言都判在位；
 * 缺词条或不传翻译器回落旧中文，不把词条键给用户。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EXPAND_PROMPT,
  MASTER_EXPAND_KITS,
  buildExpandPrompt,
  buildKitRoleDefinition,
  buildTeamRoleDefinition,
  expandRoleAliases,
  firstOrderPrompt,
  isExpandRoleOnDuty,
  kitExistingNames,
  kitMissingRoles,
  localizeExpandKits,
  withSafetyBoundary,
  type MasterTextFn,
} from '../index'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function load(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as { master: { expandKit: Record<string, unknown> } }
}

function translatorFor(locale: string): MasterTextFn {
  const dict = load(locale)
  return (key, values) => {
    let node: unknown = dict
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    if (typeof node !== 'string') return key
    if (!values) return node
    return node.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))
  }
}

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [prefix]
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    flattenKeys(v, prefix ? `${prefix}.${k}` : k),
  )
}

describe('expand kits i18n', () => {
  it('五语言 92 个词条路径完全对齐', () => {
    const counts = LOCALES.map((locale) => flattenKeys(load(locale).master.expandKit).sort())
    for (let i = 1; i < counts.length; i += 1) expect(counts[i]).toEqual(counts[0])
    expect(counts[0]!.length).toBe(92)
  })

  it('简中视图与规范常量逐字段一致', () => {
    const localized = localizeExpandKits(translatorFor('zh-CN'))
    expect(localized).toEqual(MASTER_EXPAND_KITS)
  })

  it('各语言按当前语言生成班组、岗位与带安全边界的系统提示词', () => {
    const zhKits = MASTER_EXPAND_KITS
    for (const locale of LOCALES) {
      const t = translatorFor(locale)
      const kits = localizeExpandKits(t)
      expect(kits).toHaveLength(5)
      for (let k = 0; k < kits.length; k += 1) {
        const kit = kits[k]!
        const canonical = zhKits[k]!
        expect(kit.id, `${locale}.${kit.id}`).toBe(canonical.id)
        expect(kit.roles).toHaveLength(5)
        expect(kit.name.trim().length).toBeGreaterThan(0)
        expect(kit.name, `${locale}.${kit.id}.name`).not.toContain('master.')
        if (locale !== 'zh-CN') expect(kit.name).not.toBe(canonical.name)
        for (let r = 0; r < kit.roles.length; r += 1) {
          const role = kit.roles[r]!
          const canonicalRole = canonical.roles[r]!
          expect(role.key).toBe(canonicalRole.key)
          expect(role.role).toBe(canonicalRole.role)
          expect(role.systemPrompt).not.toContain('master.expandKit')
          expect(role.systemPrompt).toContain(role.displayName)
          expect(role.displayName, `${locale}.${role.key}`).not.toContain('master.')
          expect(role.summary, `${locale}.${role.key}`).not.toContain('master.')
          expect(expandRoleAliases(role), `${locale}.${role.key}`).toContain(role.displayName)
          if (locale !== 'zh-CN') {
            if (locale !== 'zh-TW') {
              expect(role.displayName).not.toBe(canonicalRole.displayName)
            }
            expect(role.systemPrompt).not.toBe(canonicalRole.systemPrompt)
          }
        }
      }
    }
    const en = localizeExpandKits(translatorFor('en'))
    expect(en[0]!.roles[0]!.systemPrompt).toContain('Topic Planner')
    expect(en[0]!.roles[0]!.systemPrompt).toContain('external sending')
    const ja = localizeExpandKits(translatorFor('ja'))
    expect(ja[1]!.name).toContain('EC')
    expect(ja[1]!.roles[0]!.systemPrompt).toContain('社長')
  })

  it('任一种语言建过的岗位跨语言都判在位，不重复建岗', () => {
    const en = localizeExpandKits(translatorFor('en'))
    const zh = localizeExpandKits(translatorFor('zh-CN'))
    const fromEnglish = kitExistingNames([{ title: en[0]!.roles[0]!.displayName }])
    expect(isExpandRoleOnDuty(zh[0]!.roles[0]!, fromEnglish)).toBe(true)
    expect(kitMissingRoles(zh[0]!, fromEnglish)).toHaveLength(4)

    const fromChinese = kitExistingNames([{ title: zh[0]!.roles[0]!.displayName }])
    expect(kitMissingRoles(en[0]!, fromChinese)).toHaveLength(4)

    const fromJapanese = kitExistingNames([{ title: 'EC販売チーム' }])
    expect(kitMissingRoles(zh[0]!, fromJapanese)).toHaveLength(5)
  })

  it('扩编话术、首单话术、安全边界与拆岗位默认描述跟随语言', () => {
    for (const locale of LOCALES) {
      const t = translatorFor(locale)
      expect(buildExpandPrompt(t), locale).not.toContain('master.expandKit')
      if (locale !== 'zh-CN') expect(buildExpandPrompt(t), locale).not.toBe(EXPAND_PROMPT)
      expect(buildExpandPrompt(t).length, locale).toBeGreaterThan(20)
      const first = firstOrderPrompt(['岗位甲', '岗位乙'], t)
      expect(first, locale).not.toContain('master.expandKit')
      expect(first, locale).toContain('岗位甲')
      expect(first, locale).not.toContain('{names}')
      const added = withSafetyBoundary('Write a plan', t)
      expect(added, locale).not.toContain('master.expandKit')
      expect(added, locale).toContain('Write a plan')
      expect(withSafetyBoundary(added, t), locale).toBe(added)
      const teamBody = buildTeamRoleDefinition(
        { displayName: 'Analyst', role: 'custom', goal: '', systemPrompt: 'Do research' },
        t,
      )
      expect(teamBody.description, locale).not.toContain('master.expandKit')
      expect(teamBody.description, locale).toContain('Analyst')
      expect(teamBody.systemPrompt, locale).not.toContain('master.expandKit')
    }
  })

  it('不传翻译器或局部缺词条回落旧中文且不泄露词条键', () => {
    expect(buildExpandPrompt()).toBe(EXPAND_PROMPT)
    expect(localizeExpandKits()).toEqual(MASTER_EXPAND_KITS)
    expect(localizeExpandKits((key) => key)).toEqual(MASTER_EXPAND_KITS)
    const first = firstOrderPrompt(['选题策划'])
    expect(first).toContain('选题策划')
    expect(withSafetyBoundary('帮我写方案')).toBe(withSafetyBoundary('帮我写方案'))
    expect(withSafetyBoundary('帮我写方案')).toContain('交老板在页面上确认')
    expect(
      buildTeamRoleDefinition({ displayName: 'X', role: 'custom', goal: '', systemPrompt: 'P' })
        .description,
    ).toContain('按经营目标自动拆出的岗位')
    const partial: MasterTextFn = (key) =>
      key === 'master.expandKit.kits.content-studio.name' ? 'Partial Studio' : key
    const partialKits = localizeExpandKits(partial)
    expect(partialKits[0]!.name).toBe('Partial Studio')
    expect(partialKits[0]!.roles[0]!.displayName).toBe('选题策划')
    expect(partialKits[0]!.roles[0]!.systemPrompt).toBe(
      MASTER_EXPAND_KITS[0]!.roles[0]!.systemPrompt,
    )
    expect(buildKitRoleDefinition(partialKits[0]!.roles[0]!).systemPrompt).not.toContain('master.')
  })
})
