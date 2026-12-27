// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PenLine } from 'lucide-react'
import { describe, expect, it } from 'vitest'

import { QuickActionButton } from '../quick-action-button'

describe('QuickActionButton 唯一快捷按钮', () => {
  it('锁定「帮我批改这份作业」同款外观:尺寸/圆角/描边/hover 全部由组件统一给出', () => {
    const html = renderToStaticMarkup(
      createElement(QuickActionButton, { icon: PenLine }, '帮我批改这份作业'),
    )
    for (const cls of [
      'inline-flex',
      'h-auto',
      'items-center',
      'gap-1.5',
      'rounded-md',
      'bg-background',
      'px-3',
      'py-1.5',
      'text-label',
      'font-medium',
      'text-foreground/80',
      'border',
      'border-line-container',
      'hover:border-line-container-strong',
      'hover:bg-accent',
      'hover:text-foreground',
      'transition-all',
    ]) {
      expect(html, `缺少统一样式类 ${cls}`).toContain(cls)
    }
    // 旧五连模板按钮的上浮位移属于被淘汰样式,不得回流
    expect(html).not.toContain('hover:-translate-y-px')
    expect(html).toContain('帮我批改这份作业')
    expect(html).toContain('<svg')
  })

  it('busy 同时锁定 disabled 并渲染统一 spinner;disabled 态样式一致', () => {
    const busyHtml = renderToStaticMarkup(
      createElement(QuickActionButton, { busy: true }, '处理中'),
    )
    expect(busyHtml).toContain('disabled')
    expect(busyHtml).toContain('cursor-not-allowed')
    expect(busyHtml).toContain('animate-spin')

    const disabledHtml = renderToStaticMarkup(
      createElement(QuickActionButton, { disabled: true }, '不可用'),
    )
    expect(disabledHtml).toContain('disabled')
    expect(disabledHtml).toContain('opacity-50')
    expect(disabledHtml).not.toContain('hover:bg-accent')
  })

  it('truncate 只在组件内部限制长文案宽度,防止动态追问撑破容器', () => {
    const html = renderToStaticMarkup(
      createElement(QuickActionButton, { truncate: true }, '很长的动态追问建议'),
    )
    expect(html).toContain('max-w-full')
    expect(html).toContain('max-w-64')
    expect(html).toContain('truncate')
  })

  it('不接收 className,防止调用方另起一套样式', () => {
    const html = renderToStaticMarkup(
      createElement(
        QuickActionButton,
        // @ts-expect-error className 故意不开放给调用方
        { className: 'bg-red-500' },
        '按钮',
      ),
    )
    expect(html).not.toContain('bg-red-500')
  })
})
