// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

import { MiniappQrCard } from '../app/(main)/settings/MiniappQrCard'

describe('设置页小程序卡', () => {
  it('三端小程序并排紧凑展示，各自有码与点击直达入口', () => {
    render(<MiniappQrCard t={(k) => k} />)

    const card = screen.getByTestId('settings-miniapp-qr')
    expect(card).toBeTruthy()
    expect(card.querySelector('.grid.grid-cols-3')).toBeTruthy()

    for (const platform of ['wechat', 'alipay', 'douyin']) {
      const image = screen.getByTestId(`settings-miniapp-qr-${platform}`)
      expect(image.getAttribute('loading')).toBe('eager')
      expect(image.parentElement?.className).toContain('h-20')
      expect(image.parentElement?.className).not.toContain('h-48')
      expect(screen.getByTestId(`settings-miniapp-open-${platform}`)).toBeTruthy()
    }

    const wechat = screen.getByTestId('settings-miniapp-open-wechat')
    expect(wechat.getAttribute('href')).toBe('/api/public/miniapp/open?platform=wechat')
    expect(wechat.getAttribute('target')).toBe('_blank')
    expect(wechat.getAttribute('rel')).toContain('noopener')

    const alipay = screen.getByTestId('settings-miniapp-open-alipay')
    expect(alipay.getAttribute('href')).toBe('/api/public/miniapp/open?platform=alipay')
    expect(alipay.getAttribute('target')).toBe('_blank')
    expect(alipay.getAttribute('rel')).toContain('noopener')

    const douyin = screen.getByTestId('settings-miniapp-open-douyin')
    expect(douyin.getAttribute('href')).toBe(
      'snssdk1128://microapp?version=v2&app_id=ttf3ce85736d84f66c01&scene=021002&version_type=current',
    )
    expect(douyin.getAttribute('target')).toBeNull()
  })
})
