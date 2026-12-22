// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import {
  NativeSsePrivacyUnmasker,
  NativeUsageCapture,
  buildMagpieNativeTargetUrl,
  decodeMagpieNativePath,
  extractNativeModelFromBody,
  extractNativeUsage,
  filterNativeRequestHeaders,
  isArkNativeShortPath,
  isNativeResponseHeaderDropped,
  nativeQueryWithoutGatewayKey,
  parseMagpieNativeRawUrl,
  parseNativeJsonBody,
  signNativeRequestHeaders,
} from '../src/services/relay-magpie-native.js'
import { createPrivacyMaskSession } from '../src/services/relay-privacy-mask.js'

const mocks = vi.hoisted(() => ({
  assertFull: vi.fn(),
  getTarget: vi.fn(),
  record: vi.fn(),
}))

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: { headers: Record<string, string>; apiKey?: unknown }) => {
    if (request.headers.authorization !== 'Bearer test') return
    request.apiKey = {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test',
      permissions: [],
      allowedModels: null,
    }
  },
}))

vi.mock('../src/services/relay-magpie-remote-serving.js', () => {
  class MagpieGatewayApiError extends Error {
    statusCode: number
    code: string
    constructor(message: string, statusCode: number, code: string) {
      super(message)
      this.statusCode = statusCode
      this.code = code
    }
  }
  return {
    MagpieGatewayApiError,
    assertMagpieFullAccess: mocks.assertFull,
  }
})

vi.mock('../src/services/relay-magpie-admin-providers.js', () => ({
  getMagpieProviderNativeTarget: mocks.getTarget,
}))

vi.mock('../src/services/relay-magpie-native-log.js', () => ({
  recordMagpieNativeCall: mocks.record,
}))

import v1MagpieNativeRoutes from '../src/routes/v1-magpie-native.js'

const OPENAI_TARGET = {
  providerId: 'vendor',
  providerName: 'Vendor AI',
  baseUrl: 'https://api.vendor.test/v1',
  apiFormat: 'openai_chat',
  apiKey: 'vk-secret',
  protocol: 'openai',
  configId: 12,
  keyPoolId: null,
  keyName: '默认 Key',
  noModels: false,
  isArk: false,
  disabledModels: ['off-model'],
}

const ANTHROPIC_TARGET = {
  ...OPENAI_TARGET,
  providerId: 'claude-provider',
  providerName: 'Claude Provider',
  baseUrl: 'https://api.anthropic.test',
  apiFormat: 'anthropic_messages',
  apiKey: 'ak-secret',
  protocol: 'anthropic',
}

const GEMINI_TARGET = {
  ...OPENAI_TARGET,
  providerId: 'google',
  providerName: 'Google AI',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  apiKey: 'gk-secret',
  protocol: 'gemini',
}

const ARK_TARGET = {
  ...OPENAI_TARGET,
  providerId: 'ark',
  providerName: '火山方舟',
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  apiKey: 'rk-secret',
  protocol: 'openai',
  noModels: true,
  isArk: true,
}

