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

type MockTickerItem = {
  id: string
  text: string
  kind?:
    | 'update'
    | 'app-update'
    | 'activity-live'
    | 'activity-soon'
    | 'notice'
    | 'warning'
    | 'maintenance'
  href?: string
  isNew?: boolean
}

const liveMock = vi.hoisted(() => ({ current: null as MockTickerItem[] | null }))

vi.mock('@/hooks/use-announcements', () => ({
  useHomeTickerItems: () => liveMock.current,
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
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

describe('Marquee 公告栏读取后台公告与活动', () => {
  it('有动态数据时显示「上新」公告与活动徽标,并链接到各自详情页', () => {
    liveMock.current = [
      {
        id: 'ann-a1',
        text: '平台功能更新：跨端共享屏收编',
        kind: 'update',
        href: '/news/announcements/a1',
        isNew: true,
      },
      {
        id: 'act-x1',
        text: '双旦充值活动',
        kind: 'activity-live',
        href: '/activities/double-festival',
        isNew: false,
      },
    ]
    render(<Marquee />)
    expect(screen.getAllByText('平台功能更新：跨端共享屏收编').length).toBeGreaterThan(0)
    expect(screen.getAllByText('双旦充值活动').length).toBeGreaterThan(0)
    expect(screen.getAllByText('marketing.marquee.kinds.update').length).toBeGreaterThan(0)
    expect(screen.getAllByText('marketing.marquee.kinds.activityLive').length).toBeGreaterThan(0)
    expect(screen.queryByText('静态兜底甲')).toBeNull()
    const links = screen.getAllByRole('link')
    expect(links.some((a) => a.getAttribute('href') === '/news/announcements/a1')).toBe(true)
    expect(links.some((a) => a.getAttribute('href') === '/activities/double-festival')).toBe(true)
  })

  it('无公告/活动数据时才回落 i18n 静态兜底', () => {
    liveMock.current = null
    render(<Marquee />)
    expect(screen.getAllByText('静态兜底甲').length).toBeGreaterThan(0)
  })

  it('自动动态:应用更新显示「更新」徽标并可点去下载,能力上新无链接不渲染箭头', () => {
    liveMock.current = [
      {
        id: 'auto-ver-ios-1.34.8',
        text: '手机端 1.34.8 已上线',
        kind: 'app-update',
        href: '/download',
        isNew: true,
      },
      {
        id: 'auto-feat-abc',
        text: '停保参保材料自动生成并挂载',
        kind: 'update',
        isNew: false,
      },
    ]
    render(<Marquee />)
    expect(screen.getAllByText('marketing.marquee.kinds.appUpdate').length).toBeGreaterThan(0)
    expect(screen.getAllByText('停保参保材料自动生成并挂载').length).toBeGreaterThan(0)
    const links = screen.getAllByRole('link')
    expect(links.some((a) => a.getAttribute('href') === '/download')).toBe(true)
    const featureSpan = screen.getAllByText('停保参保材料自动生成并挂载')[0]!
    expect(featureSpan.closest('a')).toBeNull()
    // 样式与项目规范统一:不透明白底卡片、无渐变、鲜标用业务中文「最新」而非英文 NEW;
    // 2026-12-20 补悬浮感:统一阴影档 + 最轻分隔线描出卡片边界,不引入渐变/杂色
    const bar = screen.getByLabelText('marketing.marquee.ariaLabel')
    expect(bar.className).not.toMatch(/gradient/)
    expect(bar.className).toContain('bg-card')
    expect(bar.className).toContain('shadow-elevation-md')
    expect(bar.className).toContain('ring-line-divider')
    expect(screen.getAllByText('最新').length).toBeGreaterThan(0)
    expect(screen.queryByText('NEW')).toBeNull()
  })
})
