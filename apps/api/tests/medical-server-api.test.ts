// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  loadLatestOfficialSessionPayload: vi.fn(),
  fetch: vi.fn(),
}))

vi.mock('../src/services/official-channel/official-session-vault.js', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../src/services/official-channel/official-session-vault.js')
    >()
  return {
    ...actual,
    loadLatestOfficialSessionPayload: h.loadLatestOfficialSessionPayload,
  }
})

import { encryptMedicalPayload } from '../src/services/official-channel/medical-gateway-crypto.js'
import {
  hasMedicalServerSession,
  invokeMedicalServerApi,
} from '../src/services/official-channel/medical-server-api.js'

const SAMPLE_PAYLOAD = {
  version: 1,
  channel: 'medical',
  accountKey: 'test-account',
  accountLabel: '测试账号',
  updatedAt: new Date().toISOString(),
  cookies: [
    {
      name: 'service-mall-accesstoken',
      value: 'ACCESS%2BTOKEN',
      domain: 'wt.hs.ybj.jl.gov.cn',
      path: '/',
    },
    {
      name: 'service-mall-refreshtoken',
      value: 'REFRESH%2BTOKEN',
      domain: 'wt.hs.ybj.jl.gov.cn',
      path: '/',
    },
  ],
  storages: [],
}

function jsonResponse(body: unknown, status = 200) {
  return {
    status,
    text: async () => JSON.stringify(body),
  } as Response
}

function encryptedSuccess(data: unknown) {
  return {
    data: {
      encData: encryptMedicalPayload({ code: '0', message: '成功', data }),
    },
  }
}

describe('医保数据接口服务端直调', () => {
  beforeEach(() => {
    h.loadLatestOfficialSessionPayload.mockReset()
    h.loadLatestOfficialSessionPayload.mockResolvedValue(SAMPLE_PAYLOAD)
    h.fetch.mockReset()
    vi.stubGlobal('fetch', h.fetch)
  })

  it('没有号池会话时返回 null，保留原页面提示路径', async () => {
    h.loadLatestOfficialSessionPayload.mockResolvedValue(null)
    const result = await invokeMedicalServerApi({
      path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
      payload: { data: {} },
      timeoutMs: 5000,
      startedAt: Date.now(),
    })
    expect(result).toBeNull()
    expect(h.fetch).not.toHaveBeenCalled()
  })

  it('用号池 Cookie 与访问票据直调官方接口并解密响应', async () => {
    h.fetch.mockResolvedValue(jsonResponse(encryptedSuccess({ psnNo: 'TEST_PSN_001' })))
    const result = await invokeMedicalServerApi({
      path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
      payload: { data: {} },
      timeoutMs: 5000,
      startedAt: Date.now(),
    })
    expect(result?.ok).toBe(true)
    expect(result?.transport).toBe('server-fetch')
    expect(h.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = h.fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/getPsnBasInfoByToken')
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers.accessToken).toBe('ACCESS+TOKEN')
    expect(headers.Cookie).toContain('service-mall-accesstoken=ACCESS%2BTOKEN')
    expect(headers.encryptFlag).toBe('true')
    const sent = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(sent.encData).toBeTruthy()
    expect(sent.data).toBeUndefined()

    const body = result?.body as { data?: { code?: unknown; data?: unknown } }
    expect(String(body.data?.code)).toBe('0')
    expect(body.data?.data).toEqual({ psnNo: 'TEST_PSN_001' })
  })

  it('裸信封遇到网关协议异常时自动切换为外层 data 包裹重试一次', async () => {
    h.fetch
      .mockResolvedValueOnce(jsonResponse({ code: -1, message: '调用目标服务异常' }))
      .mockResolvedValueOnce(jsonResponse(encryptedSuccess({ ok: true })))
    const result = await invokeMedicalServerApi({
      path: '/hsa-pss-pw/web/pw/queryInsPsnList',
      payload: { psnNo: 'TEST_PSN_001' },
      timeoutMs: 5000,
      startedAt: Date.now(),
    })
    expect(result?.ok).toBe(true)
    expect(h.fetch).toHaveBeenCalledTimes(2)
    const first = JSON.parse(String((h.fetch.mock.calls[0]![1] as RequestInit).body))
    const second = JSON.parse(String((h.fetch.mock.calls[1]![1] as RequestInit).body))
    expect(first.data).toBeUndefined()
    expect(second.data).toBeTruthy()
  })

  it('官方明确返回登录过期时不重复请求并保留错误信息', async () => {
    h.fetch.mockResolvedValue(jsonResponse({ code: '401', message: '登录已过期，请重新登录' }))
    const result = await invokeMedicalServerApi({
      path: '/hsa-pss-pw/web/pw/queryInsPsnList',
      payload: { psnNo: 'TEST_PSN_001' },
      timeoutMs: 5000,
      startedAt: Date.now(),
    })
    expect(result?.ok).toBe(false)
    expect(result?.message).toBe('登录已过期，请重新登录')
    expect(h.fetch).toHaveBeenCalledTimes(1)
  })

  it('号池里有医保会话时标记服务端通道可用', async () => {
    await expect(hasMedicalServerSession()).resolves.toBe(true)
    h.loadLatestOfficialSessionPayload.mockResolvedValue(null)
    await expect(hasMedicalServerSession()).resolves.toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
