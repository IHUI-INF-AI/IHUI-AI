// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import { NEWS_DESK_VIEWS, NEWS_REPORT_KINDS } from '../../src/news'

describe('资讯情报台词表', () => {
  it('报告类型顺序稳定', () => {
    expect(NEWS_REPORT_KINDS).toEqual(['daily', 'weekly', 'monthly'])
  })

  it('情报台视图顺序稳定', () => {
    expect(NEWS_DESK_VIEWS).toEqual(['feed', 'hot', 'daily', 'favorites'])
  })
})
