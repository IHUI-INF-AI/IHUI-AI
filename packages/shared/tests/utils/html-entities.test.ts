// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  decodeHtmlAmpersand,
  decodeHtmlEntities,
  stripHtmlToSingleLine,
} from '../../src/utils/html-entities'

describe('decodeHtmlEntities', () => {
  it('解码常见命名、十进制与十六进制实体，且单趟不二次解码', () => {
    expect(decodeHtmlEntities('a&nbsp;b&amp;c&lt;d&#39;e&#x4e2d;')).toBe("a b&c<d'e中")
    expect(decodeHtmlEntities('&amp;lt;')).toBe('&lt;')
    expect(decodeHtmlEntities('&unknown;')).toBe('&unknown;')
  })

  it('URL 属性只解码 &amp;，其余实体保持原样', () => {
    expect(decodeHtmlAmpersand('a=1&amp;b=2&amp;amp;c')).toBe('a=1&b=2&amp;c')
    expect(decodeHtmlAmpersand('&quot;x&quot;')).toBe('&quot;x&quot;')
  })

  it('把 HTML 压成单行纯文本，剔除脚本与样式内容', () => {
    expect(
      stripHtmlToSingleLine(
        '<p>你好&nbsp;<b>世界</b></p><script>alert(1)</script><style>.a{}</style>',
      ),
    ).toBe('你好 世界')
    expect(stripHtmlToSingleLine('  a\n\t b  ')).toBe('a b')
  })
})
