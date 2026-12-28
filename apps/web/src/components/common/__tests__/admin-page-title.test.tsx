// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AdminPageTitle } from '../AdminPageTitle'

afterEach(() => cleanup())

describe('AdminPageTitle', () => {
  it('title 简写渲染为可见标题,不落到原生 title 属性', () => {
    const { container } = render(<AdminPageTitle title="真钱账户运营台" />)
    const heading = container.querySelector('h1')
    expect(heading?.textContent).toBe('真钱账户运营台')
    expect(heading?.hasAttribute('title')).toBe(false)
  })

  it('children 形态保持原样', () => {
    const { container } = render(<AdminPageTitle>后台页标题</AdminPageTitle>)
    const heading = container.querySelector('h1')
    expect(heading?.textContent).toBe('后台页标题')
    expect(heading?.hasAttribute('title')).toBe(false)
  })
})