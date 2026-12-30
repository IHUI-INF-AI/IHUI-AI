// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
/**
 * 首次上手样板与 7×24 常驻开工话术五语言守卫（2026-12-29）：
 * 传翻译器按当前语言输出；不传/缺词条回落旧中文；常驻标题、备注、岗位提示词与安全边界同步本地化。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ALWAYS_ON_TITLE_PREFIX,
  buildAlwaysOnSchedule,
  buildAlwaysOnTitlePrefix,
  buildOnboardingDemoPrompt,
  buildOnboardingDemoTitle,
  ONBOARDING_DEMO_PROMPT,
  ONBOARDING_DEMO_TITLE,
  type MasterTextFn,
} from '../index'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const ONBOARDING_KEYS = ['demoTitle', 'demoPrompt'] as const
const ALWAYS_ON_KEYS = [
  'titlePrefix',
  'safetyTail',
  'dutyBrief',
  'defaultDuty',
  'defaultTeamName',
  'defaultGoal',
  'titlePattern',
  'note',
  'teamTask',
] as const

function load(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as {
    master: {
      onboarding: Record<string, string>
      alwaysOn: Record<string, string>
    }
  }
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

describe('onboarding & always-on text i18n', () => {
  it('五语言词条对齐且非空', () => {
    for (const locale of LOCALES) {
      const { onboarding, alwaysOn } = load(locale).master
      for (const key of ONBOARDING_KEYS) {
        expect(typeof onboarding[key], `${locale}.onboarding.${key}`).toBe('string')
        expect(onboarding[key]!.trim().length, `${locale}.onboarding.${key}`).toBeGreaterThan(0)
      }
      for (const key of ALWAYS_ON_KEYS) {
        expect(typeof alwaysOn[key], `${locale}.alwaysOn.${key}`).toBe('string')
        expect(alwaysOn[key]!.trim().length, `${locale}.alwaysOn.${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('简中视图与原规范常量逐字一致，其余语言按当前语言输出且不泄露词条键', () => {
    const zh = translatorFor('zh-CN')
    expect(buildOnboardingDemoTitle(zh)).toBe(ONBOARDING_DEMO_TITLE)
    expect(buildOnboardingDemoPrompt(zh)).toBe(ONBOARDING_DEMO_PROMPT)
    expect(buildAlwaysOnTitlePrefix(zh)).toBe(ALWAYS_ON_TITLE_PREFIX)

    for (const locale of LOCALES) {
      const t = translatorFor(locale)
      const title = buildOnboardingDemoTitle(t)
      const prompt = buildOnboardingDemoPrompt(t)
      expect(title, locale).not.toContain('master.')
      expect(prompt, locale).not.toContain('master.')
      expect(prompt.split('\n'), locale).toHaveLength(6)
      expect(title, locale).toBe(load(locale).master.onboarding.demoTitle)
      const payload = buildAlwaysOnSchedule(
        {
          teamName: '内容组',
          goal: '每天产出内容',
          members: [
            { name: '写手', duty: '写稿' },
            { name: '运营', duty: '复盘数据' },
          ],
        },
        t,
      )!
      expect(payload.title, locale).toContain(buildAlwaysOnTitlePrefix(t))
      expect(payload.title, locale).not.toContain('master.')
      expect(payload.text, locale).not.toContain('master.')
      expect(payload.task, locale).not.toContain('master.')
      for (const agent of payload.agents ?? []) {
        expect(agent.goal, locale).not.toContain('master.')
        expect(agent.goal, locale).toContain(load(locale).master.alwaysOn.safetyTail)
      }
      expect(payload.task, locale).toContain(load(locale).master.alwaysOn.safetyTail)
    }

    expect(buildOnboardingDemoTitle(translatorFor('en'))).toBe('Run the one-person company demo')
    expect(buildOnboardingDemoPrompt(translatorFor('en'))).toContain('actually do four steps')
    const en = buildAlwaysOnSchedule(
      {
        teamName: 'Content Team',
        goal: 'Ship daily posts',
        members: [{ name: 'Writer', duty: 'Draft posts' }],
      },
      translatorFor('en'),
    )!
    expect(en.title.startsWith('24/7 always-on shift')).toBe(true)
    expect(en.text).toContain('24/7 always-on shift started')
    expect(en.task).toContain('Draft posts')
    expect(en.task).toContain('do not execute them directly')
    expect(buildAlwaysOnTitlePrefix(translatorFor('ja'))).toBe('24時間365日常駐')
    expect(buildAlwaysOnTitlePrefix(translatorFor('ko'))).toBe('24시간 상시 운영')
  })

  it('英文/韩文安全边界与正文之间补空格，中文不补', () => {
    const enTail = load('en').master.alwaysOn.safetyTail ?? ''
    const koTail = load('ko').master.alwaysOn.safetyTail
    const en = buildAlwaysOnSchedule(
      { members: [{ name: 'Writer', duty: 'Draft posts' }] },
      translatorFor('en'),
    )!
    expect(en.task.endsWith(` ${enTail}`)).toBe(true)
    expect(en.task).not.toContain(`.${enTail}`)
    const ko = buildAlwaysOnSchedule(
      { members: [{ name: '작가', duty: '원고 작성' }] },
      translatorFor('ko'),
    )!
    expect(ko.task.endsWith(` ${koTail}`)).toBe(true)
    const zh = buildAlwaysOnSchedule({ members: [{ name: '写手', duty: '写稿' }] })!
    expect(zh.task.endsWith('不直接执行。')).toBe(true)
    expect(zh.task).not.toContain('。 涉及')
  })

  it('英文默认班组名、目标与空职责提示词也按当前语言生成', () => {
    const payload = buildAlwaysOnSchedule(
      { members: [{ name: 'Writer', duty: '   ' }] },
      translatorFor('en'),
    )!
    expect(payload.title).toContain('New team')
    expect(payload.task).toContain('Own the day-to-day work of the "Writer" role')
    expect(payload.task).toContain('Daily operations for New team')
  })

  it('已写安全边界的职责不重复追加；超长截断后仍保留边界', () => {
    const enTail = load('en').master.alwaysOn.safetyTail ?? ''
    const payload = buildAlwaysOnSchedule(
      {
        teamName: 'Long Team'.repeat(20),
        goal: 'Goal '.repeat(300),
        members: [
          { name: 'Writer', duty: `Draft posts. ${enTail}` },
          { name: 'Editor', duty: 'Review '.repeat(900) },
        ],
      },
      translatorFor('en'),
    )!
    expect(payload.title.length).toBeLessThanOrEqual(80)
    expect(payload.task.length).toBeLessThanOrEqual(500)
    expect(payload.text.length).toBeLessThanOrEqual(500)
    expect(payload.task.endsWith(enTail)).toBe(true)
    for (const agent of payload.agents ?? []) {
      expect(agent.goal.length).toBeLessThanOrEqual(4000)
    }
    expect(payload.task.endsWith(enTail)).toBe(true)
    expect(payload.agents![0]!.goal.split(enTail)).toHaveLength(2)
    expect(payload.agents![1]!.goal.endsWith(enTail)).toBe(true)
  })

  it('不传翻译器或局部缺词条时回落旧中文，不把词条键给用户', () => {
    expect(buildOnboardingDemoTitle()).toBe(ONBOARDING_DEMO_TITLE)
    expect(buildOnboardingDemoPrompt()).toBe(ONBOARDING_DEMO_PROMPT)
    const missing: MasterTextFn = (key) => key
    expect(buildOnboardingDemoTitle(missing)).toBe(ONBOARDING_DEMO_TITLE)
    expect(buildOnboardingDemoPrompt(missing)).toBe(ONBOARDING_DEMO_PROMPT)
    expect(buildAlwaysOnTitlePrefix(missing)).toBe(ALWAYS_ON_TITLE_PREFIX)

    const input = {
      teamName: '内容组',
      goal: '每天产出内容',
      members: [
        { name: '写手', duty: '写稿' },
        { name: '运营', duty: '复盘数据' },
      ],
    }
    expect(buildAlwaysOnSchedule(input, missing)).toEqual(buildAlwaysOnSchedule(input))
    const partial: MasterTextFn = (key) => (key === 'master.alwaysOn.titlePrefix' ? 'P' : key)
    const payload = buildAlwaysOnSchedule(input, partial)!
    expect(payload.title.startsWith('P运转 · 内容组')).toBe(true)
    expect(payload.text).toContain('已开启 7×24 常驻运转')
    expect(payload.text).not.toContain('master.alwaysOn')
  })
})
