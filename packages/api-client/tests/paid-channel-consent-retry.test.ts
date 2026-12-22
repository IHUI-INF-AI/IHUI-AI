// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 共享 API 客户端付费通道运行时同意兜底（2026-12-22）。
 * 规则：403 PAID_CHANNEL_NOT_AUTHORIZED 只弹一次确认、只带同意短票重试一次。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchApi, setPaidChannelConsentResolver, setTokenProvider } from '../src/client.js'
import { setTransport, type Transport } from '../src/transport.js'

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
    json: async () => body,
  }
}

const deniedBody = {
  code: 403,
  message: '平台付费模型「glm-5.4」尚未获得管理员授权，已拦截',
  errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
  providerCode: 'swiftapi_image',
  modelId: 'glm-5.4',
}

describe('api-client 付费通道同意重试', () => {
  afterEach(() => {
    setPaidChannelConsentResolver(null)
    setTransport(undefined as unknown as Transport)
    setTokenProvider({ getToken: () => null })
  })

  it('命中付费未授权时调用端上确认，并携带短票只重试一次', async () => {
    const seenConsent: Array<string | undefined> = []
    const resolver = vi.fn(async () => 'short-lived-token')
    setPaidChannelConsentResolver(resolver)
    setTransport((async (_url: string, init: { headers: Record<string, string> }) => {
      seenConsent.push(init.headers['x-ihui-paid-consent'])
      if (seenConsent.length === 1) return jsonResponse(403, deniedBody)
      return jsonResponse(200, { code: 0, message: 'ok', data: { generated: true } })
    }) as unknown as Transport)

    const result = await fetchApi<{ generated: boolean }>('/api/ai/image-gen', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'x' }),
    })

    expect(result).toEqual({ success: true, data: { generated: true }, status: 200 })
    expect(resolver).toHaveBeenCalledTimes(1)
    expect(resolver).toHaveBeenCalledWith({
      providerCode: 'swiftapi_image',
      modelId: 'glm-5.4',
      message: deniedBody.message,
    })
    expect(seenConsent).toEqual([undefined, 'short-lived-token'])
  })

  it('服务端返回多模型必需清单时原样传给弹窗，供一次勾选全部模型', async () => {
    const requiredModels = [
      { providerCode: 'dashscope', modelId: 'qwen-plus' },
      { providerCode: 'dashscope', modelId: 'wanx-v1' },
      { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
    ]
    const resolver = vi.fn(async () => 'short-lived-token')
    setPaidChannelConsentResolver(resolver)
    let calls = 0
    setTransport((async () => {
      calls++
      if (calls === 1) return jsonResponse(403, { ...deniedBody, requiredModels })
      return jsonResponse(200, { code: 0, message: 'ok', data: { id: 'task-1' } })
    }) as unknown as Transport)

    const result = await fetchApi('/api/ai-video-compose', { method: 'POST' })

    expect(result).toMatchObject({ success: true })
    expect(resolver).toHaveBeenCalledWith({
      providerCode: 'swiftapi_image',
      modelId: 'glm-5.4',
      requiredModels,
      message: deniedBody.message,
    })
  })

  it('用户拒绝或关闭弹窗时原样返回 403，不重试', async () => {
    let calls = 0
    const resolver = vi.fn(async () => undefined)
    setPaidChannelConsentResolver(resolver)
    setTransport((async () => {
      calls++
      return jsonResponse(403, deniedBody)
    }) as unknown as Transport)

    const result = await fetchApi('/api/ai/image-gen', { method: 'POST' })

    expect(calls).toBe(1)
    expect(resolver).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({
      success: false,
      status: 403,
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'swiftapi_image',
      modelId: 'glm-5.4',
    })
  })

  it('同意重试后仍被拦截时停止，不再循环弹窗', async () => {
    let calls = 0
    const resolver = vi.fn(async () => 'short-lived-token')
    setPaidChannelConsentResolver(resolver)
    setTransport((async () => {
      calls++
      return jsonResponse(403, deniedBody)
    }) as unknown as Transport)

    const result = await fetchApi('/api/ai/image-gen', { method: 'POST' })

    expect(calls).toBe(2)
    expect(resolver).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({
      success: false,
      status: 403,
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
    })
  })
})
