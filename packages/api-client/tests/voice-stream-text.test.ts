// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VoiceStreamClient 文字回合帧契约:
 * 语音会话内切文字时发送 `{type:'text',text}`;空串/未连接不发;不影响既有 start/commit 控制帧。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { VoiceStreamClient } from '../src/endpoints/voice-stream.js'

class FakeSocket {
  readyState = 0
  binaryType = ''
  sent: Array<string | ArrayBuffer | Uint8Array> = []
  onopen: ((ev: unknown) => void) | null = null
  onmessage: ((ev: { data: unknown }) => void) | null = null
  onclose: ((ev: unknown) => void) | null = null
  onerror: ((ev: unknown) => void) | null = null

  send(data: string | ArrayBuffer | Uint8Array): void {
    this.sent.push(data)
  }

  close(): void {
    this.readyState = 3
  }

  open(): void {
    this.readyState = 1
    this.onopen?.({})
  }

  /** 模拟对端异常断开/网络掉线:不走本地 close(),直接触发底层 socket onclose。 */
  drop(): void {
    this.readyState = 3
    this.onclose?.({})
  }

  jsonFrames(): Array<Record<string, unknown>> {
    return this.sent
      .filter((item): item is string => typeof item === 'string')
      .map((item) => JSON.parse(item) as Record<string, unknown>)
  }
}

const originalWebSocket = globalThis.WebSocket

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  globalThis.WebSocket = originalWebSocket
})

async function connectedClient() {
  const socket = new FakeSocket()
  const client = new VoiceStreamClient({
    baseUrl: 'https://api.example.com',
    tokenProvider: () => 'tok',
    webSocketFactory: () => socket as never,
  })
  const pending = client.connect()
  socket.open()
  await pending
  return { client, socket }
}

describe('VoiceStreamClient.sendTextTurn', () => {
  it('发送前去掉首尾空白,帧类型为 text', async () => {
    const { client, socket } = await connectedClient()
    client.start({ threadId: 'th_1' })
    expect(client.sendTextTurn('  帮我整理成三条要点  ')).toBe(true)
    expect(socket.jsonFrames()).toEqual([
      { type: 'start', threadId: 'th_1' },
      { type: 'text', text: '帮我整理成三条要点' },
    ])
    client.close()
  })

  it('空文字或未连上时不发送也不报成功', async () => {
    const socket = new FakeSocket()
    const client = new VoiceStreamClient({
      baseUrl: 'https://api.example.com',
      tokenProvider: () => 'tok',
      webSocketFactory: () => socket as never,
    })
    expect(client.sendTextTurn('还没连上')).toBe(false)
    const pending = client.connect()
    socket.open()
    await pending
    expect(client.sendTextTurn('   ')).toBe(false)
    expect(socket.sent).toHaveLength(0)
    client.close()
    expect(client.sendTextTurn('关掉以后')).toBe(false)
  })
})

