// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 语音转文字(STT)基址单源的常驻锁(2026-12-16 立)。
 *
 * 立因(真机实测,非推测):release 包把 `@ihui/api-client` 的缺省基址
 * `http://localhost:8803`(web 直连 ai-service 的形态)带进设备 —— 手机上的 localhost 是
 * 手机自己,Android 直接以
 * `java.net.UnknownServiceException: CLEARTEXT communication to localhost not permitted`
 * 拒绝请求,表现为"录完就失败、界面零反馈"。
 *
 * 本套件锁两件事:
 *  ① `VOICE_STT_BASE_URL` 必须等于 `API_BASE_URL`(同源反代 `/api/voice/*` → 8803 已在
 *     `apps/web/next.config.ts` 里存在),且绝不再含 8803 端口;
 *  ② `voiceSttFromFileUri` 打出去的 URL 逐字是 `<API_BASE_URL>/api/voice/stt`,缺省不再回落到
 *     任何本机回环地址。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// expo-file-system 的 File 在 jsdom 里没有原生桥,只做"能被构造出来"的替身:
// 本套件断言的是 URL 与基址,不是文件上传编码(后者由 api-client 的用例覆盖)。
vi.mock('../platform/fs', () => ({
  File: class {
    constructor(public uri: string) {}
  },
}))

type FetchCall = { url: string; body: unknown }

function stubFetch(calls: FetchCall[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      calls.push({
        url: typeof input === 'string' ? input : String((input as { url?: string })?.url ?? ''),
        body: init?.body,
      })
      return new Response(
        JSON.stringify({ text: '今天天气真好', stub: false, model: 'whisper-small-local' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }),
  )
}

describe('voice-stt 基址单源', () => {
  let calls: FetchCall[]

  beforeEach(() => {
    calls = []
    stubFetch(calls)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('基址等于 API_BASE_URL,且不再出现 8803 端口', async () => {
    const { VOICE_STT_BASE_URL } = await import('../voice-stt')
    const { API_BASE_URL } = await import('../config')

    expect(VOICE_STT_BASE_URL).toBe(API_BASE_URL)
    expect(VOICE_STT_BASE_URL).not.toContain('8803')
    expect(VOICE_STT_BASE_URL.startsWith('http')).toBe(true)
  })

  it('缺省请求逐字打到 <API_BASE_URL>/api/voice/stt', async () => {
    const { voiceSttFromFileUri } = await import('../voice-stt')
    const { API_BASE_URL } = await import('../config')

    const text = await voiceSttFromFileUri('file:///tmp/voice.m4a')

    expect(text).toBe('今天天气真好')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe(`${API_BASE_URL}/api/voice/stt`)
    expect(calls[0]!.url).not.toContain('localhost:8803')
  })

  it('调用方显式指定的基址优先(不被缺省覆盖)', async () => {
    const { voiceSttFromFileUri } = await import('../voice-stt')

    await voiceSttFromFileUri('file:///tmp/voice.wav', {
      aiServiceUrl: 'https://ai.example.test',
      language: 'zh',
    })

    expect(calls[0]!.url).toBe('https://ai.example.test/api/voice/stt')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
