import { describe, expect, it } from 'vitest'
import {
  isAggregatorNewsUrl,
  pickExternalNewsUrl,
  sanitizeNewsArticleContent,
  sanitizeNewsArticlePlainText,
} from '../content'

describe('sanitizeNewsArticleContent', () => {
  it('去掉隐藏来源注释、data-aihot 属性与聚合站来源页链接', () => {
    const raw =
      '<!-- data-ihui-news-source="aihot" --><article data-aihot-id="abc"><p>正文</p>' +
      '<h2>延伸阅读</h2><ul><li><a href="https://example.com/post">查看原文</a></li>' +
      '<li><a href="https://aihot.news/items/abc" target="_blank">来源页面</a></li></ul></article>'
    const out = sanitizeNewsArticleContent(raw)
    expect(out).not.toContain('data-ihui-news-source')
    expect(out).not.toContain('data-aihot-id')
    expect(out).not.toContain('aihot.news')
    expect(out).not.toContain('来源页面')
    expect(out).toContain('https://example.com/post')
    expect(out).toContain('<p>正文</p>')
  })

  it('其余聚合站链接退化为纯文字，残留品牌字改为本站名称', () => {
    const out = sanitizeNewsArticleContent(
      '<p>据 <a href="https://aihot.news/items/x">AIHOT 情报页</a> 报道，https://aihot.news/items/y</p>',
    )
    expect(out).not.toContain('aihot.news')
    expect(out).toContain('智汇 AI 情报页')
  })

  it('纯文本清洗保留可读内容', () => {
    const text = sanitizeNewsArticlePlainText(
      '<!-- hidden --><p>模型&nbsp;发布</p><a href="https://aihot.news/items/x">来源</a>',
    )
    expect(text).toBe('模型 发布 来源')
  })
})

describe('外部原文链接筛选', () => {
  it('识别聚合站主域与子域，不误伤相似域名', () => {
    expect(isAggregatorNewsUrl('https://aihot.news/items/a')).toBe(true)
    expect(isAggregatorNewsUrl('https://www.aihot.news/daily/2026-12-21')).toBe(true)
    expect(isAggregatorNewsUrl('https://notaihot.news/items/a')).toBe(false)
    expect(isAggregatorNewsUrl('https://example.com/aihot.news')).toBe(false)
    expect(isAggregatorNewsUrl('')).toBe(false)
  })

  it('跳过聚合站与相对路径，优先返回真实原文外链', () => {
    expect(
      pickExternalNewsUrl(
        'https://aihot.news/items/a',
        '/news/abc',
        'javascript:alert(1)',
        'https://www.ithome.com/1/044/706.htm',
      ),
    ).toBe('https://www.ithome.com/1/044/706.htm')
    expect(pickExternalNewsUrl('https://aihot.news/items/a', '')).toBe('')
    expect(pickExternalNewsUrl(null, undefined)).toBe('')
  })
})