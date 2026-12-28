// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@tarojs/components', () => {
  const make = (tag: string) => {
    const Comp = (props: Record<string, unknown>) => createElement(tag, props)
    Comp.displayName = `TaroStub_${tag}`
    return Comp
  }
  return { Image: make('img'), View: make('div') }
})

import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, SvgUri, SvgXml, serializeSvg } from './native-svg'

describe('native-svg 序列化', () => {
  it('把声明式 Svg 子树序列化为 SVG XML', () => {
    const xml = serializeSvg({
      width: 24,
      height: 24,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: '#111',
      strokeWidth: 1.75,
      children: [
        createElement(Rect, { key: 'r', width: 18, height: 18, x: 3, y: 3, rx: 4 }),
        createElement(Path, { key: 'p', d: 'M7.5 8.5v7', strokeWidth: 2.5 }),
        createElement(
          Defs,
          { key: 'd' },
          createElement(
            LinearGradient,
            { id: 'g', x1: '0', y1: '0', x2: '1', y2: '1' },
            createElement(Stop, { offset: '0', stopColor: '#fff', stopOpacity: 0.5 }),
          ),
        ),
      ],
    })
    expect(xml).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(xml).toContain('viewBox="0 0 24 24"')
    expect(xml).toContain('stroke-width="1.75"')
    expect(xml).toContain('<rect width="18" height="18" x="3" y="3" rx="4"/>')
    expect(xml).toContain('<path d="M7.5 8.5v7" stroke-width="2.5"/>')
    expect(xml).toContain('<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">')
    expect(xml).toContain('<stop offset="0" stop-color="#fff" stop-opacity="0.5"/>')
  })

  it('支持 Fragment、条件子节点与数组嵌套', () => {
    const xml = serializeSvg({
      viewBox: '0 0 10 10',
      children: [
        createElement(Circle, { cx: 5, cy: 5, r: 4 }),
        false,
        [createElement(Path, { key: 'a', d: 'M0 0L10 10' })],
      ],
    })
    expect(xml).toContain('<circle cx="5" cy="5" r="4"/>')
    expect(xml).toContain('<path d="M0 0L10 10"/>')
  })

  it('Svg 渲染为 SVG data URI 的 Image', () => {
    const html = renderToStaticMarkup(
      createElement(Svg, { width: 20, height: 20, viewBox: '0 0 20 20' }, createElement(Path, { d: 'M0 0h20' })),
    )
    expect(html).toContain('<img')
    expect(html).toContain('data:image/svg+xml,')
    expect(html).toContain('width:20px')
    expect(decodeURIComponent(html)).toContain('<path d="M0 0h20"/>')
  })

  it('SvgXml 与 SvgUri 保留既有出口', () => {
    expect(renderToStaticMarkup(createElement(SvgXml, { xml: '<svg/>' }))).toContain('data:image/svg+xml,')
    expect(renderToStaticMarkup(createElement(SvgUri, { uri: 'https://example.com/a.svg', width: '100%' }))).toContain(
      'src="https://example.com/a.svg"',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
