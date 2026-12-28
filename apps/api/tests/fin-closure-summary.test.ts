import { describe, expect, it } from 'vitest'

import { summarizeClosurePending } from '../src/services/fin-accounting/ai-closure-plan.js'

describe('缴款与完税凭证就绪汇总', () => {
  const rows = [
    {
      id: 't1',
      taxType: 'VAT',
      period: '2026-12',
      status: 'accepted',
      taxAmount: '100.00',
      paidAmount: '0.00',
    },
    {
      id: 't2',
      taxType: 'CIT',
      period: '2026-12',
      status: 'accepted',
      taxAmount: '50.00',
      paidAmount: '50.00',
    },
    {
      id: 't3',
      taxType: 'IIT',
      period: '2026-12',
      status: 'accepted',
      taxAmount: '80.00',
      paidAmount: '0.00',
    },
    {
      id: 't4',
      taxType: 'VAT',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '20.00',
      paidAmount: '20.00',
    },
    {
      id: 't5',
      taxType: 'CIT',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '30.00',
      paidAmount: '10.00',
    },
    {
      id: 't6',
      taxType: 'VAT',
      period: '2026-10',
      status: 'accepted',
      taxAmount: '0.00',
      paidAmount: '0.00',
    },
  ]

  const paymentPlan = {
    runnable: ['t1'],
    totalAmount: '100.00',
    skipped: [
      { taskId: 't2', code: 'FILING_PAYMENT_ALREADY_PAID', message: '已缴清' },
      { taskId: 't3', code: 'FILING_PAYMENT_SCRIPT_NOT_CALIBRATED', message: '缴款脚本未校准' },
      { taskId: 't4', code: 'FILING_PAYMENT_ALREADY_PAID', message: '已缴清' },
      { taskId: 't5', code: 'FILING_PAYMENT_PARTIAL_PAID', message: '已部分缴款' },
      { taskId: 't6', code: 'FILING_PAYMENT_ZERO_AMOUNT', message: '应纳税额为 0' },
    ],
  }

  const certificatePlan = {
    runnable: ['t2'],
    skipped: [
      { taskId: 't1', code: 'FILING_CERTIFICATE_NOT_PAID', message: '尚未缴款' },
      { taskId: 't3', code: 'FILING_CERTIFICATE_NOT_PAID', message: '尚未缴款' },
      { taskId: 't4', code: 'FILING_CERTIFICATE_ALREADY_ARCHIVED', message: '已归档' },
      { taskId: 't5', code: 'FILING_CERTIFICATE_PARTIAL_PAID', message: '部分缴款' },
      { taskId: 't6', code: 'FILING_CERTIFICATE_NOT_PAID', message: '应纳税额为 0' },
    ],
  }

  it('只保留待处理任务，已完成/零税额任务不重复出现', () => {
    const result = summarizeClosurePending(rows, paymentPlan, certificatePlan)
    expect(result.payment.total).toBe(3)
    expect(result.payment.readyCount).toBe(1)
    expect(result.payment.readyAmount).toBe('100.00')
    expect(result.payment.items.map((item) => [item.taskId, item.ready])).toEqual([
      ['t1', true],
      ['t3', false],
      ['t5', false],
    ])
    expect(result.payment.items.find((item) => item.taskId === 't3')?.message).toBe(
      '缴款脚本未校准',
    )
  })

  it('完税凭证区分待取回、被阻塞与已归档', () => {
    const result = summarizeClosurePending(rows, paymentPlan, certificatePlan)
    expect(result.certificate.total).toBe(2)
    expect(result.certificate.readyCount).toBe(1)
    expect(result.certificate.archivedCount).toBe(1)
    expect(result.certificate.items.map((item) => [item.taskId, item.ready])).toEqual([
      ['t2', true],
      ['t5', false],
    ])
    expect(result.certificate.items[1]?.message).toBe('部分缴款')
  })
})
