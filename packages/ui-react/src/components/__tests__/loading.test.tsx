// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Loading } from '../loading'

describe('Loading 共享加载态唯一实现', () => {
  it('默认 spinner 按尺寸渲染旋转图标与无障碍隐藏', () => {
    const html = renderToStaticMarkup(React.createElement(Loading))
    expect(html).toContain('animate-spin')
    expect(html).toContain('h-6')
    expect(html).toContain('aria-hidden="true"')
    const small = renderToStaticMarkup(React.createElement(Loading, { size: 'sm', text: '加载中' }))
    expect(small).toContain('h-4')
    expect(small).toContain('加载中')
  })

  it('skeleton 渲染三条脉冲占位并附加调用方类名', () => {
    const html = renderToStaticMarkup(React.createElement(Loading, { variant: 'skeleton', className: 'max-w-sm' }))
    expect(html.match(/animate-pulse/g)).toHaveLength(3)
    expect(html).toContain('max-w-sm')
  })

  it('dots 渲染三点跳动并保留文案', () => {
    const html = renderToStaticMarkup(React.createElement(Loading, { variant: 'dots', size: 'lg', text: '处理中' }))
    expect(html.match(/animate-bounce/g)).toHaveLength(3)
    expect(html).toContain('h-3')
    expect(html).toContain('处理中')
  })
})


describe('Loading iconOnly 图标体型', () => {
  it('只渲染旋转图标本体，尺寸与调用方类名可合并且不强制灰字色', () => {
    const html = renderToStaticMarkup(
      React.createElement(Loading, { iconOnly: true, size: 'sm', className: 'shrink-0' }),
    )
    expect(html).toContain('animate-spin')
    expect(html).toContain('h-4')
    expect(html).toContain('w-4')
    expect(html).toContain('shrink-0')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('flex items-center')
    expect(html).not.toContain('text-muted-foreground')
  })

  it('iconOnly 支持测试标识、可读名称与减少动效档', () => {
    const html = renderToStaticMarkup(
      React.createElement(Loading, {
        iconOnly: true,
        size: 'md',
        motionSafe: true,
        'data-testid': 'spinner',
        'aria-label': '加载中',
      }),
    )
    expect(html).toContain('data-testid="spinner"')
    expect(html).toContain('aria-label="加载中"')
    expect(html).toContain('motion-safe:animate-spin')
    expect(html).not.toContain('aria-hidden')
  })
})
