// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { htmlToPlainText } from '../../src/utils/html-to-text'

describe('htmlToPlainText', () => {
  it('支持块级换行、列表前缀、实体解码与空白折叠', () => {
    const html = '<h1>标题</h1><p>第一段&nbsp;<b>加粗</b></p><ul><li>甲</li><li>乙</li></ul>'
    expect(
      htmlToPlainText(html, {
        removeTags: ['script', 'style'],
        listItemOpening: '\n- ',
        blockTags: ['h1', 'p', 'ul', 'li'],
        otherTagsReplacement: ' ',
        normalizeLineWhitespace: true,
        dropEmptyLines: true,
      }),
    ).toBe('标题\n第一段 加粗\n- 甲\n- 乙')
  })
  it('支持移除整段噪音与丢弃空行', () => {
    const html = '<p>正文</p><script>alert(1)</script><style>.a{}</style><div> 下一段 </div>'
    expect(
      htmlToPlainText(html, {
        removeTags: ['script', 'style'],
        blockTags: ['p', 'div'],
        normalizeLineWhitespace: true,
        dropEmptyLines: true,
      }),
    ).toBe('正文\n下一段')
  })
  it('支持自定义替换与行尾空白清理', () => {
    const html = '<p>甲</p><p>乙</p>'
    expect(
      htmlToPlainText(html, {
        customReplacements: [{ pattern: /<\/p>/gi, replacement: '\n\n' }],
        otherTagsReplacement: '',
        trimTrailingSpaces: true,
      }),
    ).toBe('甲\n\n乙')
  })
})
