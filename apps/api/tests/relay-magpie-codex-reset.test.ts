// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  MagpieCodexResetError,
  __test__,
  resetCodexAccountViaVendor,
} from '../src/services/relay-magpie-codex-reset.js'

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('relay-magpie-codex-reset 纯解析', () => {
  it('容错读取 credit 列表、状态、秒/毫秒/ISO 到期时间与可用数量', () => {
    const top = __test__.extractCodexCredits({
      credits: [
        { id: 'c1', status: 'available', expires_at: 1_800_000_000 },
        { credit_id: 'c2', state: 'used', expiresAt: '2027-01-02T03:04:05Z' },
        { creditId: 'c3' },
        { id: '' },
      ],
    })
    expect(top.credits).toHaveLength(3)
    expect(top.credits[0]).toMatchObject({
      id: 'c1',
      status: 'available',
      expiresAt: 1_800_000_000_000,
    })
    expect(top.credits[1]).toMatchObject({ id: 'c2', status: 'used' })
    expect(top.credits[1]!.expiresAt).toBe(Date.parse('2027-01-02T03:04:05Z'))
    expect(top.credits[2]).toMatchObject({ id: 'c3', status: 'available' })
    expect(top.availableCount).toBe(2)

    const wrapped = __test__.extractCodexCredits({
      data: { credits: [], available_count: 3 },
    })
    expect(wrapped.credits).toEqual([])
    expect(wrapped.availableCount).toBe(3)
    expect(__test__.extractCodexCredits(null)).toEqual({ credits: [], availableCount: 0 })
  })

  it('选择 credit：指定必须精确可用、未指定按最早到期优先、空列表有额度允许不带 id', () => {
    const now = Date.parse('2026-12-22T00:00:00Z')
    const list = __test__.extractCodexCredits({
      credits: [
        { id: 'late', status: 'available', expires_at: '2027-02-01T00:00:00Z' },
        { id: 'early', status: 'available', expires_at: '2027-01-01T00:00:00Z' },
        { id: 'used', status: 'used', expires_at: '2026-12-23T00:00:00Z' },
        { id: 'expired', status: 'available', expires_at: '2026-12-01T00:00:00Z' },
      ],
    })
    expect(__test__.pickCodexResetCredit(list, undefined, now)).toEqual({
      selected: true,
      creditId: 'early',
    })
    expect(__test__.pickCodexResetCredit(list, 'late', now)).toEqual({
      selected: true,
      creditId: 'late',
    })
    expect(__test__.pickCodexResetCredit(list, 'used', now)).toEqual({ selected: false })
    expect(__test__.pickCodexResetCredit(list, 'expired', now)).toEqual({ selected: false })
    expect(__test__.pickCodexResetCredit(list, 'missing', now)).toEqual({ selected: false })
    const countOnly = { credits: [], availableCount: 2 }
    expect(__test__.pickCodexResetCredit(countOnly, undefined, now)).toEqual({ selected: true })
    expect(__test__.pickCodexResetCredit(countOnly, 'c1', now)).toEqual({ selected: false })
    expect(
      __test__.pickCodexResetCredit({ credits: [], availableCount: 0 }, undefined, now),
    ).toEqual({
      selected: false,
    })
  })

  it('解析 consume 结果与 usage 窗口数量', () => {
    expect(__test__.extractCodexConsumeOutcome({ code: 'reset', windows_reset: 2 })).toEqual({
      code: 'reset',
      windows: 2,
    })
    expect(
      __test__.extractCodexConsumeOutcome({ data: { result: 'ok', windows: ['w1', 'w2', 'w3'] } }),
    ).toEqual({
      code: 'reset',
      windows: 3,
    })
    expect(__test__.extractCodexConsumeOutcome({ code: 'no_credit' })).toEqual({
      code: 'no_credit',
    })
    expect(__test__.extractCodexConsumeOutcome({ result: 'already_redeemed' })).toEqual({
      code: 'nothing_to_reset',
    })
    expect(__test__.extractCodexConsumeOutcome({ result: 'weird' })).toEqual({ code: 'unknown' })
    expect(
      __test__.countCodexUsageWindows({
        rate_limit: {
          primary_window: { used_percent: 100 },
          secondary_window: null,
        },
      }),
    ).toBe(1)
    expect(
      __test__.countCodexUsageWindows({
        data: { rate_limit: { windows: [{ id: 'a' }, { id: 'b' }, null] } },
      }),
    ).toBe(2)
    expect(__test__.countCodexUsageWindows({})).toBe(0)
  })
})

