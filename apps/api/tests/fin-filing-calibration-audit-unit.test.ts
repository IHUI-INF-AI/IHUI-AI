// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  auditStepsAgainstScan,
} from '../src/services/official-channel/script-scan-audit.js'
import {
  buildFilingCalibrationAudit,
  type FilingCalibrationAuditInput,
} from '../src/services/fin-accounting/filing-calibration-audit-service.js'
import type { TaxPageScan } from '../src/services/fin-accounting/filing-official-service.js'
import type { OfficialStep } from '../src/services/official-channel/step-runner.js'

function makeScan(overrides: Partial<TaxPageScan> = {}): TaxPageScan {
  return {
    url: 'https://etax.chinatax.gov.cn/',
    title: '电子税务局',
    text: '增值税及附加税费申报 应纳税额',
    buttons: [
      { text: '去缴款', tag: 'button', disabled: false, selector: '#go-pay' },
      { text: '确认缴款', tag: 'button', disabled: false, selector: '#confirm-pay' },
      { text: '提交申报', tag: 'button', disabled: false, selector: '#submit' },
      { text: '开具证明', tag: 'button', disabled: false },
    ],
    inputs: [
      {
        label: '应纳税额',
        type: 'text',
        placeholder: '',
        hasValue: false,
        disabled: false,
        readonly: false,
        selector: '#tax-amount',
      },
    ],
    selects: [
      {
        label: '所属期',
        disabled: false,
        options: [{ text: '2026-11', selected: true, disabled: false }],
      },
    ],
    frames: [],
    ...overrides,
  }
}

function makeInput(
  overrides: Partial<FilingCalibrationAuditInput> = {},
): FilingCalibrationAuditInput {
  return {
    mode: 'filing',
    targetType: 'filing_return',
    targetId: 'return-1',
    taxType: 'VAT',
    period: '2026-11',
    formCode: 'vat_main',
    formName: '增值税及附加税费申报表',
    scriptKey: 'tx_VAT',
    calibrated: false,
    version: 0,
    note: '',
    steps: [],
    availableVars: { taxAmount: '13000.00', period: '2026-11' },
    hasCandidateSteps: false,
    scan: makeScan(),
    ...overrides,
  }
}

