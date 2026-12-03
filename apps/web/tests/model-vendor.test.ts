// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { publicModelLabel, resolveModelVendor, resolveModelVendorAsset } from '../src/components/ai/vendor-infer'

describe('resolveModelVendor', () => {
  it('resolves known model families from bare model names', () => {
    expect(resolveModelVendor({ id: 'glm-5.3', name: 'glm-5.3', provider: 'codearts' })).toBe(
      'zhipu',
    )
    expect(
      resolveModelVendor({ id: 'person-mimo-v2-6-pro', name: 'MiMo V2.6 Pro', provider: 'doubao' }),
    ).toBe('xiaomi_mimo')
    expect(resolveModelVendor({ id: 'hy4flash', name: 'Hy4flash', provider: 'workbuddy' })).toBe(
      'hunyuan',
    )
    expect(
      resolveModelVendor({ id: 'openpangu-2.1-pro', name: 'Openpangu 2.1 Pro', provider: 'codearts' }),
    ).toBe('huawei')
    expect(resolveModelVendor({ id: 'seed-lite-7b', name: 'Seed Lite 7B', provider: 'doubao' })).toBe(
      'doubao',
    )
  })

  it('uses Cursor family aliases only for Cursor provider', () => {
    expect(resolveModelVendor({ id: 'composer-2.5', name: 'Composer 2.5', provider: 'cursor' })).toBe(
      'cursor',
    )
    expect(resolveModelVendor({ id: 'muse-spark-1.3', name: 'Muse Spark 1.3', provider: 'cursor' })).toBe(
      'cursor',
    )
    expect(resolveModelVendor({ id: 'default', name: 'default', provider: 'cursor' })).toBe('cursor')
    expect(resolveModelVendor({ id: 'muse-ember-1.0', name: 'Muse Ember 1.0', provider: 'opencode' })).toBe(
      undefined,
    )
  })

  it('falls back to a provider that is itself a model vendor', () => {
    expect(resolveModelVendor({ provider: 'zhipu' })).toBe('zhipu')
    expect(resolveModelVendor({ id: 'unknown-model', provider: 'minimax' })).toBe('minimax')
    expect(resolveModelVendor({ id: 'speed', provider: 'codearts' })).toBe('huawei')
  })

  it('keeps generic platform aliases neutral instead of inventing a brand', () => {
    expect(resolveModelVendor({ id: 'balanced-model', provider: 'workbuddy' })).toBeUndefined()
    expect(resolveModelVendor({ id: 'space-bunny', provider: 'loomy' })).toBeUndefined()
  })
})
describe('resolveModelVendorAsset + publicModelLabel', () => {
  it('collapses upstream vendor codes to one shared asset key', () => {
    expect(resolveModelVendorAsset({ name: 'Grok-4' })).toBe('grok')
    expect(resolveModelVendorAsset({ name: 'Gemini 4 Pro' })).toBe('google')
    expect(resolveModelVendorAsset({ name: 'Xiaomi MiMo 2' })).toBe('xiaomi_mimo')
    expect(resolveModelVendorAsset({ name: 'Llama 3.3' })).toBe('platform')
  })

  it('strips platform brand words from normal-user model names only', () => {
    expect(publicModelLabel('智能路由（智汇AI）')).toBe('智能路由')
    expect(publicModelLabel('智汇AI · GLM 5.4')).toBe('GLM 5.4')
    expect(publicModelLabel('Claude Opus 4.5')).toBe('Claude Opus 4.5')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
