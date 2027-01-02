// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音 hook 的协议级单测(不碰真人麦克风)。
 *
 * 为什么这样测:`useRealtimeVoice` 有三条腿 —— 采集(要 AudioContext + getUserMedia)、
 * 上行(WebSocket 二进制帧)、播放(要能解码 mp3)。后两条在本机不可靠(没有声卡素材、
 * 也没有登录态),所以这里只钉**协议与状态机**这一层:
 *   · connect 成功后是否按序发出 start / commit / interrupt / close;
 *   · 服务端事件(stt/final/turn_end)是否驱动 UI 状态与指标;
 *   · PCM 量化是否满足 s16le 边界(±1 不溢出,静音为 0)。
 * 真麦克风与真播放只能由人在有登录态的浏览器里点,这里不假装测过。
 */
import { renderHook, waitFor, act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  floatToPcm16,
  downsampleTo16k,
  useRealtimeVoice,
  REALTIME_VOICE_FRAME_BYTES,
  REALTIME_VOICE_FRAME_MS,
  REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY,
  REALTIME_VOICE_MUTED_STORAGE_PREFIX,
  VOICE_WATCH_ACTIVE_INTERVAL_MS,
  VOICE_WATCH_IDLE_INTERVAL_MS,
  VOICE_WATCH_STREAM_POLL_MS,
  VOICE_WATCH_VIDEO_POLL_MS,
} from '@/hooks/use-realtime-voice'
import {
  captureDesktopWatchFrame,
  closeDesktopHudVoice,
  getDesktopXiaofangSettings,
  startDesktopBackgroundWatch,
  stopDesktopBackgroundWatch,
  syncDesktopHudVoice,
  takeDesktopBackgroundWatchFrame,
  touchDesktopBackgroundWatch,
} from '@/lib/desktop-hud-voice'

const { quickHandlerRef, voiceTextHandlerRef, authUserRef } = vi.hoisted(() => ({
  quickHandlerRef: { current: null as null | (() => void) },
  voiceTextHandlerRef: { current: null as null | ((text: string) => void) },
  authUserRef: { current: { id: 'u-test' } as { id: string } | null },
}))

vi.mock('@/lib/desktop-hud-voice', () => ({
  getDesktopXiaofangSettings: vi.fn(async () => ({
    actionSpeed: 'balanced',
    hudCorner: 'left',
    modelSpeed: 'default',
    customInstructions: '回答尽量简短',
  })),
  syncDesktopHudVoice: vi.fn().mockResolvedValue(undefined),
  closeDesktopHudVoice: vi.fn().mockResolvedValue(undefined),
  onDesktopHudVoiceQuickMatch: vi.fn(async (handler: () => void) => {
    quickHandlerRef.current = handler
    return () => {
      if (quickHandlerRef.current === handler) quickHandlerRef.current = null
    }
  }),
  onDesktopHudVoiceText: vi.fn(async (handler: (text: string) => void) => {
    voiceTextHandlerRef.current = handler
    return () => {
      if (voiceTextHandlerRef.current === handler) voiceTextHandlerRef.current = null
    }
  }),
  onDesktopHudToggleMute: vi.fn(async () => () => undefined),
  captureDesktopWatchFrame: vi.fn(async () => null),
  startDesktopBackgroundWatch: vi.fn(async () => ({
    active: true,
    privacyPaused: false,
    queuedFrames: 0,
    displayCount: 1,
    captures: 0,
    changedFrames: 0,
    streamMode: true,
    sampleFps: 10,
    drainedFrames: 0,
    activeCaptures: 1,
  })),
  stopDesktopBackgroundWatch: vi.fn(async () => ({
    active: false,
    privacyPaused: false,
    queuedFrames: 0,
    displayCount: 0,
    captures: 0,
    changedFrames: 0,
    streamMode: false,
    sampleFps: 0,
    drainedFrames: 0,
    activeCaptures: 0,
  })),
  takeDesktopBackgroundWatchFrame: vi.fn(async () => null),
  touchDesktopBackgroundWatch: vi.fn(async () => ({
    active: true,
    privacyPaused: false,
    queuedFrames: 0,
    displayCount: 1,
    captures: 0,
    changedFrames: 0,
    streamMode: true,
    sampleFps: 10,
    drainedFrames: 0,
    activeCaptures: 1,
  })),
  MAX_DESKTOP_WATCH_DISPLAYS: 16,
  nextDesktopWatchDisplayIndex: vi.fn((last?: number, count?: number) => {
    if (typeof count !== 'number' || count <= 1) return undefined
    const bounded = Math.min(count, 16)
    return ((typeof last === 'number' && last >= 0 ? last % bounded : 0) + 1) % bounded
  }),
}))

vi.mock('@/lib/api-base-url', () => ({
  resolveWsApiBaseUrl: () => 'https://www.aizhs.top',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: { user: { id?: string } | null }) => unknown) =>
      selector({ user: authUserRef.current }),
    {
      getState: () => ({ token: 'test-token', user: authUserRef.current }),
    },
  ),
}))

class FakeSocket {
  static instances: FakeSocket[] = []
  static failConnectOnce = false
  static failConnectRemaining = 0
  readyState = 0
  binaryType = ''
  sent: Array<string | ArrayBuffer | Uint8Array> = []
  onopen: ((ev: unknown) => void) | null = null
  onmessage: ((ev: { data: unknown }) => void) | null = null
  onclose: ((ev: unknown) => void) | null = null
  onerror: ((ev: unknown) => void) | null = null

  constructor(public url: string) {
    FakeSocket.instances.push(this)
    queueMicrotask(() => {
      if (FakeSocket.failConnectOnce || FakeSocket.failConnectRemaining > 0) {
        FakeSocket.failConnectOnce = false
        if (FakeSocket.failConnectRemaining > 0) FakeSocket.failConnectRemaining -= 1
        this.readyState = 3
        this.onerror?.({})
        this.onclose?.({})
        return
      }
      this.readyState = 1
      this.onopen?.({})
    })
  }

  send(data: string | ArrayBuffer | Uint8Array) {
    this.sent.push(data)
  }

  close() {
    this.readyState = 3
  }

  /** 测试里模拟服务端下发文本帧 */
  emit(payload: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(payload) })
  }

  /** 模拟对端异常断开或网络掉线:不走本地 close(),直接触发底层 socket onclose。 */
  drop() {
    this.readyState = 3
    this.onclose?.({})
  }
}

class FakeScriptProcessor {
  onaudioprocess: ((e: { inputBuffer: { getChannelData: () => Float32Array } }) => void) | null = null
  connect() {}
  disconnect() {}
}

class FakeBufferSource {
  buffer: unknown = null
  onended: (() => void) | null = null
  stopped = false
  startedAt: number | null = null
  connect() {}
  start(when = 0) {
    this.startedAt = when
  }
  stop() {
    this.stopped = true
  }
}