describe('relay-magpie-codex-reset 厂商调用', () => {
  it('按最早到期选 credit、带幂等 UUID 与账号头消费并返回窗口数', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init })
      if (String(url).endsWith('/wham/rate-limit-reset-credits')) {
        return jsonResponse({
          credits: [
            { id: 'late', status: 'available', expires_at: 1_900_000_000 },
            { id: 'early', status: 'available', expires_at: 1_800_000_000 },
          ],
        })
      }
      return jsonResponse({ code: 'reset', windows_reset: 2 })
    })
    const result = await resetCodexAccountViaVendor(
      { label: 'a@example.com', accessToken: 'tok', accountId: 'acct-1' },
      undefined,
      {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        backendBase: 'https://codex.test/backend-api/',
        uuid: () => 'uuid-fixed',
        now: Date.parse('2026-12-22T00:00:00Z'),
      },
    )
    expect(result).toEqual({ code: 'reset', windows: 2 })
    expect(calls).toHaveLength(2)
    expect(calls[0]!.url).toBe('https://codex.test/backend-api/wham/rate-limit-reset-credits')
    expect(calls[0]!.init?.headers).toMatchObject({
      authorization: 'Bearer tok',
      'chatgpt-account-id': 'acct-1',
      originator: 'codex_cli_rs',
    })
    expect(JSON.parse(String(calls[1]!.init?.body))).toEqual({
      redeem_request_id: 'uuid-fixed',
      credit_id: 'early',
    })
  })

  it('无可用 credit 不发起 consume；无窗口数时读 usage 统计', async () => {
    const postCalls: string[] = []
    const noCreditFetch = vi.fn(async (url: string | URL | Request) => {
      if (String(url).endsWith('/consume')) postCalls.push(String(url))
      return jsonResponse({ credits: [{ id: 'used', status: 'used' }], available_count: 0 })
    })
    expect(
      await resetCodexAccountViaVendor({ label: 'a', accessToken: 'tok' }, undefined, {
        fetchImpl: noCreditFetch as unknown as typeof fetch,
      }),
    ).toEqual({ code: 'no_credit' })
    expect(postCalls).toEqual([])

    const usageFetch = vi.fn(async (url: string | URL | Request) => {
      if (String(url).endsWith('/consume')) return jsonResponse({ code: 'reset' })
      if (String(url).endsWith('/wham/usage')) {
        return jsonResponse({ rate_limit: { primary_window: { used_percent: 0 } } })
      }
      return jsonResponse({ credits: [{ id: 'c1', status: 'available' }] })
    })
    expect(
      await resetCodexAccountViaVendor({ label: 'a', accessToken: 'tok' }, 'c1', {
        fetchImpl: usageFetch as unknown as typeof fetch,
        backendBase: 'https://x.test',
      }),
    ).toEqual({ code: 'reset', windows: 1 })
  })

  it('未知消费结果与 401 显式报错，不虚报成功', async () => {
    const unknownFetch = vi.fn(async (url: string | URL | Request) =>
      String(url).endsWith('/consume')
        ? jsonResponse({ result: 'mystery' })
        : jsonResponse({ credits: [{ id: 'c1', status: 'available' }] }),
    )
    await expect(
      resetCodexAccountViaVendor({ label: 'a', accessToken: 'tok' }, 'c1', {
        fetchImpl: unknownFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'codex_reset_unconfirmed', statusCode: 502 })

    const unauthorizedFetch = vi.fn(async () => jsonResponse({ error: 'nope' }, 401))
    await expect(
      resetCodexAccountViaVendor({ label: 'a', accessToken: 'bad' }, undefined, {
        fetchImpl: unauthorizedFetch as unknown as typeof fetch,
      }),
    ).rejects.toBeInstanceOf(MagpieCodexResetError)
    await expect(
      resetCodexAccountViaVendor({ label: 'a', accessToken: 'bad' }, undefined, {
        fetchImpl: unauthorizedFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'codex_reset_upstream_unauthorized' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
