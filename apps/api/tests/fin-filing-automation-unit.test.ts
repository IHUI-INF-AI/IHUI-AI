// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  accrualBackfillKindOf,
  automationWindow,
  autoCheckBriefOf,
  clampWithinDays,
  planAccrualBackfill,
  resolveAutomationDerivationPath,
  resolvePaidDateOf,
  runFinTaxAutomationOnce,
  sortFilingTasksForAutomation,
  TAX_PRIORITY,
} from '../src/services/fin-accounting/filing-automation-service.js'
import { runFinTaxAutomationOnce as workerRunFinTaxAutomationOnce } from '../src/workers/fin-tax-automation-worker.js'

/**
 * 报税自动化服务纯口径单测(2026-12-24 立)。
 * 只测时间窗口、到期天数夹取、税种依赖排序与守护/按需入口共用同一实现;不连库。
 */

describe('报税自动化到期窗口', () => {
  it('默认 7 天窗口:跨月、跨年都能正确算出起止月份与到期上限', () => {
    const w = automationWindow(new Date(2026, 11, 28), undefined)
    expect(w.fromMonth).toBe('2026-12')
    expect(w.toMonth).toBe('2027-02')
    expect(w.today).toBe('2026-12-28')
    expect(w.horizonDate).toBe('2027-01-04')
    expect(w.withinDays).toBe(7)
  })

  it('窗口天数按 1-30 天夹取,非法值回落到默认 7 天', () => {
    expect(clampWithinDays(undefined)).toBe(7)
    expect(clampWithinDays(Number.NaN)).toBe(7)
    expect(clampWithinDays(0)).toBe(1)
    expect(clampWithinDays(-5)).toBe(1)
    expect(clampWithinDays(7.9)).toBe(7)
    expect(clampWithinDays(30)).toBe(30)
    expect(clampWithinDays(31)).toBe(30)
  })

  it('支持闰年 2 月末到期上限', () => {
    const w = automationWindow(new Date(2024, 1, 27), 2)
    expect(w.horizonDate).toBe('2024-02-29')
  })
})

describe('报税自动化任务排序', () => {
  it('办税依赖顺序为 VAT→IIT→CIT→STAMP→SURTAX,未知税种排最后', () => {
    expect(TAX_PRIORITY.VAT!).toBeLessThan(TAX_PRIORITY.IIT!)
    expect(TAX_PRIORITY.IIT!).toBeLessThan(TAX_PRIORITY.CIT!)
    expect(TAX_PRIORITY.CIT!).toBeLessThan(TAX_PRIORITY.STAMP!)
    expect(TAX_PRIORITY.STAMP!).toBeLessThan(TAX_PRIORITY.SURTAX!)

    const input = [
      { id: 'surtax', taxType: 'SURTAX' },
      { id: 'stamp', taxType: 'STAMP' },
      { id: 'vat-1', taxType: 'VAT' },
      { id: 'other', taxType: 'OTHER' },
      { id: 'iit', taxType: 'IIT' },
      { id: 'cit', taxType: 'CIT' },
      { id: 'vat-2', taxType: 'VAT' },
    ]
    const ordered = sortFilingTasksForAutomation(input)
    expect(ordered.map((t) => t.id)).toEqual([
      'vat-1',
      'vat-2',
      'iit',
      'cit',
      'stamp',
      'surtax',
      'other',
    ])
    // 不就地改调用方数组
    expect(input.map((t) => t.id)).toEqual([
      'surtax',
      'stamp',
      'vat-1',
      'other',
      'iit',
      'cit',
      'vat-2',
    ])
  })
})

describe('报税自动化手工税种取数路径', () => {
  it('有确定性取数器的税种走自动取数', () => {
    expect(
      resolveAutomationDerivationPath({ taxType: 'VAT', taxableBase: null, taxAmount: null }),
    ).toBe('auto')
    expect(
      resolveAutomationDerivationPath({ taxType: 'IIT', taxableBase: '100.00', taxAmount: '10.00' }),
    ).toBe('auto')
  })

  it('无确定性取数器:金额齐备则按手工金额直接编表,缺任一金额则继续等录入', () => {
    expect(
      resolveAutomationDerivationPath({
        taxType: 'CONSUMPTION',
        taxableBase: '1000.00',
        taxAmount: '100.00',
      }),
    ).toBe('manual_ready')
    expect(
      resolveAutomationDerivationPath({
        taxType: 'OTHER',
        taxableBase: '1000.00',
        taxAmount: null,
      }),
    ).toBe('manual_required')
    expect(
      resolveAutomationDerivationPath({
        taxType: 'OTHER',
        taxableBase: '  ',
        taxAmount: '10.00',
      }),
    ).toBe('manual_required')
  })
})

