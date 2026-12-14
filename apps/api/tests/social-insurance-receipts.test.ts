// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildReceiptProgress,
  summarizeReceipts,
} from '../src/services/social-insurance-receipts.js'

describe('单位社保回执汇总', () => {
  it('按类型累计笔数和金额，并给出账期合计', () => {
    const summary = summarizeReceipts([
      { receiptType: 'declaration', amount: '12000.50' },
      { receiptType: 'payment', amount: '12000.50' },
      { receiptType: 'proof', amount: '0' },
      { receiptType: 'agreement', amount: 100 },
    ])
    expect(summary.byType.declaration).toEqual({ count: 1, amount: '12000.50' })
    expect(summary.byType.payment).toEqual({ count: 1, amount: '12000.50' })
    expect(summary.byType.proof).toEqual({ count: 1, amount: '0.00' })
    expect(summary.byType.agreement).toEqual({ count: 1, amount: '100.00' })
    expect(summary.totalAmount).toBe('24101.00')
  })

  it('空台账返回四类零值，未知类型不计入分类但计入合计', () => {
    const summary = summarizeReceipts([{ receiptType: 'unknown', amount: '8.8' }])
    expect(summary.byType.declaration.count).toBe(0)
    expect(summary.byType.payment.amount).toBe('0.00')
    expect(summary.totalAmount).toBe('8.80')
  })

  it('非法金额按 0 处理，不把 NaN 带到页面', () => {
    const summary = summarizeReceipts([{ receiptType: 'payment', amount: 'not-a-number' }])
    expect(summary.byType.payment.amount).toBe('0.00')
    expect(summary.totalAmount).toBe('0.00')
  })
})

describe('单位社保回执闭环进度', () => {
  const build = (...types: Array<'declaration' | 'payment' | 'proof' | 'agreement'>) =>
    buildReceiptProgress(
      summarizeReceipts(types.map((receiptType) => ({ receiptType, amount: '1' }))),
    )

  it('没有申报回执时停在待申报', () => {
    expect(build().stage).toBe('pending_declaration')
    expect(build('payment', 'proof').stage).toBe('pending_declaration')
  })

  it('已申报未缴费时提示待缴费', () => {
    expect(build('declaration').stage).toBe('pending_payment')
  })

  it('已缴费未开证明时提示待开证明', () => {
    expect(build('declaration', 'payment').stage).toBe('pending_proof')
  })

  it('三类回执齐全才算闭环，三方协议不参与月度闭环', () => {
    expect(build('declaration', 'payment', 'proof').stage).toBe('closed')
    expect(build('declaration', 'payment').stage).not.toBe('closed')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
