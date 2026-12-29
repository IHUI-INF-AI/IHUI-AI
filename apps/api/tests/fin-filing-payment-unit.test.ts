// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildPaymentVars,
  evaluatePaymentPreflight,
  evaluatePaymentReadiness,
  hasSuccessfulPaymentRun,
  isUncertainPaymentRun,
  parseCapturedPaymentAmount,
  paymentScriptKey,
  planPaymentBatch,
  resolvePaymentReceipt,
  runFilingPaymentBatch,
  runFilingTaskPaymentOfficial,
  validatePaymentScriptSteps,
  type PaymentBatchRow,
  type PaymentBatchScript,
} from '../src/services/fin-accounting/filing-payment-service.js'
import { buildOfficialScanGuidance } from '../src/services/fin-accounting/filing-official-service.js'
import type { OfficialStep } from '../src/services/official-channel/step-runner.js'

const VALID_PAYMENT_STEPS: OfficialStep[] = [
  { type: 'clickText', text: '税费缴纳', commit: false },
  { type: 'clickText', text: '去缴款', commit: false },
  { type: 'waitForAnyText', texts: ['应补退税额'] },
  { type: 'clickText', text: '缴款', commit: true },
  {
    type: 'extract',
    name: 'officialRef',
    expression: "document.querySelector('#receipt-no')?.textContent || ''",
  },
  {
    type: 'extract',
    name: 'paidAmount',
    expression: "document.querySelector('#paid-amount')?.textContent || ''",
  },
]

const TASK = {
  id: '00000000-0000-4000-8000-000000000011',
  clientId: '00000000-0000-4000-8000-000000000012',
  taxType: 'VAT',
  period: '2026-11',
  taxAmount: '13000.00',
  paidAmount: null,
  receiptNo: 'TAX-202611-0001',
}

describe('缴款官方脚本键与变量', () => {
  it('按税种生成 pay_ 键且与申报 tx_ 键隔离、不超过 20 字符', () => {
    expect(paymentScriptKey('VAT')).toBe('pay_VAT')
    expect(paymentScriptKey('VEHICLE_VESSEL')).toBe('pay_VEHICLE_VESSEL')
    expect(paymentScriptKey('culture/fee')).toBe('pay_CULTURE_FEE')
    expect(paymentScriptKey('a-very-long-tax-type-name').length).toBeLessThanOrEqual(20)
    expect(paymentScriptKey('')).toBe('pay_OTHER')
  })

  it('把任务、所属期、应缴/已缴与申报回执号映射为脚本变量', () => {
    const vars = buildPaymentVars(TASK)
    expect(vars['taskId']).toBe(TASK.id)
    expect(vars['clientId']).toBe(TASK.clientId)
    expect(vars['taxType']).toBe('VAT')
    expect(vars['period']).toBe('2026-11')
    expect(vars['year']).toBe('2026')
    expect(vars['month']).toBe('11')
    expect(vars['taxAmount']).toBe('13000.00')
    expect(vars['paidAmount']).toBe('')
    expect(vars['receiptNo']).toBe('TAX-202611-0001')
    const paid = buildPaymentVars({ ...TASK, paidAmount: '13000.00' })
    expect(paid['paidAmount']).toBe('13000.00')
  })
})

