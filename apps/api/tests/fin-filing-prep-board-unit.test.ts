// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  PREP_NEXT_ACTION_LABELS,
  buildPrepScriptReadiness,
  collectPendingPrepScriptKeys,
  derivePrepNextAction,
  isPrepItemBlocked,
  summarizePrepReturns,
  type PrepReturnBrief,
} from '../src/services/fin-accounting/filing-prep-board.js'
import { supportsDeterministicFilingDerivation } from '../src/services/fin-accounting/filing-derive-service.js'
import { filingTaskAmountPatchLocked } from '../src/services/fin-accounting/tax-service.js'
import { filingTaskReturnGenerationLocked } from '../src/services/fin-accounting/filing-return-service.js'

/**
 * 多客户办税总控 · 下一步动作单测(2026-12-24 立)。
 * 只测动作判定与汇总口径,不连库。
 */

function ret(over: Partial<PrepReturnBrief> = {}): PrepReturnBrief {
  return {
    id: 'r1',
    formCode: 'vat_main',
    formName: '增值税纳税申报表',
    status: 'draft',
    version: 1,
    autoCheckOk: true,
    errorCount: 0,
    warningCount: 0,
    manualPending: 0,
    reconcile: 'passed',
    blockers: [],
    ...over,
  }
}

const lite = (r: PrepReturnBrief) => ({
  status: r.status,
  autoCheckOk: r.autoCheckOk,
  manualPending: r.manualPending,
  reconcile: r.reconcile,
})

describe('办税总控:下一步动作优先级', () => {
  it('任务未编表 -> 取数并生成申报表', () => {
    expect(derivePrepNextAction('pending', [])).toBe('generate_return')
    expect(derivePrepNextAction('computed', [])).toBe('generate_return')
  })

  it('自动复核有阻断项 -> 最优先处理阻断项', () => {
    const r = ret({
      status: 'draft',
      autoCheckOk: false,
      errorCount: 1,
      blockers: ['缺少应纳税额'],
    })
    expect(derivePrepNextAction('drafted', [lite(r)])).toBe('fix_blockers')
    expect(derivePrepNextAction('drafted', [lite({ ...r, status: 'submitted' })])).toBe(
      'fix_blockers',
    )
  })

  it('草稿有表样人工行未补录 -> 先补录人工行', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ manualPending: 3 }))])).toBe(
      'fill_manual_lines',
    )
    expect(
      derivePrepNextAction('drafted', [lite(ret({ status: 'rejected', manualPending: 1 }))]),
    ).toBe('fill_manual_lines')
  })

  it('未做税局预填比对 -> 先做预填比对', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ reconcile: 'pending' }))])).toBe(
      'prefill_compare',
    )
    expect(
      derivePrepNextAction('drafted', [lite(ret({ status: 'submitted', reconcile: 'pending' }))]),
    ).toBe('prefill_compare')
  })

  it('草稿/驳回且无阻断、无待补录、已比对 -> 提交复核', () => {
    expect(derivePrepNextAction('drafted', [lite(ret())])).toBe('submit_review')
    expect(derivePrepNextAction('drafted', [lite(ret({ status: 'rejected' }))])).toBe(
      'submit_review',
    )
  })

  it('已提交复核 -> 复核通过/驳回', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ status: 'submitted' }))])).toBe(
      'review_return',
    )
  })

  it('全部表已通过/已报送 -> 到电子税务局报送并登记受理', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ status: 'approved' }))])).toBe(
      'report_and_register',
    )
    expect(
      derivePrepNextAction('drafted', [
        lite(ret({ id: 'r1', status: 'approved' })),
        lite(ret({ id: 'r2', status: 'filed' })),
      ]),
    ).toBe('report_and_register')
  })

  it('已全部报送或任务已受理 -> 等待后续流转', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ status: 'filed' }))])).toBe('wait')
    expect(derivePrepNextAction('accepted', [lite(ret({ status: 'approved' }))])).toBe('wait')
  })

  it('一任务多张表按最靠前的待办动作推进', () => {
    const approved = ret({ id: 'r1', status: 'approved' })
    const draft = ret({ id: 'r2', status: 'draft' })
    expect(derivePrepNextAction('drafted', [lite(approved), lite(draft)])).toBe('submit_review')
  })

  it('已受理任务:未缴->自动缴款,部分/超额->核对,已缴未归档->取回凭证,归档后->已完成', () => {
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '0',
        certificateArchived: false,
      }),
    ).toBe('pay_tax')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '40.00',
        certificateArchived: false,
      }),
    ).toBe('reconcile_payment')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '120.00',
        certificateArchived: false,
      }),
    ).toBe('reconcile_payment')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: false,
      }),
    ).toBe('fetch_certificate')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: true,
      }),
    ).toBe('completed')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '0.00',
        paidAmount: '0.00',
        certificateArchived: false,
      }),
    ).toBe('completed')
  })

  it('已受理任务有成功自动缴款记录但已缴金额异常偏小:先核对缴款,不再提示再次缴款', () => {
    expect(
      derivePrepNextAction(
        'accepted',
        [],
        {
          taxAmount: '100.00',
          paidAmount: '0.00',
          certificateArchived: false,
          hasLedger: true,
          hasPaymentVoucher: false,
          officialPaymentSucceeded: true,
        },
        undefined,
      ),
    ).toBe('reconcile_payment')
  })

  it('已受理任务:已归档凭证但缺账套或缺缴税凭证时给出补制动作', () => {
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: true,
        hasLedger: false,
        hasPaymentVoucher: false,
      }),
    ).toBe('bind_ledger')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: true,
        hasLedger: true,
        hasPaymentVoucher: false,
      }),
    ).toBe('book_payment_voucher')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: true,
        hasLedger: true,
        hasPaymentVoucher: true,
      }),
    ).toBe('completed')
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '100.00',
        certificateArchived: false,
        hasLedger: true,
        hasPaymentVoucher: false,
      }),
    ).toBe('fetch_certificate')
  })

  it('已受理任务不传缴款上下文时保持旧口径等待后续流转', () => {
    expect(derivePrepNextAction('accepted', [lite(ret({ status: 'approved' }))])).toBe('wait')
  })

  it('每个动作都有中文标签,供总控列表直接展示', () => {
    for (const label of Object.values(PREP_NEXT_ACTION_LABELS)) {
      expect(label.length).toBeGreaterThan(1)
    }
  })

  it('官方页面脚本未校准:在真正自动操作前先给出对应脚本校准动作', () => {
    const uncalibrated = {
      filing: { key: 'tx_VAT', calibrated: false },
      payment: { key: 'pay_VAT', calibrated: false },
      certificate: { key: 'cert_VAT', calibrated: false },
    }
    const calibrated = {
      filing: { key: 'tx_VAT', calibrated: true },
      payment: { key: 'pay_VAT', calibrated: true },
      certificate: { key: 'cert_VAT', calibrated: true },
    }
    const approved = lite(ret({ status: 'approved' }))
    expect(derivePrepNextAction('drafted', [approved], undefined, uncalibrated)).toBe(
      'calibrate_filing_script',
    )
    expect(derivePrepNextAction('drafted', [approved], undefined, calibrated)).toBe(
      'report_and_register',
    )
    const unpaidTax = { taxAmount: '100.00', paidAmount: '0', certificateArchived: false }
    expect(derivePrepNextAction('accepted', [], unpaidTax, uncalibrated)).toBe(
      'calibrate_payment_script',
    )
    expect(derivePrepNextAction('accepted', [], unpaidTax, calibrated)).toBe('pay_tax')
    const paidTax = { taxAmount: '100.00', paidAmount: '100.00', certificateArchived: false }
    expect(derivePrepNextAction('accepted', [], paidTax, uncalibrated)).toBe(
      'calibrate_certificate_script',
    )
    expect(derivePrepNextAction('accepted', [], paidTax, calibrated)).toBe('fetch_certificate')
  })

  it('不传脚本状态时保持原有动作口径', () => {
    expect(derivePrepNextAction('drafted', [lite(ret({ status: 'approved' }))])).toBe(
      'report_and_register',
    )
    expect(
      derivePrepNextAction('accepted', [], {
        taxAmount: '100.00',
        paidAmount: '0',
        certificateArchived: false,
      }),
    ).toBe('pay_tax')
  })
})

