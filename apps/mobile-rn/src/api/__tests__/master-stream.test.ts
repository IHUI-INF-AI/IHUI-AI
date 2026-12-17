// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@ihui/api-client', () => ({
  normalizeUrlPublic: (url: string) => {
    if (/^https?:\/\//i.test(url)) return url
    if (url.startsWith('/api/')) return `https://www.aizhs.top${url}`
    return `https://www.aizhs.top/api${url.startsWith('/') ? '' : '/'}${url}`
  },
  setTransport: vi.fn(),
  setStreamTransport: vi.fn(),
}))

vi.mock('../../lib/config', () => ({
  API_BASE_URL: 'https://www.aizhs.top',
  WEB_BASE_URL: 'https://aizhs.top',
  DIRECT_WEB_BASE_URL: 'https://fast.aizhs.top:8443',
  DIRECT_API_BASE_URL: 'https://api-fast.aizhs.top:8443',
}))

vi.mock('../../lib/token', () => ({
  runWithFreshToken: async <T>(run: (token: string | null) => Promise<T>) => run('tok-123'),
}))

import {
  __resetMasterStreamDirectStateForTest,
  masterStream,
  resolveMasterStreamUrls,
} from '../master-stream'

type XhrMode = 'direct-ok' | 'direct-fail-before' | 'primary-ok' | 'direct-500'

class FakeXhr {
  static mode: XhrMode = 'direct-ok'
  static instances: FakeXhr[] = []
  method = ''
  url = ''
  headers: Record<string, string> = {}
  body = ''
  status = 0
  readyState = 0
  responseText = ''
  onreadystatechange: (() => void) | null = null
  onprogress: (() => void) | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  ontimeout: (() => void) | null = null

  constructor() {
    FakeXhr.instances.push(this)
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(key: string, value: string) {
    this.headers[key] = value
  }
  abort() {
    this.onabort?.()
  }
  send(body: string) {
    this.body = body
    const isDirect = this.url.startsWith('https://fast.aizhs.top:8443')
    setTimeout(() => {
      if (isDirect && FakeXhr.mode === 'direct-fail-before') {
        this.status = 0
        this.onerror?.()
        return
      }
      if (isDirect && FakeXhr.mode === 'direct-500') {
        this.status = 500
        this.readyState = 4
        this.onload?.()
        return
      }
      this.status = 200
      this.readyState = 2
      this.onreadystatechange?.()
      this.responseText = 'data: {"delta":"你"}\n\n'
      this.onprogress?.()
      this.responseText += 'data: {"delta":"好"}\n\n'
      this.onprogress?.()
      this.readyState = 4
      this.onload?.()
    }, 0)
  }
}

beforeEach(() => {
  __resetMasterStreamDirectStateForTest()
  FakeXhr.mode = 'direct-ok'
  FakeXhr.instances = []
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('RN 总管流式通道直连优先', () => {
  it('把 /master/chat/stream 解析为 Next 前门的直连地址', () => {
    expect(resolveMasterStreamUrls('/master/chat/stream')).toEqual({
      primary: 'https://www.aizhs.top/api/master/chat/stream',
      direct: 'https://fast.aizhs.top:8443/api/master/chat/stream',
    })
  })

  it('直连成功时带 Bearer 与 CSRF 头，且只请求直连地址', async () => {
    const chunks: string[] = []
    await masterStream({
      url: '/master/chat/stream',
      body: '{"message":"你好"}',
      onChunk: (chunk) => chunks.push(chunk),
    })
    expect(FakeXhr.instances.map((x) => x.url)).toEqual([
      'https://fast.aizhs.top:8443/api/master/chat/stream',
    ])
    const first = FakeXhr.instances[0]
    if (!first) throw new Error('直连成功用例未发起请求')
    expect(first.method).toBe('POST')
    expect(first.headers.Authorization).toBe('Bearer tok-123')
    expect(first.headers['X-Requested-With']).toBe('XMLHttpRequest')
    expect(first.headers.Accept).toBe('text/event-stream')
    expect(first.headers.Host).toBe('www.aizhs.top')
    expect(chunks.join('')).toContain('"delta":"你"')
    expect(chunks.join('')).toContain('"delta":"好"')
  })

  it('直连收到响应头前失败会立即回退原域名，冷却期内不再试直连', async () => {
    FakeXhr.mode = 'direct-fail-before'
    const chunks: string[] = []
    await masterStream({
      url: '/master/chat/stream',
      body: '{}',
      onChunk: (chunk) => chunks.push(chunk),
    })
    expect(FakeXhr.instances.map((x) => x.url)).toEqual([
      'https://fast.aizhs.top:8443/api/master/chat/stream',
      'https://www.aizhs.top/api/master/chat/stream',
    ])
    expect(FakeXhr.instances[0]!.headers.Host).toBe('www.aizhs.top')
    expect(FakeXhr.instances[1]!.headers.Host).toBeUndefined()
    expect(chunks.join('')).toContain('"delta":"你"')
    expect(chunks.join('')).toContain('"delta":"好"')

    FakeXhr.instances = []
    await masterStream({ url: '/master/chat/stream', body: '{}', onChunk: () => {} })
    expect(FakeXhr.instances.map((x) => x.url)).toEqual([
      'https://www.aizhs.top/api/master/chat/stream',
    ])
  })

  it('直连 5xx 回退原域名', async () => {
    FakeXhr.mode = 'direct-500'
    await masterStream({ url: '/master/chat/stream', body: '{}', onChunk: () => {} })
    expect(FakeXhr.instances.map((x) => x.url)).toEqual([
      'https://fast.aizhs.top:8443/api/master/chat/stream',
      'https://www.aizhs.top/api/master/chat/stream',
    ])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
