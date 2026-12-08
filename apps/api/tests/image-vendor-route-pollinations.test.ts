// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 图像 vendor 路由的回归锁：新增 pollinations 分支不得改动既有六家任何一条 path/body。
import { describe, it, expect } from 'vitest'
import { resolveImageVendorRoute } from '../src/routes/v1-multimodal.js'

const input = { prompt: '一只猫', model: 'm1', n: 2, size: '1024x1024' }

describe('resolveImageVendorRoute', () => {
  it('pollinations 走免费通道内部端点，body 带 prompt/model/n/size', () => {
    const r = resolveImageVendorRoute('pollinations', input)
    expect(r.reject).toBeUndefined()
    expect(r.path).toBe('/api/ai-image/pollinations/text-to-image')
    expect(r.body).toEqual({ prompt: '一只猫', model: 'm1', n: 2, size: '1024x1024' })
  })

  it('vendor 串两侧空白与大小写都归一', () => {
    expect(resolveImageVendorRoute('  POLlinations ', input).path).toBe(
      '/api/ai-image/pollinations/text-to-image',
    )
  })

  it('horde / aihorde 走 AI Horde 内部端点，body 带 prompt/model/n/size', () => {
    const r = resolveImageVendorRoute('horde', input)
    expect(r.reject).toBeUndefined()
    expect(r.path).toBe('/api/ai-image/horde/text-to-image')
    expect(r.body).toEqual({ prompt: '一只猫', model: 'm1', n: 2, size: '1024x1024' })
    expect(resolveImageVendorRoute('  AIHorde ', input).path).toBe(
      '/api/ai-image/horde/text-to-image',
    )
    expect(resolveImageVendorRoute('aihorde', input).path).toBe(
      '/api/ai-image/horde/text-to-image',
    )
  })

  it('既有六家的 path 逐字不变', () => {
    expect(resolveImageVendorRoute('dashscope', input).path).toBe('/api/ai/dashscope/image')
    expect(resolveImageVendorRoute('doubao', input).path).toBe('/api/ai/doubao/image')
    expect(resolveImageVendorRoute('gemini', input).path).toBe('/api/ai/gemini/image')
    expect(resolveImageVendorRoute('recraft', input).path).toBe('/api/ai/recraft/generate')
    expect(resolveImageVendorRoute('agnes', { ...input, n: 1 }).path).toBe(
      '/api/ai-image/agnes/text-to-image',
    )
    expect(resolveImageVendorRoute(undefined, input).path).toBe('/api/ai-image/tongyi/text-to-image')
  })

  it('未登记的 vendor 仍然落到 tongyi 兜底（既有行为不因新增分支改变）', () => {
    expect(resolveImageVendorRoute('nonexistent-vendor', input).path).toBe(
      '/api/ai-image/tongyi/text-to-image',
    )
  })

  it('agnes n>1 仍然显式拒绝，不被新分支影响', () => {
    const r = resolveImageVendorRoute('agnes', input)
    expect(r.reject).toContain('n=1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
