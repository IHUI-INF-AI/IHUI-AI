// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * key 池失败 → 账号池回落的回归锁(2026-12-21):
 * 渠道 key 池有候选但全部失败(402 欠费/429/5xx/超时)时,不能再把同模型下健康的账号池挡死;
 * 请求侧 4xx(如 400 参数错)不回落,避免无意义放大上游调用。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockSelectChannelCandidates,
  mockRecordChannelResult,
  mockForwardToAccountPool,
  mockUndiciFetch,
  mockAssertRelayEgressSafe,
} = vi.hoisted(() => ({
  mockSelectChannelCandidates: vi.fn(),
  mockRecordChannelResult: vi.fn(),
  mockForwardToAccountPool: vi.fn(),
  mockUndiciFetch: vi.fn(),
  mockAssertRelayEgressSafe: vi.fn(),
}))

vi.mock('../src/services/relay-channel-router.js', () => ({
  selectChannelCandidates: mockSelectChannelCandidates,
  recordChannelResult: mockRecordChannelResult,
}))

vi.mock('../src/services/relay-account-forwarder.js', () => ({
  forwardToAccountPool: mockForwardToAccountPool,
}))

vi.mock('../src/utils/relay-egress-guard.js', () => ({
  assertRelayEgressSafe: mockAssertRelayEgressSafe,
  directEgressDispatcher: () => ({ marker: 'direct-dispatcher' }),
}))

vi.mock('../src/services/relay-outbound-proxy.js', () => ({
  isRelayOutboundProxyInstalled: () => false,
}))

vi.mock('undici', () => ({
  fetch: mockUndiciFetch,
  Agent: class {
    close(): void {}
  },
}))

vi.mock('../src/services/relay-plugin-middleware.js', () => ({
  isRelayPluginMiddlewareEnabled: vi.fn(() => false),
  runRequestMiddleware: vi.fn(async (body: unknown) => body),
  runProviderMiddleware: vi.fn(async (body: unknown) => ({
    ok: true,
    body,
    headers: {},
  })),
  runAccountMiddleware: vi.fn(async (body: unknown) => ({
    ok: true,
    body,
    headers: {},
  })),
  getActiveMiddlewarePlugins: vi.fn(async () => []),
  MiddlewareRejectError: class extends Error {},
}))
vi.mock('../src/services/ai-paid-channel-policy.js', () => ({
  loadPaidChannelPolicy: vi.fn(async () => ({})),
  isPaidChannelCandidateAllowed: vi.fn(() => true),
}))
vi.mock('../src/services/relay-pi-provider-forward.js', () => ({
  forwardToPiProvider: vi.fn(async () => null),
}))
vi.mock('../src/services/ai-paid-channel-consent-token.js', () => ({
  verifyPaidChannelConsentToken: vi.fn(async () => ({ ok: true })),
}))
vi.mock('../src/services/relay-plugins-service.js', () => ({
  getEnabledPlugins: async () => [],
  applyUpstreamHeaderPlugins: (_plugins: unknown, headers: Record<string, string>) => headers,
}))

vi.mock('../src/plugins/business-metrics.js', () => ({
  recordRelayUpstreamFallback: vi.fn(),
}))

vi.mock('../src/services/relay-pool-stats-service.js', () => ({
  getRelayPoolLiveSnapshot: async () => null,
}))

import { forwardToChannel } from '../src/services/relay-upstream-forwarder.js'

const CHANNEL = [{ keyPoolId: 'pool-a', baseUrl: 'https://upstream-a.example/v1', apiKey: 'sk-a' }] as never[]

function makeResp(status: number) {
  const cancel = vi.fn(async () => {})
  return {
    ok: status >= 200 && status < 300,
    status,
    body: { cancel },
    headers: new Headers(),
  }
}

function baseRequest() {
  return {
    model: 'deepseek-v4-pro',
    messages: [{ role: 'user', content: 'hi' }],
    stream: false,
  }
}

function accountPoolSuccess() {
  return {
    ok: true,
    response: new Response(JSON.stringify({ choices: [{ message: { content: '账号池可用' } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    channel: { keyPoolId: 'account-a', providerCode: 'trae' },
    latencyMs: 120,
    latencyTrusted: true,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockAssertRelayEgressSafe.mockResolvedValue(undefined)
  mockRecordChannelResult.mockResolvedValue(undefined)
  mockForwardToAccountPool.mockResolvedValue(null)
  mockSelectChannelCandidates.mockResolvedValue(CHANNEL)
})

describe('key 池失败后的账号池回落', () => {
  it('渠道 402 欠费 → 回退账号池并返回账号池成功结果', async () => {
    mockUndiciFetch.mockResolvedValue(makeResp(402))
    mockForwardToAccountPool.mockResolvedValue(accountPoolSuccess())

    const res = await forwardToChannel(baseRequest())
    expect(res && res.ok).toBe(true)
    expect(mockForwardToAccountPool).toHaveBeenCalledTimes(1)
  })

  it('渠道 400 请求侧错误 → fail-fast,不回落账号池', async () => {
    mockUndiciFetch.mockResolvedValue(makeResp(400))

    const res = await forwardToChannel(baseRequest())
    expect(res).toMatchObject({
      ok: false,
      reason: 'upstream 400 (client error)',
      lastHttpStatus: 400,
    })
    expect((res as { lastHttpStatus?: number } | undefined)?.lastHttpStatus).toBe(400)
    expect(mockForwardToAccountPool).not.toHaveBeenCalled()
  })

  it('渠道 402 且账号池也失败 → 保留 key 池原始失败状态码', async () => {
    mockUndiciFetch.mockResolvedValue(makeResp(402))
    mockForwardToAccountPool.mockResolvedValue({
      ok: false,
      reason: '号池 5 个可用账号都在冷却/额度用尽中',
    })

    const res = await forwardToChannel(baseRequest())
    expect(mockForwardToAccountPool).toHaveBeenCalledTimes(1)
    expect(res).toMatchObject({ ok: false, lastHttpStatus: 402 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
