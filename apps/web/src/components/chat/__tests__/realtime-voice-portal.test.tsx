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

import { fireEvent, render, waitFor } from '@testing-library/react'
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
  reply: '',
  errorText: '',
  muted: false,
  start: vi.fn(),
  stop: vi.fn(),
  interrupt: vi.fn(),
  sendText: vi.fn((_text: string) => true),
  toggleMute: vi.fn(),
  feedAudioBlob: vi.fn(),
}))
vi.mock('@/hooks/use-realtime-voice', () => ({
  useRealtimeVoice: () => ({
    state: voiceMock.state,
    volume: 0,
    transcript: voiceMock.transcript,
    errorText: voiceMock.errorText,
    speakingText: '',
    reply: voiceMock.reply,
    metrics: null,
    muted: voiceMock.muted,
    start: voiceMock.start,
    stop: voiceMock.stop,
    interrupt: voiceMock.interrupt,
    sendText: voiceMock.sendText,
    toggleMute: voiceMock.toggleMute,
    feedAudioBlob: voiceMock.feedAudioBlob,
  }),
}))

const hosts: HTMLElement[] = []

beforeEach(() => {
  voiceMock.state = 'idle'
  voiceMock.transcript = ''
  voiceMock.reply = ''
  voiceMock.errorText = ''
  voiceMock.muted = false
  voiceMock.start.mockClear()
  voiceMock.stop.mockClear()
  voiceMock.interrupt.mockClear()
  voiceMock.sendText.mockClear()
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
    render(<RealtimeVoiceDialog open={false} onClose={vi.fn()} />, {
      container: host,
    })
    expect(document.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()
  })

  it('autoStart 打开时自动开始收音,普通打开不自动开始', () => {
    const host = makeContainerHost()
    render(<RealtimeVoiceDialog open autoStart onClose={vi.fn()} />, { container: host })
    expect(voiceMock.start).toHaveBeenCalledTimes(1)
  })

  it('autoStart=false 时仍由用户点麦克风开始', () => {
    const host = makeContainerHost()
    render(<RealtimeVoiceDialog open onClose={vi.fn()} />, { container: host })
    expect(voiceMock.start).not.toHaveBeenCalled()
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

  it('聆听中可展开打字输入,回车发一轮文字并清空输入框', () => {
    voiceMock.state = 'listening'
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })
    expect(document.querySelector('[data-testid="realtime-voice-text-input"]')).toBeNull()
    fireEvent.click(document.querySelector('[data-testid="realtime-voice-type-toggle"]') as Element)
    const input = document.querySelector(
      '[data-testid="realtime-voice-text-input"]',
    ) as HTMLInputElement
    expect(input).not.toBeNull()
    fireEvent.change(input, { target: { value: '  帮我整理成三条要点  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(voiceMock.sendText).toHaveBeenCalledWith('帮我整理成三条要点')
    expect(input.value).toBe('')
    unmount()
  })

  it('可把同窗格主输入框草稿一键发给语音,并在成功后清空主输入框草稿', () => {
    voiceMock.state = 'listening'
    let consumed: { paneId?: string | null; expectedText?: string } | null = null
    const onQuery = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          paneId?: string | null
          onDraft?: (text: string) => void
        }>
      ).detail
      if (detail.paneId === 'pane-9') detail.onDraft?.('  来自主输入框的草稿  ')
    }
    const onConsume = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          paneId?: string | null
          expectedText?: string
          onConsumed?: () => void
        }>
      ).detail
      consumed = { paneId: detail.paneId, expectedText: detail.expectedText }
      detail.onConsumed?.()
    }
    window.addEventListener('ihui:voice-draft-query', onQuery)
    window.addEventListener('ihui:voice-draft-consume', onConsume)
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} paneId="pane-9" />, {
      container: host,
    })
    try {
      fireEvent.click(
        document.querySelector('[data-testid="realtime-voice-type-toggle"]') as Element,
      )
      fireEvent.click(
        document.querySelector('[data-testid="realtime-voice-draft-send"]') as Element,
      )
      expect(voiceMock.sendText).toHaveBeenCalledTimes(1)
      expect(voiceMock.sendText).toHaveBeenCalledWith('来自主输入框的草稿')
      expect(consumed).toEqual({
        paneId: 'pane-9',
        expectedText: '来自主输入框的草稿',
      })
      const input = document.querySelector(
        '[data-testid="realtime-voice-text-input"]',
      ) as HTMLInputElement
      expect(input.value).toBe('')
      expect(input.placeholder).toBe('已把主输入框草稿发给语音助手')
    } finally {
      window.removeEventListener('ihui:voice-draft-query', onQuery)
      window.removeEventListener('ihui:voice-draft-consume', onConsume)
    }
    unmount()
  })

  it('草稿发送失败时不迁走主输入框草稿并给出提示', () => {
    voiceMock.state = 'listening'
    voiceMock.sendText.mockReturnValueOnce(false)
    let consumed = false
    const onQuery = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          paneId?: string | null
          onDraft?: (text: string) => void
        }>
      ).detail
      if (detail.paneId === 'pane-9') detail.onDraft?.('还要改的草稿')
    }
    const onConsume = (event: Event) => {
      const detail = (event as CustomEvent<{ onConsumed?: () => void }>).detail
      consumed = true
      detail.onConsumed?.()
    }
    window.addEventListener('ihui:voice-draft-query', onQuery)
    window.addEventListener('ihui:voice-draft-consume', onConsume)
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} paneId="pane-9" />, {
      container: host,
    })
    try {
      fireEvent.click(
        document.querySelector('[data-testid="realtime-voice-type-toggle"]') as Element,
      )
      fireEvent.click(
        document.querySelector('[data-testid="realtime-voice-draft-send"]') as Element,
      )
      expect(voiceMock.sendText).toHaveBeenCalledWith('还要改的草稿')
      expect(consumed).toBe(false)
      const input = document.querySelector(
        '[data-testid="realtime-voice-text-input"]',
      ) as HTMLInputElement
      expect(input.value).toBe('')
      expect(input.placeholder).toBe('没发出去，草稿还留在输入框里')
    } finally {
      window.removeEventListener('ihui:voice-draft-query', onQuery)
      window.removeEventListener('ihui:voice-draft-consume', onConsume)
    }
    unmount()
  })

  it('主输入框没有草稿时提示而不是静默无反应', () => {
    voiceMock.state = 'listening'
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })
    fireEvent.click(document.querySelector('[data-testid="realtime-voice-type-toggle"]') as Element)
    fireEvent.click(document.querySelector('[data-testid="realtime-voice-draft-send"]') as Element)
    const input = document.querySelector(
      '[data-testid="realtime-voice-text-input"]',
    ) as HTMLInputElement
    expect(input.placeholder).toBe('输入框里还没有草稿')
    unmount()
  })

  it('showBackgroundWatch=false 时隐藏桌面专属「后台看屏」入口,默认仍显示', () => {
    const first = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: makeContainerHost(),
    })
    expect(document.querySelector('[data-testid="realtime-voice-background-watch"]')).not.toBeNull()
    first.unmount()

    render(<RealtimeVoiceDialog open onClose={vi.fn()} showBackgroundWatch={false} />, {
      container: makeContainerHost(),
    })
    expect(document.querySelector('[data-testid="realtime-voice-root"]')).not.toBeNull()
    expect(document.querySelector('[data-testid="realtime-voice-background-watch"]')).toBeNull()
  })

  it('顶栏入口传 anchorPlacement="below" 时贴在锚点下方 8px、左缘对齐入口,默认仍贴着入口向上弹', () => {
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () =>
      ({
        x: 454,
        y: 8,
        left: 454,
        top: 8,
        right: 490,
        bottom: 44,
        width: 36,
        height: 36,
        toJSON: () => ({}),
      }) as DOMRect
    document.body.appendChild(anchor)
    const anchorRef = { current: anchor }
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(Math.max(vw - 24, 240), 416)
    const half = width / 2
    const expectedCenter = Math.min(Math.max(454 + half, half + 12), vw - half - 12)

    const host = makeContainerHost()
    const { unmount } = render(
      <RealtimeVoiceDialog open onClose={vi.fn()} anchorRef={anchorRef} anchorPlacement="below" />,
      { container: host },
    )
    const root = document.querySelector('[data-testid="realtime-voice-root"]') as HTMLElement
    expect(root.style.left).toBe(`${expectedCenter}px`)
    expect(root.style.top).toBe('52px')
    expect(root.style.bottom).toBe('')
    const region = root.querySelector('[role="region"]') as HTMLElement
    expect(region.className).toContain('origin-top-left')
    expect(region.className).toContain('slide-in-from-top-1')
    unmount()

    const host2 = makeContainerHost()
    render(<RealtimeVoiceDialog open onClose={vi.fn()} anchorRef={anchorRef} />, {
      container: host2,
    })
    const root2 = document.querySelector('[data-testid="realtime-voice-root"]') as HTMLElement
    expect(root2.style.top).toBe('')
    expect(root2.style.bottom).toBe(`${Math.max(12, vh - 8 + 8)}px`)
  })

  it('开麦失败退回可自测会话时,标题与提示不谎报「我在听」,并给重试与音频文件测试入口', () => {
    voiceMock.state = 'listening'
    voiceMock.errorText = '麦克风权限被拒绝，请在系统或浏览器设置里允许后重试'
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open autoStart onClose={vi.fn()} />, {
      container: host,
    })
    const region = document.querySelector('[role="region"]') as HTMLElement
    expect(region.textContent).toContain('出了点问题')
    expect(region.textContent).toContain('检查一下麦克风或网络')
    expect(region.textContent).not.toContain('我在听')
    const alert = region.querySelector('[data-testid="realtime-voice-mic-error"]') as HTMLElement
    expect(alert.textContent).toContain('麦克风权限被拒绝，请在系统或浏览器设置里允许后重试')
    expect(region.querySelector('button[aria-label="打断"]')).toBeNull()
    expect(region.querySelector('button[aria-label="静音"]')).toBeNull()
    expect(region.querySelectorAll('button[aria-label="用音频文件测试"]').length).toBe(0)
    const buttons = Array.from(region.querySelectorAll('button'))
    const retry = buttons.find((b) => b.textContent?.trim() === '重试')
    const fileTest = buttons.find((b) => b.textContent?.trim() === '用音频文件测试')
    expect(retry).toBeTruthy()
    expect(fileTest).toBeTruthy()
    fireEvent.click(retry!)
    expect(voiceMock.stop).toHaveBeenCalledTimes(1)
    expect(voiceMock.start).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('麦克风失败后用音频文件自测时,已出现的转写与回复不被旧麦克风错误文案盖住', () => {
    voiceMock.state = 'thinking'
    voiceMock.transcript = '把会议纪要整理成三条要点'
    voiceMock.errorText = '没有检测到可用的麦克风，请检查设备后重试'
    const host = makeContainerHost()
    const { unmount, rerender } = render(<RealtimeVoiceDialog open onClose={vi.fn()} />, {
      container: host,
    })
    let region = document.querySelector('[role="region"]') as HTMLElement
    expect(region.querySelector('[data-testid="realtime-voice-live-text"]')?.textContent).toBe(
      '把会议纪要整理成三条要点',
    )
    expect(region.textContent).toContain('把会议纪要整理成三条要点')
    expect(region.textContent).not.toContain('没有检测到可用的麦克风')
    expect(region.querySelector('[data-testid="realtime-voice-mic-error"]')).toBeNull()

    voiceMock.state = 'speaking'
    voiceMock.transcript = ''
    voiceMock.reply = '好的，已经帮你整理成三条要点'
    rerender(<RealtimeVoiceDialog open onClose={vi.fn()} />)
    region = document.querySelector('[role="region"]') as HTMLElement
    expect(region.querySelector('[data-testid="realtime-voice-live-text"]')?.textContent).toBe(
      '好的，已经帮你整理成三条要点',
    )
    expect(region.textContent).toContain('好的，已经帮你整理成三条要点')
    expect(region.textContent).not.toContain('没有检测到可用的麦克风')
    unmount()
  })

  it('麦克风失败态下音频文件测试结束后,保留已出现的回复不被无麦错误条吞掉', () => {
    voiceMock.state = 'listening'
    voiceMock.reply = '用音频文件跑出来的真实回复'
    voiceMock.errorText = '没有检测到可用的麦克风，请检查设备后重试'
    const host = makeContainerHost()
    render(<RealtimeVoiceDialog open onClose={vi.fn()} />, { container: host })
    const region = document.querySelector('[role="region"]') as HTMLElement
    expect(region.querySelector('[data-testid="realtime-voice-live-text"]')?.textContent).toBe(
      '用音频文件跑出来的真实回复',
    )
    expect(region.querySelector('[data-testid="realtime-voice-mic-error"]')?.textContent).toContain(
      '没有检测到可用的麦克风',
    )
  })

  it('拉出/收回有 200ms 进出场动画,退场播完才卸载并回调 onExitComplete', async () => {
    const onExit = vi.fn()
    const host = makeContainerHost()
    const { rerender } = render(
      <RealtimeVoiceDialog open onClose={vi.fn()} onExitComplete={onExit} />,
      { container: host },
    )
    const region = document.querySelector('[role="region"]') as HTMLElement
    const openTokens = region.className.split(/\s+/)
    expect(openTokens).toContain('animate-in')
    expect(openTokens).not.toContain('animate-out')
    expect(region.className).toContain('origin-bottom')
    expect(region.className).toContain('slide-in-from-bottom-1')
    expect(region.className).toContain('[&.animate-in.animate-in]:[animation-duration:200ms]')

    rerender(<RealtimeVoiceDialog open={false} onClose={vi.fn()} onExitComplete={onExit} />)
    const closing = document.querySelector('[role="region"]') as HTMLElement
    expect(closing).not.toBeNull()
    const closingTokens = closing.className.split(/\s+/)
    expect(closingTokens).toContain('animate-out')
    expect(closingTokens).not.toContain('animate-in')
    expect(closing.className).toContain('slide-out-to-bottom-1')
    expect(closing.className).toContain('pointer-events-none')
    expect(onExit).not.toHaveBeenCalled()
    await waitFor(() => expect(onExit).toHaveBeenCalledTimes(1), { timeout: 1500 })
    expect(document.querySelector('[data-testid="realtime-voice-root"]')).toBeNull()
  })

  it('按 Escape 关闭胶囊', () => {
    const onClose = vi.fn()
    const host = makeContainerHost()
    const { unmount } = render(<RealtimeVoiceDialog open onClose={onClose} />, {
      container: host,
    })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    unmount()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
