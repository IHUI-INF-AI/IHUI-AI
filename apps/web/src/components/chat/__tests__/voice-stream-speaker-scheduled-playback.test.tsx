// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍‌​​‌‌​‌‍‍‌‌​​​​‌‍‍‌‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍‌​‌‌​‌‌‌‍‍​‌​​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​‌‌‌‌‌‍‍​‌‌​‌‌​‍‍‌​​‌‌‌‌‍‍​‌​​‌‌​​‍‍​‌​‌‌‌‌‌‍‍​​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * VoiceStreamSpeaker WebAudio 时间轴无缝排程回归(2026-12-29 朗读卡顿修复)。
 *
 * 立因:旧实现每段都 new Audio(objectUrl) 并等上一段 ended 才起下一段,
 * 段间必然有加载/解码/play() 启动空档;这里钉住:
 *  ① 两段解码后按首尾相接的时间排进同一个 AudioContext(第二段 startAt == 第一段 endAt);
 *  ② WebAudio 路径不再创建 object URL;
 *  ③ 停播/卸载时已排程的源全部 stop,上下文关闭,不留继续出声的孤儿节点。
 */
import * as React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('@ihui/ui-react', () => ({
  IconButton: () => null,
}))

const store: { isStreaming: boolean; messages: Array<{ role: string; content?: string }> } = {
  isStreaming: false,
  messages: [],
}
vi.mock('@/stores/chat', () => ({
  useChatStore: (sel: (s: typeof store) => unknown) => sel(store),
}))
vi.mock('@/stores/auth-store', () => ({
  useWebAuthStore: Object.assign(
    (sel: (s: { token: string | null }) => unknown) => sel({ token: null }),
    { getState: () => ({ token: null }) },
  ),
}))

class FakeParam {
  setValueAtTime = vi.fn()
  linearRampToValueAtTime = vi.fn()
}

class FakeGain {
  gain = new FakeParam()
  connect = vi.fn()
}

class FakeSource {
  static instances: FakeSource[] = []
  buffer: AudioBuffer | null = null
  onended: (() => void) | null = null
  startedAt: number | null = null
  stopped = false

  constructor() {
    FakeSource.instances.push(this)
  }

  connect = vi.fn()
  start(when: number): void {
    this.startedAt = when
  }
  stop(): void {
    this.stopped = true
  }
  emitEnded(): void {
    this.onended?.()
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  state: AudioContextState = 'running'
  currentTime = 10
  destination = {} as AudioDestinationNode
  closed = false
  private decodeCount = 0

  constructor() {
    FakeAudioContext.instances.push(this)
  }

  resume(): Promise<void> {
    return Promise.resolve()
  }
  close(): Promise<void> {
    this.closed = true
    return Promise.resolve()
  }
  decodeAudioData(
    _data: ArrayBuffer,
    ok?: (buffer: AudioBuffer) => void,
    _fail?: (error: unknown) => void,
  ): Promise<AudioBuffer> {
    const durations = [1.0, 2.0]
    const duration = durations[this.decodeCount] ?? 0.5
    this.decodeCount += 1
    const buffer = { duration } as AudioBuffer
    ok?.(buffer)
    return Promise.resolve(buffer)
  }
  createBufferSource(): AudioBufferSourceNode {
    return new FakeSource() as unknown as AudioBufferSourceNode
  }
  createGain(): GainNode {
    return new FakeGain() as unknown as GainNode
  }
}

import { VoiceStreamSpeaker as Speaker } from '../voice-stream-speaker'

async function flush(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 6; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      await Promise.resolve()
    }
  })
}

function triggerSpeak(): ReturnType<typeof render> {
  store.messages = [{ role: 'assistant', content: '第一段内容。第二段内容。' }]
  store.isStreaming = true
  const view = render(React.createElement(Speaker))
  act(() => {
    store.isStreaming = false
  })
  view.rerender(React.createElement(Speaker))
  return view
}

