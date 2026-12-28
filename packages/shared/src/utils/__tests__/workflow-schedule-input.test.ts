// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import {
  buildWorkflowIntervalTriggerConfig,
  hasWorkflowScheduleRule,
  parseWorkflowScheduleInterval,
  workflowScheduleIntervalText,
} from '../workflow-schedule-input'

describe('workflow-schedule-input 定时配置输入', () => {
  it('只接受 1-43200 的整数分钟', () => {
    expect(parseWorkflowScheduleInterval('30')).toEqual({ ok: true, minutes: 30 })
    expect(parseWorkflowScheduleInterval(' 1 ')).toEqual({ ok: true, minutes: 1 })
    expect(parseWorkflowScheduleInterval('')).toEqual({ ok: false, reason: 'empty' })
    expect(parseWorkflowScheduleInterval('0')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseWorkflowScheduleInterval('1.5')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseWorkflowScheduleInterval('43201')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseWorkflowScheduleInterval('-5')).toEqual({ ok: false, reason: 'invalid' })
  })

  it('从已有配置提取间隔并识别高级规则', () => {
    expect(workflowScheduleIntervalText({ intervalMinutes: 45 })).toBe('45')
    expect(workflowScheduleIntervalText({ everyMinutes: 15 })).toBe('15')
    expect(workflowScheduleIntervalText({ cron: '0 9 * * 1-5' })).toBe('')
    expect(hasWorkflowScheduleRule({ cron: '0 9 * * 1-5' })).toBe(true)
    expect(hasWorkflowScheduleRule({ intervalMinutes: 15 })).toBe(true)
    expect(hasWorkflowScheduleRule({})).toBe(false)
    expect(hasWorkflowScheduleRule(null)).toBe(false)
  })

  it('新间隔会替换旧定时规则但保留上下文与超时', () => {
    const next = buildWorkflowIntervalTriggerConfig(
      {
        cron: '0 9 * * 1-5',
        hour: 9,
        context: { source: 'manual-page' },
        timeout: 60_000,
      },
      20,
    )
    expect(next).toEqual({
      intervalMinutes: 20,
      context: { source: 'manual-page' },
      timeout: 60_000,
    })
    expect(next).not.toHaveProperty('cron')
    expect(next).not.toHaveProperty('hour')
  })
})
