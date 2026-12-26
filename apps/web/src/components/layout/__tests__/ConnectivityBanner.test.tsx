// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 票85④ —— ConnectivityBanner 渲染级用例:档位直接来自共享层 `bannerKindFor`,
// 组件**不许自己再判一次**,所以这里只验"四档各画各的格、且措辞不串台":
//   none        不渲染;
//   slow        中性提示(慢网 ≠ 断网),桌面宿主内也不附"本地仍可用"(还没断);
//   unconfirmed 只说"连不上服务器 / 无法确认",**绝不写成"你没网"**;
//   offline     才写"本端已断网",桌面宿主内补一句本地 Git 通道仍可用。
//
// 2026-12-06 追加:形态必须是覆盖层 —— 外层 `position:fixed` 且不占文档流,
// 出现/消失不得推动下方页面(用户实报"横幅把下面的容器搞窜位置")。

import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ConnectivityBannerKind, ConnectivityReason } from '@ihui/shared/utils/connectivity'
import { FLOATING_BANNER_ANCHOR_STYLE } from '../FloatingBanner'

const hookState = vi.hoisted(() => ({
  banner: 'none' as ConnectivityBannerKind,
  reason: 'no-sample' as ConnectivityReason,
}))
const tauriState = vi.hoisted(() => ({ isTauri: false }))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `connectivity.${key}`,
}))

vi.mock('@/hooks/use-connectivity', () => ({
  useConnectivity: () => hookState,
}))

vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: () => tauriState.isTauri,
}))

import { ConnectivityBanner, UNCONFIRMED_BANNER_DELAY_MS } from '../ConnectivityBanner'

function bannerOf(kind: ConnectivityBannerKind, reason: ConnectivityReason = 'no-sample') {
  hookState.banner = kind
  hookState.reason = reason
  if (kind === 'unconfirmed') vi.useFakeTimers()
  const view = render(<ConnectivityBanner />)
  if (kind === 'unconfirmed') {
    act(() => {
      vi.advanceTimersByTime(UNCONFIRMED_BANNER_DELAY_MS)
    })
  }
  const el = view.container.querySelector('[data-testid="connectivity-banner"]')
  if (kind === 'unconfirmed') vi.useRealTimers()
  return el
}

beforeEach(() => {
  hookState.banner = 'none'
  hookState.reason = 'no-sample'
  tauriState.isTauri = false
})

afterEach(() => {
  tauriState.isTauri = false
})

