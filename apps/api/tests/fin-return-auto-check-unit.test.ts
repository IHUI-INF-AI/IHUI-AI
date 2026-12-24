// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { autoCheckReturn } from '../src/services/fin-accounting/filing-return-auto-check.js'
import {
  materializeLines,
  templateFor,
} from '../src/services/fin-accounting/filing-form-templates.js'

/**
 * 申报表 · 提交前自动复核单测(2026-12-24 立)。
 * 只测确定性规则:表头/表体/表样锚点/任务一致性,不连库。
 */

function templatePayload(
  formCode: string,
  base: number | null,
  tax: number | null,
): {
  lines: Array<{ code: string; name: string; amount: number | null }>
  totals: Record<string, number | null>
  note: string
} {
  const template = templateFor(formCode)!
  return {
    lines: materializeLines(template, { base, tax }).map((l) => ({
      code: l.code,
      name: `第${l.lineNo}行 ${l.name}`,
      amount: l.amount,
    })),
    totals: { taxableBase: base, taxAmount: tax },
    note: '',
  }
}

const baseInput = {
  formCode: 'iit_withhold',
  taxType: 'IIT',
  period: '2026-11',
  taxableBase: '1000.00',
  taxAmount: '30.00',
  payload: {
    lines: [
      { code: 'taxable_base', name: '计税依据(元)', amount: 1000 },
      { code: 'tax_amount', name: '应纳税额(元)', amount: 30 },
    ],
    totals: { taxableBase: 1000, taxAmount: 30 },
    note: '',
  },
}

describe('申报表自动复核:表头与表体一致性', () => {
  it('无表样表单:表头、两行明细、合计一致时通过,仅提示未做预填比对', () => {
    const r = autoCheckReturn(baseInput)
    expect(r.ok).toBe(true)
    expect(r.errorCount).toBe(0)
    expect(r.findings.map((f) => f.code)).toEqual(['RECONCILE_PENDING'])
    expect(r.findings[0]?.severity).toBe('warning')
  })

  it('缺少应纳税额直接阻断', () => {
    const r = autoCheckReturn({ ...baseInput, taxAmount: null })
    expect(r.ok).toBe(false)
    expect(r.findings.some((f) => f.code === 'TAX_AMOUNT_MISSING' && f.severity === 'error')).toBe(
      true,
    )
  })

  it('表头税额与表体合计不一致 -> TOTALS_MISMATCH', () => {
    const r = autoCheckReturn({ ...baseInput, taxAmount: '31.00' })
    expect(r.ok).toBe(false)
    expect(r.findings.some((f) => f.code === 'TOTALS_MISMATCH')).toBe(true)
  })

  it('表头税额与明细行不一致 -> TAX_LINE_MISMATCH', () => {
    const payload = {
      ...baseInput.payload,
      totals: { taxableBase: 1000, taxAmount: 30.5 },
      lines: [
        { code: 'taxable_base', name: '计税依据(元)', amount: 1000 },
        { code: 'tax_amount', name: '应纳税额(元)', amount: 30.5 },
      ],
    }
    const r = autoCheckReturn({ ...baseInput, taxAmount: '30.50', payload })
    expect(r.ok).toBe(true)
    const mismatch = autoCheckReturn({
      ...baseInput,
      taxAmount: '30.50',
      payload: { ...payload, lines: [payload.lines[0], { ...payload.lines[1], amount: 30 }] },
    })
    expect(mismatch.ok).toBe(false)
    expect(mismatch.findings.some((f) => f.code === 'TAX_LINE_MISMATCH')).toBe(true)
  })

  it('表体缺少明细行或合计直接阻断', () => {
    const noLines = autoCheckReturn({
      ...baseInput,
      payload: { totals: { taxableBase: 1000, taxAmount: 30 } },
    })
    expect(noLines.findings.some((f) => f.code === 'PAYLOAD_LINES_MISSING')).toBe(true)
    const noTotals = autoCheckReturn({ ...baseInput, payload: { lines: baseInput.payload.lines } })
    expect(noTotals.findings.some((f) => f.code === 'TOTALS_MISSING')).toBe(true)
  })
})

