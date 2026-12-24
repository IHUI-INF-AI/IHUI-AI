// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { resolveOfficialPreflightSteps } from '../src/services/official-channel/preflight-steps.js'
import { evaluateFilingOfficialPreflight } from '../src/services/fin-accounting/filing-official-service.js'
import type { OfficialStep } from '../src/services/official-channel/step-runner.js'
import {
  evaluatePaymentPreflight,
  validatePaymentScriptSteps,
} from '../src/services/fin-accounting/filing-payment-service.js'
import {
  evaluateCertificateReadiness,
  validateCertificateScriptSteps,
} from '../src/services/fin-accounting/filing-certificate-service.js'

const STORED_FILING: OfficialStep[] = [
  { type: 'clickText', text: '我要申报' },
  { type: 'clickText', text: '提交申报', commit: true },
]
const STORED_PAYMENT: OfficialStep[] = [
  { type: 'clickText', text: '去缴款', commit: false },
  { type: 'clickText', text: '确认缴款', commit: true },
  { type: 'extract', name: 'paidAmount', expression: 'document.title' },
]
const STORED_CERTIFICATE: OfficialStep[] = [
  { type: 'clickText', text: '开具证明', commit: false },
  { type: 'extract', name: 'certificateUrl', expression: 'location.href' },
  { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
]

describe('预检步骤选择:候选步骤优先且不悄悄回落已存档脚本', () => {
  it('未传候选步骤时使用已存档脚本,传入候选时始终使用候选', () => {
    const stored = resolveOfficialPreflightSteps(STORED_FILING)
    expect(stored.source).toBe('stored')
    expect(stored.steps).toEqual(STORED_FILING)

    const candidate: OfficialStep[] = [{ type: 'clickText', text: '提交申报', commit: true }]
    const chosen = resolveOfficialPreflightSteps(STORED_FILING, candidate)
    expect(chosen.source).toBe('candidate')
    expect(chosen.steps).toEqual(candidate)

    const empty = resolveOfficialPreflightSteps(STORED_FILING, [])
    expect(empty.source).toBe('candidate')
    expect(empty.steps).toEqual([])
  })

  it('非数组步骤不会回落到已存档脚本', () => {
    const invalid = resolveOfficialPreflightSteps(STORED_FILING, { type: 'clickText' })
    expect(invalid.source).toBe('candidate')
    expect(invalid.steps).toEqual([])
  })
})

describe('候选步骤沿用各环节既有硬校验', () => {
  it('申报候选步骤通过提交动作与禁止按钮校验,有问题的候选不会被旧脚本掩盖', () => {
    const storedSelection = resolveOfficialPreflightSteps(STORED_FILING)
    expect(
      evaluateFilingOfficialPreflight({ status: 'approved', steps: storedSelection.steps }),
    ).toEqual({ ok: true })

    const missingCommit = resolveOfficialPreflightSteps(STORED_FILING, [
      { type: 'clickText', text: '下一步' },
    ])
    expect(
      evaluateFilingOfficialPreflight({ status: 'approved', steps: missingCommit.steps }),
    ).toMatchObject({ ok: false, code: 'FILING_OFFICIAL_COMMIT_STEP_MISSING' })

    const forbidden = resolveOfficialPreflightSteps(STORED_FILING, [
      { type: 'clickText', text: '去缴款', commit: false },
      { type: 'clickText', text: '提交申报', commit: true },
    ])
    expect(
      evaluateFilingOfficialPreflight({ status: 'approved', steps: forbidden.steps }),
    ).toMatchObject({ ok: false, code: 'FILING_OFFICIAL_SCRIPT_INVALID' })
  })

  it('缴款候选步骤要求已受理且只有一个最终缴款动作', () => {
    const candidate = resolveOfficialPreflightSteps(STORED_PAYMENT, STORED_PAYMENT)
    expect(evaluatePaymentPreflight({ status: 'accepted', steps: candidate.steps })).toEqual({
      ok: true,
    })
    expect(validatePaymentScriptSteps(candidate.steps).ok).toBe(true)

    const bad = resolveOfficialPreflightSteps(STORED_PAYMENT, [
      { type: 'clickText', text: '去缴款', commit: false },
      { type: 'clickText', text: '确认缴款', commit: true },
      { type: 'clickText', text: '再次缴款', commit: true },
    ])
    expect(evaluatePaymentPreflight({ status: 'accepted', steps: bad.steps })).toMatchObject({
      ok: false,
      code: 'FILING_PAYMENT_COMMIT_STEP_MISSING',
    })
  })

  it('完税凭证候选步骤沿用只读下载校验,候选试跑不要求已存档脚本已校准', () => {
    const candidate = resolveOfficialPreflightSteps(STORED_CERTIFICATE, STORED_CERTIFICATE)
    expect(validateCertificateScriptSteps(candidate.steps).ok).toBe(true)
    expect(
      evaluateCertificateReadiness({
        status: 'accepted',
        calibrated: candidate.source === 'candidate' ? true : false,
        steps: candidate.steps,
        taxAmountCents: 1300000,
        paidAmountCents: 1300000,
      }),
    ).toEqual({ ok: true })

    const storedUncalibrated = resolveOfficialPreflightSteps(STORED_CERTIFICATE)
    expect(
      evaluateCertificateReadiness({
        status: 'accepted',
        calibrated: false,
        steps: storedUncalibrated.steps,
        taxAmountCents: 1300000,
        paidAmountCents: 1300000,
      }),
    ).toMatchObject({ ok: false, code: 'FILING_CERTIFICATE_SCRIPT_NOT_CALIBRATED' })

    const bad = resolveOfficialPreflightSteps(STORED_CERTIFICATE, [
      { type: 'clickText', text: '开具证明', commit: false },
    ])
    expect(validateCertificateScriptSteps(bad.steps)).toMatchObject({
      ok: false,
      code: 'FILING_CERTIFICATE_FETCH_STEP_MISSING',
    })
  })

  it('申报候选步骤通过既有预检门槛且状态为已报送时仍拒绝', () => {
    const selection = resolveOfficialPreflightSteps([], STORED_FILING)
    expect(selection.steps.length).toBeGreaterThan(0)
    expect(
      evaluateFilingOfficialPreflight({ status: 'filed', steps: selection.steps }),
    ).toMatchObject({ ok: false, code: 'FILING_RETURN_ALREADY_FILED' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
