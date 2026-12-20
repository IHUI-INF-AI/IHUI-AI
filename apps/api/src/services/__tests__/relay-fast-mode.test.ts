// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fast mode 选择侧单测(2026-12-20 立)。
 */
import { describe, it, expect } from 'vitest'
import { isFastModeFlagOn, resolveEffectiveServiceTier } from '../relay-fast-mode.js'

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