describe('Magpie 原生透传纯函数', () => {
  it('切出 provider / 原始路径 / 查询串，并去掉网关 key 参数', () => {
    expect(
      parseMagpieNativeRawUrl(
        '/v1/magpie/native/ark/api/v3/contents/generations/tasks?key=gw&limit=2',
      ),
    ).toEqual({
      provider: 'ark',
      rawPath: 'api/v3/contents/generations/tasks',
      rawQuery: 'key=gw&limit=2',
    })
    expect(parseMagpieNativeRawUrl('/v1/magpie/native/ark')).toEqual({
      provider: 'ark',
      rawPath: '',
      rawQuery: '',
    })
    expect(parseMagpieNativeRawUrl('/v1/other/x/y')).toBeNull()
    expect(parseMagpieNativeRawUrl('/v1/magpie/native/%2F/x')).toBeNull()
    expect(nativeQueryWithoutGatewayKey('foo=1&key=gw&bar=2')).toBe('foo=1&bar=2')
    expect(nativeQueryWithoutGatewayKey('%6Bey=gw&x=1')).toBe('x=1')
    expect(nativeQueryWithoutGatewayKey('keys=keep&key=drop')).toBe('keys=keep')
  })

  it('路径校验拒绝编码穿越、反斜杠、绝对 URL 与开头斜杠', () => {
    expect(decodeMagpieNativePath('v2/files/a%20b.json').path).toBe('v2/files/a b.json')
    for (const bad of [
      '',
      '%2Fetc%2Fpasswd',
      'api/%2e%2e/secret',
      'api/..%2Fsecret',
      'api/%5csecret',
      'https:%2F%2Fevil.test/x',
      'javascript:x',
      'api/%00x',
    ]) {
      expect(decodeMagpieNativePath(bad).path, bad).toBeNull()
    }
  })

  it('目标地址只取 base 的主机；Ark 短路径保留 base 路径；网关 key 不带给供应商', () => {
    expect(
      buildMagpieNativeTargetUrl(
        'https://api.vendor.test/v1',
        'v2/files',
        'key=gw&purpose=test',
        false,
      ),
    ).toBe('https://api.vendor.test/v2/files?purpose=test')
    expect(
      buildMagpieNativeTargetUrl(
        'https://ark.cn-beijing.volces.com/api/v3',
        'images/generations',
        'key=gw',
        true,
      ),
    ).toBe('https://ark.cn-beijing.volces.com/api/v3/images/generations')
    expect(
      buildMagpieNativeTargetUrl('https://api.vendor.test/v1', 'x', 'a=1#frag', false),
    ).toBeNull()
    expect(buildMagpieNativeTargetUrl('file:///etc/passwd', 'x', '', false)).toBeNull()
  })

  it('Ark 短路径只认图片与视频任务方法', () => {
    expect(isArkNativeShortPath('POST', 'images/generations')).toBe(true)
    expect(isArkNativeShortPath('GET', 'images/generations')).toBe(false)
    expect(isArkNativeShortPath('POST', 'contents/generations/tasks')).toBe(true)
    expect(isArkNativeShortPath('GET', 'contents/generations/tasks')).toBe(true)
    expect(isArkNativeShortPath('GET', 'contents/generations/tasks/task-1')).toBe(true)
    expect(isArkNativeShortPath('DELETE', 'contents/generations/tasks/task-1')).toBe(true)
    expect(isArkNativeShortPath('POST', 'contents/generations/tasks/task-1')).toBe(false)
    expect(isArkNativeShortPath('GET', 'contents/generations/tasks/a/b')).toBe(false)
  })

  it('请求头剥离调用方凭据与代理身份，按协议重新签名', () => {
    const filtered = filterNativeRequestHeaders({
      authorization: 'Bearer caller-gw',
      'x-api-key': 'caller-key',
      cookie: 'sid=secret',
      'x-forwarded-for': '203.0.113.9',
      'x-magpie-internal': '1',
      'sec-fetch-mode': 'cors',
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-custom': 'keep',
      host: 'localhost',
      'content-length': '9',
      'accept-encoding': 'gzip',
    })
    expect(filtered).toEqual({
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-custom': 'keep',
    })
    expect(signNativeRequestHeaders(filtered, 'vk', 'openai')).toMatchObject({
      authorization: 'Bearer vk',
      'x-custom': 'keep',
      'user-agent': 'ihui-ai-magpie-native/1.0',
    })
    expect(signNativeRequestHeaders(filtered, 'ak', 'anthropic')).toMatchObject({
      'x-api-key': 'ak',
      'anthropic-version': '2023-06-01',
    })
    expect(signNativeRequestHeaders({ authorization: 'Bearer x' }, 'gk', 'gemini')).toEqual({
      'x-goog-api-key': 'gk',
      'user-agent': 'ihui-ai-magpie-native/1.0',
    })
    expect(isNativeResponseHeaderDropped('Set-Cookie')).toBe(true)
    expect(isNativeResponseHeaderDropped('Content-Encoding')).toBe(true)
    expect(isNativeResponseHeaderDropped('Content-Type')).toBe(false)
  })

  it('JSON 请求体取 model，只接受对象形式', () => {
    expect(extractNativeModelFromBody(Buffer.from('{"model":"  glm-5  ","messages":[]}'))).toBe(
      'glm-5',
    )
    expect(extractNativeModelFromBody(Buffer.from('["model"]'))).toBeNull()
    expect(extractNativeModelFromBody(Buffer.from('not json'))).toBeNull()
    expect(extractNativeModelFromBody(Buffer.from(''))).toBeNull()
  })

  it('从 OpenAI / Anthropic / Gemini / Ark JSON 与 SSE 响应提取 token', () => {
    const openai = extractNativeUsage(
      'application/json',
      Buffer.from(
        JSON.stringify({
          id: 'r1',
          usage: {
            prompt_tokens: 11,
            completion_tokens: 7,
            total_tokens: 18,
            prompt_tokens_details: { cached_tokens: 3 },
            completion_tokens_details: { reasoning_tokens: 2 },
          },
        }),
      ),
    )
    expect(openai).toMatchObject({
      input: 11,
      output: 7,
      total: 18,
      cacheRead: 3,
      reasoning: 2,
    })

    const anthropic = extractNativeUsage(
      'application/json',
      Buffer.from(
        JSON.stringify({
          usage: {
            input_tokens: 20,
            output_tokens: 5,
            cache_read_input_tokens: 8,
            cache_creation_input_tokens: 4,
          },
        }),
      ),
    )
    expect(anthropic).toMatchObject({
      input: 20,
      output: 5,
      total: 25,
      cacheRead: 8,
      cacheWrite: 4,
    })

    const gemini = extractNativeUsage(
      'application/json',
      Buffer.from(
        JSON.stringify({
          usageMetadata: {
            promptTokenCount: 12,
            candidatesTokenCount: 6,
            totalTokenCount: 18,
            cachedContentTokenCount: 2,
            thoughtsTokenCount: 1,
          },
        }),
      ),
    )
    expect(gemini).toMatchObject({
      input: 12,
      output: 6,
      total: 18,
      cacheRead: 2,
      reasoning: 1,
    })

    const sse = extractNativeUsage(
      'text/event-stream; charset=utf-8',
      Buffer.from(
        'event: message_start\ndata: {"message":{"usage":{"input_tokens":10,"output_tokens":1}}}\n\n' +
          'event: message_delta\ndata: {"usage":{"output_tokens":20}}\n\n' +
          'data: [DONE]\n\n',
      ),
    )
    expect(sse).toMatchObject({ input: 10, output: 20, total: 30 })
    expect(extractNativeUsage('application/json', Buffer.from('not json'))).toEqual({
      input: 0,
      output: 0,
      total: 0,
      cacheRead: 0,
      cacheWrite: 0,
      reasoning: 0,
    })
  })

  it('流式用量捕获有上限并保留最新尾部字节', () => {
    const capture = new NativeUsageCapture(10)
    capture.push(Buffer.from('123456'))
    capture.push(Buffer.from('abcdef'))
    expect(capture.snapshot().toString()).toBe('abcdef')
    capture.push(Buffer.from('0123456789XYZ'))
    expect(capture.snapshot().toString()).toBe('3456789XYZ')
  })
})