describe('VoiceStreamClient.sendScreenFrame', () => {
  it('把变化帧按协议夹取显示器和变化比例后上送', async () => {
    const { client, socket } = await connectedClient()
    expect(
      client.sendScreenFrame({
        image: 'data:image/png;base64,AAAA',
        displayIndex: 1,
        changedRatio: 0.42,
        displayCount: 2,
      }),
    ).toBe(true)
    expect(socket.jsonFrames()).toEqual([
      {
        type: 'screen_frame',
        image: 'data:image/png;base64,AAAA',
        displayIndex: 1,
        changedRatio: 0.42,
        displayCount: 2,
      },
    ])
    client.close()
  })

  it('接受 NVENC 硬件 H.264 视频帧并透传关键帧标记', async () => {
    const { client, socket } = await connectedClient()
    expect(
      client.sendScreenFrame({
        image: 'data:video/h264;base64,AAAB',
        displayIndex: 3,
        changedRatio: 1,
        displayCount: 4,
        keyframe: true,
      }),
    ).toBe(true)
    expect(
      client.sendScreenFrame({
        image: 'data:video/h264;base64,AAAC',
        displayIndex: 3,
        changedRatio: 1,
        displayCount: 4,
        keyframe: false,
      }),
    ).toBe(true)
    expect(socket.jsonFrames()).toEqual([
      {
        type: 'screen_frame',
        image: 'data:video/h264;base64,AAAB',
        displayIndex: 3,
        changedRatio: 1,
        displayCount: 4,
        keyframe: true,
      },
      {
        type: 'screen_frame',
        image: 'data:video/h264;base64,AAAC',
        displayIndex: 3,
        changedRatio: 1,
        displayCount: 4,
        keyframe: false,
      },
    ])
    client.close()
  })

  it('显示器总数非法时不带 displayCount，避免把旧客户端误判成单屏', async () => {
    const { client, socket } = await connectedClient()
    expect(
      client.sendScreenFrame({
        image: 'data:image/png;base64,AAAA',
        displayIndex: 0,
        displayCount: 0,
      }),
    ).toBe(true)
    expect(
      client.sendScreenFrame({
        image: 'data:image/png;base64,BBBB',
        displayIndex: 0,
        displayCount: 1.5,
      }),
    ).toBe(true)
    expect(socket.jsonFrames()).toEqual([
      { type: 'screen_frame', image: 'data:image/png;base64,AAAA', displayIndex: 0, changedRatio: 0 },
      { type: 'screen_frame', image: 'data:image/png;base64,BBBB', displayIndex: 0, changedRatio: 0 },
    ])
    client.close()
  })

  it('重连后恢复看屏控制帧只在连接 open 时发送，未连接返回 false', async () => {
    const { client, socket } = await connectedClient()
    expect(client.startScreenWatch()).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({ type: 'watch_start' })
    expect(client.startScreenWatch('wc-continuity-1')).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({
      type: 'watch_start',
      continuityId: 'wc-continuity-1',
    })
    // 超长续接令牌不发送，仍保留旧客户端兼容的无令牌恢复帧。
    expect(client.startScreenWatch('x'.repeat(65))).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({ type: 'watch_start' })
    client.close()
    expect(client.startScreenWatch()).toBe(false)
  })

  it('watch_start 可显式携带后台主动动作授权与条件，条件为空时强制关闭', async () => {
    const { client, socket } = await connectedClient()
    expect(
      client.startScreenWatch('wc-continuity-1', {
        enabled: true,
        goal: '  看到下载完成点确定  ',
      }),
    ).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({
      type: 'watch_start',
      continuityId: 'wc-continuity-1',
      backgroundActionEnabled: true,
      backgroundActionGoal: '看到下载完成点确定',
    })
    // 空白条件不能授权;关闭授权时条件一起清空,避免服务端拿到半截授权。
    expect(client.startScreenWatch(undefined, { enabled: true, goal: '   ' })).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({
      type: 'watch_start',
      backgroundActionEnabled: false,
      backgroundActionGoal: '',
    })
    expect(
      client.startScreenWatch(undefined, { enabled: false, goal: '看到下载完成点确定' }),
    ).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({
      type: 'watch_start',
      backgroundActionEnabled: false,
      backgroundActionGoal: '',
    })
    // 超长条件按 200 字截断,与前端/服务端上限一致。
    expect(client.startScreenWatch(undefined, { enabled: true, goal: '长'.repeat(230) })).toBe(true)
    expect(socket.jsonFrames().at(-1)).toEqual({
      type: 'watch_start',
      backgroundActionEnabled: true,
      backgroundActionGoal: '长'.repeat(200),
    })
    client.close()
  })

  it('start 帧原样携带看屏续接令牌，让服务端记住断线时应暂存给哪个令牌', async () => {
    const { client, socket } = await connectedClient()
    client.start({ autoCommit: true, continuityId: 'wc-continuity-2' })
    expect(socket.jsonFrames()).toEqual([
      { type: 'start', autoCommit: true, continuityId: 'wc-continuity-2' },
    ])
    client.close()
  })

  it('记录服务端 started 回执的对话线程标识，供重连续接上下文', async () => {
    const { client, socket } = await connectedClient()
    expect(client.getThreadId()).toBe('')
    socket.onmessage?.({ data: JSON.stringify({ type: 'started', threadId: 'th_voice_1' }) })
    expect(client.getThreadId()).toBe('th_voice_1')
    client.close()
  })

  it('拒绝不支持的帧格式和超大帧，未连接也不假装发送成功', async () => {
    const { client } = await connectedClient()
    expect(client.sendScreenFrame({ image: 'data:image/webp;base64,AAAA' })).toBe(false)
    expect(client.sendScreenFrame({ image: `data:image/png;base64,${'A'.repeat(5_000_001)}` })).toBe(false)
    client.close()
    expect(client.sendScreenFrame({ image: 'data:image/png;base64,AAAA' })).toBe(false)
  })
})

