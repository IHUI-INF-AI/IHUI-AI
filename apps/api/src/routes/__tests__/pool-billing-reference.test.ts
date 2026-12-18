// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池积分引用键的幂等/分段契约。
 *
 * 防回归点:首轮、续接、续答共用同一 messageId 时,三者的 referenceId 必须落在
 * 不同命名空间;同一续接前缀重试必须得到同一个键,否则重试会重复扣费。
 */

import { describe, expect, it } from 'vitest'
import {
  poolAnswerBillingReference,
  poolChatBillingReference,
  poolResumeBillingReference,
} from '../pool-billing-reference.js'

const CONV = 'conv-1'
const MSG = 'msg-1'

describe('pool billing reference', () => {
  it('首轮 stream 与会话坐标稳定绑定', () => {
    expect(poolChatBillingReference(CONV, MSG)).toBe(`${CONV}:${MSG}`)
    expect(poolChatBillingReference(undefined, MSG)).toBeNull()
    expect(poolChatBillingReference(CONV, undefined)).toBeNull()
  })

  it('续接按已生成前缀分段:同前缀幂等,新前缀换键', () => {
    const first = poolResumeBillingReference({
      conversationId: CONV,
      messageId: MSG,
      prefixContent: '已经生成的前半段',
    })
    const retry = poolResumeBillingReference({
      conversationId: CONV,
      messageId: MSG,
      prefixContent: '已经生成的前半段',
    })
    const continued = poolResumeBillingReference({
      conversationId: CONV,
      messageId: MSG,
      prefixContent: '已经生成的前半段,又续写了一段',
    })

    expect(first).toBe(retry)
    expect(first).not.toBe(continued)
    expect(first).not.toBe(poolChatBillingReference(CONV, MSG))
    expect(first).toContain(`${CONV}:${MSG}:resume:`)
  })

  it('续答按 questionId 分段,不与首轮/续接复用', () => {
    const q1 = poolAnswerBillingReference({
      conversationId: CONV,
      messageId: MSG,
      questionId: 'q-1',
    })
    const q1Retry = poolAnswerBillingReference({
      conversationId: CONV,
      messageId: MSG,
      questionId: 'q-1',
    })
    const q2 = poolAnswerBillingReference({
      conversationId: CONV,
      messageId: MSG,
      questionId: 'q-2',
    })

    expect(q1).toBe(q1Retry)
    expect(q1).not.toBe(q2)
    expect(q1).not.toBe(poolChatBillingReference(CONV, MSG))
    expect(q1).not.toBe(
      poolResumeBillingReference({
        conversationId: CONV,
        messageId: MSG,
        prefixContent: 'prefix',
      }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