describe('Magpie 原生透传 HTTP 路由', () => {
  const api = Fastify({ logger: false })
  const originalFetch = globalThis.fetch
  const fetchMock = vi.fn()

  beforeAll(async () => {
    await api.register(v1MagpieNativeRoutes)
    await api.ready()
  })

  afterAll(async () => {
    await api.close()
    globalThis.fetch = originalFetch
  })

  beforeEach(() => {
    mocks.assertFull.mockReset().mockResolvedValue(undefined)
    mocks.getTarget.mockReset()
    mocks.record.mockReset().mockResolvedValue(undefined)
    fetchMock.mockReset()
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  const authHeaders = { authorization: 'Bearer test' }

  it('GET 透传：主机级拼接、去网关 key、剥离调用方凭据、流回响应并记录用量', async () => {
    mocks.getTarget.mockResolvedValue(OPENAI_TARGET)
    fetchMock.mockImplementation(async () => {
      const headers = new Headers({
        'content-type': 'application/json',
        'x-vendor': 'yes',
      })
      headers.set('set-cookie', 'upstream=1')
      return new Response(
        JSON.stringify({
          ok: true,
          usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
        }),
        { status: 200, headers },
      )
    })

    const res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/v2/files?foo=1&key=gw-secret',
      headers: {
        ...authHeaders,
        'x-api-key': 'caller-key',
        cookie: 'sid=caller',
        'x-forwarded-for': '203.0.113.9',
        'x-custom-header': 'keep',
        accept: 'application/json',
      },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      ok: true,
      usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
    })
    expect(res.headers['x-vendor']).toBe('yes')
    expect(res.headers['set-cookie']).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.vendor.test/v2/files?foo=1')
    expect(init.method).toBe('GET')
    expect(init.redirect).toBe('manual')
    expect(init.body).toBeUndefined()
    const headers = init.headers as Record<string, string>
    expect(headers.authorization).toBe('Bearer vk-secret')
    expect(headers['x-api-key']).toBeUndefined()
    expect(headers.cookie).toBeUndefined()
    expect(headers['x-forwarded-for']).toBeUndefined()
    expect(headers['x-custom-header']).toBe('keep')
    expect(headers.accept).toBe('application/json')

    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({
      providerId: 'vendor',
      model: 'vendor/native',
      method: 'GET',
      path: 'v2/files',
      httpStatus: 200,
      ok: true,
      usage: { input: 3, output: 4, total: 7 },
      configId: 12,
      usageUnknown: false,
    })
  })

  it('POST JSON 原样转发请求体；Anthropic 协议用 x-api-key；SSE 边转发边取 token', async () => {
    mocks.getTarget.mockResolvedValue(ANTHROPIC_TARGET)
    const payload = '{"model":"claude-x","max_tokens":5,"messages":[]}'
    fetchMock.mockImplementation(async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const enc = new TextEncoder()
          controller.enqueue(
            enc.encode(
              'event: message_start\ndata: {"message":{"usage":{"input_tokens":10,"output_tokens":1}}}\n\n',
            ),
          )
          controller.enqueue(enc.encode('data: {"usage":{"output_tokens":20}}\n\n'))
          controller.close()
        },
      })
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      })
    })

    const res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/claude-provider/v1/messages?beta=1&key=gw',
      headers: {
        ...authHeaders,
        'content-type': 'application/json',
        'x-api-key': 'caller-key',
        'anthropic-version': '2023-06-01',
      },
      payload,
    })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('text/event-stream')
    expect(res.body).toContain('event: message_start')
    expect(res.body).toContain('"output_tokens":20')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.test/v1/messages?beta=1')
    expect(init.method).toBe('POST')
    expect(Buffer.from(init.body as Uint8Array).toString()).toBe(payload)
    const headers = init.headers as Record<string, string>
    expect(headers['x-api-key']).toBe('ak-secret')
    expect(headers.authorization).toBeUndefined()
    expect(headers['anthropic-version']).toBe('2023-06-01')

    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({
      model: 'claude-x',
      path: 'v1/messages',
      stream: true,
      usage: { input: 10, output: 20, total: 30 },
      keyName: '默认 Key',
      ok: true,
    })
  })

  it('Gemini 协议用 x-goog-api-key 签名', async () => {
    mocks.getTarget.mockResolvedValue(GEMINI_TARGET)
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [],
          usageMetadata: { totalTokenCount: 0 },
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    )
    const res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/google/v1beta/models/gemini-pro:generateContent',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      payload: '{"contents":[]}',
    })
    expect(res.statusCode).toBe(200)
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const headers = init.headers as Record<string, string>
    expect(headers['x-goog-api-key']).toBe('gk-secret')
    expect(headers.authorization).toBeUndefined()
    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({
      usageUnknown: true,
    })
  })

  it('受限 Key、账号型供应商、Select none、路径穿越、停用模型与未授权都拒绝且不请求上游', async () => {
    mocks.assertFull.mockRejectedValueOnce({
      statusCode: 403,
      code: 'gateway_key_held',
      message: '该操作需要完整权限的网关 Key',
    })
    let res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/v2/files',
      headers: authHeaders,
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('gateway_key_held')
    expect(fetchMock).not.toHaveBeenCalled()

    mocks.getTarget.mockRejectedValueOnce({
      statusCode: 403,
      code: 'native_key_required',
      message: '只有登录账号',
    })
    res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/login-only/v2/files',
      headers: authHeaders,
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('native_key_required')
    expect(fetchMock).not.toHaveBeenCalled()

    mocks.getTarget.mockResolvedValueOnce(OPENAI_TARGET)
    res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/api/%2e%2e%2fsecret',
      headers: authHeaders,
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCode).toBe('native_path_refused')
    expect(fetchMock).not.toHaveBeenCalled()

    mocks.getTarget.mockResolvedValueOnce({ ...OPENAI_TARGET, noModels: true })
    res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      payload: '{"model":"on-model"}',
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('native_select_none')
    expect(fetchMock).not.toHaveBeenCalled()

    mocks.getTarget.mockResolvedValueOnce(OPENAI_TARGET)
    res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      payload: '{"model":"off-model"}',
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('native_model_disabled')
    expect(fetchMock).not.toHaveBeenCalled()

    res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/v2/files',
    })
    expect(res.statusCode).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('Ark 短路径保留 Key 的 base（Select none 也放行媒体短路径），普通模型路径仍拒绝', async () => {
    mocks.getTarget.mockResolvedValue(ARK_TARGET)
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: 'task-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    let res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/ark/images/generations?key=gw',
      headers: {
        ...authHeaders,
        'content-type': 'application/json',
        'x-custom': 'drop-me',
      },
      payload: '{"model":"doubao-seedream","prompt":"cat"}',
    })
    expect(res.statusCode).toBe(200)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://ark.cn-beijing.volces.com/api/v3/images/generations')
    const headers = init.headers as Record<string, string>
    expect(headers['content-type']).toBe('application/json')
    expect(headers.authorization).toBe('Bearer rk-secret')
    expect(headers['x-custom']).toBeUndefined()

    res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/ark/api/v3/chat/completions',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      payload: '{"model":"doubao-pro"}',
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('native_select_none')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('上游连不上返回 502 并记录失败流水；上游 4xx 原样回传并记 error 行', async () => {
    mocks.getTarget.mockResolvedValue(OPENAI_TARGET)
    fetchMock.mockRejectedValueOnce(new Error('connect ECONNREFUSED'))
    let res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/v2/models',
      headers: authHeaders,
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().errorCode).toBe('native_upstream_unreachable')
    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({
      httpStatus: 502,
      ok: false,
    })

    mocks.record.mockReset().mockResolvedValue(undefined)
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'bad key' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
    )
    res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/native/vendor/v2/models',
      headers: authHeaders,
    })
    expect(res.statusCode).toBe(401)
    expect(res.json()).toEqual({ error: 'bad key' })
    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({
      httpStatus: 401,
      ok: false,
      errorMessage: 'Vendor AI answered 401',
    })
  })
})