describe('办税总控:官方页面脚本校准状态', () => {
  it('三类脚本均缺行时给出脚本键与业务中文校准缺口', () => {
    const { view, blockers } = buildPrepScriptReadiness('VAT', {})
    expect(view.filing).toEqual({
      key: 'tx_VAT',
      calibrated: false,
      version: 0,
      calibratedAt: null,
    })
    expect(view.payment.key).toBe('pay_VAT')
    expect(view.certificate.key).toBe('cert_VAT')
    expect(blockers).toHaveLength(3)
    expect(blockers[0]).toContain('tx_VAT')
    expect(blockers[1]).toContain('pay_VAT')
    expect(blockers[2]).toContain('cert_VAT')
  })

  it('已校准脚本回传版本与校准时间,且不再列入缺口', () => {
    const at = new Date('2026-12-25T03:00:00.000Z')
    const { view, blockers } = buildPrepScriptReadiness('CIT', {
      tx_CIT: { calibrated: true, version: 2, calibratedAt: at },
      pay_CIT: { calibrated: true, version: 1, calibratedAt: at.toISOString() },
      cert_CIT: { calibrated: false, version: 0, calibratedAt: null },
    })
    expect(view.filing).toEqual({
      key: 'tx_CIT',
      calibrated: true,
      version: 2,
      calibratedAt: at.toISOString(),
    })
    expect(view.payment.calibrated).toBe(true)
    expect(view.certificate.calibrated).toBe(false)
    expect(blockers).toHaveLength(1)
    expect(blockers[0]).toContain('cert_CIT')
  })

  it('待校准脚本数按当前任务涉及脚本去重汇总,不因尚未走到校准动作而漏计', () => {
    const vat = buildPrepScriptReadiness('VAT', {}).view
    const cit = buildPrepScriptReadiness('CIT', {
      tx_CIT: { calibrated: true, version: 1, calibratedAt: null },
      cert_CIT: { calibrated: true, version: 1, calibratedAt: null },
    }).view
    const items = [{ scriptReadiness: vat }, { scriptReadiness: vat }, { scriptReadiness: cit }]
    expect(collectPendingPrepScriptKeys(items)).toEqual(['cert_VAT', 'pay_CIT', 'pay_VAT', 'tx_VAT'])
  })
})