class FakeAudioContext {
  static last: FakeAudioContext | null = null
  static decodeShouldResolve = false
  sampleRate = 16000
  currentTime = 0
  destination = {}
  proc: FakeScriptProcessor | null = null
  sources: FakeBufferSource[] = []

  constructor() {
    FakeAudioContext.last = this
  }

  createMediaStreamSource() {
    return { connect() {} }
  }

  createScriptProcessor() {
    this.proc = new FakeScriptProcessor()
    return this.proc
  }

  createAnalyser() {
    return { fftSize: 256, smoothingTimeConstant: 0, connect() {}, getByteTimeDomainData() {} }
  }

  resume() {
    return Promise.resolve()
  }

  close() {
    return Promise.resolve()
  }

  createGain() {
    return {
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
    }
  }

  createBufferSource() {
    const source = new FakeBufferSource()
    this.sources.push(source)
    return source
  }

  decodeAudioData() {
    return FakeAudioContext.decodeShouldResolve
      ? Promise.resolve({ duration: 0.4 } as AudioBuffer)
      : Promise.reject(new Error('unused'))
  }
}

describe('floatToPcm16', () => {
  it('把 ±1 量化到 s16 边界且不溢出', () => {
    const out = floatToPcm16([1, -1, 0, 2, -3])
    expect(out[0]).toBe(32767)
    expect(out[1]).toBe(-32768)
    expect(out[2]).toBe(0)
    // 超范围要夹住,不能回绕成负/正
    expect(out[3]).toBe(32767)
    expect(out[4]).toBe(-32768)
  })

  it('一帧 20ms 换算成 640 字节', () => {
    expect(REALTIME_VOICE_FRAME_MS).toBe(20)
    expect(REALTIME_VOICE_FRAME_BYTES).toBe(640)
  })

  it('看屏连续取帧节拍:画面有变化时下一拍立即续拍,静态仍保持慢节拍', () => {
    expect(VOICE_WATCH_ACTIVE_INTERVAL_MS).toBe(0)
    expect(VOICE_WATCH_IDLE_INTERVAL_MS).toBe(2500)
    expect(VOICE_WATCH_STREAM_POLL_MS).toBe(200)
    // 第一百零四批:30fps 视频流按 33ms 取帧,快于变化帧流的 200ms。
    expect(VOICE_WATCH_VIDEO_POLL_MS).toBe(33)
    expect(VOICE_WATCH_VIDEO_POLL_MS).toBeLessThan(VOICE_WATCH_STREAM_POLL_MS)
    expect(VOICE_WATCH_ACTIVE_INTERVAL_MS).toBeLessThan(VOICE_WATCH_STREAM_POLL_MS)
    expect(VOICE_WATCH_STREAM_POLL_MS).toBeLessThan(VOICE_WATCH_IDLE_INTERVAL_MS)
  })
})

describe('downsampleTo16k', () => {
  it('48k 输入降到 16k 时长度变成三分之一', () => {
    const input = new Float32Array(4800)
    const out = downsampleTo16k(input, 48000)
    expect(out.length).toBe(1600)
  })

  it('本来就是 16k 时原样返回同一份引用,不做无谓拷贝', () => {
    const input = new Float32Array(1600)
    expect(downsampleTo16k(input, 16000)).toBe(input)
  })

  it('降采样后保留低频分量:直流输入仍是原值', () => {
    const input = new Float32Array(4800).fill(0.5)
    const out = downsampleTo16k(input, 48000)
    expect(out[0]).toBeCloseTo(0.5, 5)
    expect(out[out.length - 1]).toBeCloseTo(0.5, 5)
  })

  it('高于 16k 的输入不放大也不返回空数组(防非法比例)', () => {
    const input = new Float32Array(1600)
    const out = downsampleTo16k(input, 8000)
    expect(out.length).toBeGreaterThan(0)
  })
})

