// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * VoiceStreamClient 文字回合帧契约:
 * 语音会话内切文字时发送 `{type:'text',text}`;空串/未连接不发;不影响既有 start/commit 控制帧。
 */
import { afterEach, describe, expect, it } from 'vitest'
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

  jsonFrames(): Array<Record<string, unknown>> {
    return this.sent
      .filter((item): item is string => typeof item === 'string')
      .map((item) => JSON.parse(item) as Record<string, unknown>)
  }
}

const originalWebSocket = globalThis.WebSocket

afterEach(() => {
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

  it('拒绝非 PNG/JPEG 帧和超大帧，未连接也不假装发送成功', async () => {
    const { client } = await connectedClient()
    expect(client.sendScreenFrame({ image: 'data:image/webp;base64,AAAA' })).toBe(false)
    expect(client.sendScreenFrame({ image: `data:image/png;base64,${'A'.repeat(5_000_001)}` })).toBe(false)
    client.close()
    expect(client.sendScreenFrame({ image: 'data:image/png;base64,AAAA' })).toBe(false)
  })
})
