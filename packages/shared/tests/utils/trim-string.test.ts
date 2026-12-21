// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { asString, normalizeSingleLineText, toStringArray } from '../../src/utils/trim-string'

describe('asString', () => {
  it('字符串原样返回', () => {
    expect(asString('abc')).toBe('abc')
  })
  it('非字符串返回 fallback（默认空串）', () => {
    expect(asString(123)).toBe('')
    expect(asString(null, '默认值')).toBe('默认值')
    expect(asString(undefined, '默认值')).toBe('默认值')
  })
})

describe('toStringArray', () => {
  it('默认裁剪、跳过空白并过滤非字符串', () => {
    expect(toStringArray([' a ', '', '  ', 1, null, 'b'])).toEqual(['a', 'b'])
  })
  it('支持条数上限', () => {
    expect(toStringArray(['a', 'b', 'c'], { max: 2 })).toEqual(['a', 'b'])
  })
  it('可选保留原值或空串（无损兼容旧业务）', () => {
    expect(toStringArray([' 保留 ', '   ', ''], { trim: false })).toEqual([' 保留 '])
    expect(toStringArray(['a', '', '  '], { trim: false, skipBlank: false })).toEqual([
      'a',
      '',
      '  ',
    ])
  })
  it('非数组返回空数组', () => {
    expect(toStringArray(null)).toEqual([])
    expect(toStringArray('abc')).toEqual([])
  })
})

describe('normalizeSingleLineText', () => {
  it('折叠连续空白并裁剪首尾', () => {
    expect(normalizeSingleLineText('  a\n\t b   c  ')).toBe('a b c')
  })
  it('按最大长度截断且兼容空值', () => {
    expect(normalizeSingleLineText('abcdef', 3)).toBe('abc')
    expect(normalizeSingleLineText(null, 3)).toBe('')
  })
})
