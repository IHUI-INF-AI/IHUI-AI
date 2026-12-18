// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'

import { fetchApi, resolveEnvelopeFailureStatus } from './client'
import { setTransport, type Transport } from './transport'

/**
 * 真机取证(2026-12-01,小程序游客态):所有要登录的数据页整屏「操作失败,请稍后重试」。
 *
 * 服务端对过期会话回的是 **HTTP 200 + `{code:401, message:'操作失败,请稍后重试'}`**,
 * fetchOnce 原样把 status 记成 200 ⇒ 共享层 STATUS_TO_ZH 没有 200 档 ⇒ 只能吐回服务端那句
 * 通用兜底,用户看不出"该去登录"。这组用例锁的就是"包络 code 的 HTTP 身份必须回灌"。
 */

/** 与真实后端同形:HTTP 200 + 包络 `{code, message, data}`。 */
function envelopeTransport(payload: unknown, status = 200): Transport {
  const body = JSON.stringify(payload)
  return () =>
    Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => null },
      text: () => Promise.resolve(body),
      json: () => Promise.resolve(payload),
    })
}

describe('resolveEnvelopeFailureStatus:只回灌鉴权/权限/限流三档', () => {
  it('401(会话过期,服务端那句通用兜底)⇒ 回灌 401,交给共享层映射「登录已过期」', () => {
    expect(resolveEnvelopeFailureStatus(401, undefined, '操作失败,请稍后重试')).toBe(401)
  })

  it('401 但点名验证码 ⇒ 剥掉身份(不得误导成"登录已过期")', () => {
    expect(
      resolveEnvelopeFailureStatus(401, 'SMS_CODE_INVALID', '验证码错误或已过期'),
    ).toBeUndefined()
    expect(resolveEnvelopeFailureStatus(401, undefined, '验证码错误或已过期')).toBeUndefined()
  })

  it('401 但 2FA step-up ⇒ 剥掉身份(交给 errorCode 去拉二次验证面板)', () => {
    expect(resolveEnvelopeFailureStatus(401, 'STEP_UP_REQUIRED', '需要二次验证')).toBeUndefined()
    expect(resolveEnvelopeFailureStatus(401, 'ACCOUNT_UNJUDGED', '账号状态未判定')).toBeUndefined()
  })

  it('403 / 429 各归其档', () => {
    expect(resolveEnvelopeFailureStatus(403, undefined, '无权限')).toBe(403)
    expect(resolveEnvelopeFailureStatus(429, undefined, '太频繁')).toBe(429)
  })

  it('其余业务码不当作 HTTP 语义(404 表示"没有这条记录",保留服务端原话)', () => {
    expect(resolveEnvelopeFailureStatus(404, undefined, '没有这条记录')).toBeUndefined()
    expect(resolveEnvelopeFailureStatus(500, undefined, '内部错误')).toBeUndefined()
    expect(resolveEnvelopeFailureStatus(1, undefined, '业务码')).toBeUndefined()
  })
})

describe('fetchApi 端到端:HTTP 200 + 包络 401 不再降级成通用兜底', () => {
  afterEach(() => {
    setTransport(undefined as unknown as Transport)
  })

  it('会话过期那一格:AiResult 带 status 401,error 保留服务端原话', async () => {
    setTransport(envelopeTransport({ code: 401, message: '操作失败,请稍后重试', data: null }))
    const res = await fetchApi<null>('/api/things')
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.status).toBe(401)
      expect(res.error).toBe('操作失败,请稍后重试')
    }
  })

  it('验证码那一格:status 不回灌(保持 200),服务端点名原话上屏', async () => {
    setTransport(envelopeTransport({ code: 401, message: '验证码错误或已过期', data: null }))
    const res = await fetchApi<null>('/api/auth/sms-login')
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.status).toBe(200)
      expect(res.error).toBe('验证码错误或已过期')
    }
  })

  it('403 回灌、业务码 404 不回灌', async () => {
    setTransport(envelopeTransport({ code: 403, message: '没有权限', data: null }))
    const denied = await fetchApi<null>('/api/things')
    expect(denied.success).toBe(false)
    if (!denied.success) expect(denied.status).toBe(403)

    setTransport(envelopeTransport({ code: 404, message: '没有这条记录', data: null }))
    const missing = await fetchApi<null>('/api/things')
    expect(missing.success).toBe(false)
    if (!missing.success) expect(missing.status).toBe(200)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