describe('useRealtimeVoice', () => {
  beforeEach(() => {
    window.localStorage.clear()
    authUserRef.current = { id: 'u-test' }
    FakeSocket.instances = []
    FakeSocket.failConnectOnce = false
    FakeSocket.failConnectRemaining = 0
    FakeAudioContext.last = null
    FakeAudioContext.decodeShouldResolve = false
    quickHandlerRef.current = null
    voiceTextHandlerRef.current = null
    vi.mocked(captureDesktopWatchFrame).mockReset().mockResolvedValue(null)
    vi.mocked(startDesktopBackgroundWatch).mockClear()
    vi.mocked(stopDesktopBackgroundWatch).mockClear()
    vi.mocked(takeDesktopBackgroundWatchFrame).mockReset().mockResolvedValue(null)
    vi.mocked(touchDesktopBackgroundWatch).mockClear()
    vi.stubGlobal('WebSocket', FakeSocket as unknown as typeof WebSocket)
    // 本机没有录音设备:让 getUserMedia 直接失败,走"仅自测"分支,不阻断协议腿
    Object.defineProperty(globalThis.navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(Object.assign(new Error('no device'), { name: 'NotFoundError' })),
      },
    })
  })

  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('设置页选最快档时 start 帧带 modelSpeed=fastest', async () => {
    vi.mocked(getDesktopXiaofangSettings).mockResolvedValueOnce({
      actionSpeed: 'balanced',
      hudCorner: 'left',
      modelSpeed: 'fastest',
      customInstructions: '',
    })
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    const first = JSON.parse(String(sock.sent[0])) as Record<string, unknown>
    expect(first.type).toBe('start')
    expect(first.modelSpeed).toBe('fastest')
    expect(first.customInstructions).toBeUndefined()
  })

  it('start 后先建连、再发 start 帧,并进入聆听态', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    expect(sock.url).toBe('wss://www.aizhs.top/ws/voice/stream?token=test-token')
    const first = JSON.parse(String(sock.sent[0])) as Record<string, unknown>
    expect(first.type).toBe('start')
    expect(first.autoCommit).toBe(true)
    expect(first.speculativeDesktop).toBe(true)
    expect(first.customInstructions).toBe('回答尽量简短')
    expect(first.modelSpeed).toBeUndefined()
    expect(result.current.state).toBe('listening')

    act(() =>
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_test',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      }),
    )
    expect(result.current.state).toBe('listening')
  })

  it('首次建连失败也走统一收尾：报错态、解绑 HUD 监听、关闭半开客户端，并允许再次 start', async () => {
    FakeSocket.failConnectOnce = true
    vi.mocked(closeDesktopHudVoice).mockClear()
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    expect(result.current.state).toBe('error')
    expect(result.current.errorText).toBe('语音连接失败')
    expect(quickHandlerRef.current).toBeNull()
    expect(voiceTextHandlerRef.current).toBeNull()
    expect(closeDesktopHudVoice).toHaveBeenCalled()
    expect(FakeSocket.instances[0]!.readyState).toBe(3)

    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    expect(result.current.state).toBe('listening')
    expect(quickHandlerRef.current).not.toBeNull()
    expect(voiceTextHandlerRef.current).not.toBeNull()
  })

  it('快速连点两次 start 只建立一条连接并注册一组 HUD 监听', async () => {
    let resolveSettings!: (value: Awaited<ReturnType<typeof getDesktopXiaofangSettings>>) => void
    vi.mocked(getDesktopXiaofangSettings).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSettings = resolve
        }),
    )
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      const first = result.current.start()
      const second = result.current.start()
      resolveSettings({
        actionSpeed: 'balanced',
        hudCorner: 'left',
        modelSpeed: 'default',
        customInstructions: '',
      })
      await Promise.all([first, second])
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    expect(FakeSocket.instances.length).toBe(1)
    expect(quickHandlerRef.current).not.toBeNull()
    expect(voiceTextHandlerRef.current).not.toBeNull()
    expect(result.current.state).toBe('listening')
  })

  it('静音开关只切换本地上行状态，不关闭语音连接', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    expect(result.current.muted).toBe(false)
    act(() => result.current.toggleMute())
    expect(result.current.muted).toBe(true)
    expect(sock.readyState).toBe(1)
    act(() => result.current.toggleMute())
    expect(result.current.muted).toBe(false)
  })

  it('静音状态跨语音会话与页面重载记忆，按账号隔离', async () => {
    const first = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await first.result.current.start()
    })
    act(() => first.result.current.toggleMute())
    expect(first.result.current.muted).toBe(true)
    expect(window.localStorage.getItem(`${REALTIME_VOICE_MUTED_STORAGE_PREFIX}u-test`)).toBe('1')
    act(() => first.result.current.stop())
    expect(first.result.current.muted).toBe(true)
    await act(async () => {
      await first.result.current.start()
    })
    expect(first.result.current.muted).toBe(true)

    // 模拟 WebView 重载：重新挂载仍恢复上次静音选择。
    act(() => first.unmount())
    const reloaded = renderHook(() => useRealtimeVoice())
    expect(reloaded.result.current.muted).toBe(true)
    await act(async () => {
      await reloaded.result.current.start()
    })
    expect(reloaded.result.current.muted).toBe(true)
    const sock = FakeSocket.instances[FakeSocket.instances.length - 1]!
    expect(sock.readyState).toBe(1)
    act(() => reloaded.result.current.stop())

    // 换账号不继承上一位用户的静音选择。
    act(() => reloaded.unmount())
    authUserRef.current = { id: 'u-other' }
    const other = renderHook(() => useRealtimeVoice())
    expect(other.result.current.muted).toBe(false)
    act(() => other.unmount())
    authUserRef.current = { id: 'u-test' }
  })

  it('stt / final / turn_end 依次落到状态、正文与指标', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({ type: 'stt', text: '帮我查一下今天的日程', sttMs: 420 })
      sock.emit({ type: 'final', text: '你有两个会。', engineMs: 880 })
      sock.emit({
        type: 'turn_end',
        metrics: {
          sttMs: 420,
          engineMs: 880,
          firstAudioMs: 1120,
          totalMs: 2400,
          segments: 2,
          frames: 14,
        },
      })
    })
    expect(result.current.transcript).toContain('日程')
    expect(result.current.reply).toContain('两个会')
    expect(result.current.metrics?.firstAudioMs).toBe(1120)
    expect(result.current.metrics?.segments).toBe(2)
  })

  it('interrupt 会向服务端发中断帧并回到聆听态', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({ type: 'final', text: '这是一段很长的回复……', engineMs: 900 })
    })
    act(() => {
      result.current.interrupt()
    })
    const sent = sock.sent.map((s) => (typeof s === 'string' ? s : '')).filter(Boolean)
    expect(sent.some((s) => s.includes('"interrupt"'))).toBe(true)
    expect(result.current.state).toBe('listening')
  })

  it('HUD 本地口令命中信号会立即打断本轮模型语音', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(quickHandlerRef.current).toBeTypeOf('function'))
    const sock = FakeSocket.instances[0]!
    act(() => sock.emit({ type: 'stt', text: '打开记事本', sttMs: 180 }))
    expect(result.current.state).toBe('thinking')
    act(() => {
      quickHandlerRef.current?.()
    })
    const sent = sock.sent.map((s) => (typeof s === 'string' ? s : '')).filter(Boolean)
    expect(sent.some((s) => s.includes('"interrupt"'))).toBe(true)
    expect(result.current.state).toBe('listening')
  })

  it('HUD 本地文字框发来的文字走同一 VoiceStream 文字回合', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(voiceTextHandlerRef.current).toBeTypeOf('function'))
    const sock = FakeSocket.instances[0]!
    act(() => sock.emit({ type: 'stt', text: '上一句话', sttMs: 180 }))
    act(() => {
      voiceTextHandlerRef.current?.('把三条要点整理成待办')
    })
    const sent = sock.sent.map((s) => (typeof s === 'string' ? s : '')).filter(Boolean)
    expect(
      sent.some((s) => s.includes('"type":"text"') && s.includes('把三条要点整理成待办')),
    ).toBe(true)
    expect(result.current.transcript).toBe('把三条要点整理成待办')
    expect(result.current.state).toBe('thinking')
  })

  it('screen_watch 帧把持续看屏状态与当前前台窗口同步到 HUD', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_watch',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      })
      sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' })
    })
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith(
        'listening',
        expect.any(Number),
        expect.any(String),
        { enabled: true, focusWindow: '记事本' },
      ),
    )
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '另存为' }))
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith(
        'listening',
        expect.any(Number),
        expect.any(String),
        { enabled: true, focusWindow: '另存为' },
      ),
    )
    act(() => sock.emit({ type: 'screen_watch', enabled: false, focusWindow: '' }))
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith(
        'listening',
        expect.any(Number),
        expect.any(String),
        { enabled: false, focusWindow: '' },
      ),
    )
  })

  it('看屏真正建立后清掉鉴权水合前遗留的“请先登录”旧错误提示', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({ type: 'ready', sessionId: 'vsl_watch_clear', sampleRate: 16000, frameMs: 100, frameBytes: 3200 })
      sock.emit({ type: 'error', stage: 'auth', message: '请先登录' })
    })
    await waitFor(() => expect(result.current.errorText).toBe('请先登录'))
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.errorText).toBe(''))
  })

  it('连续看屏开启后自动把桌面变化帧经 VoiceStream 上送并按多屏轮询', async () => {
    vi.mocked(captureDesktopWatchFrame).mockClear()
    vi.mocked(captureDesktopWatchFrame)
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:image/png;base64,AAAA',
        displayIndex: 1,
        changedRatio: 0.42,
        displayCount: 2,
      })
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:video/h264;base64,BBBB',
        displayIndex: 0,
        changedRatio: 0.18,
        displayCount: 2,
        codec: 'h264',
        keyframe: true,
      })
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_watch_frame',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      })
      sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' })
    })
    await waitFor(
      () => {
        const frames = sock.sent
          .map((s) => (typeof s === 'string' ? s : ''))
          .filter((s) => s.includes('"type":"screen_frame"'))
        expect(frames.length).toBeGreaterThanOrEqual(2)
        const first = JSON.parse(frames[0]!) as Record<string, unknown>
        expect(first.image).toBe('data:image/png;base64,AAAA')
        expect(first.displayIndex).toBe(1)
        expect(first.changedRatio).toBe(0.42)
        expect(first.displayCount).toBe(2)
        const second = JSON.parse(frames[1]!) as Record<string, unknown>
        expect(second.image).toBe('data:video/h264;base64,BBBB')
        expect(second.displayIndex).toBe(0)
        expect(second.changedRatio).toBe(0.18)
        expect(second.displayCount).toBe(2)
        expect(second.keyframe).toBe(true)
      },
      { timeout: 5000 },
    )
    expect(captureDesktopWatchFrame).toHaveBeenNthCalledWith(1, undefined)
    expect(captureDesktopWatchFrame).toHaveBeenNthCalledWith(2, 0)
  })

  it('画面有变化后立即续拍下一帧，不等旧 1.2 秒活跃间隔', async () => {
    vi.mocked(captureDesktopWatchFrame).mockReset()
    vi.mocked(captureDesktopWatchFrame)
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:image/png;base64,EEEE',
        displayIndex: 0,
        changedRatio: 0.5,
        displayCount: 1,
      })
      .mockResolvedValueOnce({
        changed: false,
        displayIndex: 0,
        changedRatio: 0,
        displayCount: 1,
      })
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    const startedAt = Date.now()
    act(() => {
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_watch_continuous',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      })
      sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' })
    })
    await waitFor(
      () => {
        expect(vi.mocked(captureDesktopWatchFrame).mock.calls.length).toBeGreaterThanOrEqual(2)
      },
      { timeout: 900 },
    )
    expect(Date.now() - startedAt).toBeLessThan(900)
    expect(vi.mocked(captureDesktopWatchFrame).mock.calls.slice(0, 2)).toEqual([[undefined], [undefined]])
  })

  it('同一拍内把多块屏都取完，副屏不再等到下一拍才刷新', async () => {
    vi.mocked(captureDesktopWatchFrame).mockReset()
    vi.mocked(captureDesktopWatchFrame)
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:image/png;base64,CCCC',
        displayIndex: 0,
        changedRatio: 0.25,
        displayCount: 3,
      })
      .mockResolvedValueOnce({
        changed: false,
        displayIndex: 1,
        changedRatio: 0,
        displayCount: 3,
      })
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:image/png;base64,DDDD',
        displayIndex: 2,
        changedRatio: 0.31,
        displayCount: 3,
      })
      .mockResolvedValue(null)
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_watch_three_screens',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      })
      sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' })
    })
    await waitFor(
      () => {
        const frames = sock.sent
          .map((s) => (typeof s === 'string' ? s : ''))
          .filter((s) => s.includes('"type":"screen_frame"'))
        expect(frames.length).toBe(2)
      },
      { timeout: 2000 },
    )
    expect(vi.mocked(captureDesktopWatchFrame).mock.calls.slice(0, 3)).toEqual([[undefined], [1], [2]])
    const frames = sock.sent
      .map((s) => (typeof s === 'string' ? s : ''))
      .filter((s) => s.includes('"type":"screen_frame"'))
      .map((s) => JSON.parse(s) as Record<string, unknown>)
    expect(frames[0]!.displayIndex).toBe(0)
    expect(frames[0]!.displayCount).toBe(3)
    expect(frames[1]!.displayIndex).toBe(2)
    expect(frames[1]!.displayCount).toBe(3)
  })

  it('语音流异常断开后自动重连，保留对话文本并恢复此前开启的持续看屏', async () => {
    vi.mocked(closeDesktopHudVoice).mockClear()
    const { result } = renderHook(() =>
      useRealtimeVoice({ reconnectDelaysMs: [5, 10, 15] }),
    )
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    const firstStart = JSON.parse(String(sock.sent[0])) as Record<string, unknown>
    expect(typeof firstStart.continuityId).toBe('string')
    act(() => {
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_drop',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      })
      sock.emit({ type: 'final', text: '上一轮回复' })
      sock.emit({ type: 'started', threadId: 'th_voice_1' })
      sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' })
    })
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith(
        'listening',
        expect.any(Number),
        expect.any(String),
        { enabled: true, focusWindow: '记事本' },
      ),
    )
    act(() => sock.drop())
    expect(result.current.state).toBe('connecting')
    expect(result.current.errorText).toContain('正在重连语音')
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const reconnected = FakeSocket.instances[1]!
    await waitFor(() => expect(result.current.state).toBe('listening'))
    const frames = reconnected.sent
      .filter((s): s is string => typeof s === 'string')
      .map((s) => JSON.parse(s) as Record<string, unknown>)
    expect(frames[0]?.type).toBe('start')
    expect(frames[0]?.threadId).toBe('th_voice_1')
    // 语音自动重连沿用同一看屏续接令牌,服务端才能把断线前的文字摘要交给新连接。
    expect(frames[0]?.continuityId).toBe(firstStart.continuityId)
    expect(frames[1]?.type).toBe('watch_start')
    expect(frames[1]?.continuityId).toBe(firstStart.continuityId)
    expect(result.current.reply).toBe('上一轮回复')
    expect(result.current.errorText).not.toContain('正在重连语音')
    act(() =>
      reconnected.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }),
    )
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith(
        'listening',
        expect.any(Number),
        expect.any(String),
        { enabled: true, focusWindow: '记事本' },
      ),
    )
  })

  it('断线重连期间不中断采集，缓存的语音帧在建连后按序补发', async () => {
    const getUserMedia = vi
      .fn()
      .mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] })
    Object.defineProperty(globalThis.navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    })
    FakeAudioContext.last = null
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', FakeAudioContext)
    const { result } = renderHook(() =>
      useRealtimeVoice({ reconnectDelaysMs: [80, 80, 80] }),
    )
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    const proc = FakeAudioContext.last!.proc!
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    act(() => {
      sock.drop()
      // 2 次回调各 320 样本(20ms@16k):断线期间缓冲 2 帧,重连后按序补发
      const event = { inputBuffer: { getChannelData: () => new Float32Array(320).fill(0.25) } }
      proc.onaudioprocess?.(event)
      proc.onaudioprocess?.(event)
    })
    expect(result.current.state).toBe('connecting')
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    await waitFor(() => expect(result.current.state).toBe('listening'))
    const reconnected = FakeSocket.instances[1]!
    const binaryFrames = reconnected.sent.filter(
      (item): item is Uint8Array => item instanceof Uint8Array,
    )
    expect(binaryFrames).toHaveLength(2)
    expect(binaryFrames[0]!.byteLength).toBe(REALTIME_VOICE_FRAME_BYTES)
    expect(binaryFrames[1]!.byteLength).toBe(REALTIME_VOICE_FRAME_BYTES)
    expect(getUserMedia).toHaveBeenCalledTimes(1)
  })

  it('断线重连等待期不打断已收到的回复音频，重连后等播完再回聆听态', async () => {
    FakeAudioContext.decodeShouldResolve = true
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', FakeAudioContext)
    const { result } = renderHook(() =>
      useRealtimeVoice({ reconnectDelaysMs: [80, 80, 80] }),
    )
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await act(async () => {
      sock.onmessage?.({ data: new ArrayBuffer(16) })
      await Promise.resolve()
      await Promise.resolve()
    })
    await waitFor(() => expect(result.current.state).toBe('speaking'))
    const source = FakeAudioContext.last!.sources[0]!
    expect(source.stopped).toBe(false)
    act(() => sock.drop())
    expect(result.current.state).toBe('connecting')
    // 重连清理不能把已经在播的音频源停掉或清空
    expect(FakeAudioContext.last!.sources[0]).toBe(source)
    expect(source.stopped).toBe(false)
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    // 新连接已恢复,但上一段还没播完,不能提前把状态压回 listening
    expect(result.current.state).toBe('speaking')
    act(() => {
      source.onended?.()
    })
    await waitFor(() => expect(result.current.state).toBe('listening'))
  })

  it('多段音频提前无缝排到时间轴，不依赖前一段 onended 才接下一段', async () => {
    FakeAudioContext.decodeShouldResolve = true
    vi.stubGlobal('AudioContext', FakeAudioContext)
    vi.stubGlobal('webkitAudioContext', FakeAudioContext)
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await act(async () => {
      sock.onmessage?.({ data: new ArrayBuffer(16) })
      sock.onmessage?.({ data: new ArrayBuffer(16) })
      for (let i = 0; i < 6; i += 1) await Promise.resolve()
    })
    await waitFor(() => expect(FakeAudioContext.last?.sources.length).toBe(2))
    const ctx = FakeAudioContext.last!
    const [first, second] = ctx.sources
    expect(first!.startedAt).not.toBeNull()
    // 第二段在第一段尚未触发 onended 时已经排好，且紧贴第一段结束时刻(每段 0.4s)
    expect(second!.startedAt).toBeCloseTo(first!.startedAt! + 0.4, 5)
    expect(result.current.state).toBe('speaking')
    act(() => {
      first!.onended?.()
    })
    expect(result.current.state).toBe('speaking')
    act(() => {
      second!.onended?.()
    })
    await waitFor(() => expect(result.current.state).toBe('listening'))
  })

  it('自动重连三次都失败后进入错误态，用户可手动重新开始', async () => {
    const { result } = renderHook(() =>
      useRealtimeVoice({ reconnectDelaysMs: [5, 5, 5] }),
    )
    await act(async () => {
      await result.current.start()
    })
    FakeSocket.failConnectRemaining = 3
    FakeSocket.instances[0]!.emit({ type: 'started', threadId: 'th_old_session' })
    act(() => FakeSocket.instances[0]!.drop())
    await waitFor(() => expect(result.current.state).toBe('error'), { timeout: 1500 })
    expect(result.current.errorText).toBe('语音连接已断开，请重新开始语音')
    expect(FakeSocket.instances.length).toBe(4)
    await act(async () => {
      await result.current.start()
    })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(5))
    await waitFor(() => expect(result.current.state).toBe('listening'))
    const manualStart = JSON.parse(String(FakeSocket.instances[4]!.sent[0])) as Record<string, unknown>
    expect(manualStart.threadId).toBeUndefined()
    expect(result.current.errorText).not.toBe('语音连接已断开，请重新开始语音')
  })

  it('重连等待期间用户 stop 会取消重连，不再偷偷建连', async () => {
    const { result } = renderHook(() =>
      useRealtimeVoice({ reconnectDelaysMs: [80, 80, 80] }),
    )
    await act(async () => {
      await result.current.start()
    })
    act(() => FakeSocket.instances[0]!.drop())
    expect(result.current.state).toBe('connecting')
    act(() => {
      result.current.stop()
    })
    expect(result.current.state).toBe('idle')
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 140))
    })
    expect(FakeSocket.instances.length).toBe(1)
  })

  it('stop 会发 close 并回到待命', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    await act(async () => {
      await result.current.start()
    })
    const sock = FakeSocket.instances[0]!
    act(() => {
      result.current.stop()
    })
    const sent = sock.sent.map((s) => (typeof s === 'string' ? s : '')).filter(Boolean)
    const closeFrame = sent.find((s) => s.includes('"close"'))
    expect(closeFrame).toBeDefined()
    expect(JSON.parse(closeFrame!)).toEqual({ type: 'close' })
    expect(result.current.state).toBe('idle')
  })

  it('显式后台看屏默认关闭:开启后待命只建看屏连接、不开麦、常驻同步 HUD 并上送变化帧', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    expect(result.current.backgroundWatchEnabled).toBe(false)
    expect(result.current.backgroundWatchWatching).toBe(false)
    expect(FakeSocket.instances.length).toBe(0)

    act(() => result.current.toggleBackgroundWatch())
    expect(result.current.backgroundWatchEnabled).toBe(true)
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    expect(result.current.state).toBe('idle')
    expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"type":"start"'))).toBe(false)
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled()

    // 服务端 ready 不能把后台看屏误切成“我在听”。
    act(() =>
      sock.emit({
        type: 'ready',
        sessionId: 'vsl_bg',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      }),
    )
    expect(result.current.state).toBe('idle')

    vi.mocked(takeDesktopBackgroundWatchFrame).mockResolvedValueOnce({
      changed: true,
      image: 'data:image/png;base64,AAAA',
      displayIndex: 0,
      changedRatio: 0.25,
      displayCount: 1,
    })
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith('idle', 0, '', {
        enabled: true,
        focusWindow: '记事本',
        background: true,
      }),
    )
    await waitFor(() =>
      expect(
        sock.sent.some((s) => typeof s === 'string' && s.includes('"type":"screen_frame"')),
      ).toBe(true),
    )
  })

  it('后台看屏遇到隐私界面暂停时保留开关与常驻 HUD 提示，但明确标记当前未在看屏', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    expect(window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY)).not.toBeNull()
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))

    // 前台切到隐私界面/读不到屏幕:服务端回 enabled=false；用户显式开启的后台开关和 HUD 常驻提示不能消失，
    // 但必须如实显示“未在看屏(HUD 待命)”，且自动重试 watch_start 直到服务端重新确认。
    act(() => sock.emit({ type: 'screen_watch', enabled: false, focusWindow: '' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(false))
    expect(result.current.backgroundWatchEnabled).toBe(true)
    expect(result.current.state).toBe('idle')
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith('idle', 0, '', {
        enabled: false,
        focusWindow: '',
        background: true,
      }),
    )
    await waitFor(() =>
      expect(
        sock.sent.filter((s) => typeof s === 'string' && s.includes('"watch_start"')).length,
      ).toBeGreaterThanOrEqual(2),
    )

    // 隐私界面离开后服务端再次确认 enabled=true，后台看屏恢复“正在看屏”，无需用户重新点开关。
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))
    await waitFor(() =>
      expect(syncDesktopHudVoice).toHaveBeenLastCalledWith('idle', 0, '', {
        enabled: true,
        focusWindow: '记事本',
        background: true,
      }),
    )
  })

  it('后台看屏启动失败时展示服务端失败原因而不是一直无提示等待', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    act(() =>
      sock.emit({
        type: 'screen_watch',
        enabled: false,
        focusWindow: '',
        reason: 'unavailable',
        message: '现在读不到你的屏幕，请确认桌面端在线且已开启电脑控制。',
      }),
    )
    await waitFor(() =>
      expect(result.current.errorText).toBe('现在读不到你的屏幕，请确认桌面端在线且已开启电脑控制。'),
    )
    expect(result.current.backgroundWatchEnabled).toBe(true)
    expect(result.current.backgroundWatchWatching).toBe(false)
    expect(result.current.state).toBe('idle')
  })

  it('后台看屏开启时开语音复用同一连接；语音结束后待命自动恢复后台看屏，不重复开麦', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const bgSock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(bgSock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    act(() => bgSock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))
    const frameOf = (sock: { sent: unknown[] }, type: string) => {
      const frames = sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
      return frames.find((f) => f.type === type)
    }
    const watchContinuityId = frameOf(bgSock, 'watch_start')?.continuityId
    expect(typeof watchContinuityId).toBe('string')

    await act(async () => {
      await result.current.start()
    })
    expect(FakeSocket.instances.length).toBe(1)
    expect(result.current.state).toBe('listening')
    expect(
      bgSock.sent.some((s) => typeof s === 'string' && s.includes('"type":"start"')),
    ).toBe(true)
    const micCallsAfterVoice = vi.mocked(navigator.mediaDevices.getUserMedia).mock.calls.length

    act(() => result.current.stop())
    expect(result.current.state).toBe('idle')
    expect(result.current.backgroundWatchEnabled).toBe(true)
    expect(frameOf(bgSock, 'close')).toEqual({ type: 'close', keepScreenContinuity: true })
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const nextBgSock = FakeSocket.instances[1]!
    await waitFor(() => expect(frameOf(nextBgSock, 'watch_start')).toBeDefined())
    expect(frameOf(nextBgSock, 'watch_start')?.continuityId).toBe(watchContinuityId)
    expect(frameOf(nextBgSock, 'start')).toBeUndefined()
    expect(vi.mocked(navigator.mediaDevices.getUserMedia).mock.calls.length).toBe(micCallsAfterVoice)
  })

  it('后台看屏租约心跳在断网/重连期间续约保活，引擎失活时用同一会话自动重启', async () => {
    vi.mocked(touchDesktopBackgroundWatch).mockResolvedValueOnce({
      active: false,
      privacyPaused: false,
      queuedFrames: 0,
      displayCount: 0,
      captures: 0,
      changedFrames: 0,
      streamMode: true,
      sampleFps: 0,
      drainedFrames: 0,
      activeCaptures: 0,
    })
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(vi.mocked(touchDesktopBackgroundWatch)).toHaveBeenCalled())
    await waitFor(() =>
      expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(2),
    )
    expect(vi.mocked(startDesktopBackgroundWatch).mock.calls[0]![0]).toEqual(
      vi.mocked(startDesktopBackgroundWatch).mock.calls[1]![0],
    )
  })

  it('显式后台看屏全程交给原生持续帧流引擎：开启启动、进语音不停止且仍从引擎取帧、关闭停引擎', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    expect(vi.mocked(startDesktopBackgroundWatch)).not.toHaveBeenCalled()
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(1))
    expect(vi.mocked(startDesktopBackgroundWatch).mock.calls[0]![0]).toEqual(expect.any(String))
    expect(result.current.state).toBe('idle')
    // 挂载期后台看屏默认关闭,effect 会先调一次停引擎归零;以进入语音前的次数为基线。
    const stopsBeforeVoice = vi.mocked(stopDesktopBackgroundWatch).mock.calls.length

    await act(async () => {
      await result.current.start()
    })
    expect(result.current.state).toBe('listening')
    // 第七十七批起语音会话活跃也不再停掉原生持续帧流引擎，同一采集流持续供帧。
    await Promise.resolve()
    expect(vi.mocked(stopDesktopBackgroundWatch).mock.calls.length).toBe(stopsBeforeVoice)

    act(() => result.current.stop())
    expect(result.current.state).toBe('idle')
    expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(stopDesktopBackgroundWatch).mock.calls.length).toBe(stopsBeforeVoice)

    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() =>
      expect(vi.mocked(stopDesktopBackgroundWatch).mock.calls.length).toBe(stopsBeforeVoice + 1),
    )
    expect(result.current.backgroundWatchEnabled).toBe(false)
  })

  it('原生持续帧流待命按 200ms 取最新变化帧而不是等 2.5 秒', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    await waitFor(() => expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(1))
    await act(async () => {
      await Promise.resolve()
    })
    vi.mocked(takeDesktopBackgroundWatchFrame)
      .mockResolvedValueOnce({ changed: false, displayIndex: 0, displayCount: 1 })
      .mockResolvedValueOnce({
        changed: true,
        image: 'data:image/png;base64,BBBB',
        displayIndex: 0,
        changedRatio: 0.4,
        displayCount: 1,
      })
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(
      () =>
        expect(
          sock.sent.some((s) => typeof s === 'string' && s.includes('"type":"screen_frame"')),
        ).toBe(true),
      { timeout: 1600 },
    )
    expect(vi.mocked(takeDesktopBackgroundWatchFrame).mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(vi.mocked(captureDesktopWatchFrame)).not.toHaveBeenCalled()
  })

  it('原生引擎无人取帧自动停采后，网页按同一看屏会话限流重拉', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    await waitFor(() => expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(1))
    await act(async () => {
      await Promise.resolve()
    })
    vi.mocked(takeDesktopBackgroundWatchFrame).mockResolvedValue({
      changed: false,
      displayIndex: 0,
      displayCount: 1,
      engineActive: false,
    })
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(
      () => expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(2),
      { timeout: 1600 },
    )
    const calls = vi.mocked(startDesktopBackgroundWatch).mock.calls
    // 重拉沿用同一续接令牌;3 秒节流窗口内 200ms 轮询不会继续打 start。
    expect(calls[1]![0]).toBe(calls[0]![0])
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(vi.mocked(startDesktopBackgroundWatch)).toHaveBeenCalledTimes(2)
  })

  it('再点一次后台看屏开关立即断开看屏连接并收起 HUD 常驻指示', async () => {
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() =>
      expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"watch_start"'))).toBe(true),
    )
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))

    act(() => result.current.toggleBackgroundWatch())
    expect(result.current.backgroundWatchEnabled).toBe(false)
    expect(result.current.backgroundWatchWatching).toBe(false)
    expect(result.current.state).toBe('idle')
    expect(sock.sent.some((s) => typeof s === 'string' && s.includes('"close"'))).toBe(true)
    await waitFor(() => expect(closeDesktopHudVoice).toHaveBeenCalled())
  })

  it('后台看屏断线重连沿用同一看屏续接令牌，关闭后再开启换新令牌', async () => {
    const frameOf = (sock: { sent: unknown[] }, type: string) => {
      const frames = sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
      return frames.find((f) => f.type === type)
    }
    const { result } = renderHook(() => useRealtimeVoice())
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() => expect(frameOf(sock, 'watch_start')).toBeDefined())
    const firstId = frameOf(sock, 'watch_start')?.continuityId
    expect(typeof firstId).toBe('string')
    expect(String(firstId).length).toBeGreaterThanOrEqual(8)
    act(() => sock.emit({ type: 'screen_watch', enabled: true, focusWindow: '记事本' }))
    await waitFor(() => expect(result.current.backgroundWatchWatching).toBe(true))

    // 异常掉线(transport)后只重建看屏连接,续接令牌保持不变。
    act(() => sock.emit({ type: 'closed', reason: 'transport', sessionId: 'vsl_bg_drop' }))
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const reconnected = FakeSocket.instances[1]!
    await waitFor(() => expect(frameOf(reconnected, 'watch_start')).toBeDefined())
    expect(frameOf(reconnected, 'watch_start')?.continuityId).toBe(firstId)
    expect(
      reconnected.sent.some((s) => typeof s === 'string' && s.includes('"type":"start"')),
    ).toBe(false)

    // 用户关闭后台看屏后再开启属于新一场看屏会话,必须换新令牌,不继承上一场暂存摘要。
    act(() => result.current.toggleBackgroundWatch())
    expect(result.current.backgroundWatchEnabled).toBe(false)
    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(3))
    const reopened = FakeSocket.instances[2]!
    await waitFor(() => expect(frameOf(reopened, 'watch_start')).toBeDefined())
    expect(frameOf(reopened, 'watch_start')?.continuityId).toBeTruthy()
    expect(frameOf(reopened, 'watch_start')?.continuityId).not.toBe(firstId)
  })

  it('显式后台看屏按当前账号记住：页面重载后自动恢复同一令牌，关闭即清除且不再自动打开', async () => {
    const frameOf = (sock: { sent: unknown[] }, type: string) => {
      const frames = sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
      return frames.find((f) => f.type === type)
    }
    const first = renderHook(() => useRealtimeVoice())
    act(() => first.result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const firstSock = FakeSocket.instances[0]!
    await waitFor(() => expect(frameOf(firstSock, 'watch_start')).toBeDefined())
    const firstId = frameOf(firstSock, 'watch_start')?.continuityId
    expect(typeof firstId).toBe('string')
    expect(
      JSON.parse(
        window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY) ?? 'null',
      ) as Record<string, unknown> | null,
    ).toMatchObject({ v: 1, enabled: true, continuityId: firstId, ownerId: 'u-test' })

    // 模拟 WebView 重载/应用重启：旧 hook 卸载后再挂载，自动恢复看屏并沿用同一续接令牌。
    act(() => first.unmount())
    const reloaded = renderHook(() => useRealtimeVoice())
    expect(reloaded.result.current.backgroundWatchEnabled).toBe(true)
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const secondSock = FakeSocket.instances[1]!
    await waitFor(() => expect(frameOf(secondSock, 'watch_start')).toBeDefined())
    expect(frameOf(secondSock, 'watch_start')?.continuityId).toBe(firstId)

    // 用户再次点击开关：清除记住的选择，后续重载不得再自动开启。
    act(() => reloaded.result.current.toggleBackgroundWatch())
    expect(reloaded.result.current.backgroundWatchEnabled).toBe(false)
    expect(window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY)).toBeNull()
    act(() => reloaded.unmount())
    const reopened = renderHook(() => useRealtimeVoice())
    expect(reopened.result.current.backgroundWatchEnabled).toBe(false)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(FakeSocket.instances.length).toBe(2)
  })

  it('后台主动动作默认关闭：填写条件并手动开启才授权，改条件自动取消并收回到服务端', async () => {
    const framesOf = (sock: { sent: unknown[] }, type: string) =>
      sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
        .filter((f) => f.type === type)
    const lastWatchStart = (sock: { sent: unknown[] }) => framesOf(sock, 'watch_start').at(-1)
    const { result } = renderHook(() => useRealtimeVoice())
    expect(result.current.backgroundActionEnabled).toBe(false)
    expect(result.current.backgroundActionGoal).toBe('')
    expect(result.current.backgroundActionNotice).toBe('')

    act(() => result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() => expect(lastWatchStart(sock)).toBeDefined())
    expect(lastWatchStart(sock)?.backgroundActionEnabled).toBe(false)

    // 条件为空时点击开启不会授权。
    act(() => result.current.toggleBackgroundAction())
    expect(result.current.backgroundActionEnabled).toBe(false)

    act(() => result.current.setBackgroundActionGoal('看到下载完成点确定'))
    expect(result.current.backgroundActionGoal).toBe('看到下载完成点确定')
    act(() => result.current.toggleBackgroundAction())
    expect(result.current.backgroundActionEnabled).toBe(true)
    await waitFor(() =>
      expect(lastWatchStart(sock)).toMatchObject({
        type: 'watch_start',
        backgroundActionEnabled: true,
        backgroundActionGoal: '看到下载完成点确定',
      }),
    )
    expect(
      JSON.parse(
        window.localStorage.getItem('ihui-realtime-voice-background-watch') ?? 'null',
      ) as Record<string, unknown> | null,
    ).toMatchObject({
      v: 1,
      enabled: true,
      actionEnabled: true,
      actionGoal: '看到下载完成点确定',
    })

    // 服务端状态回执只作提示,不改写授权开关。
    act(() =>
      sock.emit({
        type: 'background_action',
        enabled: true,
        state: 'acted',
        action: 'click_label',
        message: '后台主动动作已执行: click_label',
      }),
    )
    expect(result.current.backgroundActionNotice).toBe('后台主动动作已执行: click_label')

    // 修改条件立即收回授权,并通知服务端关闭旧条件。
    act(() => result.current.setBackgroundActionGoal('看到下载完成点取消'))
    expect(result.current.backgroundActionEnabled).toBe(false)
    await waitFor(() =>
      expect(lastWatchStart(sock)).toMatchObject({
        type: 'watch_start',
        backgroundActionEnabled: false,
        backgroundActionGoal: '',
      }),
    )

    // 重新授权后关闭后台看屏:授权与条件一并清除并收回服务端授权。
    act(() => result.current.toggleBackgroundAction())
    expect(result.current.backgroundActionEnabled).toBe(true)
    act(() => result.current.toggleBackgroundWatch())
    expect(result.current.backgroundWatchEnabled).toBe(false)
    expect(result.current.backgroundActionEnabled).toBe(false)
    expect(result.current.backgroundActionGoal).toBe('')
    expect(window.localStorage.getItem('ihui-realtime-voice-background-watch')).toBeNull()
  })

  it('服务端收回后台主动动作授权时同步关闭本地开关并清除持久化授权，重连不会自动重新武装', async () => {
    const watchStarts = (sock: { sent: unknown[] }) =>
      sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
        .filter((f) => f.type === 'watch_start')
    const first = renderHook(() => useRealtimeVoice())
    act(() => first.result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const firstSock = FakeSocket.instances[0]!
    await waitFor(() => expect(watchStarts(firstSock).length).toBeGreaterThan(0))
    act(() => first.result.current.setBackgroundActionGoal('看到下载完成点确定'))
    act(() => first.result.current.toggleBackgroundAction())
    expect(first.result.current.backgroundActionEnabled).toBe(true)
    expect(
      JSON.parse(
        window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY) ?? 'null',
      ) as Record<string, unknown> | null,
    ).toMatchObject({ v: 1, enabled: true, actionEnabled: true, actionGoal: '看到下载完成点确定' })

    // 模拟服务端因本机接管/安全暂停或语音口令停止下发 enabled:false。
    act(() =>
      firstSock.emit({
        type: 'background_action',
        enabled: false,
        state: 'paused',
        message: '本机已接管/停止电脑控制，后台主动动作自动暂停',
      }),
    )
    expect(first.result.current.backgroundActionEnabled).toBe(false)
    expect(first.result.current.backgroundActionNotice).toBe(
      '本机已接管/停止电脑控制，后台主动动作自动暂停',
    )
    expect(
      JSON.parse(
        window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY) ?? 'null',
      ) as Record<string, unknown> | null,
    ).toMatchObject({ v: 1, enabled: true, actionEnabled: false, actionGoal: '' })

    // 重新加载只看屏，不再带着旧授权自动重新武装后台主动动作。
    act(() => first.unmount())
    const reloaded = renderHook(() => useRealtimeVoice())
    expect(reloaded.result.current.backgroundWatchEnabled).toBe(true)
    expect(reloaded.result.current.backgroundActionEnabled).toBe(false)
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const secondSock = FakeSocket.instances[1]!
    await waitFor(() => expect(watchStarts(secondSock).length).toBeGreaterThan(0))
    expect(watchStarts(secondSock).at(-1)).toMatchObject({
      type: 'watch_start',
      backgroundActionEnabled: false,
      backgroundActionGoal: '',
    })
  })

  it('重载后恢复已手动开启的后台主动动作授权与条件，并沿用同一看屏令牌', async () => {
    const watchStarts = (sock: { sent: unknown[] }) =>
      sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
        .filter((f) => f.type === 'watch_start')
    const first = renderHook(() => useRealtimeVoice())
    act(() => first.result.current.toggleBackgroundWatch())
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const firstSock = FakeSocket.instances[0]!
    await waitFor(() => expect(watchStarts(firstSock).length).toBeGreaterThan(0))
    const firstId = watchStarts(firstSock).at(-1)?.continuityId
    act(() => first.result.current.setBackgroundActionGoal('看到下载完成点确定'))
    act(() => first.result.current.toggleBackgroundAction())
    expect(first.result.current.backgroundActionEnabled).toBe(true)
    act(() => first.unmount())

    const reloaded = renderHook(() => useRealtimeVoice())
    expect(reloaded.result.current.backgroundWatchEnabled).toBe(true)
    expect(reloaded.result.current.backgroundActionEnabled).toBe(true)
    expect(reloaded.result.current.backgroundActionGoal).toBe('看到下载完成点确定')
    await waitFor(() => expect(FakeSocket.instances.length).toBe(2))
    const secondSock = FakeSocket.instances[1]!
    await waitFor(() =>
      expect(watchStarts(secondSock).at(-1)).toMatchObject({
        type: 'watch_start',
        continuityId: firstId,
        backgroundActionEnabled: true,
        backgroundActionGoal: '看到下载完成点确定',
      }),
    )
  })

  it('记住的后台看屏偏好只对原账号恢复，换账号或存储损坏时保持默认关闭', async () => {
    window.localStorage.setItem(
      REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY,
      JSON.stringify({ v: 1, enabled: true, continuityId: 'wc_other_account', ownerId: 'u-other' }),
    )
    const otherAccount = renderHook(() => useRealtimeVoice())
    expect(otherAccount.result.current.backgroundWatchEnabled).toBe(false)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(FakeSocket.instances.length).toBe(0)
    act(() => otherAccount.unmount())

    window.localStorage.setItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY, '{broken-json')
    const broken = renderHook(() => useRealtimeVoice())
    expect(broken.result.current.backgroundWatchEnabled).toBe(false)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(FakeSocket.instances.length).toBe(0)
  })

  it('鉴权用户晚于首帧水合时补读已记住的后台看屏偏好并恢复同一看屏令牌', async () => {
    authUserRef.current = null
    window.localStorage.setItem(
      REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        enabled: true,
        continuityId: 'wc_hydrate_after_auth',
        ownerId: 'u-test',
      }),
    )
    const { result, rerender } = renderHook(() => useRealtimeVoice())
    expect(result.current.backgroundWatchEnabled).toBe(false)
    expect(FakeSocket.instances.length).toBe(0)

    authUserRef.current = { id: 'u-test' }
    rerender()
    await waitFor(() => expect(result.current.backgroundWatchEnabled).toBe(true))
    await waitFor(() => expect(FakeSocket.instances.length).toBe(1))
    const sock = FakeSocket.instances[0]!
    await waitFor(() => {
      const watchStarts = sock.sent
        .filter((s): s is string => typeof s === 'string')
        .map((s) => JSON.parse(s) as Record<string, unknown>)
        .filter((f) => f.type === 'watch_start')
      expect(watchStarts.at(-1)).toMatchObject({
        type: 'watch_start',
        continuityId: 'wc_hydrate_after_auth',
      })
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
