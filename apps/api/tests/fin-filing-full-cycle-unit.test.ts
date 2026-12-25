// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

import { AppError } from '../src/errors/AppError.js'
import type { FinTaxAutomationSummary } from '../src/services/fin-accounting/filing-automation-service.js'
import type { OfficialBatchRunResult } from '../src/services/fin-accounting/filing-official-service.js'
import type { PaymentBatchRunResult } from '../src/services/fin-accounting/filing-payment-service.js'
import type { CertificateBatchRunResult } from '../src/services/fin-accounting/filing-certificate-service.js'
import { runFinTaxFullCycle } from '../src/services/fin-accounting/filing-full-cycle-service.js'

const prepSummary = { clients: 1, tasks: 1 } as unknown as FinTaxAutomationSummary
const bookkeepingSummary = {
  accrualBackfill: { created: 1, skipped: 0 },
  postFiling: { voucherCreated: 1, certificateAttached: 1 },
} as unknown as FinTaxAutomationSummary

function officialResult(over: Partial<OfficialBatchRunResult> = {}): OfficialBatchRunResult {
  return {
    ok: true,
    total: 1,
    runnable: 1,
    attempted: 1,
    succeeded: 1,
    failed: 0,
    remaining: 0,
    results: [{ returnId: 'r1', ok: true, taskId: 't1', officialRef: 'REF-1' }],
    skipped: [],
    stoppedAt: null,
    ...over,
  }
}

function paymentResult(over: Partial<PaymentBatchRunResult> = {}): PaymentBatchRunResult {
  return {
    ok: true,
    total: 1,
    runnable: 1,
    attempted: 1,
    succeeded: 1,
    failed: 0,
    remaining: 0,
    totalAmount: '100.00',
    expectedTotalTaxAmount: '100.00',
    results: [{ taskId: 't1', ok: true, taxType: 'VAT', period: '2026-11', paidAmount: '100.00' }],
    skipped: [],
    stoppedAt: null,
    ...over,
  }
}

function certificateResult(
  over: Partial<CertificateBatchRunResult> = {},
): CertificateBatchRunResult {
  return {
    ok: true,
    total: 1,
    runnable: 1,
    attempted: 1,
    succeeded: 1,
    failed: 0,
    results: [{ taskId: 't1', ok: true, taxType: 'VAT', period: '2026-11' }],
    skipped: [],
    ...over,
  }
}