describe('缴款脚本安全校验', () => {
  it('允许导航按钮显式 commit:false + 唯一最终缴款按钮 commit:true', () => {
    const result = validatePaymentScriptSteps(VALID_PAYMENT_STEPS)
    expect(result.ok).toBe(true)
  })

  it('允许 clickAnyText 在同一最终缴款步骤内提供候选文字', () => {
    const result = validatePaymentScriptSteps([
      { type: 'clickText', text: '去缴款', commit: false },
      { type: 'clickAnyText', texts: ['缴款', '立即缴款'], commit: true },
    ])
    expect(result.ok).toBe(true)
  })

  it('非最终缴款按钮未写 commit:false 会被拒绝，避免预检提前停住', () => {
    const result = validatePaymentScriptSteps([
      { type: 'clickText', text: '去缴款' },
      { type: 'clickText', text: '缴款', commit: true },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.code).toBe('FILING_PAYMENT_SCRIPT_INVALID')
      expect(result.reason).toContain('commit:false')
    }
  })

  it('没有最终 commit:true 的缴款按钮时拒绝保存', () => {
    const missing = validatePaymentScriptSteps([
      { type: 'clickText', text: '去缴款', commit: false },
      { type: 'clickText', text: '缴款' },
    ])
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.code).toBe('FILING_PAYMENT_COMMIT_STEP_MISSING')

    const multiple = validatePaymentScriptSteps([
      { type: 'clickText', text: '缴款', commit: true },
      { type: 'clickText', text: '清缴', commit: true },
    ])
    expect(multiple.ok).toBe(false)
    if (!multiple.ok) expect(multiple.code).toBe('FILING_PAYMENT_COMMIT_STEP_MISSING')
  })

  it('禁止作废申报/提交申报按钮与额外提交动作', () => {
    const voidStep = validatePaymentScriptSteps([
      { type: 'clickText', text: '作废申报', commit: false },
      { type: 'clickText', text: '缴款', commit: true },
    ])
    expect(voidStep.ok).toBe(false)
    if (!voidStep.ok) expect(voidStep.reason).toContain('作废申报')

    const submitStep = validatePaymentScriptSteps([
      { type: 'clickText', text: '提交申报', commit: false },
      { type: 'clickText', text: '缴款', commit: true },
    ])
    expect(submitStep.ok).toBe(false)
    if (!submitStep.ok) expect(submitStep.reason).toContain('提交申报')

    const extraCommit = validatePaymentScriptSteps([
      { type: 'clickText', text: '保存' },
      { type: 'clickText', text: '缴款', commit: true },
    ])
    expect(extraCommit.ok).toBe(false)
    if (!extraCommit.ok) expect(extraCommit.reason).toContain('只允许最终缴款按钮一个提交动作')

    const empty = validatePaymentScriptSteps([])
    expect(empty.ok).toBe(false)
  })
})

describe('缴款正式执行硬闸门', () => {
  const ready = {
    status: 'accepted',
    calibrated: true,
    steps: VALID_PAYMENT_STEPS,
    taxAmountCents: 1_300_000,
    paidAmountCents: 0,
    expectedAmountCents: 1_300_000,
  }

  it('已受理、未缴、金额一致、脚本合法且已校准时放行', () => {
    expect(evaluatePaymentReadiness(ready)).toEqual({ ok: true })
  })

  it('确认金额与应纳税额不一致时拒绝', () => {
    const result = evaluatePaymentReadiness({ ...ready, expectedAmountCents: 1_200_000 })
    expect(result).toEqual(
      expect.objectContaining({ ok: false, code: 'FILING_PAYMENT_AMOUNT_MISMATCH' }),
    )
  })

  it('未受理、已缴、部分缴款、零税额、上次不确定、未校准、脚本不合法均阻断', () => {
    const cases: Array<[Parameters<typeof evaluatePaymentReadiness>[0], string]> = [
      [{ ...ready, status: 'submitted' }, 'FILING_PAYMENT_TASK_NOT_READY'],
      [{ ...ready, paidAmountCents: 1_300_000 }, 'FILING_PAYMENT_ALREADY_PAID'],
      [{ ...ready, paidAmountCents: 500_000 }, 'FILING_PAYMENT_PARTIAL_PAID'],
      [{ ...ready, taxAmountCents: 0, expectedAmountCents: 0 }, 'FILING_PAYMENT_ZERO_AMOUNT'],
      [{ ...ready, uncertainPriorRun: true }, 'FILING_PAYMENT_PRIOR_RUN_UNCERTAIN'],
      [{ ...ready, priorSuccessfulRun: true }, 'FILING_PAYMENT_ALREADY_PAID_OFFICIAL'],
      [{ ...ready, calibrated: false }, 'FILING_PAYMENT_SCRIPT_NOT_CALIBRATED'],
      [
        { ...ready, steps: [{ type: 'clickText', text: '缴款' }] },
        'FILING_PAYMENT_COMMIT_STEP_MISSING',
      ],
    ]
    for (const [input, code] of cases) {
      expect(evaluatePaymentReadiness(input)).toEqual(expect.objectContaining({ ok: false, code }))
    }
  })

  it('不确定状态优先于其他条件，即使任务状态异常也先阻断重试', () => {
    const result = evaluatePaymentReadiness({ ...ready, status: 'failed', uncertainPriorRun: true })
    expect(result).toEqual(
      expect.objectContaining({ ok: false, code: 'FILING_PAYMENT_PRIOR_RUN_UNCERTAIN' }),
    )
  })
})

