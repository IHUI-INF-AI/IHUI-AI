// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  CREDIT_BODY_RE,
  isCreditFailure,
} from '../src/services/upstream-adapters/failure-classify.js'
import { codexAdapter } from '../src/services/upstream-adapters/codex-adapter.js'
import { opencodeAdapter } from '../src/services/upstream-adapters/opencode-adapter.js'
import { classifyUpstreamFailure as classifyTraeFailure } from '../src/services/upstream-adapters/trae-adapter.js'

/**
 * 共用配额判据 + 两家补分类的适配器（2026-12-05）。
 *
 * 钉住四件事：
 * 1. 各家真实配额文案都能命中（此前 8 份私有正则口径已漂开）；
 * 2. 裸 insufficient / 裸 credit 不许误判（"Insufficient privileges"、"credit card declined"）；
 * 3. 配额判据必须先于 429 —— 上游把耗尽包成 429 时，判限流只会让耗尽号 60 秒后又被挑中；
 * 4. codex/opencode 真的挂上了 classifyUpstreamFailure（此前完全缺失）。
 */
describe('共用配额判据', () => {
  const creditBodies = [
    "You've reached your credit usage limit. Please upgrade your subscription plan",
    'usage limit reached',
    'insufficient balance',
    'insufficient credits',
    'quota exceeded',
    'out of credit',
    'payment required',
    'please upgrade your plan',
    '账户余额不足，请充值',
    '该账号已欠费',
    '积分不足',
    'arrearage',
    '当前套餐额度已用尽',
  ]

  it.each(creditBodies)('正文「%s」判为配额耗尽', (body) => {
    expect(CREDIT_BODY_RE.test(body)).toBe(true)
    expect(isCreditFailure(500, body)).toBe(true)
  })

  it('402 无论正文都算配额', () => {
    expect(isCreditFailure(402, '')).toBe(true)
  })

  it.each([
    'Insufficient privileges to access this resource',
    'credit card declined',
    'rate limit exceeded, please retry later',
    'internal server error',
  ])('正文「%s」不误判为配额', (body) => {
    expect(isCreditFailure(500, body)).toBe(false)
  })
})

describe('codex 补上的富分类', () => {
  it('429 + usage limit → credit(周窗耗尽不是抖动)', () => {
    expect(codexAdapter.classifyUpstreamFailure?.(429, "You've reached your usage limit")).toEqual({
      kind: 'credit',
    })
  })

  it('429 纯限流 → rate', () => {
    expect(codexAdapter.classifyUpstreamFailure?.(429, 'Too many requests')).toEqual({
      kind: 'rate',
    })
  })

  it('401 → auth(会话死由承载层决定是否 refresh)', () => {
    expect(codexAdapter.classifyUpstreamFailure?.(401, '')).toEqual({ kind: 'auth' })
  })

  it('普通 5xx → server', () => {
    expect(codexAdapter.classifyUpstreamFailure?.(503, 'upstream unavailable')).toEqual({
      kind: 'server',
    })
  })
})

describe('opencode 补上的富分类', () => {
  it('402 余额耗尽 → credit', () => {
    expect(opencodeAdapter.classifyUpstreamFailure?.(402, 'Insufficient balance')).toEqual({
      kind: 'credit',
    })
  })

  it('500 里包着配额话术 → credit(不能当服务端故障放过)', () => {
    expect(
      opencodeAdapter.classifyUpstreamFailure?.(500, '{"error":{"message":"quota exceeded"}}'),
    ).toEqual({ kind: 'credit' })
  })

  it('401 api_key_expired → auth', () => {
    expect(
      opencodeAdapter.classifyUpstreamFailure?.(401, '{"error":{"code":"api_key_expired"}}'),
    ).toEqual({ kind: 'auth' })
  })

  it('普通 429 → rate', () => {
    expect(opencodeAdapter.classifyUpstreamFailure?.(429, 'slow down')).toEqual({ kind: 'rate' })
  })

  it('普通 500 → server', () => {
    expect(opencodeAdapter.classifyUpstreamFailure?.(500, 'boom')).toEqual({ kind: 'server' })
  })

  it('Trae 409 operation_in_progress → rate(临时忙,不是账号失效)', () => {
    const body = JSON.stringify({
      code: 991210,
      error: { reason: 'operation_in_progress', retry_after_seconds: 1 },
      message: 'operation_in_progress',
    })
    expect(classifyTraeFailure(409, body)).toBe('rate')
    expect(classifyTraeFailure(409, '{"message":"operation_in_progress"}')).toBe('rate')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
