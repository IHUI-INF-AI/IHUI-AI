// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment happy-dom
//
// /:官网首页公告栏(Marquee)动态化回归锁(2026-12-19)。
// 根因:useAnnouncementMarqueeItems 自 2026-10-24 落盘起没有任何调用方,首页跑马灯
// 永远落到 i18n 静态文案(marketing.marquee.items)—— 后台发公告,首页公告栏不动。
// 这里钉住两条:① 有已发布公告时显示公告标题(动态公告优先于静态兜底);
// ② 无公告/拉取失败时才回落 i18n 静态文案。
import * as React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const liveMock = vi.hoisted(() => ({ current: null as { id: string; text: string }[] | null }))

vi.mock('@/hooks/use-announcements', () => ({
  useAnnouncementMarqueeItems: () => liveMock.current,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => {
    const t = (key: string) => `marketing.marquee.${key}`
    t.raw = (key: string) => (key === 'items' ? ['静态兜底甲', '静态兜底乙'] : undefined)
    return t
  },
}))

import { Marquee } from '../src/components/marketing/Marquee'

afterEach(() => {
  cleanup()
  liveMock.current = null
})

describe('Marquee 公告栏读取后台公告', () => {
  it('有已发布公告时显示公告标题,不再显示 i18n 静态兜底', () => {
    liveMock.current = [
      { id: 'a1', text: '平台功能更新：跨端共享屏收编' },
      { id: 'a2', text: '安全提醒：请勿在公开渠道分享账号密码' },
    ]
    render(<Marquee />)
    expect(screen.getAllByText('平台功能更新：跨端共享屏收编').length).toBeGreaterThan(0)
    expect(screen.queryByText('静态兜底甲')).toBeNull()
  })

  it('无公告时回落 i18n 静态兜底', () => {
    liveMock.current = null
    render(<Marquee />)
    expect(screen.getAllByText('静态兜底甲').length).toBeGreaterThan(0)
  })
})