describe('Magpie 原生透传隐私掩码', () => {
  const api = Fastify({ logger: false })
  const originalFetch = globalThis.fetch
  const fetchMock = vi.fn()
  const savedEnv = {
    mask: process.env.RELAY_PRIVACY_MASK,
    action: process.env.RELAY_PRIVACY_MASK_ACTION,
  }

  beforeAll(async () => {
    await api.register(v1MagpieNativeRoutes)
    await api.ready()
  })

  beforeEach(() => {
    mocks.assertFull.mockReset().mockResolvedValue(undefined)
    mocks.getTarget.mockReset().mockResolvedValue(OPENAI_TARGET)
    mocks.record.mockReset().mockResolvedValue(undefined)
    fetchMock.mockReset()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    process.env.RELAY_PRIVACY_MASK = '1'
    delete process.env.RELAY_PRIVACY_MASK_ACTION
  })

  afterAll(async () => {
    await api.close()
    globalThis.fetch = originalFetch
    if (savedEnv.mask === undefined) delete process.env.RELAY_PRIVACY_MASK
    else process.env.RELAY_PRIVACY_MASK = savedEnv.mask
    if (savedEnv.action === undefined) delete process.env.RELAY_PRIVACY_MASK_ACTION
    else process.env.RELAY_PRIVACY_MASK_ACTION = savedEnv.action
  })

  it('开启掩码后非 JSON 请求体返回 400 且不发上游', async () => {
    const res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: {
        authorization: 'Bearer test',
        'content-type': 'application/json',
      },
      payload: 'not-json-body',
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCode).toBe('native_json_required')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('请求 JSON 被掩码，SSE 跨事件拆分占位符仍还原为原文', async () => {
    let placeholder = ''
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const sent = JSON.parse(Buffer.from(init.body as Uint8Array).toString('utf8'))
      const content: string = sent.messages[0].content
      expect(content).not.toContain('alice@example.com')
      const match = content.match(/\{\{EMAIL_\d+\}\}/)
      expect(match).not.toBeNull()
      placeholder = match![0]
      const splitAt = Math.max(1, Math.floor(placeholder.length / 2))
      const enc = new TextEncoder()
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const line = `data: {"choices":[{"index":0,"delta":{"content":"已发给 ${placeholder} 请查收"}}]}\n\n`
          controller.enqueue(enc.encode(line.slice(0, line.indexOf(placeholder) + splitAt)))
          controller.enqueue(enc.encode(line.slice(line.indexOf(placeholder) + splitAt)))
          controller.close()
        },
      })
      return new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream; charset=utf-8' },
      })
    })

    const res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: {
        authorization: 'Bearer test',
        'content-type': 'text/plain',
      },
      payload: JSON.stringify({
        model: 'vendor/model-x',
        stream: true,
        messages: [{ role: 'user', content: '联系 alice@example.com 请查收' }],
      }),
    })
    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('已发给 alice@example.com 请查收')
    expect(res.body).not.toContain(placeholder)
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json')

    await vi.waitFor(() => expect(mocks.record).toHaveBeenCalledTimes(1))
    const record = mocks.record.mock.calls[0]?.[0] as Record<string, unknown>
    expect(JSON.stringify(record)).not.toContain('alice@example.com')
    expect(record).toMatchObject({
      model: 'vendor/model-x',
      ok: true,
      extraMetadata: { privacyMasked: expect.objectContaining({ hits: 1 }) },
    })
  })

  it('非流式 JSON 响应整体还原占位符，命中阻断规则返回 503 不发上游', async () => {
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const sent = JSON.parse(Buffer.from(init.body as Uint8Array).toString('utf8'))
      const placeholder = sent.messages[0].content.match(/\{\{EMAIL_\d+\}\}/)[0]
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                role: 'assistant',
                content: `回信地址 ${placeholder}`,
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    })
    let res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: {
        authorization: 'Bearer test',
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        messages: [{ role: 'user', content: 'bob@example.com' }],
      }),
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().choices[0].message.content).toBe('回信地址 bob@example.com')

    process.env.RELAY_PRIVACY_MASK_ACTION = 'block'
    fetchMock.mockClear()
    res = await api.inject({
      method: 'POST',
      url: '/v1/magpie/native/vendor/v1/chat/completions',
      headers: {
        authorization: 'Bearer test',
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        messages: [{ role: 'user', content: 'carol@example.com' }],
      }),
    })
    expect(res.statusCode).toBe(503)
    expect(res.json().errorCode).toBe('privacy_mask_blocked')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('SSE 还原器把未完成的占位符在 flush 时补发为合成事件', () => {
    const session = createPrivacyMaskSession()
    const masked = session.maskText('尾段 alice@example.com')
    const placeholder = masked.match(/\{\{EMAIL_\d+\}\}/)![0]
    const unmasker = new NativeSsePrivacyUnmasker(session, 'openai')
    const firstHalf = masked.slice(0, masked.indexOf(placeholder) + 4)
    const secondHalf = masked.slice(masked.indexOf(placeholder) + 4)
    const first = unmasker.push(
      `data: {"choices":[{"index":0,"delta":{"content":${JSON.stringify(firstHalf)}}}]}\n\n`,
    )
    const second = unmasker.push(
      `data: {"choices":[{"index":0,"delta":{"content":${JSON.stringify(`${secondHalf} {`)}}}]}\n\n`,
    )
    const rest = unmasker.flush()
    expect(first + second + rest).toContain('alice@example.com')
    expect(first + second + rest).toContain('尾段')
    expect(rest).toContain('{')
    expect(first + second).not.toContain('{{')
  })

  it('parseNativeJsonBody 区分空体、合法 JSON 与非法 JSON', () => {
    expect(parseNativeJsonBody(undefined)).toEqual({
      ok: true,
      value: undefined,
    })
    expect(parseNativeJsonBody(Buffer.from('{"a":1}'))).toEqual({
      ok: true,
      value: { a: 1 },
    })
    expect(parseNativeJsonBody(Buffer.from('{oops'))).toEqual({ ok: false })
  })
})
