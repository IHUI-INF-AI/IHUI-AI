// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Skeleton, Skeleton as SkeletonDefault } from '../skeleton'

describe('Skeleton 共享骨架屏唯一实现', () => {
  it('默认行级占位使用统一脉冲底色并允许调用方覆盖几何', () => {
    const html = renderToStaticMarkup(React.createElement(Skeleton, { className: 'h-6 w-48 rounded' }))
    expect(html).toContain('animate-pulse')
    expect(html).toContain('bg-muted')
    expect(html).toContain('h-6')
    expect(html).toContain('w-48')
    expect(html).not.toContain('rounded-md')
    expect(html).toMatch(/rounded(?=[" ])/)
    expect(SkeletonDefault).toBe(Skeleton)
  })

  it('table-row 档按行数批量渲染占位', () => {
    const html = renderToStaticMarkup(React.createElement(Skeleton, { variant: 'table-row', rows: 3 }))
    expect(html.match(/animate-pulse/g)).toHaveLength(3)
    expect(html).toContain('h-10')
  })

  it('list 档按骨架规格渲染头像与两行文字', () => {
    const html = renderToStaticMarkup(React.createElement(Skeleton, { variant: 'list', count: 2 }))
    expect(html.match(/animate-pulse/g)).toHaveLength(6)
    expect(html.match(/h-10 w-10/g)).toHaveLength(2)
    expect(html.match(/h-3/g)).toHaveLength(2)
  })
})
