// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 财税全流程自动闭环编排:一次确认后按「备表 → 自动报送 → 自动缴款 → 自动取回完税凭证」
 * 顺序复用既有单环节能力,任一正式环节失败立即停住,不重试、不绕过金额确认与脚本校准闸门。
 * 所有真实操作仍由各环节自己的硬闸门判定,这里只负责串流程与汇总阶段结果。
 */
import { AppError } from '../../errors/AppError.js'
import {
  runFinTaxAutomationOnce,
  type FinTaxAutomationLog,
  type FinTaxAutomationOptions,
  type FinTaxAutomationSummary,
} from './filing-automation-service.js'
import {
  runFilingOfficialBatch,
  type OfficialBatchRunResult,
} from './filing-official-service.js'
import {
  runFilingPaymentBatch,
  type PaymentBatchRunResult,
} from './filing-payment-service.js'
import {
  runFilingCertificateBatch,
  type CertificateBatchRunResult,
} from './filing-certificate-service.js'

export type FinTaxCycleStageName = 'prep' | 'filing' | 'payment' | 'certificate'

export type FinTaxCycleStageStatus = 'done' | 'skipped' | 'stopped'

export interface FinTaxCycleStageState {
  status: FinTaxCycleStageStatus
  code?: string
  message?: string
}

export interface FinTaxCycleStoppedAt {
  stage: FinTaxCycleStageName
  code: string
  message: string
}

export interface FinTaxFullCycleInput {
  clientId?: string | undefined
  period?: string | undefined
  confirm: boolean
  expectedTotalTaxAmount?: string | number | null | undefined
  withinDays?: number | undefined
  userId?: string | undefined
  ownerUserId?: string | null | undefined
}

export interface FinTaxFullCycleDeps {
  runAutomation: (
    log: FinTaxAutomationLog | undefined,
    options: FinTaxAutomationOptions,
  ) => Promise<FinTaxAutomationSummary>
  runOfficialBatch: typeof runFilingOfficialBatch
  runPaymentBatch: typeof runFilingPaymentBatch
  runCertificateBatch: typeof runFilingCertificateBatch
}

export interface FinTaxFullCycleResult {
  ok: boolean
  stoppedAt: FinTaxCycleStoppedAt | null
  stages: Record<FinTaxCycleStageName, FinTaxCycleStageState>
  prep: FinTaxAutomationSummary
  filing: OfficialBatchRunResult | null
  payment: PaymentBatchRunResult | null
  certificate: CertificateBatchRunResult | null
}