describe('官方脚本与当前页面扫描静态比对', () => {
  it('点击/填写前能匹配到元素,跳转后的文本等待标为无法核对而不误报', () => {
    const steps: OfficialStep[] = [
      { type: 'typeByLabel', label: '应纳税额', value: '${taxAmount}' },
      { type: 'clickText', text: '提交申报', commit: true },
      { type: 'waitForAnyText', texts: ['申报成功'] },
    ]
    const result = auditStepsAgainstScan(steps, makeScan(), {
      vars: { taxAmount: '13000.00' },
    })
    expect(result.ok).toBe(true)
    expect(result.matched).toBe(2)
    expect(result.mismatched).toBe(0)
    expect(result.unverifiable).toBe(1)
    expect(result.checks[2]?.message).toContain('页面已点击或跳转')
  })

  it('跳转前按钮缺失或处于禁用状态判为不一致', () => {
    const scan = makeScan({
      buttons: [{ text: '提交申报', tag: 'button', disabled: true }],
      text: '电子税务局',
    })
    const result = auditStepsAgainstScan(
      [{ type: 'clickText', text: '提交申报', commit: true }],
      scan,
    )
    expect(result.ok).toBe(false)
    expect(result.mismatched).toBe(1)
    expect(result.checks[0]?.message).toContain('禁用')
  })

  it('按定位器点击/填写能匹配稳定定位器,未定义占位符的下载地址直接判错', () => {
    const matched = auditStepsAgainstScan(
      [
        { type: 'click', selector: '#go-pay' },
        { type: 'type', selector: '#tax-amount', value: '13000.00' },
      ],
      makeScan(),
    )
    expect(matched.ok).toBe(true)
    expect(matched.matched).toBe(2)

    const downloadMissingVar = auditStepsAgainstScan(
      [
        { type: 'extract', name: 'certificateUrl', expression: 'location.href' },
        { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
      ],
      makeScan(),
    )
    expect(downloadMissingVar.ok).toBe(true)
    expect(downloadMissingVar.matched).toBe(1)

    const undefinedVar = auditStepsAgainstScan(
      [{ type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' }],
      makeScan(),
      { vars: {} },
    )
    expect(undefinedVar.ok).toBe(false)
    expect(undefinedVar.checks[0]?.message).toContain('未定义变量')
  })
})

describe('申报表官方脚本校准体检', () => {
  it('已存档脚本结构完整且与当前页匹配时通过,并给出扫描引导与可用变量', () => {
    const result = buildFilingCalibrationAudit(
      makeInput({
        steps: [
          { type: 'typeByLabel', label: '应纳税额', value: '${taxAmount}' },
          { type: 'clickText', text: '提交申报', commit: true },
          { type: 'extract', name: 'officialRef', expression: 'document.title' },
        ],
      }),
    )
    expect(result.ok).toBe(true)
    expect(result.source).toBe('stored')
    expect(result.scanAudit.matched).toBe(2)
    expect(result.availableVars['taxAmount']).toBe('13000.00')
    expect(result.guidance.stepHints.some((line) => line.includes('提交申报'))).toBe(true)
  })

  it('候选步骤优先于已存档步骤,缺最终提交动作会阻断', () => {
    const result = buildFilingCalibrationAudit(
      makeInput({
        steps: [{ type: 'clickText', text: '提交申报', commit: true }],
        candidateSteps: [{ type: 'clickText', text: '下一步' }],
        hasCandidateSteps: true,
      }),
    )
    expect(result.ok).toBe(false)
    expect(result.source).toBe('candidate')
    expect(result.blockers.some((line) => line.includes('缺少最终提交动作'))).toBe(true)
  })

  it('申报脚本含缴款或扣款按钮时被阻断', () => {
    const result = buildFilingCalibrationAudit(
      makeInput({
        candidateSteps: [
          { type: 'clickText', text: '去缴款', commit: false },
          { type: 'clickText', text: '提交申报', commit: true },
        ],
        hasCandidateSteps: true,
      }),
    )
    expect(result.ok).toBe(false)
    expect(result.blockers.some((line) => line.includes('缴款'))).toBe(true)
  })

  it('暂无脚本时明确提示为空并保留当前页面扫描结果', () => {
    const result = buildFilingCalibrationAudit(makeInput())
    expect(result.ok).toBe(false)
    expect(result.source).toBe('none')
    expect(result.blockers.some((line) => line.includes('尚未保存'))).toBe(true)
    expect(result.scan.buttons.length).toBeGreaterThan(0)
    expect(result.warnings.length).toBeGreaterThan(0)
  })
})

describe('缴款与完税凭证官方脚本校准体检', () => {
  it('缴款脚本缺少实际缴款金额提取时阻断,补齐后通过', () => {
    const missingExtract = buildFilingCalibrationAudit(
      makeInput({
        mode: 'payment',
        scriptKey: 'pay_VAT',
        steps: [
          { type: 'clickText', text: '去缴款', commit: false },
          { type: 'clickText', text: '确认缴款', commit: true },
        ],
      }),
    )
    expect(missingExtract.ok).toBe(false)
    expect(
      missingExtract.blockers.some((line) => line.includes('实际缴款金额')),
    ).toBe(true)

    const complete = buildFilingCalibrationAudit(
      makeInput({
        mode: 'payment',
        scriptKey: 'pay_VAT',
        steps: [
          { type: 'clickText', text: '去缴款', commit: false },
          { type: 'clickText', text: '确认缴款', commit: true },
          { type: 'extract', name: 'paidAmount', expression: 'document.title' },
          { type: 'extract', name: 'officialRef', expression: 'document.title' },
        ],
      }),
    )
    expect(complete.ok).toBe(true)
    expect(complete.scanAudit.matched).toBe(2)
  })

  it('完税凭证脚本缺下载步骤被拦截,规范脚本通过并可用已提取地址', () => {
    const missingFetch = buildFilingCalibrationAudit(
      makeInput({
        mode: 'certificate',
        scriptKey: 'cert_VAT',
        steps: [{ type: 'clickText', text: '开具证明', commit: false }],
      }),
    )
    expect(missingFetch.ok).toBe(false)
    expect(missingFetch.blockers.some((line) => line.includes('fetchFile'))).toBe(true)

    const complete = buildFilingCalibrationAudit(
      makeInput({
        mode: 'certificate',
        scriptKey: 'cert_VAT',
        steps: [
          { type: 'clickText', text: '开具证明', commit: false },
          { type: 'extract', name: 'certificateUrl', expression: 'location.href' },
          { type: 'fetchFile', name: 'certificate', url: '${certificateUrl}' },
        ],
      }),
    )
    expect(complete.ok).toBe(true)
    expect(complete.scanAudit.mismatched).toBe(0)
  })
})

describe('跨域 iframe 提示', () => {
  it('存在无法读取的 iframe 时在扫描体检结果中给出提示', () => {
    const result = auditStepsAgainstScan(
      [{ type: 'clickText', text: '提交申报', commit: true }],
      makeScan({
        frames: [{ src: 'https://other.example/frame', title: '外部页面', blocked: true }],
      }),
    )
    expect(result.ok).toBe(true)
    expect(result.hints.some((line) => line.includes('跨域 iframe'))).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
