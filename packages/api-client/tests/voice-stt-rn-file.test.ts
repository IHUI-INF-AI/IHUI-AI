// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * voiceSttFromReactNative 的 FormData 文件部件契约(2026-12-16 立)。
 *
 * 病灶:Expo SDK 57 的全局 fetch(expo/fetch) 其 FormData 编码只认 string / Blob /
 * 带 bytes() 的对象,不认 RN 旧式 `{uri,type,name}` 文件对象 —— 真机 STT 上传恒抛
 * `Unsupported FormDataPart implementation`。修复:宿主可经 options.file 传入
 * Blob 型文件(expo-file-system File);不传时保持旧式对象(旧 RN fetch/测试环境)。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { __resetRefreshStateForTest, setBaseUrl, setTokenProvider } from '../src/client.js'
import { voiceSttFromReactNative } from '../src/endpoints/voice-stt.js'

const originalFetch = globalThis.fetch
let lastInit: RequestInit | undefined
let appended: Array<{ key: string; value: unknown }> = []
let appendSpy: ReturnType<typeof vi.spyOn> | undefined

beforeEach(() => {
  __resetRefreshStateForTest()
  setBaseUrl('')
  setTokenProvider({ getToken: () => 'tok', refreshAccessToken: async () => null })
  lastInit = undefined
  appended = []
  // vitest 环境是 Node 22 undici FormData:append 非 Blob 对象会被 stringify,
  // 读不回原对象 ⇒ 直接拦截 append 记录实参(模拟 expo/fetch 看到的就是这一份部件)。
  appendSpy = vi
    .spyOn(FormData.prototype, 'append')
    .mockImplementation(function (this: unknown, key: string, value: unknown) {
      appended.push({ key, value })
    } as never)
  globalThis.fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    lastInit = init
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ text: '你好', stub: false, model: 'm' }),
      text: async () => '{"text":"你好","stub":false,"model":"m"}',
      blob: async () => new Blob(['ok']),
    } as unknown as Response
  }) as unknown as typeof fetch
})

afterEach(() => {
  appendSpy?.mockRestore()
  globalThis.fetch = originalFetch
  __resetRefreshStateForTest()
  setTokenProvider({ getToken: () => null })
})

function filePart(): unknown {
  return appended.find((entry) => entry.key === 'file')?.value
}

describe('voiceSttFromReactNative — FormData 文件部件形态', () => {
  it('宿主传入 Blob 型 file 时原样作为 file 部件(不再是旧式 {uri,type,name} 对象)', async () => {
    const file = { name: 'voice.m4a', type: 'audio/m4a', bytes: async () => new Uint8Array([1, 2, 3]) }
    const text = await voiceSttFromReactNative('file:///tmp/voice.m4a', {
      file,
      token: 'tok',
      aiServiceUrl: 'http://ai.test',
    })
    expect(text).toBe('你好')
    expect(lastInit?.body).toBeInstanceOf(FormData)
    expect(filePart()).toBe(file)
    expect(appended.find((entry) => entry.key === 'language')?.value).toBe('zh')
  })

  it('未传 file 时退回旧式 { uri, type, name } 对象', async () => {
    await voiceSttFromReactNative('file:///tmp/voice.m4a', { aiServiceUrl: 'http://ai.test' })
    expect(filePart()).toEqual({
      uri: 'file:///tmp/voice.m4a',
      type: 'audio/m4a',
      name: 'voice.m4a',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
