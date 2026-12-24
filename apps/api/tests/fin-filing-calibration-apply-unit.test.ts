// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '../src/errors/AppError.js'
import { applyOfficialCalibrationAfterPreflight } from '../src/services/official-channel/calibration-apply.js'

const mocks = vi.hoisted(() => ({
  officialPreflight: vi.fn(),
  officialSave: vi.fn(),
  paymentPreflight: vi.fn(),
  paymentSave: vi.fn(),
  certificatePreflight: vi.fn(),
  certificateSave: vi.fn(),
}))

vi.mock('../src/services/fin-accounting/filing-official-service.js', () => ({
  preflightFilingReturnOfficial: mocks.officialPreflight,
  saveFilingOfficialScriptForReturn: mocks.officialSave,
}))
vi.mock('../src/services/fin-accounting/filing-payment-service.js', () => ({
  preflightFilingTaskPaymentOfficial: mocks.paymentPreflight,
  saveFilingTaskPaymentOfficialScript: mocks.paymentSave,
}))
vi.mock('../src/services/fin-accounting/filing-certificate-service.js', () => ({
  preflightFilingTaskCertificate: mocks.certificatePreflight,
  saveFilingTaskCertificateOfficialScript: mocks.certificateSave,
}))

import {
  applyFilingReturnOfficialCalibration,
  applyFilingTaskCertificateCalibration,
  applyFilingTaskPaymentCalibration,
} from '../src/services/fin-accounting/filing-calibration-apply-service.js'

const STEPS = [
  { type: 'clickText', text: '下一步', commit: false },
  { type: 'clickText', text: '提交申报', commit: true },
]

beforeEach(() => {
  vi.clearAllMocks()
})

describe('预检通过才保存:纯编排约束', () => {
  it('先预检后保存,返回两份回执', async () => {
    const order: string[] = []
    const preflight = { ok: true, source: 'candidate' as const }
    const saved = { calibrated: true, steps: STEPS }
    const result = await applyOfficialCalibrationAfterPreflight({
      runPreflight: async () => {
        order.push('preflight')
        return preflight
      },
      save: async () => {
        order.push('save')
        return saved
      },
      rejectCode: 'TEST_REJECTED',
    })
    expect(order).toEqual(['preflight', 'save'])
    expect(result).toEqual({ ok: true, preflight, saved })
  })

  it('预检返回非成功时抛 409 且绝不调用保存', async () => {
    const save = vi.fn()
    await expect(
      applyOfficialCalibrationAfterPreflight({
        runPreflight: async () => ({ ok: false }),
        save,
        rejectCode: 'TEST_REJECTED',
        rejectMessage: '预检没通过,不能保存',
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'TEST_REJECTED',
      message: '预检没通过,不能保存',
    })
    expect(save).not.toHaveBeenCalled()
  })

  it('预检抛错时原样上抛且绝不调用保存', async () => {
    const save = vi.fn()
    const err = new AppError('第 2 步找不到按钮', 409, 'PREFLIGHT_STEP_FAILED')
    await expect(
      applyOfficialCalibrationAfterPreflight({
        runPreflight: async () => {
          throw err
        },
        save,
        rejectCode: 'TEST_REJECTED',
      }),
    ).rejects.toBe(err)
    expect(save).not.toHaveBeenCalled()
  })
})

describe('三类脚本组合入口复用各自预检与保存并传对参数', () => {
  it('申报:预检通过后按同一组候选步骤保存并带操作人与备注', async () => {
    mocks.officialPreflight.mockResolvedValue({ ok: true, source: 'candidate' })
    mocks.officialSave.mockResolvedValue({ calibrated: true, steps: STEPS })
    const result = await applyFilingReturnOfficialCalibration('R-1', {
      steps: STEPS,
      note: '真实页面校准',
      userId: 'u-1',
    })
    expect(mocks.officialPreflight).toHaveBeenCalledWith('R-1', 'u-1', STEPS)
    expect(mocks.officialSave).toHaveBeenCalledWith('R-1', {
      steps: STEPS,
      note: '真实页面校准',
      operatorId: 'u-1',
    })
    expect(result.saved).toMatchObject({ calibrated: true })
  })

  it('申报:预检失败不保存,旧脚本不受影响', async () => {
    mocks.officialPreflight.mockRejectedValue(
      new AppError('提交前定位失败', 409, 'FILING_OFFICIAL_PREFLIGHT_FAILED'),
    )
    await expect(
      applyFilingReturnOfficialCalibration('R-1', { steps: STEPS, userId: 'u-1' }),
    ).rejects.toMatchObject({ errorCode: 'FILING_OFFICIAL_PREFLIGHT_FAILED' })
    expect(mocks.officialSave).not.toHaveBeenCalled()
  })

  it('缴款:预检通过才保存,预检失败不保存', async () => {
    mocks.paymentPreflight.mockResolvedValueOnce({ ok: true, source: 'candidate' })
    mocks.paymentSave.mockResolvedValueOnce({ calibrated: true, steps: STEPS })
    await applyFilingTaskPaymentCalibration('T-2', { steps: STEPS, userId: 'u-2' })
    expect(mocks.paymentPreflight).toHaveBeenCalledWith('T-2', 'u-2', STEPS)
    expect(mocks.paymentSave).toHaveBeenCalledWith('T-2', {
      steps: STEPS,
      note: undefined,
      operatorId: 'u-2',
    })

    vi.clearAllMocks()
    mocks.paymentPreflight.mockRejectedValueOnce(
      new AppError('未找到缴款按钮', 409, 'FILING_PAYMENT_PREFLIGHT_FAILED'),
    )
    await expect(
      applyFilingTaskPaymentCalibration('T-2', { steps: STEPS }),
    ).rejects.toMatchObject({ errorCode: 'FILING_PAYMENT_PREFLIGHT_FAILED' })
    expect(mocks.paymentSave).not.toHaveBeenCalled()
  })

  it('完税凭证:下载证据闸门预检通过才保存,失败不保存', async () => {
    mocks.certificatePreflight.mockResolvedValueOnce({ ok: true, source: 'candidate' })
    mocks.certificateSave.mockResolvedValueOnce({ calibrated: true, steps: STEPS })
    await applyFilingTaskCertificateCalibration('T-3', {
      steps: STEPS,
      note: '凭证校准',
      userId: 'u-3',
    })
    expect(mocks.certificatePreflight).toHaveBeenCalledWith('T-3', 'u-3', STEPS)
    expect(mocks.certificateSave).toHaveBeenCalledWith('T-3', {
      steps: STEPS,
      note: '凭证校准',
      operatorId: 'u-3',
    })

    vi.clearAllMocks()
    mocks.certificatePreflight.mockRejectedValueOnce(
      new AppError('下载文件不是 PDF', 409, 'FILING_CERTIFICATE_PREFLIGHT_FAILED'),
    )
    await expect(
      applyFilingTaskCertificateCalibration('T-3', { steps: STEPS }),
    ).rejects.toMatchObject({ errorCode: 'FILING_CERTIFICATE_PREFLIGHT_FAILED' })
    expect(mocks.certificateSave).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
