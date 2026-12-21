import { describe, expect, it } from 'vitest'
import { sanitizeNewsArticleContent, sanitizeNewsArticlePlainText } from '../content'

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