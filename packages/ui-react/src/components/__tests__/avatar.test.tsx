// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Avatar } from '../avatar'

describe('Avatar 共享头像唯一实现', () => {
  it('无图片时渲染姓名首字，并带五档尺寸与圆角约束', () => {
    const html = renderToStaticMarkup(React.createElement(Avatar, { name: '李春川', size: 'xl' }))
    expect(html).toContain('李春')
    expect(html).toContain('h-16 w-16 text-xl')
    expect(html).toContain('rounded-md')
    expect(html).not.toContain('rounded-full')
  })

  it('图片地址经 transformSrc 适配，方形档使用圆角 lg 且首字对读屏隐藏', () => {
    const html = renderToStaticMarkup(
      React.createElement(Avatar, {
        src: '/api/media/abc',
        name: '李春川',
        shape: 'square',
        transformSrc: (s: string) => `/media-proxy?url=${encodeURIComponent(s)}`,
      }),
    )
    expect(html).toContain('/media-proxy?url=%2Fapi%2Fmedia%2Fabc')
    expect(html).toContain('alt="李春川"')
    expect(html).toContain('rounded-lg')
    expect(html).toContain('aria-hidden="true"')
  })
})