describe('报税自动化单一实现', () => {
  it('后台守护与按需接口导出的是同一个函数', () => {
    expect(workerRunFinTaxAutomationOnce).toBe(runFinTaxAutomationOnce)
  })

  it('补制缴税凭证日期优先取官方缴款回执时间,其次任务更新时间', () => {
    expect(
      resolvePaidDateOf({
        receiptPayload: { officialPayment: { at: '2026-04-10T08:30:00+08:00' } },
        updatedAt: new Date('2026-05-01T10:00:00+08:00'),
      }),
    ).toBe('2026-04-10')
    expect(
      resolvePaidDateOf({
        receiptPayload: {},
        updatedAt: new Date('2026-05-01T10:00:00+08:00'),
      }),
    ).toBe('2026-05-01')
    expect(
      resolvePaidDateOf({ receiptPayload: { officialPayment: { at: 'bad' } }, updatedAt: null }),
    ).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('自动化结果可读取申报表自动复核摘要', () => {
    expect(autoCheckBriefOf({ autoCheck: { ok: false, errorCount: 2, warningCount: 1 } })).toEqual({
      ok: false,
      errorCount: 2,
      warningCount: 1,
    })
    expect(autoCheckBriefOf({})).toBeNull()
    expect(autoCheckBriefOf(null)).toBeNull()
  })
})

describe('报税自动化计提/结转凭证补制计划', () => {
  it('按税种区分税金计提与增值税结转,不支持的税种不补制', () => {
    expect(
      accrualBackfillKindOf({
        ledgerId: 'ledger-1',
        taxType: 'STAMP',
        status: 'computed',
        taxAmount: '100.00',
      }),
    ).toBe('accrual')
    expect(
      accrualBackfillKindOf({
        ledgerId: 'ledger-1',
        taxType: 'CIT',
        status: 'drafted',
        taxAmount: '200.00',
      }),
    ).toBe('accrual')
    expect(
      accrualBackfillKindOf({
        ledgerId: 'ledger-1',
        taxType: 'SURTAX',
        status: 'accepted',
        taxAmount: '12.34',
      }),
    ).toBe('accrual')
    expect(
      accrualBackfillKindOf({
        ledgerId: 'ledger-1',
        taxType: 'VAT',
        status: 'submitted',
        taxAmount: '300.00',
      }),
    ).toBe('vat_transfer')
    expect(
      accrualBackfillKindOf({
        ledgerId: 'ledger-1',
        taxType: 'IIT',
        status: 'computed',
        taxAmount: '50.00',
      }),
    ).toBeNull()
  })

  it('未绑账套、状态未到或税额非正的任务不补制', () => {
    const base = { taxType: 'STAMP', status: 'computed', taxAmount: '10.00' }
    expect(accrualBackfillKindOf({ ...base, ledgerId: null })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: undefined })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: 'l1', status: 'pending' })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: 'l1', status: 'rejected' })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: 'l1', taxAmount: '0.00' })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: 'l1', taxAmount: null })).toBeNull()
    expect(accrualBackfillKindOf({ ...base, ledgerId: 'l1', taxAmount: 'bad' })).toBeNull()
  })

  it('已有同任务凭证标记已入账,缺失的生成补制项并保留 sourceRef 口径', () => {
    const plan = planAccrualBackfill(
      [
        {
          id: 'task-stamp',
          ledgerId: 'ledger-1',
          taxType: 'STAMP',
          status: 'computed',
          taxAmount: '100.00',
        },
        {
          id: 'task-vat',
          ledgerId: 'ledger-1',
          taxType: 'VAT',
          status: 'drafted',
          taxAmount: '300.00',
        },
        {
          id: 'task-iit',
          ledgerId: 'ledger-1',
          taxType: 'IIT',
          status: 'computed',
          taxAmount: '50.00',
        },
      ],
      ['tax-accrual:task-stamp'],
    )
    expect(plan).toEqual([
      {
        taskId: 'task-stamp',
        ledgerId: 'ledger-1',
        kind: 'accrual',
        sourceRef: 'tax-accrual:task-stamp',
        alreadyBooked: true,
      },
      {
        taskId: 'task-vat',
        ledgerId: 'ledger-1',
        kind: 'vat_transfer',
        sourceRef: 'tax-vat-transfer:task-vat',
        alreadyBooked: false,
      },
    ])
  })
})