describe('缴款预检与不确定状态判定', () => {
  it('预检要求任务已受理且脚本含唯一缴款提交动作', () => {
    expect(evaluatePaymentPreflight({ status: 'accepted', steps: VALID_PAYMENT_STEPS })).toEqual({
      ok: true,
    })
    expect(evaluatePaymentPreflight({ status: 'submitted', steps: VALID_PAYMENT_STEPS })).toEqual(
      expect.objectContaining({ ok: false, code: 'FILING_PAYMENT_TASK_NOT_READY' }),
    )
    expect(evaluatePaymentPreflight({ status: 'accepted', steps: [] })).toEqual(
      expect.objectContaining({ ok: false, code: 'FILING_PAYMENT_SCRIPT_INVALID' }),
    )
  })

  it('只有 ok:false 且 committed:true 才算不确定状态', () => {
    expect(isUncertainPaymentRun({ officialPayment: { ok: false, committed: true } })).toBe(true)
    expect(isUncertainPaymentRun({ officialPayment: { ok: false, committed: false } })).toBe(false)
    expect(isUncertainPaymentRun({ officialPayment: { ok: true, committed: true } })).toBe(false)
    expect(isUncertainPaymentRun({ officialPayment: { ok: false } })).toBe(false)
    expect(isUncertainPaymentRun(null)).toBe(false)
  })
})