describe('VoiceStreamClient.close lifecycle', () => {
  it('连上后对端异常断开时补发 closed，且服务端已下发 closed 时不重复补发', async () => {
    const { client, socket } = await connectedClient()
    const events: string[] = []
    client.onEvent((ev) => {
      if (ev.type === 'ready' || ev.type === 'closed') {
        events.push(`${ev.type}:${ev.sessionId}`)
      }
    })
    socket.onmessage?.({
      data: JSON.stringify({
        type: 'ready',
        sessionId: 'vsl_drop',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      }),
    })
    // 对端没有先发 closed,底层连接直接断开:客户端补发一次 closed,让上层清理会话。
    socket.drop()
    expect(client.getStatus()).toBe('closed')
    expect(events).toEqual(['ready:vsl_drop', 'closed:vsl_drop'])

    const second = await connectedClient()
    const duplicateEvents: string[] = []
    second.client.onEvent((ev) => {
      if (ev.type === 'closed') duplicateEvents.push(ev.sessionId)
    })
    second.socket.onmessage?.({
      data: JSON.stringify({ type: 'closed', sessionId: 'vsl_graceful' }),
    })
    second.socket.drop()
    expect(duplicateEvents).toEqual(['vsl_graceful'])
    second.client.close()
  })

  it('close 可显式保留后台看屏续接，默认仍发无附加字段的旧 close', async () => {
    const first = await connectedClient()
    first.client.close({ keepScreenContinuity: true })
    expect(first.socket.jsonFrames().at(-1)).toEqual({
      type: 'close',
      keepScreenContinuity: true,
    })

    const second = await connectedClient()
    second.client.close()
    expect(second.socket.jsonFrames().at(-1)).toEqual({ type: 'close' })
  })

  it('本地主动 close 不补发 closed 事件', async () => {
    const { client, socket } = await connectedClient()
    const closed: string[] = []
    client.onEvent((ev) => {
      if (ev.type === 'closed') closed.push(ev.sessionId)
    })
    client.close()
    socket.drop()
    expect(closed).toEqual([])
  })

  it('连接握手超时会拒绝并关闭半开连接，不补发 closed', async () => {
    const socket = new FakeSocket()
    const client = new VoiceStreamClient({
      baseUrl: 'https://api.example.com',
      tokenProvider: () => 'tok',
      webSocketFactory: () => socket as never,
      connectTimeoutMs: 20,
    })
    const events: string[] = []
    client.onEvent((ev) => {
      events.push(ev.type)
    })
    await expect(client.connect()).rejects.toThrow('语音连接超时')
    expect(client.getStatus()).toBe('error')
    expect(socket.readyState).toBe(3)
    // 超时后才到的 onopen / onclose 都不能把状态改回去或补发 closed。
    socket.open()
    socket.drop()
    expect(client.getStatus()).toBe('error')
    expect(events).toEqual([])
  })
})

