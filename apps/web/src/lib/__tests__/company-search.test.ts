// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import { readCapabilityQueryFromHash } from '../company-search'

describe('公司能力库 hash 搜索词', () => {
  it('读取 q 并解码中文与空格', () => {
    expect(readCapabilityQueryFromHash('#q=%E5%AE%9A%E7%BA%A7%20%E8%B7%A8%E8%86%9C')).toBe('定级 跨膜')
  })

  it('兼容 search 键', () => {
    expect(readCapabilityQueryFromHash('#search=%2Fadmin%2Fedu')).toBe('/admin/edu')
  })

  it('忽略空 hash、坏编码并限制长度', () => {
    expect(readCapabilityQueryFromHash('')).toBe('')
    expect(readCapabilityQueryFromHash('#q=%E0%A4%A')).toBe('')
    expect(readCapabilityQueryFromHash(`#q=${'a'.repeat(100)}`, 10)).toBe('a'.repeat(10))
  })
})
