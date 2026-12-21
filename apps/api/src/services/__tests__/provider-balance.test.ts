// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => ({ safeFetch: vi.fn() }))

vi.mock('../../utils/ssrf-guard.js', () => ({
  safeFetch: state.safeFetch,
}))
vi.mock('../llm-connectivity-test.js', () => ({
  getDecryptedApiKey: () => 'sk-unit-test-key',
}))

import {
  fetchProviderBalance,
  parseBalancePayload,
  resolveBalanceEndpoint,
} from '../provider-balance.js'

describe('provider balance parsing', () => {
  it('DeepSeek 优先取人民币余额并解析赠送/充值明细', () => {
    const info = parseBalancePayload('deepseek', {
      is_available: true,
      balance_infos: [
        {
          currency: 'USD',
          total_balance: '1.00',
          granted_balance: '0.00',
          topped_up_balance: '1.00',
        },
        {
          currency: 'CNY',
          total_balance: '12.34',
          granted_balance: '2.00',
          topped_up_balance: '10.34',
        },
      ],
    })
    expect(info).toMatchObject({
      currency: 'CNY',
      total: 12.34,
      granted: 2,
      toppedUp: 10.34,
    })
  })

  it('Moonshot 读取 data.available_balance，缺失时用充值+代金券合并', () => {
    expect(
      parseBalancePayload('moonshot', {
        data: { available_balance: 8.5, cash_balance: 5, voucher_balance: 3.5 },
      }),
    ).toMatchObject({ currency: 'CNY', total: 8.5, granted: 3.5, toppedUp: 5 })
    expect(
      parseBalancePayload('moonshot', { data: { cash_balance: 4, voucher_balance: 1 } }),
    ).toMatchObject({
      currency: 'CNY',
      total: 5,
    })
  })

  it('SiliconFlow 优先 totalBalance，缺失时合并充值与赠送', () => {
    expect(
      parseBalancePayload('siliconflow', {
        data: { totalBalance: '9.99', chargeBalance: '7.00', balance: '2.99' },
      }),
    ).toMatchObject({ currency: 'CNY', total: 9.99, granted: 2.99, toppedUp: 7 })
    expect(
      parseBalancePayload('siliconflow', { data: { chargeBalance: 3, balance: 1.2 } }),
    ).toMatchObject({
      currency: 'CNY',
      total: 4.2,
    })
  })

  it('OpenRouter 用总额度减已用额度得到剩余美元，不做负数展示', () => {
    expect(
      parseBalancePayload('openrouter', { data: { total_credits: 20, total_usage: 3.75 } }),
    ).toMatchObject({ currency: 'USD', total: 16.25 })
    expect(
      parseBalancePayload('openrouter', { data: { total_credits: 1, total_usage: 2 } }),
    ).toMatchObject({ currency: 'USD', total: 0 })
  })

  it('空数据或格式异常转中文错误', () => {
    expect(parseBalancePayload('deepseek', {}).error).toBeTruthy()
    expect(parseBalancePayload('openrouter', { data: { total_usage: 1 } }).error).toBeTruthy()
    expect(parseBalancePayload('deepseek', null).error).toBeTruthy()
  })
})

describe('provider balance endpoint resolution', () => {
  it('按服务商代码或官方域名识别四类平台与正确路径', () => {
    expect(
      resolveBalanceEndpoint({ providerCode: 'deepseek', baseUrl: 'https://api.deepseek.com' })
        ?.url,
    ).toBe('https://api.deepseek.com/user/balance')
    expect(
      resolveBalanceEndpoint({ providerCode: 'moonshot', baseUrl: 'https://api.moonshot.cn/v1' })
        ?.url,
    ).toBe('https://api.moonshot.cn/v1/users/me/balance')
    expect(
      resolveBalanceEndpoint({
        providerCode: 'siliconflow',
        baseUrl: 'https://api.siliconflow.cn/v1',
      })?.url,
    ).toBe('https://api.siliconflow.cn/v1/user/info')
    expect(
      resolveBalanceEndpoint({
        providerCode: 'openrouter',
        baseUrl: 'https://openrouter.ai/api/v1',
      })?.url,
    ).toBe('https://openrouter.ai/api/v1/credits')
  })

  it('未知平台返回 null，fetchProviderBalance 明确标记 supported:false', async () => {
    expect(
      resolveBalanceEndpoint({ providerCode: 'custom', baseUrl: 'https://example.com/v1' }),
    ).toBeNull()
    const info = await fetchProviderBalance({
      providerCode: 'custom',
      baseUrl: 'https://example.com/v1',
      apiKeyEnc: 'x',
    })
    expect(info.supported).toBe(false)
    expect(info.ok).toBe(false)
    expect(info.total).toBeNull()
  })
})

describe('fetchProviderBalance HTTP handling', () => {
  beforeEach(() => {
    state.safeFetch.mockReset()
  })

  it('成功请求解析余额且带上鉴权头', async () => {
    state.safeFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { available_balance: 7.5, cash_balance: 5, voucher_balance: 2.5 } }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    )
    const info = await fetchProviderBalance({
      providerCode: 'moonshot',
      baseUrl: 'https://api.moonshot.cn/v1',
      apiKeyEnc: 'x',
    })
    expect(info).toMatchObject({ supported: true, ok: true, currency: 'CNY', total: 7.5 })
    const [url, init] = state.safeFetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.moonshot.cn/v1/users/me/balance')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk-unit-test-key')
  })

  it('401 转为密钥无效提示，不抛异常', async () => {
    state.safeFetch.mockResolvedValueOnce(new Response('{}', { status: 401 }))
    const info = await fetchProviderBalance({
      providerCode: 'deepseek',
      baseUrl: 'https://api.deepseek.com',
      apiKeyEnc: 'x',
    })
    expect(info.supported).toBe(true)
    expect(info.ok).toBe(false)
    expect(info.error).toContain('密钥无效')
  })

  it('网络异常收敛为可读中文错误', async () => {
    state.safeFetch.mockRejectedValueOnce(new TypeError('fetch failed'))
    const info = await fetchProviderBalance({
      providerCode: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKeyEnc: 'x',
    })
    expect(info).toMatchObject({ supported: true, ok: false, error: '网络异常，暂时无法查询余额' })
  })
})
