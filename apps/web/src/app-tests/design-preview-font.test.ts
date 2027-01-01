// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import { DEFAULT_HTML } from '../../app/(main)/design/css-config'
import { buildSrcDoc } from '../../app/(main)/design/design-utils'

describe('设计器预览 iframe 统一 Harmony 字体', () => {
  it('片段 HTML 注入项目字体 @font-face 与基础字体栈，并带可剔除的注入标记', () => {
    const doc = buildSrcDoc('<p>中文</p>', false)
    expect(doc).toContain('data-ihui-injected="true" data-ihui-fonts="v1"')
    expect(doc).toContain("font-family:'HarmonyOS Sans SC UI'")
    expect(doc).toContain('html,body{font-family:')
  })

  it('完整 HTML 把字体样式放进 head，默认模板不再引用未定义的 --font-brand', () => {
    const doc = buildSrcDoc(
      '<!doctype html><html><head><title>x</title></head><body><p>中文</p></body></html>',
      false,
    )
    expect(doc.indexOf('data-ihui-fonts="v1"')).toBeLessThan(doc.indexOf('</head>'))
    expect(DEFAULT_HTML).not.toContain('--font-brand')
  })

  it('用户 HTML 自带字体样式标签时保持原样，不重复注入', () => {
    const html =
      '<!doctype html><html><head><style data-ihui-fonts="v1">body{color:red}</style></head><body>中文</body></html>'
    const doc = buildSrcDoc(html, false)
    expect(doc.startsWith(html)).toBe(true)
    expect(doc.match(/data-ihui-fonts="v1"/g)).toHaveLength(1)
    expect(doc).not.toContain('data-ihui-injected="true" data-ihui-fonts')
  })
})
