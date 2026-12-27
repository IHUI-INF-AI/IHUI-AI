// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fast mode 选择侧单测(2026-12-20 立)。
 */
import { describe, it, expect } from 'vitest'
import {
  isClaudeModel,
  normalizeServedServiceTier,
  isFastModeFlagOn,
  parseFastModeTier,
  resolveEffectiveServiceTier,
  resolveFastModePlan,
} from '../relay-fast-mode.js'

describe('isFastModeFlagOn', () => {
  it('1 / true / on / yes(忽略大小写与空白)算打开', () => {
    expect(isFastModeFlagOn('1')).toBe(true)
    expect(isFastModeFlagOn(' TRUE ')).toBe(true)
    expect(isFastModeFlagOn('On')).toBe(true)
    expect(isFastModeFlagOn('yes')).toBe(true)
  })

  it('空值 / 0 / false / 数组 / undefined 一律关', () => {
    expect(isFastModeFlagOn(undefined)).toBe(false)
    expect(isFastModeFlagOn('')).toBe(false)
    expect(isFastModeFlagOn('0')).toBe(false)
    expect(isFastModeFlagOn('false')).toBe(false)
    expect(isFastModeFlagOn(['1'])).toBe(false)
  })
})

describe('resolveEffectiveServiceTier', () => {
  it('客户端显式值永远优先,即使 fast 打开', () => {
    expect(resolveEffectiveServiceTier({ requested: 'default', headerValue: '1' })).toBe('default')
    expect(resolveEffectiveServiceTier({ requested: 'flex', envValue: '1' })).toBe('flex')
  })

  it('未显式指定时:请求头或环境变量打开 → priority', () => {
    expect(resolveEffectiveServiceTier({ headerValue: '1' })).toBe('priority')
    expect(resolveEffectiveServiceTier({ envValue: 'true' })).toBe('priority')
    expect(resolveEffectiveServiceTier({ headerValue: 'on' })).toBe('priority')
  })

  it('都未打开 → undefined(保持不下发 service_tier)', () => {
    expect(resolveEffectiveServiceTier({})).toBeUndefined()
    expect(resolveEffectiveServiceTier({ headerValue: '0', envValue: 'false' })).toBeUndefined()
  })
})

describe('fast mode 扩档(2026-12-21:fast / ultrafast 与 Claude speed)', () => {
  it('parseFastModeTier 识别 fast 与 ultrafast,关闭值返回 null', () => {
    expect(parseFastModeTier('1')).toBe('fast')
    expect(parseFastModeTier('fast')).toBe('fast')
    expect(parseFastModeTier('priority')).toBe('fast')
    expect(parseFastModeTier('ultrafast')).toBe('ultrafast')
    expect(parseFastModeTier('ULTRA')).toBe('ultrafast')
    expect(parseFastModeTier('fastest')).toBe('ultrafast')
    expect(parseFastModeTier('0')).toBeNull()
    expect(parseFastModeTier('')).toBeNull()
    expect(parseFastModeTier(undefined)).toBeNull()
  })

  it('isClaudeModel 只认 Claude 家族', () => {
    expect(isClaudeModel('claude-opus-5-5')).toBe(true)
    expect(isClaudeModel('anthropic/claude-sonnet-4.5')).toBe(true)
    expect(isClaudeModel('gpt-5.1')).toBe(false)
    expect(isClaudeModel(undefined)).toBe(false)
  })

  it('Claude + fast:同时下发 speed=fast 与 service_tier=priority', () => {
    const plan = resolveFastModePlan({ headerValue: '1', model: 'claude-opus-5-5' })
    expect(plan).toEqual({ tier: 'fast', serviceTier: 'priority', anthropicSpeed: 'fast' })
  })

  it('非 Claude + ultrafast:service_tier=ultrafast(不给 speed)', () => {
    const plan = resolveFastModePlan({ headerValue: 'ultrafast', model: 'gpt-5.1-codex' })
    expect(plan).toEqual({ tier: 'ultrafast', serviceTier: 'ultrafast' })
    expect(plan.anthropicSpeed).toBeUndefined()
  })

  it('请求头优先于环境变量', () => {
    const plan = resolveFastModePlan({
      headerValue: 'ultrafast',
      envValue: '1',
      model: 'gpt-5.1',
    })
    expect(plan.tier).toBe('ultrafast')
    expect(plan.serviceTier).toBe('ultrafast')
  })

  it('客户端显式 service_tier 永远优先(Claude 仍保留 speed=fast)', () => {
    const plan = resolveFastModePlan({
      headerValue: 'ultrafast',
      requestedServiceTier: 'default',
      model: 'gpt-5.1',
    })
    expect(plan.serviceTier).toBe('default')
    const claude = resolveFastModePlan({
      headerValue: '1',
      requestedServiceTier: 'flex',
      model: 'claude-opus-5-5',
    })
    expect(claude.serviceTier).toBe('flex')
    expect(claude.anthropicSpeed).toBe('fast')
  })

  it('Anthropic 请求体自带 speed:"fast" 也能开启(无需请求头)', () => {
    const plan = resolveFastModePlan({
      requestedSpeed: 'fast',
      model: 'claude-opus-5-5',
    })
    expect(plan.anthropicSpeed).toBe('fast')
    expect(plan.serviceTier).toBe('priority')
  })

  it('归一上游报告的 service_tier：忽略空值与 auto/default', () => {
    expect(normalizeServedServiceTier(' Priority ')).toBe('priority')
    expect(normalizeServedServiceTier('ultrafast')).toBe('ultrafast')
    expect(normalizeServedServiceTier('auto')).toBe('')
    expect(normalizeServedServiceTier('DEFAULT')).toBe('')
    expect(normalizeServedServiceTier(undefined)).toBe('')
    expect(normalizeServedServiceTier('x'.repeat(33))).toBe('')
  })

  it('全关时保持原有行为', () => {
    expect(
      resolveFastModePlan({ headerValue: '0', envValue: 'false', model: 'claude-opus-5-5' }),
    ).toEqual({})
    expect(resolveFastModePlan({ requestedServiceTier: 'flex' })).toEqual({ serviceTier: 'flex' })
  })
})
