// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音浮层的 Portal 宿主回归。
 *
 * 为什么必须有这条:浮层用 `fixed inset-0` 表达"全屏",但 CSS Containment 规范规定
 * 带 `container-type` 的祖先会成为 position:fixed 的**包含块**。本浮层的宿主是输入区
 * 工具栏,而 `.ai-input-toolbar` 正是容器查询的容器 —— 线上实测浮层退化成
 * 384×346 @ (84,279) 的一小块,缩在右下角,主按钮直接跑出视口。
 * 肉眼很难看出"定位被容器吃了",所以这里把"父节点必须是 body"钉成断言。
 */

import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})
import { RealtimeVoiceDialog } from '../realtime-voice-dialog'

// 浮层只管展示,把会连 WebSocket 的引擎整体替掉
vi.mock('@/hooks/use-realtime-voice', () => ({
  useRealtimeVoice: () => ({
    state: 'idle',
    volume: 0,
    transcript: '',
    speakingText: '',
    reply: '',
    metrics: null,
    start: vi.fn(),
    stop: vi.fn(),
    interrupt: vi.fn(),
    feedAudioBlob: vi.fn(),
  }),
}))

const hosts: HTMLElement[] = []

afterEach(() => {
  for (const h of hosts.splice(0)) h.remove()
  document.body.innerHTML = ''
})

function makeContainerHost() {
  const host = document.createElement('div')
  host.className = 'ai-input-toolbar'
  document.body.appendChild(host)
  hosts.push(host)
  return host
}

describe('实时语音浮层 / Portal 宿主', () => {
  it('渲染到 document.body,不留在 container-type 宿主里', () => {
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })

    const root = document.querySelector('[data-testid="realtime-voice-root"]')
    expect(root).not.toBeNull()
    // 核心断言:父节点是 body。若退回宿主,fixed 会相对 .ai-input-toolbar 定位
    expect(root?.parentElement).toBe(document.body)
    // 宿主里不许残留一份,否则等于渲染了两层
    expect(host.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()

    unmount()
  })

  it('open=false 时不渲染任何节点', () => {
    const host = makeContainerHost()
    render(<RealtimeVoiceDialog open={false} onClose={vi.fn()} />, { container: host })
    expect(document.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
