// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterEach } from 'vitest'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QrImage } from '../qr-image'
import { DocumentImage } from '../document-image'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

function render(node: React.ReactNode): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  roots.push(root)
  React.act(() => {
    root.render(node)
  })
  return host
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop()
    React.act(() => {
      root?.unmount()
    })
  }
  document.body.replaceChildren()
})

describe('QrImage', () => {
  it('白底 + p-2 静区 + rounded-md,无描边/正圆,data-testid 落在 img 上', () => {
    const host = render(
      React.createElement(QrImage, {
        src: '/qr.png',
        alt: '扫码',
        size: 'lg',
        'data-testid': 'qr-test',
      }),
    )
    const box = host.querySelector('span')
    expect(box).not.toBeNull()
    const cls = box?.className ?? ''
    expect(cls).toContain('bg-white')
    expect(cls).toContain('p-2')
    expect(cls).toContain('rounded-md')
    expect(cls).toContain('h-40')
    expect(cls).toContain('w-40')
    expect(cls).not.toMatch(/(?:^|\s)(?:border|ring)(?:-|\s|$)/)
    expect(cls).not.toContain('rounded-full')
    const img = host.querySelector('img')
    expect(img?.getAttribute('src')).toBe('/qr.png')
    expect(img?.getAttribute('alt')).toBe('扫码')
    expect(img?.getAttribute('data-testid')).toBe('qr-test')
  })
})

describe('DocumentImage', () => {
  it('白底证照只带最轻 border-stroke-subtle 边界', () => {
    const host = render(
      React.createElement(DocumentImage, {
        src: '/license.png',
        alt: '营业执照',
      }),
    )
    const box = host.querySelector('div')
    const cls = box?.className ?? ''
    expect(cls).toContain('rounded-md')
    expect(cls).toContain('border-stroke-subtle')
    expect(cls).toContain('bg-white')
    expect(cls).not.toContain('border-stroke-default')
    const img = host.querySelector('img')
    expect(img?.getAttribute('src')).toBe('/license.png')
    expect(img?.getAttribute('alt')).toBe('营业执照')
    expect(img?.className).toContain('object-contain')
  })

  it('无 src 时只渲染空白纸容器,不渲染破图 img', () => {
    const host = render(React.createElement(DocumentImage, { src: '', alt: '票据' }))
    expect(host.querySelector('div')).not.toBeNull()
    expect(host.querySelector('img')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