describe('VoiceStreamClient heartbeat', () => {
  it('打开后按周期发 ping；收到 pong 续命；连续无下行超时则判死并补发 closed transport', async () => {
    vi.useFakeTimers()
    const socket = new FakeSocket()
    const client = new VoiceStreamClient({
      baseUrl: 'https://api.example.com',
      tokenProvider: () => 'tok',
      webSocketFactory: () => socket as never,
      heartbeatIntervalMs: 100,
      heartbeatTimeoutMs: 50,
    })
    const closed: Array<{ reason?: string }> = []
    client.onEvent((ev) => {
      if (ev.type === 'closed') closed.push({ reason: ev.reason })
    })
    const pending = client.connect()
    socket.open()
    await pending

    // t=100ms：发第一次 ping，同时开始 50ms 应答等待。
    vi.advanceTimersByTime(100)
    expect(socket.jsonFrames()).toEqual([{ type: 'ping' }])
    // 服务端 pong 在超时前到达：清掉超时计时，连接保持打开。
    socket.onmessage?.({ data: JSON.stringify({ type: 'pong' }) })
    vi.advanceTimersByTime(49)
    expect(client.getStatus()).toBe('open')
    expect(closed).toEqual([])

    // 下一个心跳周期 t=200ms 发第二次 ping，这次对端完全不回；t=250ms 必须判死并补发 transport closed。
    vi.advanceTimersByTime(51)
    expect(socket.jsonFrames()).toEqual([{ type: 'ping' }, { type: 'ping' }])
    vi.advanceTimersByTime(49)
    expect(client.getStatus()).toBe('open')
    vi.advanceTimersByTime(1)
    expect(client.getStatus()).toBe('closed')
    expect(socket.readyState).toBe(3)
    expect(closed).toEqual([{ reason: 'transport' }])

    // 判死后旧 socket 的迟到 onclose 与本地 close 都不能重复补发或再起定时器。
    socket.drop()
    client.close()
    vi.advanceTimersByTime(1000)
    expect(socket.jsonFrames()).toEqual([{ type: 'ping' }, { type: 'ping' }])
    expect(closed).toEqual([{ reason: 'transport' }])
  })

  it('任意服务端下行帧都算存活，不要求必须是 pong；本地 close 会停掉心跳定时器', async () => {
    vi.useFakeTimers()
    const socket = new FakeSocket()
    const client = new VoiceStreamClient({
      baseUrl: 'https://api.example.com',
      tokenProvider: () => 'tok',
      webSocketFactory: () => socket as never,
      heartbeatIntervalMs: 100,
      heartbeatTimeoutMs: 50,
    })
    const pending = client.connect()
    socket.open()
    await pending

    vi.advanceTimersByTime(100)
    expect(socket.jsonFrames()).toEqual([{ type: 'ping' }])
    // 服务端文字事件/音频都代表链路有下行；用 ready 帧验一次非 pong 恢复。
    socket.onmessage?.({
      data: JSON.stringify({
        type: 'ready',
        sessionId: 'vsl_hb',
        sampleRate: 16000,
        frameMs: 100,
        frameBytes: 3200,
      }),
    })
    vi.advanceTimersByTime(49)
    expect(client.getStatus()).toBe('open')
    client.close()
    vi.advanceTimersByTime(1000)
    expect(socket.jsonFrames().filter((f) => f.type === 'ping')).toHaveLength(1)
  })
})

describe('VoiceStreamClient 建连地址', () => {
  it('生产同源空 baseUrl 按当前页面 origin 补全为 wss，而不是抛 Invalid URL', async () => {
    vi.stubGlobal('location', { origin: 'https://www.aizhs.top', href: 'https://www.aizhs.top/chat' })
    const socket = new FakeSocket()
    let seenUrl = ''
    const client = new VoiceStreamClient({
      baseUrl: '',
      tokenProvider: () => 'tok',
      webSocketFactory: (url) => {
        seenUrl = url
        return socket as never
      },
    })
    const pending = client.connect()
    socket.open()
    await pending
    expect(seenUrl).toBe('wss://www.aizhs.top/ws/voice/stream?token=tok')
    client.close()
  })

  it('非浏览器宿主缺少绝对基址时给出明确错误，不静默落到错误主机', () => {
    vi.stubGlobal('location', undefined)
    const client = new VoiceStreamClient({
      baseUrl: '   ',
      tokenProvider: () => 'tok',
      webSocketFactory: () => {
        throw new Error('不应真的创建 WebSocket')
      },
    })
    expect(() => client.connect()).toThrow('语音连接缺少服务地址')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
