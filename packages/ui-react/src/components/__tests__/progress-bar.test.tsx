// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ProgressBar } from '../progress-bar'

describe('ProgressBar 共享进度条唯一实现', () => {
  it('默认按百分比渲染 aria 数值与主色填充条', () => {
    const html = renderToStaticMarkup(React.createElement(ProgressBar, { value: 50 }))
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-valuenow="50"')
    expect(html).toContain('width:50%')
    expect(html).toContain('h-2')
    expect(html).toContain('rounded-md')
    expect(html).toContain('bg-primary')
  })

  it('默认自动档在 70% 与 100% 切换警告/成功色，关闭自动档后保留自定义填充色', () => {
    const warning = renderToStaticMarkup(React.createElement(ProgressBar, { value: 80 }))
    expect(warning).toContain('bg-amber-500')
    const full = renderToStaticMarkup(React.createElement(ProgressBar, { value: 100 }))
    expect(full).toContain('bg-emerald-500')
    const fixed = renderToStaticMarkup(
      React.createElement(ProgressBar, {
        value: 80,
        autoVariant: false,
        barClassName: 'bg-red-500',
      }),
    )
    expect(fixed).toContain('bg-red-500')
    expect(fixed).not.toContain('bg-amber-500')
  })

  it('细档 + 小圆角 + 标签可用，max 为 0 时安全归零', () => {
    const html = renderToStaticMarkup(
      React.createElement(ProgressBar, {
        value: 42,
        size: 'xs',
        rounded: 'xs',
        showLabel: true,
        label: '解析中',
      }),
    )
    expect(html).toContain('解析中')
    expect(html).toContain('42%')
    expect(html).toContain('h-1.5')
    expect(html).toContain('rounded-xs')
    const zero = renderToStaticMarkup(React.createElement(ProgressBar, { value: 12, max: 0 }))
    expect(zero).toContain('aria-valuenow="0"')
    expect(zero).toContain('width:0%')
  })
})
