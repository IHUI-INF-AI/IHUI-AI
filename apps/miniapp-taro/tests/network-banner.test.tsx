// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序连通性浮层:形态锁(与 RN OfflineBanner / Web ConnectivityBanner 同一张脸)。
 *
 * 2026-12-06 用户二次定档「跟顶部标签栏同一套液态玻璃」后,这把锁改成锁三件事:
 *   ① 面是**统一一档**的玻璃(与顶栏/底栏同一枚 `dockSurface` 派生),三档不再各自换底色;
 *   ② 差异落在**图标语义色**(断网红 / 慢网琥珀 / 未判定中性),文字统一主文字色;
 *   ③ 仍然是 `position:fixed` 覆盖层 + 未入场滑入,- none 不渲染任何节点。
 */
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@tarojs/components', () => {
  const make = (tag: string) => {
    const Comp = (props: Record<string, unknown>) => createElement(tag, props)
    Comp.displayName = `TaroStub_${tag}`
    return Comp
  }
  return { View: make('div'), Text: make('span') }
})

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tList: () => [],
    locale: 'zh-CN',
    setLocale: () => {},
  }),
}))

// 主题钩子走假值:本用例只判亮档(暗档由 getRnTokens 同一份表派生,不在这里重复造数据)
vi.mock('@/lib/theme', () => ({
  useAppTheme: () => ({ resolved: 'light' }),
  useThemeRoot: () => ({ resolved: 'light', themeClass: '' }),
  themeWindowBg: () => '#fff',
}))

vi.mock('@/lib/skin', () => ({
  skinWindowBg: () => '#fff',
  useSkinClass: () => '',
}))

vi.mock('@ihui/ui-native/color-scheme', () => ({
  AppColorSchemeProvider: ({ children }: { children?: unknown }) => children ?? null,
}))

vi.mock('@/components/LineIcon', () => ({
  default: (props: { name: string; color?: string }) =>
    createElement('i', { 'data-icon': props.name, 'data-color': props.color }),
}))

const status = vi.hoisted(() => ({
  now: { banner: 'none' as string, reason: 'no-sample' as string },
}))

vi.mock('@/lib/network-status', () => ({
  getNetworkStatus: () => status.now,
  getNetworkStatusVersion: () => 0,
  subscribeNetworkStatus: () => () => {},
}))

import { chipSurface } from '../src/constants/bar-surface'

import {
  NetworkBanner,
  networkBannerPillStyle,
  networkBannerTone,
} from '../src/components/ThemeRoot'

const SURFACE_BG = String(chipSurface('light').backgroundColor)

function render(banner: string, reason = 'no-sample'): string {
  status.now = { banner, reason }
  return renderToStaticMarkup(createElement(NetworkBanner))
}

describe('小程序连通性浮层', () => {
  it('banner=none 不渲染任何节点(不占位、不推挤内容)', () => {
    expect(render('none')).toBe('')
  })

  it('覆盖层固定在顶部 8px:position:fixed + top:16rpx(750rpx 设计稿)', () => {
    const html = render('slow', 'slow-response')
    expect(html).toContain('position:fixed')
    expect(html).toContain('top:16rpx')
    expect(html).toContain('z-index:9999')
    expect(html).toContain('justify-content:center')
  })

  it('面是与顶栏同款的纯色卡面:不透明卡底 + 12px 同档圆角 + 细描边,无背景模糊', () => {
    const html = render('slow', 'slow-response')
    // 与顶部标签栏同一枚 token（chipSurface 派生）
    expect(html).toContain('background-color:' + SURFACE_BG)
    // 2026-12-14 纯色化:背景模糊随材质删除,不得回潮
    expect(html).not.toContain('backdrop-filter')
    expect(html).not.toContain('-webkit-backdrop-filter')
    // 圆角 rnRadius.xl(12px) → 24rpx
    expect(html).toContain('border-radius:24rpx')
    // 描边与顶栏同一枚 chipSurface token,不再在这里写死字面量
    expect(html).toContain('border:' + String(chipSurface('light').border))
  })

  it('三档共用同一块卡面底(不再按档换底色),差异只落在图标语义色', () => {
    const surfaces = ['offline', 'slow', 'unconfirmed'].map((kind) => {
      status.now = { banner: kind, reason: 'probe-target-unreachable' }
      const html = renderToStaticMarkup(createElement(NetworkBanner))
      const m = html.match(/background-color:([^;]+);/)
      expect(m?.[1]).toBe(SURFACE_BG)
      return m?.[1]
    })
    expect(new Set(surfaces).size).toBe(1)

    // 图标色三档必须两两不同(断网红 #dc2626 / 慢网琥珀 #92400e / 未判定中性 #666666)
    const tones = ['offline', 'slow', 'unconfirmed'].map(
      (kind) => networkBannerTone('light', kind as never) as string,
    )
    expect(new Set(tones).size).toBe(3)
    expect(tones[0]).toBe('#dc2626')
    expect(tones[1]).toBe('#92400e')
    expect(tones[2]).toBe('#666666')
  })

  it('slow 档:同款玻璃 + 琥珀色 wifi 图标 + 文案 key', () => {
    const html = render('slow', 'slow-response')
    expect(html).toContain('data-kind="slow"')
    expect(html).toContain('data-icon="wifi"')
    expect(html).toContain('data-color="#92400e"')
    expect(html).toContain('network.slow')
  })

  it('offline 档:同款玻璃 + 红色 wifi-off 图标', () => {
    const html = render('offline', 'device-offline-signal')
    expect(html).toContain('data-kind="offline"')
    expect(html).toContain('data-icon="wifi-off"')
    expect(html).toContain('data-color="#dc2626"')
    expect(html).toContain('network.offline')
  })

  it('unconfirmed 分两句:目标不可达 vs 尺子不可用,图标走中性色', () => {
    const unreachable = render('unconfirmed', 'probe-target-unreachable')
    expect(unreachable).toContain('data-icon="circle-help"')
    expect(unreachable).toContain('data-color="#666666"')
    expect(unreachable).toContain('network.serverUnreachable')

    const unavailable = render('unconfirmed', 'probe-unavailable')
    expect(unavailable).toContain('network.probeUnavailable')
  })

  it('文字统一主文字色(玻璃上半透明底,纯白字不可读)', () => {
    const html = render('offline', 'device-offline-signal')
    expect(html).toContain('color:#0A0A0A')
    expect(html).not.toContain('--color-toast-foreground')
  })

  it('未入场从上方滑入(translateY(-110%) + opacity 0),入场后归位', () => {
    expect(networkBannerPillStyle('light', false)).toMatchObject({
      transform: 'translateY(-110%)',
      opacity: 0,
    })
    expect(networkBannerPillStyle('light', true)).toMatchObject({
      transform: 'translateY(0)',
      opacity: 1,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