describe('办税总控:无自动取数器税种的手工录入动作', () => {
  it('无确定性取数器且未录金额 -> 先手工录入计税依据与应纳税额', () => {
    expect(derivePrepNextAction('pending', [], undefined, undefined, true)).toBe(
      'enter_manual_amount',
    )
    expect(derivePrepNextAction('pending', [], undefined, undefined, false)).toBe('generate_return')
    expect(derivePrepNextAction('drafted', [], undefined, undefined, false, true)).toBe(
      'generate_return',
    )
  })

  it('确定性取数只认现有五类取数器,其他税种走手工录入', () => {
    for (const taxType of ['VAT', 'SURTAX', 'STAMP', 'CIT', 'IIT']) {
      expect(supportsDeterministicFilingDerivation(taxType)).toBe(true)
    }
    expect(supportsDeterministicFilingDerivation('CONSUMPTION')).toBe(false)
    expect(supportsDeterministicFilingDerivation('OTHER')).toBe(false)
  })
})

describe('申报任务金额锁定:已提交/已受理不可再改计税依据与应纳税额', () => {
  const current = { taxableBase: '1000.00', taxAmount: '100.00' }
  it('草稿/已编表阶段允许修改', () => {
    expect(filingTaskAmountPatchLocked('drafted', current, { taxAmount: '90.00' })).toBe(false)
  })
  it('已提交或已受理后改任一金额均锁定', () => {
    expect(filingTaskAmountPatchLocked('submitted', current, { taxAmount: '90.00' })).toBe(true)
    expect(filingTaskAmountPatchLocked('accepted', current, { taxableBase: '900.00' })).toBe(true)
  })
  it('已提交或已受理任务不允许重新生成申报表', () => {
    expect(filingTaskReturnGenerationLocked('pending')).toBe(false)
    expect(filingTaskReturnGenerationLocked('drafted')).toBe(false)
    expect(filingTaskReturnGenerationLocked('submitted')).toBe(true)
    expect(filingTaskReturnGenerationLocked('accepted')).toBe(true)
  })
  it('金额未变化(含等价数字写法)或只登记已缴税额不拦截', () => {
    expect(filingTaskAmountPatchLocked('submitted', current, { taxAmount: 100 })).toBe(false)
    expect(filingTaskAmountPatchLocked('accepted', current, { taxableBase: '1000' })).toBe(false)
    expect(filingTaskAmountPatchLocked('accepted', current, {})).toBe(false)
  })
it('待校准脚本缺口也计入阻断,与阻断数汇总口径一致', () => {
    expect(isPrepItemBlocked({ blockerCount: 0, scriptBlockers: ['缺签发脚本'] })).toBe(true)
    expect(isPrepItemBlocked({ blockerCount: 2, scriptBlockers: [] })).toBe(true)
    expect(isPrepItemBlocked({ blockerCount: 0, scriptBlockers: [] })).toBe(false)
    expect(
      isPrepItemBlocked({ blockerCount: 0, scriptBlockers: ['缺签发脚本'], nextAction: 'completed' }),
    ).toBe(false)
    expect(
      isPrepItemBlocked({ blockerCount: 2, scriptBlockers: [], nextAction: 'completed' }),
    ).toBe(false)
    expect(
      isPrepItemBlocked({ blockerCount: 0, scriptBlockers: ['缺签发脚本'], nextAction: 'file_return' as never }),
    ).toBe(true)
  })
})

describe('办税总控:申报表状态汇总', () => {
  it('按状态、阻断、人工行、预填待办分别汇总', () => {
    const list: PrepReturnBrief[] = [
      ret({ id: '1', status: 'draft' }),
      ret({ id: '2', status: 'rejected', autoCheckOk: false, errorCount: 2 }),
      ret({ id: '3', status: 'submitted', manualPending: 2, reconcile: 'pending' }),
      ret({ id: '4', status: 'approved' }),
      ret({ id: '5', status: 'filed' }),
    ]
    expect(summarizePrepReturns(list)).toEqual({
      total: 5,
      draft: 1,
      submitted: 1,
      approved: 2,
      rejected: 1,
      blocked: 1,
      manualPending: 2,
      prefillPending: 1,
    })
  })

  it('空列表汇总全为 0', () => {
    expect(summarizePrepReturns([])).toEqual({
      total: 0,
      draft: 0,
      submitted: 0,
      approved: 0,
      rejected: 0,
      blocked: 0,
      manualPending: 0,
      prefillPending: 0,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
