// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 台账 G-1113920 的常驻锁(第二把):横幅的**可见形态**必须跟着档位走,
// 而"未判定"在屏幕上不得长成"已确认离线"。
//
// 为什么单独一把:判据分档(connectivity-grading.test.ts 证的那半)只说明状态机给什么值;
// 票面现场是**渲染层**的失真 —— 一个布尔 `isOnline` 被渲染成唯一的红色文案。所以这一把直接
// 渲染真的 `<OfflineBanner>`(不替身),按四档喂,断言文案与"红色只属于 offline"。
// i18n 走注入(`vi.mock('../src/i18n')`),假 t 返回键名本身 ⇒ 断言读的是"取到哪一格",
// 不会出现"文案写死在组件里也能过"的假绿。
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { OfflineBanner } from '../src/components/OfflineBanner'
import { BAR_SURFACE } from '../src/theme/bar-surface'
import { tokens as tk } from '../src/theme/active-tokens'

// 假 t 直接把键回显:组件若写死中文(本票的旧形态),断言就会拿到中文而不是键名。
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({
    locale: 'zh-CN',
    setLocale: async () => {},
    t: (key: string) => `KEY:${key}`,
  }),
}))

describe('G-1113920 横幅四档的可见形态', () => {
  it('offline ⇒ 渲染 network.offline 文案', () => {
    const { container } = render(<OfflineBanner banner="offline" reason="device-offline-signal" />)
    expect(container.textContent).toContain('KEY:network.offline')
    expect(container.textContent).not.toContain('KEY:network.slow')
  })

  it('slow ⇒ 渲染 network.slow,且不得同时出现断网文案(慢网 ≠ 断网)', () => {
    const { container } = render(<OfflineBanner banner="slow" reason="slow-response" />)
    expect(container.textContent).toContain('KEY:network.slow')
    expect(container.textContent).not.toContain('network.offline')
  })

  it('unconfirmed + probe-target-unreachable ⇒ 说"连不上服务器"而不是"用户没网"', () => {
    const { container } = render(
      <OfflineBanner banner="unconfirmed" reason="probe-target-unreachable" />,
    )
    expect(container.textContent).toContain('KEY:network.serverUnreachable')
    expect(container.textContent).not.toContain('network.offline')
  })

  it('unconfirmed + probe-unavailable ⇒ 走"探测本身跑不动"那一格(与上一格不同文案)', () => {
    const { container } = render(<OfflineBanner banner="unconfirmed" reason="probe-unavailable" />)
    expect(container.textContent).toContain('KEY:network.probeUnavailable')
    expect(container.textContent).not.toContain('network.offline')
  })

  it('none ⇒ 整条不渲染;缺省(props 不给)也必须是不渲染,不得默认亮红', () => {
    const { container: a } = render(<OfflineBanner banner="none" />)
    const { container: b } = render(<OfflineBanner />)
    expect(a.textContent).toBe('')
    expect(b.textContent).toBe('')
  })

  it('三档共用同一枚停靠面:底色一致,差异落在语义图标色,文字统一主文字色', () => {
    // jsdom 会把 '#FF3333' 归一成 'rgb(255, 51, 51)',所以两侧必须过同一个归一化再比 ——
    // 直接比字面量会红在书写形态上,而不是红在配色错了。
    const canon = (v: string): string => {
      const el = document.createElement('div')
      el.style.color = v
      const out = el.style.color
      if (!out) throw new Error(`颜色无法被解析,归一化后为空: ${JSON.stringify(v)}`)
      return out
    }
    // 2026-12-14 纯色化定案(李总:彻底不用液态玻璃):横幅底色就走 BAR_SURFACE
    // (与顶栏 NavChrome / 底栏 TabBar 同一枚纯色停靠面),三档不再各自换底色;
    // 断网/慢网/未判定的差异改由**图标语义色**表达,文字统一主文字色。
    const readBanner = (
      c: HTMLElement,
      key: string,
    ): { bg: string; color: string; position: string; stroke: string | null } => {
      const bar = c.firstElementChild as HTMLElement | null
      if (!bar) throw new Error('横幅未渲染:DOM 形态已变,请同步这把锁而不是放宽它')
      const leaf = [...c.querySelectorAll<HTMLElement>('*')].find(
        (n) => n.children.length === 0 && n.textContent === `KEY:${key}`,
      )
      if (!leaf) throw new Error(`找不到 ${key} 的文字节点:DOM 形态已变,请同步这把锁而不是放宽它`)
      if (!bar.style.backgroundColor || !leaf.style.color)
        throw new Error(`颜色未落到 DOM 上(${key}):取色口径已变,不得当"无色"放行`)
      return {
        bg: bar.style.backgroundColor,
        color: leaf.style.color,
        position: bar.style.position,
        // 只认**图标**那条 svg:横幅自 2026-12 起内嵌玻璃材质层(GLASS_BAR_SURFACE 的
        // linearGradient 也是 <svg>),裸 querySelector('svg') 会先命中那块无 stroke 的底色,
        // 取色口径就悄悄退化成 null。图标 svg 必带 stroke(lucide 由 color 落成 stroke)。
        stroke: bar.querySelector('svg[stroke]')?.getAttribute('stroke') ?? null,
      }
    }
    const offline = readBanner(
      render(<OfflineBanner banner="offline" reason="all-targets-unreachable" />).container,
      'network.offline',
    )
    const slow = readBanner(
      render(<OfflineBanner banner="slow" reason="slow-response" />).container,
      'network.slow',
    )
    const unconf = readBanner(
      render(<OfflineBanner banner="unconfirmed" reason="probe-target-unreachable" />).container,
      'network.serverUnreachable',
    )
    // 三档底色**相同**,且必须与停靠栏是同一枚面(BAR_SURFACE.backgroundColor,纯色 card),不是 toast 实底
    const surface = canon(String(BAR_SURFACE.backgroundColor))
    expect(canon(offline.bg)).toBe(surface)
    expect(canon(slow.bg)).toBe(surface)
    expect(canon(unconf.bg)).toBe(surface)
    expect(new Set([canon(offline.bg), canon(slow.bg), canon(unconf.bg)]).size).toBe(1)
    // 文字统一主文字色(三档同一值)
    const textPrimary = canon(tk.text.primary)
    expect(canon(offline.color)).toBe(textPrimary)
    expect(canon(slow.color)).toBe(textPrimary)
    expect(canon(unconf.color)).toBe(textPrimary)
    // 三档差异必须在图标色上,且两两不同(否则"三档长得一样",区分度归零)
    const strokes = [offline.stroke, slow.stroke, unconf.stroke]
    for (const s of strokes) expect(s).toBeTruthy()
    expect(new Set(strokes.map((s) => canon(s as string))).size).toBe(3)
    expect(canon(offline.stroke as string)).toBe(canon(tk.danger.DEFAULT))
    expect(canon(slow.stroke as string)).toBe(canon(tk.warning.amberText))
    expect(canon(unconf.stroke as string)).toBe(canon(tk.text.secondary))
    // 覆盖层形态锁:必须 absolute(不参与布局流),否则又会把下面的导航容器整体下推
    expect(offline.position).toBe('absolute')
    expect(slow.position).toBe('absolute')
    expect(unconf.position).toBe('absolute')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
