// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  reconcileFilingHistory,
  type ReconcileHistoryLite,
  type ReconcileTaskLite,
} from '../src/services/fin-accounting/filing-history-reconcile-service.js'

/**
 * 税局申报历史 ↔ 平台申报任务 对账单测(2026-12-24 立)。
 * 只测纯口径:同期同税种匹配、金额容差、多记录歧义、查无记录、仅税局有记录。不连库。
 */

function task(over: Partial<ReconcileTaskLite> = {}): ReconcileTaskLite {
  return {
    id: 'task-1',
    clientId: 'client-1',
    taxType: 'VAT',
    period: '2026-11',
    status: 'drafted',
    taxAmount: '100.00',
    ...over,
  }
}

function history(over: Partial<ReconcileHistoryLite> = {}): ReconcileHistoryLite {
  return {
    id: 'h-1',
    clientId: 'client-1',
    externalId: 'ext-1',
    taxType: 'VAT',
    period: '2026-11',
    declaredAt: '2026-12-10',
    declaredTax: '100.00',
    formCode: 'VAT001',
    formName: '增值税及附加税费申报表',
    ...over,
  }
}

describe('reconcileFilingHistory:匹配与结论', () => {
  it('税局有记录、金额一致、平台未受理 → closeable', () => {
    const r = reconcileFilingHistory({ tasks: [task()], history: [history()] })
    expect(r.items[0]!.verdict).toBe('closeable')
    expect(r.items[0]!.historyTaxAmount).toBe('100.00')
    expect(r.items[0]!.matchedHistory[0]!.externalId).toBe('ext-1')
    expect(r.summary.closeable).toBe(1)
  })

  it('平台已受理且税局一致 → synced', () => {
    const r = reconcileFilingHistory({
      tasks: [task({ status: 'accepted' })],
      history: [history()],
    })
    expect(r.items[0]!.verdict).toBe('synced')
    expect(r.summary.synced).toBe(1)
  })

  it('差 1 分(容差内)仍可闭环,差 2 分判 amount_mismatch', () => {
    const within = reconcileFilingHistory({
      tasks: [task({ taxAmount: '100.01' })],
      history: [history({ declaredTax: '100.00' })],
    })
    expect(within.items[0]!.verdict).toBe('closeable')

    const over = reconcileFilingHistory({
      tasks: [task({ taxAmount: '100.02' })],
      history: [history({ declaredTax: '100.00' })],
    })
    expect(over.items[0]!.verdict).toBe('amount_mismatch')
    expect(over.summary.amountMismatch).toBe(1)
    expect(over.items[0]!.reason).toContain('100.02')
  })

  it('同期同税种多条税局记录、金额相同(主表+附表)→ 仍可闭环', () => {
    const r = reconcileFilingHistory({
      tasks: [task()],
      history: [history(), history({ id: 'h-2', externalId: 'ext-2' })],
    })
    expect(r.items[0]!.verdict).toBe('closeable')
    expect(r.items[0]!.historyCount).toBe(2)
  })

  it('同期同税种多条记录且金额不唯一 → ambiguous,不自动闭环', () => {
    const r = reconcileFilingHistory({
      tasks: [task({ taxType: 'SURTAX', taxAmount: '12.00' })],
      history: [
        history({ taxType: 'SURTAX', declaredTax: '7.00' }),
        history({ id: 'h-2', externalId: 'ext-2', taxType: 'SURTAX', declaredTax: '5.00' }),
      ],
    })
    expect(r.items[0]!.verdict).toBe('ambiguous')
    expect(r.summary.ambiguous).toBe(1)
  })

  it('平台已提交/受理但税局查无记录 → missing_in_tax', () => {
    const r = reconcileFilingHistory({
      tasks: [task({ status: 'submitted' })],
      history: [],
    })
    expect(r.items[0]!.verdict).toBe('missing_in_tax')
    expect(r.summary.missingInTax).toBe(1)
  })

  it('平台未报、税局也无记录 → unfiled(正常待办)', () => {
    const r = reconcileFilingHistory({ tasks: [task({ status: 'pending' })], history: [] })
    expect(r.items[0]!.verdict).toBe('unfiled')
    expect(r.summary.unfiled).toBe(1)
  })

  it('税局记录申报额为空:平台应纳为 0 视为一致,非 0 判不一致', () => {
    const zero = reconcileFilingHistory({
      tasks: [task({ taxAmount: '0.00' })],
      history: [history({ declaredTax: null })],
    })
    expect(zero.items[0]!.verdict).toBe('closeable')

    const nonZero = reconcileFilingHistory({
      tasks: [task({ taxAmount: '50.00' })],
      history: [history({ declaredTax: null })],
    })
    expect(nonZero.items[0]!.verdict).toBe('amount_mismatch')
  })

  it('金额字段非法 → ambiguous,不猜', () => {
    const r = reconcileFilingHistory({
      tasks: [task()],
      history: [history({ declaredTax: 'abc' })],
    })
    expect(r.items[0]!.verdict).toBe('ambiguous')
  })

  it('不同税种/不同期间不互相匹配', () => {
    const r = reconcileFilingHistory({
      tasks: [task({ taxType: 'CIT', period: '2026-Q3' })],
      history: [history({ taxType: 'VAT', period: '2026-11' })],
    })
    expect(r.items[0]!.verdict).toBe('unfiled')
    expect(r.summary.historyOnly).toBe(1)
  })

  it('仅税局有记录(接账前/无平台任务)→ historyOnly', () => {
    const r = reconcileFilingHistory({
      tasks: [],
      history: [
        history(),
        history({ id: 'h-2', externalId: 'ext-2', formName: '增值税及附加税费申报表(附列资料一)' }),
      ],
    })
    expect(r.historyOnly).toHaveLength(1)
    expect(r.historyOnly[0]!.taxType).toBe('VAT')
    expect(r.historyOnly[0]!.period).toBe('2026-11')
    expect(r.historyOnly[0]!.forms).toHaveLength(2)
  })
})