describe('缴款回执与金额判定', () => {
  it('宽容解析千分位、人民币符号与空格金额', () => {
    expect(parseCapturedPaymentAmount({ paidAmount: '¥13,000.00' })).toBe(1_300_000)
    expect(parseCapturedPaymentAmount({ amount: ' 13000 ' })).toBe(1_300_000)
    expect(parseCapturedPaymentAmount({ taxAmount: '0.00' })).toBe(0)
    expect(parseCapturedPaymentAmount({ paidAmount: 'abc' })).toBeNull()
    expect(parseCapturedPaymentAmount({})).toBeNull()
  })

  it('回执号+金额一致才通过；金额缺失或不一致按不确定处理', () => {
    const ok = resolvePaymentReceipt(
      { officialRef: 'PAY-20261224-001', paidAmount: '13,000.00' },
      1_300_000,
    )
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.receipt.officialRef).toBe('PAY-20261224-001')

    const bySummary = resolvePaymentReceipt(
      { summary: '缴款成功，税票号见回执', paidAmount: '13000.00' },
      1_300_000,
    )
    expect(bySummary.ok).toBe(true)

    const byReceiptNo = resolvePaymentReceipt(
      { receiptNo: 'TAX-PAY-0002', amount: '13000.00' },
      1_300_000,
    )
    expect(byReceiptNo.ok).toBe(true)

    const missingAmount = resolvePaymentReceipt({ officialRef: 'PAY-001' }, 1_300_000)
    expect(missingAmount.ok).toBe(false)
    if (!missingAmount.ok) expect(missingAmount.reason).toContain('实际缴款金额')

    const mismatch = resolvePaymentReceipt(
      { officialRef: 'PAY-001', paidAmount: '12999.99' },
      1_300_000,
    )
    expect(mismatch.ok).toBe(false)
    if (!mismatch.ok) expect(mismatch.reason).toContain('不一致')

    const wrongSuccess = resolvePaymentReceipt(
      { summary: '申报成功', paidAmount: '13000.00' },
      1_300_000,
    )
    expect(wrongSuccess.ok).toBe(false)

    const noReceipt = resolvePaymentReceipt({ paidAmount: '13000.00' }, 1_300_000)
    expect(noReceipt.ok).toBe(false)
  })

  it('正式缴款未明确确认或未给确认金额时，不动浏览器与数据库直接拒绝', async () => {
    await expect(
      runFilingTaskPaymentOfficial(TASK.id, { confirm: false, expectedTaxAmount: '13000.00' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_CONFIRM_REQUIRED' })
    await expect(
      runFilingTaskPaymentOfficial(TASK.id, { confirm: true, expectedTaxAmount: '' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_EXPECTED_AMOUNT_REQUIRED' })
    await expect(
      runFilingTaskPaymentOfficial(TASK.id, { confirm: true, expectedTaxAmount: '1.999' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_AMOUNT_INVALID' })
  })
})

describe('批量缴款选单与确认', () => {
  const validScript: PaymentBatchScript = { calibrated: true, steps: VALID_PAYMENT_STEPS }
  const scripts: Record<string, PaymentBatchScript> = {
    VAT: validScript,
    CIT: validScript,
    CULTURE_FEE: validScript,
    IIT: validScript,
    VEHICLE_VESSEL: validScript,
    SURTAX: { calibrated: true, steps: [{ type: 'clickText', text: '缴款' }] },
  }
  const scriptOf = (taxType: string): PaymentBatchScript =>
    scripts[taxType] ?? { calibrated: false, steps: [] }
  const rows: PaymentBatchRow[] = [
    {
      id: 'vat-ready',
      taxType: 'VAT',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '13000.00',
      paidAmount: null,
      receiptPayload: {},
    },
    {
      id: 'cit-ready',
      taxType: 'CIT',
      period: '2026-Q3',
      status: 'accepted',
      taxAmount: '2000.00',
      paidAmount: null,
      receiptPayload: {},
    },
    {
      id: 'stamp-uncalibrated',
      taxType: 'STAMP',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '10.00',
      paidAmount: null,
      receiptPayload: null,
    },
    {
      id: 'surtax-bad-script',
      taxType: 'SURTAX',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '10.00',
      paidAmount: null,
      receiptPayload: null,
    },
    {
      id: 'iit-zero',
      taxType: 'IIT',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '0.00',
      paidAmount: null,
      receiptPayload: null,
    },
    {
      id: 'vehicle-submitted',
      taxType: 'VEHICLE_VESSEL',
      period: '2026-11',
      status: 'submitted',
      taxAmount: '100.00',
      paidAmount: null,
      receiptPayload: null,
    },
    {
      id: 'culture-paid',
      taxType: 'CULTURE_FEE',
      period: '2026-11',
      status: 'accepted',
      taxAmount: '100.00',
      paidAmount: '100.00',
      receiptPayload: null,
    },
    {
      id: 'culture-partial',
      taxType: 'CULTURE_FEE',
      period: '2026-10',
      status: 'accepted',
      taxAmount: '100.00',
      paidAmount: '50.00',
      receiptPayload: null,
    },
    {
      id: 'culture-uncertain',
      taxType: 'CULTURE_FEE',
      period: '2026-09',
      status: 'accepted',
      taxAmount: '100.00',
      paidAmount: null,
      receiptPayload: { officialPayment: { ok: false, committed: true } },
    },
    {
      id: 'vat-bad-amount',
      taxType: 'VAT',
      period: '2026-10',
      status: 'accepted',
      taxAmount: 'abc',
      paidAmount: null,
      receiptPayload: null,
    },
  ]

  it('只挑出可缴任务并汇总合计金额，其余逐条带原因跳过', () => {
    const plan = planPaymentBatch(rows, scriptOf)
    expect(plan.runnable).toEqual(['vat-ready', 'cit-ready'])
    expect(plan.totalAmountCents).toBe(1_500_000)
    expect(plan.totalAmount).toBe('15000.00')
    const codes = Object.fromEntries(plan.skipped.map((item) => [item.taskId, item.code]))
    expect(codes).toEqual({
      'stamp-uncalibrated': 'FILING_PAYMENT_SCRIPT_NOT_CALIBRATED',
      'surtax-bad-script': 'FILING_PAYMENT_COMMIT_STEP_MISSING',
      'iit-zero': 'FILING_PAYMENT_ZERO_AMOUNT',
      'vehicle-submitted': 'FILING_PAYMENT_TASK_NOT_READY',
      'culture-paid': 'FILING_PAYMENT_ALREADY_PAID',
      'culture-partial': 'FILING_PAYMENT_PARTIAL_PAID',
      'culture-uncertain': 'FILING_PAYMENT_PRIOR_RUN_UNCERTAIN',
      'vat-bad-amount': 'FILING_PAYMENT_AMOUNT_INVALID',
    })
  })

  it('已有成功自动缴款记录时,即使已缴金额被改回 0 也禁止再次扣款', () => {
    const paidPayload = { officialPayment: { ok: true, committed: true } }
    expect(hasSuccessfulPaymentRun(paidPayload)).toBe(true)
    expect(hasSuccessfulPaymentRun({ officialPayment: { ok: false, committed: true } })).toBe(false)
    const plan = planPaymentBatch(
      [
        {
          ...rows[0]!,
          id: 'vat-success-record',
          paidAmount: '0.00',
          receiptPayload: paidPayload,
        },
      ],
      scriptOf,
    )
    expect(plan.runnable).toEqual([])
    expect(plan.skipped).toEqual([
      expect.objectContaining({
        taskId: 'vat-success-record',
        code: 'FILING_PAYMENT_ALREADY_PAID_OFFICIAL',
      }),
    ])
  })

  it('没有可缴任务时汇总为 0 且全部列入跳过原因', () => {
    const plan = planPaymentBatch(rows.slice(2), scriptOf)
    expect(plan.runnable).toEqual([])
    expect(plan.totalAmountCents).toBe(0)
    expect(plan.skipped).toHaveLength(rows.length - 2)
  })

  it('批量缴款未确认或未给、给错合计金额时，不动浏览器与数据库直接拒绝', async () => {
    await expect(
      runFilingPaymentBatch({ confirm: false, expectedTotalTaxAmount: '15000.00' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_BATCH_CONFIRM_REQUIRED' })
    await expect(runFilingPaymentBatch({ confirm: true, expectedTotalTaxAmount: null })).rejects.toMatchObject({
      errorCode: 'FILING_PAYMENT_BATCH_AMOUNT_REQUIRED',
    })
    await expect(
      runFilingPaymentBatch({ confirm: true, expectedTotalTaxAmount: 'abc' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_BATCH_AMOUNT_INVALID' })
  })
})

describe('缴款页面扫描指导', () => {
  const scan = {
    url: 'https://etax.example/pay',
    title: '税费缴纳',
    text: '应补退税额 13000.00',
    buttons: [
      { text: '去缴款', tag: 'button', disabled: false },
      { text: '缴款', tag: 'button', disabled: false },
      { text: '作废申报', tag: 'button', disabled: false },
    ],
    inputs: [],
    selects: [],
    frames: [],
  }

  it('缴款模式提示 commit:false / commit:true 规则与回执变量，仅警示作废类按钮', () => {
    const guidance = buildOfficialScanGuidance(scan, { mode: 'payment' })
    const hints = guidance.stepHints.join('\n')
    expect(hints).toContain('commit:false')
    expect(hints).toContain('commit:true')
    expect(hints).toContain('officialRef')
    expect(hints).toContain('paidAmount')
    const warnings = guidance.warnings.join('\n')
    expect(warnings).toContain('作废申报')
    expect(warnings).not.toContain('缴款/扣款/作废类按钮')
    expect(guidance.summary).toContain('缴款页面')
  })

  it('默认申报模式保持原安全提醒：缴款/扣款/作废类按钮一律禁止点击', () => {
    const guidance = buildOfficialScanGuidance(scan)
    const warnings = guidance.warnings.join('\n')
    expect(warnings).toContain('缴款/扣款/作废类按钮')
    expect(warnings).toContain('只允许填报并提交申报')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