describe('申报表自动复核:表样锚点与人工行', () => {
  it('增值税一般纳税人表样:系统锚点行与表头一致时通过,人工行未补录只告警', () => {
    const payload = templatePayload('vat_main', 100000, 3000)
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'vat_main',
      taxType: 'VAT',
      taxableBase: '100000.00',
      taxAmount: '3000.00',
      payload,
    })
    expect(r.ok).toBe(true)
    expect(r.manualTotal).toBe(6)
    expect(r.manualFilled).toBe(0)
    expect(
      r.findings.some((f) => f.code === 'MANUAL_LINES_PENDING' && f.severity === 'warning'),
    ).toBe(true)
    expect(r.findings.some((f) => f.code === 'TEMPLATE_ANCHOR_MISMATCH')).toBe(false)
  })

  it('系统锚点行被改成别的数 -> TEMPLATE_ANCHOR_MISMATCH', () => {
    const payload = templatePayload('vat_main', 100000, 3000)
    payload.lines.find((l) => l.code === 'line_19')!.amount = 2999
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'vat_main',
      taxType: 'VAT',
      taxableBase: '100000.00',
      taxAmount: '3000.00',
      payload,
    })
    expect(r.ok).toBe(false)
    expect(
      r.findings.some((f) => f.code === 'TEMPLATE_ANCHOR_MISMATCH' && f.lineCode === 'line_19'),
    ).toBe(true)
  })

  it('附加税估算行按当地税率手工调整只告警,不阻断', () => {
    const payload = templatePayload('vat_small', 100000, 30000)
    payload.lines.find((l) => l.code === 'line_23')!.amount = 750
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'vat_small',
      taxType: 'VAT',
      taxableBase: '100000.00',
      taxAmount: '30000.00',
      payload,
    })
    expect(r.ok).toBe(true)
    expect(
      r.findings.some((f) => f.code === 'SURTAX_ESTIMATE_DIFF' && f.severity === 'warning'),
    ).toBe(true)
  })

  it('人工行全部填入后不再提示待补录', () => {
    const payload = templatePayload('vat_main', 100000, 3000)
    for (const l of payload.lines) {
      if (l.amount === null) l.amount = 0
    }
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'vat_main',
      taxType: 'VAT',
      taxableBase: '100000.00',
      taxAmount: '3000.00',
      payload,
    })
    expect(r.ok).toBe(true)
    expect(r.manualFilled).toBe(r.manualTotal)
    expect(r.findings.some((f) => f.code === 'MANUAL_LINES_PENDING')).toBe(false)
  })

  it('缺少系统锚点行 -> TEMPLATE_ANCHOR_MISSING', () => {
    const payload = templatePayload('vat_main', 100000, 3000)
    payload.lines = payload.lines.filter((l) => l.code !== 'line_19')
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'vat_main',
      taxType: 'VAT',
      taxableBase: '100000.00',
      taxAmount: '3000.00',
      payload,
    })
    expect(r.ok).toBe(false)
    expect(
      r.findings.some((f) => f.code === 'TEMPLATE_ANCHOR_MISSING' && f.lineCode === 'line_19'),
    ).toBe(true)
  })
})

describe('申报表自动复核:任务一致性、预填比对与风险提示', () => {
  it('申报任务金额重算后旧表被阻断 -> TASK_AMOUNT_MISMATCH', () => {
    const r = autoCheckReturn({
      ...baseInput,
      task: { taxableBase: '1000.00', taxAmount: '35.00' },
    })
    expect(r.ok).toBe(false)
    expect(r.findings.some((f) => f.code === 'TASK_AMOUNT_MISMATCH')).toBe(true)
  })

  it('表头与任务金额一致时通过', () => {
    const r = autoCheckReturn({
      ...baseInput,
      task: { taxableBase: '1000.00', taxAmount: '30.00' },
    })
    expect(r.ok).toBe(true)
  })

  it('已记录的税局预填比对不一致 -> RECONCILE_FAILED', () => {
    const payload = {
      ...baseInput.payload,
      reconcile: { ok: false, mode: 'amount', diffCents: 200 },
    }
    const r = autoCheckReturn({ ...baseInput, payload })
    expect(r.ok).toBe(false)
    expect(r.findings.some((f) => f.code === 'RECONCILE_FAILED' && f.severity === 'error')).toBe(
      true,
    )
  })

  it('预填比对通过后不再提示待比对', () => {
    const payload = { ...baseInput.payload, reconcile: { ok: true, mode: 'amount', diffCents: 0 } }
    const r = autoCheckReturn({ ...baseInput, payload })
    expect(r.ok).toBe(true)
    expect(r.findings.some((f) => f.code === 'RECONCILE_PENDING')).toBe(false)
  })

  it('有计税依据但税额为 0 只告警,零税额本身可提交', () => {
    const payload = templatePayload('stamp_main', 100000, 0)
    const r = autoCheckReturn({
      ...baseInput,
      formCode: 'stamp_main',
      taxType: 'STAMP',
      taxableBase: '100000.00',
      taxAmount: '0.00',
      payload,
    })
    expect(r.ok).toBe(true)
    expect(
      r.findings.some((f) => f.code === 'ZERO_TAX_WITH_BASE' && f.severity === 'warning'),
    ).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