describe('财税全流程自动闭环编排', () => {
  it('缺少确认时在查库与浏览器操作前直接拒绝', async () => {
    const deps = {
      runAutomation: vi.fn(),
      runOfficialBatch: vi.fn(),
      runPaymentBatch: vi.fn(),
      runCertificateBatch: vi.fn(),
    }
    await expect(runFinTaxFullCycle({ confirm: false }, undefined, deps)).rejects.toMatchObject({
      errorCode: 'FILING_FULL_CYCLE_CONFIRM_REQUIRED',
    })
    expect(deps.runAutomation).not.toHaveBeenCalled()
    expect(deps.runOfficialBatch).not.toHaveBeenCalled()
    expect(deps.runPaymentBatch).not.toHaveBeenCalled()
    expect(deps.runCertificateBatch).not.toHaveBeenCalled()
  })

  it('确认齐全时按备表→报送→缴款→取证→申报后记账补齐顺序执行并透传范围与确认金额', async () => {
    const calls: string[] = []
    const runAutomation = vi
      .fn<() => Promise<FinTaxAutomationSummary>>()
      .mockImplementationOnce(async () => {
        calls.push('prep')
        return prepSummary
      })
      .mockImplementationOnce(async () => {
        calls.push('bookkeeping')
        return bookkeepingSummary
      })
    const runOfficialBatch = vi.fn(async () => {
      calls.push('filing')
      return officialResult()
    })
    const runPaymentBatch = vi.fn(async () => {
      calls.push('payment')
      return paymentResult()
    })
    const runCertificateBatch = vi.fn(async () => {
      calls.push('certificate')
      return certificateResult()
    })
    const result = await runFinTaxFullCycle(
      {
        clientId: 'c1',
        period: '2026-11',
        confirm: true,
        expectedTotalTaxAmount: '100.00',
        withinDays: 10,
        userId: 'u1',
        ownerUserId: 'u1',
      },
      undefined,
      { runAutomation, runOfficialBatch, runPaymentBatch, runCertificateBatch },
    )
    expect(calls).toEqual(['prep', 'filing', 'payment', 'certificate', 'bookkeeping'])
    expect(runAutomation).toHaveBeenCalledTimes(2)
    expect(runAutomation).toHaveBeenNthCalledWith(1, undefined, {
      clientId: 'c1',
      withinDays: 10,
      ownerUserId: 'u1',
    })
    expect(runAutomation).toHaveBeenNthCalledWith(2, undefined, {
      clientId: 'c1',
      withinDays: 10,
      ownerUserId: 'u1',
    })
    expect(runOfficialBatch).toHaveBeenCalledWith({
      clientId: 'c1',
      period: '2026-11',
      confirm: true,
      userId: 'u1',
      ownerUserId: 'u1',
    })
    expect(runPaymentBatch).toHaveBeenCalledWith({
      clientId: 'c1',
      period: '2026-11',
      confirm: true,
      expectedTotalTaxAmount: '100.00',
      userId: 'u1',
      ownerUserId: 'u1',
    })
    expect(runCertificateBatch).toHaveBeenCalledWith({
      clientId: 'c1',
      period: '2026-11',
      userId: 'u1',
      ownerUserId: 'u1',
    })
    expect(result.ok).toBe(true)
    expect(result.stoppedAt).toBeNull()
    expect(result.bookkeeping).toBe(bookkeepingSummary)
    expect(result.stages).toMatchObject({
      prep: { status: 'done' },
      filing: { status: 'done' },
      payment: { status: 'done' },
      certificate: { status: 'done' },
      bookkeeping: { status: 'done' },
    })
  })

  it('未传确认合计金额时跳过缴款阶段,不执行付款动作', async () => {
    const runPaymentBatch = vi.fn()
    const runCertificateBatch = vi.fn(async () => certificateResult({ runnable: 0, total: 0 }))
    const result = await runFinTaxFullCycle(
      { confirm: true },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult({ runnable: 0, total: 0 })),
        runPaymentBatch,
        runCertificateBatch,
      },
    )
    expect(runPaymentBatch).not.toHaveBeenCalled()
    expect(runCertificateBatch).toHaveBeenCalledTimes(1)
    expect(result.ok).toBe(true)
    expect(result.stages.payment).toMatchObject({
      status: 'skipped',
      code: 'FILING_PAYMENT_BATCH_AMOUNT_REQUIRED',
    })
  })

  it('报送阶段失败或进入不确定状态时立即停止,不继续缴款与取证', async () => {
    const runPaymentBatch = vi.fn()
    const runCertificateBatch = vi.fn()
    const result = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () =>
          officialResult({
            ok: false,
            stoppedAt: {
              returnId: 'r1',
              code: 'FILING_OFFICIAL_COMMITTED_UNCERTAIN',
              message: '已进入提交阶段后出错',
            },
          }),
        ),
        runPaymentBatch,
        runCertificateBatch,
      },
    )
    expect(runPaymentBatch).not.toHaveBeenCalled()
    expect(runCertificateBatch).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    expect(result.stoppedAt).toEqual({
      stage: 'filing',
      code: 'FILING_OFFICIAL_COMMITTED_UNCERTAIN',
      message: '已进入提交阶段后出错',
    })
    expect(result.stages.filing.status).toBe('stopped')
  })

  it('缴款确认金额不一致时停止并保留失败原因,不继续取证', async () => {
    const runCertificateBatch = vi.fn()
    const result = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '99.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult()),
        runPaymentBatch: vi.fn(async () => {
          throw new AppError('确认合计金额与可缴任务不一致', 409, 'FILING_PAYMENT_BATCH_AMOUNT_MISMATCH')
        }),
        runCertificateBatch,
      },
    )
    expect(runCertificateBatch).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    expect(result.stoppedAt).toMatchObject({
      stage: 'payment',
      code: 'FILING_PAYMENT_BATCH_AMOUNT_MISMATCH',
    })
  })

  it('没有可缴任务或没有可取证任务时标记跳过并继续后续阶段', async () => {
    const result = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult({ runnable: 0, total: 0 })),
        runPaymentBatch: vi.fn(async () => {
          throw new AppError('本批没有可自动缴款的任务', 409, 'FILING_PAYMENT_BATCH_NOTHING_TO_PAY')
        }),
        runCertificateBatch: vi.fn(async () => {
          throw new AppError(
            '本批没有可自动取回完税凭证的任务',
            409,
            'FILING_CERTIFICATE_BATCH_NOTHING_TO_FETCH',
          )
        }),
      },
    )
    expect(result.ok).toBe(true)
    expect(result.stages.payment.status).toBe('skipped')
    expect(result.stages.certificate.status).toBe('skipped')
    expect(result.stages.bookkeeping.status).toBe('done')
  })

  it('批次返回失败但未带停止点时也立即停住,不继续后续阶段', async () => {
    const runPaymentBatch = vi.fn()
    const runCertificateBatch = vi.fn()
    const filingFailed = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult({ ok: false, stoppedAt: null })),
        runPaymentBatch,
        runCertificateBatch,
      },
    )
    expect(filingFailed.ok).toBe(false)
    expect(filingFailed.stoppedAt).toMatchObject({ stage: 'filing' })
    expect(runPaymentBatch).not.toHaveBeenCalled()
    expect(runCertificateBatch).not.toHaveBeenCalled()

    const certRun = vi.fn()
    const paymentFailed = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult()),
        runPaymentBatch: vi.fn(async () => paymentResult({ ok: false, stoppedAt: null })),
        runCertificateBatch: certRun,
      },
    )
    expect(paymentFailed.ok).toBe(false)
    expect(paymentFailed.stoppedAt).toMatchObject({ stage: 'payment' })
    expect(certRun).not.toHaveBeenCalled()
  })

  it('完税凭证阶段有失败项时返回失败阶段并提示可单独重试', async () => {
    const result = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation: vi.fn(async () => prepSummary),
        runOfficialBatch: vi.fn(async () => officialResult()),
        runPaymentBatch: vi.fn(async () => paymentResult()),
        runCertificateBatch: vi.fn(async () =>
          certificateResult({
            ok: false,
            failed: 1,
            succeeded: 0,
            results: [
              {
                taskId: 't1',
                ok: false,
                taxType: 'VAT',
                period: '2026-11',
                code: 'FILING_CERTIFICATE_RUN_FAILED',
                message: '下载失败',
              },
            ],
          }),
        ),
      },
    )
    expect(result.ok).toBe(false)
    expect(result.stoppedAt).toMatchObject({
      stage: 'certificate',
      code: 'FILING_CERTIFICATE_BATCH_PARTIAL_FAILED',
    })
    expect(result.stages.certificate.status).toBe('stopped')
  })

  it('申报后自动记账补齐失败时单独标记记账阶段失败,不掩盖已完成申报缴款取证结果', async () => {
    const runAutomation = vi
      .fn<() => Promise<FinTaxAutomationSummary>>()
      .mockResolvedValueOnce(prepSummary)
      .mockRejectedValueOnce(new AppError('账套期间已结账', 409, 'TAX_ACCRUAL_PERIOD_CLOSED'))
    const result = await runFinTaxFullCycle(
      { confirm: true, expectedTotalTaxAmount: '100.00' },
      undefined,
      {
        runAutomation,
        runOfficialBatch: vi.fn(async () => officialResult()),
        runPaymentBatch: vi.fn(async () => paymentResult()),
        runCertificateBatch: vi.fn(async () => certificateResult()),
      },
    )
    expect(runAutomation).toHaveBeenCalledTimes(2)
    expect(result.ok).toBe(false)
    expect(result.stoppedAt).toMatchObject({
      stage: 'bookkeeping',
      code: 'TAX_ACCRUAL_PERIOD_CLOSED',
    })
    expect(result.stoppedAt?.message).toContain('申报与缴款结果不受影响')
    expect(result.stages.filing.status).toBe('done')
    expect(result.stages.payment.status).toBe('done')
    expect(result.stages.certificate.status).toBe('done')
    expect(result.stages.bookkeeping.status).toBe('stopped')
    expect(result.bookkeeping).toBeNull()
    expect(result.filing).not.toBeNull()
    expect(result.payment).not.toBeNull()
    expect(result.certificate).not.toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
