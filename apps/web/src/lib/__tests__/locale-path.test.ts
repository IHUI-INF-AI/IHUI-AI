import { describe, expect, it } from 'vitest'
import { stripLocalePrefix } from '../locale-path'

describe('stripLocalePrefix', () => {
  it('剥掉已知语言前缀', () => {
    expect(stripLocalePrefix('/en/learn/me/notes')).toBe('/learn/me/notes')
    expect(stripLocalePrefix('/zh-CN/learn/review')).toBe('/learn/review')
  })

  it('语言根路径回落到站内根', () => {
    expect(stripLocalePrefix('/en')).toBe('/')
    expect(stripLocalePrefix('/ja/')).toBe('/')
  })

  it('无语言前缀时原样返回', () => {
    expect(stripLocalePrefix('/learn')).toBe('/learn')
    expect(stripLocalePrefix('/learn/me/my-asks')).toBe('/learn/me/my-asks')
  })

  it('未知前缀不误剥', () => {
    expect(stripLocalePrefix('/enx/learn')).toBe('/enx/learn')
  })
})