describe('VoiceStreamSpeaker WebAudio 无缝排程', () => {
  beforeEach(() => {
    FakeAudioContext.instances = []
    FakeSource.instances = []
    store.isStreaming = false
    store.messages = []
    window.localStorage.setItem('ihui_voice_playback', 'on')
    vi.stubGlobal('AudioContext', FakeAudioContext)
    ;(window as unknown as { AudioContext: typeof FakeAudioContext }).AudioContext = FakeAudioContext
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const encoder = new TextEncoder()
        const frame = encoder.encode(
          [
            JSON.stringify({
              type: 'segment',
              index: 0,
              total: 2,
              text: '第一段内容。',
              contentType: 'audio/wav',
              audioBase64: 'YXVkaW8tYnl0ZXM=',
            }),
            JSON.stringify({
              type: 'segment',
              index: 1,
              total: 2,
              text: '第二段内容。',
              contentType: 'audio/wav',
              audioBase64: 'YXVkaW8tYnl0ZXM=',
            }),
            JSON.stringify({ type: 'done', segments: 2 }),
          ].join('\n') + '\n',
        )
        let sent = false
        return {
          ok: true,
          status: 200,
          body: {
            getReader: () => ({
              read: async (): Promise<{ done: boolean; value?: Uint8Array }> =>
                sent ? { done: true } : ((sent = true), { done: false, value: frame }),
            }),
          },
        }
      }),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.localStorage.removeItem('ihui_voice_playback')
  })

  it('两段按 AudioContext 时间轴首尾相接,不留 ended→play 的启动空档', async () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL')
    const { unmount } = triggerSpeak()
    await flush()

    expect(FakeAudioContext.instances).toHaveLength(1)
    expect(FakeSource.instances).toHaveLength(2)
    const [first, second] = FakeSource.instances
    expect(first?.startedAt).toBeCloseTo(10.02, 5)
    // 第二段起点 === 第一段起点 + 第一段时长(1.0 秒),没有额外 gap
    expect(second?.startedAt).toBeCloseTo(10.02 + 1.0, 5)
    expect(createUrl).not.toHaveBeenCalled()

    act(() => {
      first?.emitEnded()
      second?.emitEnded()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120))
    })
    expect(FakeAudioContext.instances[0]?.closed).toBe(true)
    unmount()
  })

  it('段间网络慢导致上一段先播完:不提前关上下文,下一段仍按时间轴无缝续排', async () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL')
    const encoder = new TextEncoder()
    const firstFrame = encoder.encode(
      JSON.stringify({
        type: 'segment',
        index: 0,
        total: 2,
        text: '第一段内容。',
        contentType: 'audio/wav',
        audioBase64: 'YXVkaW8tYnl0ZXM=',
      }) + '\n',
    )
    const secondFrame = encoder.encode(
      [
        JSON.stringify({
          type: 'segment',
          index: 1,
          total: 2,
          text: '第二段内容。',
          contentType: 'audio/wav',
          audioBase64: 'YXVkaW8tYnl0ZXM=',
        }),
        JSON.stringify({ type: 'done', segments: 2 }),
      ].join('\n') + '\n',
    )
    let releaseSecond: () => void = () => {}
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        let step = 0
        return {
          ok: true,
          status: 200,
          body: {
            getReader: () => ({
              read: async (): Promise<{ done: boolean; value?: Uint8Array }> => {
                if (step === 0) {
                  step = 1
                  return { done: false, value: firstFrame }
                }
                if (step === 1) {
                  await secondGate
                  step = 2
                  return { done: false, value: secondFrame }
                }
                return { done: true }
              },
            }),
          },
        }
      }),
    )
    const { unmount } = triggerSpeak()
    await flush()
    expect(FakeSource.instances).toHaveLength(1)
    act(() => {
      FakeSource.instances[0]?.emitEnded()
    })
    // 旧实现在这里会因为已排程源清空而立刻 closeWebAudio,后面整轮只能退回串行 HTMLAudio。
    expect(FakeAudioContext.instances[0]?.closed).toBe(false)
    expect(createUrl).not.toHaveBeenCalled()
    releaseSecond()
    await flush()
    expect(FakeAudioContext.instances).toHaveLength(1)
    expect(FakeSource.instances).toHaveLength(2)
    expect(FakeSource.instances[1]?.startedAt).toBeCloseTo(10.02 + 1.0, 5)
    expect(FakeAudioContext.instances[0]?.closed).toBe(false)
    expect(createUrl).not.toHaveBeenCalled()
    act(() => {
      FakeSource.instances[1]?.emitEnded()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120))
    })
    expect(FakeAudioContext.instances[0]?.closed).toBe(true)
    unmount()
  })

  it('播放中卸载:已排程源全部 stop,上下文关闭', async () => {
    const { unmount } = triggerSpeak()
    await flush()
    expect(FakeSource.instances).toHaveLength(2)

    act(() => {
      unmount()
    })
    expect(FakeSource.instances.every((s) => s.stopped)).toBe(true)
    expect(FakeAudioContext.instances[0]?.closed).toBe(true)
  })
})