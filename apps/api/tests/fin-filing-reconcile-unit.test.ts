// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  RECONCILE_TOLERANCE_CENTS,
  assertReconcilePassed,
  comparePrefill,
  readReconcile,
  type ReconcileResult,
} from '../src/services/fin-accounting/filing-reconcile-service.js'

/**
 * 申报表 · 税局预填比对单测(2026-12-08 立)。
 * 只测纯口径:分整数比较、容差 1 分、复核闸门。不连库。
 */

const okResult: ReconcileResult = {
  ok: true,
  mode: 'amount',
  systemAmountCents: 123_456,
  platformAmountCents: 123_456,
  diffCents: 0,
  toleranceCents: RECONCILE_TOLERANCE_CENTS,
  source: 'etax',
  note: null,
  at: '2026-12-08T00:00:00.000Z',
  by: 'u1',
}

describe('comparePrefill:分整数比较', () => {
  it('完全一致通过', () => {
    expect(comparePrefill(123_456, 123_456)).toEqual({ ok: true, diffCents: 0 })
  })

  it('差 1 分(容差内)通过', () => {
    expect(comparePrefill(123_456, 123_455)).toEqual({ ok: true, diffCents: 1 })
    expect(comparePrefill(123_456, 123_457)).toEqual({ ok: true, diffCents: -1 })
  })

  it('差 2 分即不一致,并给出带符号差额', () => {
    expect(comparePrefill(123_456, 123_454)).toEqual({ ok: false, diffCents: 2 })
    expect(comparePrefill(100, 300)).toEqual({ ok: false, diffCents: -200 })
  })

  it('容差常量为 1 分', () => {
    expect(RECONCILE_TOLERANCE_CENTS).toBe(1)
  })
})

describe('readReconcile:历史载荷解析', () => {
  it('空载荷返回 null', () => {
    expect(readReconcile(null)).toBeNull()
    expect(readReconcile({})).toBeNull()
  })

  it('形状不对返回 null(不把脏数据当结论)', () => {
    expect(readReconcile({ reconcile: { ok: 'yes', mode: 'amount' } })).toBeNull()
    expect(readReconcile({ reconcile: { ok: true, mode: 'weird' } })).toBeNull()
  })

  it('正常结果可回读', () => {
    const r = readReconcile({ reconcile: okResult })
    expect(r).toMatchObject({ ok: true, mode: 'amount', systemAmountCents: 123_456 })
  })
})

describe('assertReconcilePassed:复核闸门', () => {
  it('没做过比对 → 拒绝并点名先做比对', () => {
    expect(() => assertReconcilePassed({})).toThrowError(/先做税局预填数比对/)
  })

  it('比对不一致 → 拒绝并点出差额', () => {
    const bad: ReconcileResult = {
      ...okResult,
      ok: false,
      platformAmountCents: 123_000,
      diffCents: 456,
    }
    expect(() => assertReconcilePassed({ reconcile: bad })).toThrowError(/不能通过/)
  })

  it('比对通过 → 放行', () => {
    expect(assertReconcilePassed({ reconcile: okResult })).toMatchObject({ ok: true })
  })

  it('人工核对承诺(manual_attest)也算通过,但必须带说明', () => {
    const manual: ReconcileResult = {
      ...okResult,
      mode: 'manual_attest',
      platformAmountCents: null,
      diffCents: null,
      note: '平台无预填,已对照页面逐项核对',
    }
    expect(assertReconcilePassed({ reconcile: manual })).toMatchObject({ ok: true })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