describe('票85④ / ConnectivityBanner 四档', () => {
  it('none ⇒ 一个节点都不渲染(安静即常态)', () => {
    expect(bannerOf('none')).toBeNull()
  })

  it('slow ⇒ 独立的 slow 格,措辞是"慢"不是"断"', () => {
    const el = bannerOf('slow', 'slow-response')
    expect(el?.getAttribute('data-kind')).toBe('slow')
    expect(el?.textContent).toContain('connectivity.slow')
    expect(el?.textContent).not.toContain('connectivity.deviceOffline')
    expect(el?.textContent).not.toContain('connectivity.serverUnreachable')
  })

  it('slow 档即便在桌面宿主内也不附"本地 Git 通道"(还没断网,不必安抚)', () => {
    tauriState.isTauri = true
    const el = bannerOf('slow', 'slow-response')
    expect(el?.getAttribute('data-kind')).toBe('slow')
    expect(el?.textContent).not.toContain('connectivity.hostLocalAvailable')
  })

  it('unconfirmed 档设 8 秒宽限，短暂抖动恢复时不弹误报', () => {
    vi.useFakeTimers()
    hookState.banner = 'unconfirmed'
    hookState.reason = 'probe-target-unreachable'
    const view = render(<ConnectivityBanner />)
    expect(view.container.querySelector('[data-testid="connectivity-banner"]')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(UNCONFIRMED_BANNER_DELAY_MS - 1)
    })
    expect(view.container.querySelector('[data-testid="connectivity-banner"]')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(view.container.querySelector('[data-testid="connectivity-banner"]')).not.toBeNull()
    vi.useRealTimers()
  })

  it('unconfirmed + 目标不可达 ⇒ 说"连不上服务器,网络正常",绝不写成"你没网"', () => {
    const el = bannerOf('unconfirmed', 'probe-target-unreachable')
    expect(el?.getAttribute('data-kind')).toBe('unconfirmed')
    expect(el?.textContent).toContain('connectivity.serverUnreachable')
    expect(el?.textContent).not.toContain('connectivity.deviceOffline')
    expect(el?.textContent).not.toContain('connectivity.hostLocalAvailable')
  })

  it('unconfirmed + 尺子跑不动 ⇒ 说"无法确认网络状态",同样不写成"你没网"', () => {
    const el = bannerOf('unconfirmed', 'probe-unavailable')
    expect(el?.textContent).toContain('connectivity.probeUnavailable')
    expect(el?.textContent).not.toContain('connectivity.deviceOffline')
  })

  it('offline ⇒ 才写"本端已断网"', () => {
    const el = bannerOf('offline', 'device-offline-signal')
    expect(el?.getAttribute('data-kind')).toBe('offline')
    expect(el?.textContent).toContain('connectivity.deviceOffline')
    expect(el?.textContent).not.toContain('connectivity.serverUnreachable')
  })

  it('桌面宿主内 offline ⇒ 补一句「本地 Git 通道仍可用」(宿主 git 三命令零网络依赖)', () => {
    tauriState.isTauri = true
    const el = bannerOf('offline', 'device-offline-signal')
    expect(el?.textContent).toContain('connectivity.hostLocalAvailable')
  })

  it('形态是覆盖层:外层 position:fixed + 顶部居中,不占文档流(不得推挤下方容器)', () => {
    const el = bannerOf('slow', 'slow-response')
    const host = el?.parentElement
    expect(host).not.toBeNull()
    const hostClass = host?.getAttribute('class') ?? ''
    expect(hostClass).toContain('fixed')
    expect(hostClass).toContain('top-1.5')
    expect(hostClass).toContain('justify-center')
    expect(hostClass).not.toContain('top-20')
    expect(FLOATING_BANNER_ANCHOR_STYLE.left).toContain('--work-area-left')
    expect(FLOATING_BANNER_ANCHOR_STYLE.left).toContain('--topbar-tags-right')
  })

  it('面是不透明卡片底:bg-card + 12px 圆角 + 细描边 + 同档投影(2026-12-14 纯色化)', () => {
    const el = bannerOf('slow', 'slow-response')
    const cls = el?.getAttribute('class') ?? ''
    // 不透明卡片底,不再是半透明玻璃 token,也不再有背景模糊
    expect(cls).toContain('bg-card')
    expect(cls).not.toContain('backdrop-blur')
    expect(el?.getAttribute('style') ?? '').not.toContain('--color-glass-bg')
    expect(cls).toContain('rounded-xl')
    expect(cls).toContain('border-line-container')
    expect(cls).toContain('shadow-elevation-lg')
    // 白字方案已随实底一起退役
    expect(el?.getAttribute('style') ?? '').not.toContain('--color-toast-foreground')
  })

  it('三档共用同一块玻璃底,差异只在图标语义色(断网红 / 慢网琥珀 / 未判定中性)', () => {
    const toneOf = (kind: ConnectivityBannerKind, reason: ConnectivityReason) => {
      const el = bannerOf(kind, reason)
      const icon = el?.querySelector('svg')
      if (!icon) throw new Error('找不到图标节点:结构已变,请同步这把锁而不是放宽它')
      return icon.getAttribute('style') ?? ''
    }
    const offline = toneOf('offline', 'device-offline-signal')
    const slow = toneOf('slow', 'slow-response')
    const unconf = toneOf('unconfirmed', 'probe-target-unreachable')
    expect(offline).toContain('--color-danger')
    expect(slow).toContain('--color-warning-amber-text')
    expect(unconf).toContain('--color-info-text')
    expect(new Set([offline, slow, unconf]).size).toBe(3)
    // 三档外层底色同一档(玻璃),不得按档换
    for (const [kind, reason] of [
      ['offline', 'device-offline-signal'],
      ['slow', 'slow-response'],
      ['unconfirmed', 'probe-target-unreachable'],
    ] as const) {
      const el = bannerOf(kind, reason)
      expect(el?.getAttribute('class') ?? '').toContain('bg-card')
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
