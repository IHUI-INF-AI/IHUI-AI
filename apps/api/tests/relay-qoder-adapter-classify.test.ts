// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * qoder 适配器失败分类:配额面必须落到 credit
 *
 * 背景(2026-12-05 线上取证):桥把 SDK 的「配额用尽」包成 HTTP 502 吐回来,
 * 正文是 `You've reached your credit usage limit. Please upgrade your subscription plan`。
 * 分类器此前只看状态码 ⇒ 502 → server ⇒ 不触发 12h 冷却、选号照旧挑中耗尽账号,
 * 每个打到这些账号的请求都白跑一次再回落。本档钉住:正文命中配额话术即 credit,
 * 同时不许把普通 5xx 误伤成 credit(那会让健康账号被冤枉罚 12h)。
 */
import { describe, it, expect } from 'vitest'
import { qoderAdapter } from '../src/services/upstream-adapters/qoder-adapter.js'

const classify = qoderAdapter.classifyUpstreamFailure!

/** 线上真实报文(桥原样透传的 SDK 错误体) */
const REAL_QUOTA_BODY =
  'Qoder 桥 HTTP 502: {"error":{"message":"You\'ve reached your credit usage limit. Please upgrade your subscription plan to continue."}}'

describe('qoder classifyUpstreamFailure:配额面', () => {
  it('真实配额报文(502 + credit usage limit)→ credit', () => {
    expect(classify(502, REAL_QUOTA_BODY).kind).toBe('credit')
  })

  it('常见中英文配额话术都归 credit', () => {
    expect(classify(500, 'insufficient credit').kind).toBe('credit')
    expect(classify(500, 'quota exceeded').kind).toBe('credit')
    expect(classify(500, 'out of credit').kind).toBe('credit')
    expect(classify(403, 'payment required').kind).toBe('credit')
    expect(classify(400, '{"message":"额度不足"}').kind).toBe('credit')
    expect(classify(400, '余额不足,请充值').kind).toBe('credit')
    expect(classify(402, '').kind).toBe('credit')
  })

  it('普通 5xx 不被误伤(否则健康账号会被冤枉罚 12h)', () => {
    expect(classify(502, 'bad gateway').kind).toBe('server')
    expect(classify(500, 'internal error').kind).toBe('server')
    expect(classify(503, 'service unavailable').kind).toBe('server')
  })
})

describe('qoder classifyUpstreamFailure:原有状态码面不回退', () => {
  it('401 → session_dead(走自愈换 token)', () => {
    expect(classify(401, 'unauthorized').kind).toBe('session_dead')
  })

  it('429 → rate(短退避,不罚号)', () => {
    expect(classify(429, 'too many requests').kind).toBe('rate')
  })

  it('404 / 400 / 其他 → not_found / request / client', () => {
    expect(classify(404, 'no such thing').kind).toBe('not_found')
    expect(classify(400, 'bad request').kind).toBe('request')
    expect(classify(422, 'unprocessable').kind).toBe('request')
    expect(classify(403, 'forbidden').kind).toBe('client')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