function hasExpectedAmount(value: string | number | null | undefined): boolean {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

function stoppedState(code: string, message: string): FinTaxCycleStageState {
  return { status: 'stopped', code, message }
}

/**
 * 执行一轮全流程自动闭环。
 * - confirm 必须为 true,否则在查库/浏览器操作前直接拒绝;
 * - 未传 expectedTotalTaxAmount 时只跳过自动缴款阶段,不执行任何付款动作;
 * - 任一正式环节失败或进入不确定状态立即停住,返回失败阶段与业务中文原因。
 */
export async function runFinTaxFullCycle(
  input: FinTaxFullCycleInput,
  log?: FinTaxAutomationLog,
  deps: Partial<FinTaxFullCycleDeps> = {},
): Promise<FinTaxFullCycleResult> {
  if (!input.confirm) {
    throw new AppError(
      '全流程自动办税前必须先向用户复述本批申报表、缴款任务与合计金额并取得明确确认(confirm=true)',
      400,
      'FILING_FULL_CYCLE_CONFIRM_REQUIRED',
    )
  }
  const runAutomation = deps.runAutomation ?? runFinTaxAutomationOnce
  const runOfficialBatch = deps.runOfficialBatch ?? runFilingOfficialBatch
  const runPaymentBatch = deps.runPaymentBatch ?? runFilingPaymentBatch
  const runCertificateBatch = deps.runCertificateBatch ?? runFilingCertificateBatch

  const stages: Record<FinTaxCycleStageName, FinTaxCycleStageState> = {
    prep: { status: 'skipped' },
    filing: { status: 'skipped' },
    payment: { status: 'skipped' },
    certificate: { status: 'skipped' },
  }

  const prep = await runAutomation(log, {
    clientId: input.clientId,
    withinDays: input.withinDays,
    ownerUserId: input.ownerUserId,
  })
  stages.prep = { status: 'done' }

  const reviewBatch = (result: {
    runnable: number
    ok: boolean
    skipped: Array<{ code: string }>
  }): FinTaxCycleStageState => {
    if (!result.ok) {
      return stoppedState(
        'FILING_FULL_CYCLE_STAGE_FAILED',
        '本阶段存在失败项，后续阶段已停止',
      )
    }
    if (result.runnable === 0) {
      return { status: 'skipped', message: '本阶段没有可自动执行的任务' }
    }
    return { status: 'done' }
  }

  let filing: OfficialBatchRunResult | null = null
  try {
    filing = await runOfficialBatch({
      clientId: input.clientId,
      period: input.period,
      confirm: true,
      userId: input.userId,
      ownerUserId: input.ownerUserId,
    })
  } catch (err) {
    if (err instanceof AppError) {
      stages.filing = stoppedState(err.errorCode, err.message)
    } else {
      stages.filing = stoppedState(
        'FILING_FULL_CYCLE_FILING_FAILED',
        err instanceof Error ? err.message : '自动报送阶段失败',
      )
    }
    return {
      ok: false,
      stoppedAt: {
        stage: 'filing',
        code: stages.filing.code ?? 'FILING_FULL_CYCLE_FILING_FAILED',
        message: stages.filing.message ?? '自动报送阶段失败',
      },
      stages,
      prep,
      filing,
      payment: null,
      certificate: null,
    }
  }
  if (filing.stoppedAt) {
    stages.filing = stoppedState(filing.stoppedAt.code, filing.stoppedAt.message)
    return {
      ok: false,
      stoppedAt: {
        stage: 'filing',
        code: filing.stoppedAt.code,
        message: filing.stoppedAt.message,
      },
      stages,
      prep,
      filing,
      payment: null,
      certificate: null,
    }
  }
  stages.filing = reviewBatch(filing)

  let payment: PaymentBatchRunResult | null = null
  if (!hasExpectedAmount(input.expectedTotalTaxAmount)) {
    stages.payment = {
      status: 'skipped',
      code: 'FILING_PAYMENT_BATCH_AMOUNT_REQUIRED',
      message: '未传确认合计金额 expectedTotalTaxAmount，已跳过自动缴款阶段',
    }
  } else {
    try {
      payment = await runPaymentBatch({
        clientId: input.clientId,
        period: input.period,
        confirm: true,
        expectedTotalTaxAmount: input.expectedTotalTaxAmount,
        userId: input.userId,
        ownerUserId: input.ownerUserId,
      })
    } catch (err) {
      if (err instanceof AppError && err.errorCode === 'FILING_PAYMENT_BATCH_NOTHING_TO_PAY') {
        stages.payment = {
          status: 'skipped',
          code: err.errorCode,
          message: err.message,
        }
      } else {
        const code =
          err instanceof AppError ? err.errorCode : 'FILING_FULL_CYCLE_PAYMENT_FAILED'
        const message = err instanceof Error ? err.message : '自动缴款阶段失败'
        stages.payment = stoppedState(code, message)
        return {
          ok: false,
          stoppedAt: { stage: 'payment', code, message },
          stages,
          prep,
          filing,
          payment,
          certificate: null,
        }
      }
    }
    if (payment) {
      if (payment.stoppedAt) {
        stages.payment = stoppedState(payment.stoppedAt.code, payment.stoppedAt.message)
        return {
          ok: false,
          stoppedAt: {
            stage: 'payment',
            code: payment.stoppedAt.code,
            message: payment.stoppedAt.message,
          },
          stages,
          prep,
          filing,
          payment,
          certificate: null,
        }
      }
      stages.payment = reviewBatch(payment)
    }
  }

  let certificate: CertificateBatchRunResult | null = null
  try {
    certificate = await runCertificateBatch({
      clientId: input.clientId,
      period: input.period,
      userId: input.userId,
      ownerUserId: input.ownerUserId,
    })
  } catch (err) {
    if (err instanceof AppError && err.errorCode === 'FILING_CERTIFICATE_BATCH_NOTHING_TO_FETCH') {
      stages.certificate = {
        status: 'skipped',
        code: err.errorCode,
        message: err.message,
      }
      return {
        ok: true,
        stoppedAt: null,
        stages,
        prep,
        filing,
        payment,
        certificate: null,
      }
    }
    const code =
      err instanceof AppError ? err.errorCode : 'FILING_FULL_CYCLE_CERTIFICATE_FAILED'
    const message = err instanceof Error ? err.message : '完税凭证取回阶段失败'
    stages.certificate = stoppedState(code, message)
    return {
      ok: false,
      stoppedAt: { stage: 'certificate', code, message },
      stages,
      prep,
      filing,
      payment,
      certificate: null,
    }
  }

  if (!certificate.ok) {
    const failed = certificate.results.filter((item) => !item.ok).length
    const message = `完税凭证阶段有 ${failed} 条未取回成功，可稍后单独重试`
    stages.certificate = stoppedState('FILING_CERTIFICATE_BATCH_PARTIAL_FAILED', message)
    return {
      ok: false,
      stoppedAt: {
        stage: 'certificate',
        code: 'FILING_CERTIFICATE_BATCH_PARTIAL_FAILED',
        message,
      },
      stages,
      prep,
      filing,
      payment,
      certificate,
    }
  }
  stages.certificate = reviewBatch(certificate)
  return { ok: true, stoppedAt: null, stages, prep, filing, payment, certificate }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
