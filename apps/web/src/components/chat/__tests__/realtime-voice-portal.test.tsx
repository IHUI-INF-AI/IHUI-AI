// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音胶囊的 Portal 宿主与紧凑形态回归(2026-12-23)。
 *
 * 两条断言:
 *  1. 宿主必须是 body —— `.ai-input-toolbar` 带 `container-type`,会成为 fixed 的包含块,
 *     挂在工具栏里胶囊会被压成一小块;挂 body 才能稳定贴视口底部居中。
 *  2. 不得再出现 `inset-0` 全屏遮罩/全屏弹层 —— 李总定规:干掉语音弹层,
 *     改成贴着输入区上方的紧凑胶囊,谁在说话就在界面上显示声纹动效。
 */

import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
const voiceMock = vi.hoisted(() => ({
  state: 'idle' as 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error',
  transcript: '',
  muted: false,
  start: vi.fn(),
  stop: vi.fn(),
  interrupt: vi.fn(),
  toggleMute: vi.fn(),
  feedAudioBlob: vi.fn(),
}))
vi.mock('@/hooks/use-realtime-voice', () => ({
  useRealtimeVoice: () => ({
    state: voiceMock.state,
    volume: 0,
    transcript: voiceMock.transcript,
    speakingText: '',
    reply: '',
    metrics: null,
    muted: voiceMock.muted,
    start: voiceMock.start,
    stop: voiceMock.stop,
    interrupt: voiceMock.interrupt,
    toggleMute: voiceMock.toggleMute,
    feedAudioBlob: voiceMock.feedAudioBlob,
  }),
}))

const hosts: HTMLElement[] = []

beforeEach(() => {
  voiceMock.state = 'idle'
  voiceMock.transcript = ''
  voiceMock.muted = false
  voiceMock.start.mockClear()
  voiceMock.stop.mockClear()
  voiceMock.interrupt.mockClear()
  voiceMock.toggleMute.mockClear()
  voiceMock.feedAudioBlob.mockClear()
})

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

describe('实时语音胶囊 / Portal 宿主', () => {
  it('渲染到 document.body,是贴底紧凑胶囊而不是全屏弹层', () => {
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })

    const root = document.querySelector('[data-testid="realtime-voice-root"]')
    expect(root).not.toBeNull()
    // 核心断言 1:父节点是 body。若退回宿主,fixed 会相对 .ai-input-toolbar 定位
    expect(root?.parentElement).toBe(document.body)
    // 核心断言 2:不再铺满全屏,只做贴底居中的紧凑胶囊容器
    expect(root?.className).toContain('pointer-events-none')
    expect(root?.className).not.toContain('inset-0')
    // 胶囊本体在页面里只此一份,且不吞页面交互
    const region = root?.querySelector('[role="region"][aria-label="实时语音对话"]')
    expect(region).not.toBeNull()
    expect(region?.className).toContain('pointer-events-auto')
    // 宿主里不许残留一份,否则等于渲染了两层
    expect(host.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()

    unmount()
  })

  it('open=false 时不渲染任何节点', () => {
    const host = makeContainerHost()
    render(<RealtimeVoiceDialog open={false} onClose={vi.fn()} />, { container: host })
    expect(document.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()
  })

  it('有语音转写时可一键变成对话框草稿,并结束本轮语音', () => {
    voiceMock.state = 'thinking'
    voiceMock.transcript = '把会议纪要整理成三条要点'
    const onClose = vi.fn()
    const received: string[] = []
    const onAsk = (event: Event) => {
      received.push((event as CustomEvent<{ text: string }>).detail.text)
    }
    window.addEventListener('ihui:hud-ask', onAsk)
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={onClose} />, {
      container: host,
    })
    try {
      const button = document.querySelector('[data-testid="realtime-voice-to-draft"]')
      expect(button).not.toBeNull()
      fireEvent.click(button as Element)
    } finally {
      window.removeEventListener('ihui:hud-ask', onAsk)
    }
    expect(received).toEqual(['把会议纪要整理成三条要点'])
    expect(voiceMock.stop).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('没有转写文字时不显示转草稿按钮', () => {
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })
    expect(document.querySelector('[data-testid="realtime-voice-to-draft"]')).toBeNull()
    unmount()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
