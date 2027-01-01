// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { buildRunFollowupText } from '../run-followup'

/**
 * 任务跟进文案多语言守卫（2026-12-29 立）。
 *
 * 失败任务的「原样重试 / 换人重跑 / 我接手」与已结束任务的「复盘」原先写死中文，
 * Web / RN / 小程序切英日韩繁时预填给总管的仍是中文；现统一走 `master.followup.*`。
 */
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const KEYS = [
  'defaultAgent',
  'missingGoal',
  'reasonSuffix',
  'retry',
  'reassign',
  'modify',
  'takeover',
  'recap',
  'statusSucceeded',
  'statusFailed',
  'statusCanceled',
  'statusTimeout',
  'statusBlocked',
  'statusEnded',
  'durationSec',
  'durationMinSec',
  'artifacts',
] as const

function loadFollowup(locale: (typeof LOCALES)[number]) {
  const url = new URL(`../../../../i18n/messages/shared/${locale}.json`, import.meta.url)
  const parsed = JSON.parse(readFileSync(url, 'utf8')) as {
    master?: { followup?: Record<string, unknown> }
  }
  return parsed.master?.followup ?? {}
}

describe('run-followup 多语言守卫', () => {
  it('五个语言包都提供任务跟进十七个真文案键', () => {
    for (const locale of LOCALES) {
      const followup = loadFollowup(locale)
      for (const key of KEYS) {
        const value = followup[key]
        expect(typeof value, `${locale} ${key}`).toBe('string')
        expect((value as string).trim().length, `${locale} ${key}`).toBeGreaterThan(0)
        expect(value, `${locale} ${key}`).not.toBe(`master.followup.${key}`)
      }
    }
  })

  it('四个动作模板都保留各自占位符', () => {
    for (const locale of LOCALES) {
      const f = loadFollowup(locale)
      expect(String(f.retry), `${locale} retry`).toContain('{name}')
      expect(String(f.retry), `${locale} retry`).toContain('{reason}')
      expect(String(f.retry), `${locale} retry`).toContain('{goal}')
      expect(String(f.reassign), `${locale} reassign`).toContain('{goal}')
      expect(String(f.modify), `${locale} modify`).toContain('{name}')
      expect(String(f.modify), `${locale} modify`).toContain('{reason}')
      expect(String(f.modify), `${locale} modify`).toContain('{goal}')
      expect(String(f.takeover), `${locale} takeover`).toContain('{name}')
      expect(String(f.recap), `${locale} recap`).toContain('{status}')
      expect(String(f.recap), `${locale} recap`).toContain('{duration}')
      expect(String(f.recap), `${locale} recap`).toContain('{artifacts}')
      expect(String(f.durationMinSec), `${locale} durationMinSec`).toContain('{minutes}')
      expect(String(f.artifacts), `${locale} artifacts`).toContain('{count}')
    }
  })

  it('改要求时把新要求写进指令，而不是带原目标', () => {
    const calls: Array<[string, Record<string, string | number> | undefined]> = []
    const translate = (key: string, params?: Record<string, string | number>) => {
      calls.push([key, params])
      return key === 'master.followup.modify' ? String(params?.goal ?? '') : `[${key}]`
    }
    const text = buildRunFollowupText(
      'modify',
      {
        runId: 'run-1',
        definitionName: '数据助手',
        goal: '整理三季度数据',
        revisedGoal: '整理四季度的数据并加上同比',
        errorMessage: '模型超时',
      },
      translate,
    )
    expect(text).toBe('整理四季度的数据并加上同比')
    expect(calls).toContainEqual([
      'master.followup.modify',
      expect.objectContaining({
        name: '数据助手',
        reason: '[master.followup.reasonSuffix]',
        goal: '整理四季度的数据并加上同比',
      }),
    ])
  })

  it('传入翻译器时按当前语言取词并代入任务数字', () => {
    const calls: Array<[string, Record<string, string | number> | undefined]> = []
    const translate = (key: string, params?: Record<string, string | number>) => {
      calls.push([key, params])
      return `[${key}]`
    }
    const text = buildRunFollowupText(
      'recap',
      {
        runId: 'run-1',
        definitionName: '数据助手',
        goal: '整理三季度数据',
        status: 'succeeded',
        artifactCount: 2,
        startedAt: '2026-12-22T01:00:00.000Z',
        endedAt: '2026-12-22T01:02:35.000Z',
      },
      translate,
    )
    expect(text).toBe('[master.followup.recap]')
    const recap = calls.find(([key]) => key === 'master.followup.recap')?.[1]
    expect(recap).toMatchObject({
      name: '数据助手',
      goal: '整理三季度数据',
      status: '[master.followup.statusSucceeded]',
      duration: '[master.followup.durationMinSec]',
      artifacts: '[master.followup.artifacts]',
    })
    expect(calls).toContainEqual(['master.followup.durationMinSec', { minutes: 2, seconds: 35 }])
    expect(calls).toContainEqual(['master.followup.artifacts', { count: 2 }])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
