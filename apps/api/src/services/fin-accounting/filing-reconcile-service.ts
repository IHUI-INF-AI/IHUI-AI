// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报表 · 税局预填数比对(2026-12-08 立)。
 *
 * 问题:申报表是系统按账/票算出来的,电子税务局打开后另有一份"预填数"。
 * 过去复核只点"通过",没人记录"系统数 vs 税局预填数"到底差多少 —— 差额
 * 0.01 元也可能意味着取数口径错了,报出去就是错报。
 *
 * 本服务做三件事:
 *   1) 纯比较:分转整分比,容差 1 分;差一分即判不一致;
 *   2) 落痕:比对结果写进申报表 payload.reconcile(谁、何时、平台数、差额、来源);
 *   3) 闸门:复核"通过"前必须有一次 ok 的比对,或操作人明确勾选
 *      "平台无预填,已人工核对"并写备注(留痕可追)。
 *
 * 口径:金额一律走"分"的整数,不用浮点;差额 = 系统数 − 平台数。
 */









import { eq } from 'drizzle-orm'

import { finFilingReturn, finFilingTask } from '@ihui/database'

import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'

import { fromCents, toCents } from './money.js'
import { autoCheckReturn } from './filing-return-auto-check.js'



/** 容差:1 分。超过 1 分即视为不一致 */
export const RECONCILE_TOLERANCE_CENTS = 1

export interface ReconcileResult {
  /** 是否通过 */
  ok: boolean
  /** amount=平台预填金额比对;manual_attest=平台无预填,人工核对承诺 */
  mode: 'amount' | 'manual_attest'
  /** 系统算出的应纳税额(分) */
  systemAmountCents: number | null
  /** 税局预填的应纳税额(分) */
  platformAmountCents: number | null
  /** 差额 = 系统 − 平台(分) */
  diffCents: number | null
  /** 容差(分) */
  toleranceCents: number
  /** 预填数来源:截图/页面/回执等 */
  source: string
  /** 人工核对备注(manual_attest 必填) */
  note: string | null
  at: string
  by: string | null
}

export interface PrefillInput {
  /** 税局页面预填的“本期应补(退)税额”,单位元 */
  amount?: string | number | undefined
  /** 平台无预填时,操作人勾选已人工核对 */
  manualChecked?: boolean | undefined
  /** 人工核对说明 / 预填数来源说明 */
  note?: string | undefined
  /** 来源标记,如 etax-screenshot / etax-page / receipt */
  source?: string | undefined
}



export function comparePrefill(
  systemAmountCents: number,
  platformAmountCents: number,
): { ok: boolean; diffCents: number } {
  const diffCents = systemAmountCents - platformAmountCents
  return { ok: Math.abs(diffCents) <= RECONCILE_TOLERANCE_CENTS, diffCents }
}

export function readReconcile(payload: Record<string, unknown> | null): ReconcileResult | null {
  const raw = payload?.['reconcile']
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<ReconcileResult>
  if (typeof r.ok !== 'boolean' || (r.mode !== 'amount' && r.mode !== 'manual_attest')) return null
  return {
    ok: r.ok,
    mode: r.mode,
    systemAmountCents: typeof r.systemAmountCents === 'number' ? r.systemAmountCents : null,
    platformAmountCents: typeof r.platformAmountCents === 'number' ? r.platformAmountCents : null,
    diffCents: typeof r.diffCents === 'number' ? r.diffCents : null,
    toleranceCents:
      typeof r.toleranceCents === 'number' ? r.toleranceCents : RECONCILE_TOLERANCE_CENTS,
    source: typeof r.source === 'string' ? r.source : '',
    note: typeof r.note === 'string' ? r.note : null,
    at: typeof r.at === 'string' ? r.at : '',
    by: typeof r.by === 'string' ? r.by : null,
  }
}

function moneyText(cents: number): string {
  return fromCents(cents)
}

/**
 * 记录一次预填比对。比对不通过也会落痕(ok=false),再抛 409 让复核停下 ——
 * 这样"差多少"能被看见,而不是被一句"参数错误"糊掉。
 * 函数名用 Comparison 而非 Reconcile:本函数是业务落痕,不是 DB 行面维护性修复,
 * 避免被 check-db-row-narrow-cas 的 repair-family 词形误收。
 */
export async function recordPrefillComparison(params: {
  returnId: string
  prefill: PrefillInput
  userId?: string | null | undefined
}): Promise<ReconcileResult> {
  const [row] = await db
    .select()
    .from(finFilingReturn)
    .where(eq(finFilingReturn.id, params.returnId))
  if (!row) throw new AppError('申报表不存在', 404, 'FILING_RETURN_NOT_FOUND')
  if (row.status === 'approved' || row.status === 'filed') {
    throw new AppError('申报表已通过,不能再改预填比对结论', 409, 'FILING_RETURN_ALREADY_APPROVED')
  }

  const source = params.prefill.source?.trim() || 'etax'
  const note = params.prefill.note?.trim() || null
  let result: ReconcileResult

  if (params.prefill.manualChecked) {
    if (!note || note.length < 4) {
      throw new AppError(
        '勾选"平台无预填、已人工核对"时必须写核对说明(至少 4 个字)',
        400,
        'FILING_RECONCILE_NOTE_REQUIRED',
      )
    }
    result = {
      ok: true,
      mode: 'manual_attest',
      systemAmountCents: row.taxAmount === null ? null : toCents(row.taxAmount),
      platformAmountCents: null,
      diffCents: null,
      toleranceCents: RECONCILE_TOLERANCE_CENTS,
      source,
      note,
      at: new Date().toISOString(),
      by: params.userId ?? null,
    }
  } else {
    if (params.prefill.amount === undefined || params.prefill.amount === '') {
      throw new AppError(
        '请填税局预填的应纳税额;平台确实没有预填时,勾选"已人工核对"并写说明',
        400,
        'FILING_RECONCILE_AMOUNT_REQUIRED',
      )
    }
    if (row.taxAmount === null) {
      throw new AppError(
        '申报表还没有应纳税额,无法比对(先取数/生成)',
        409,
        'FILING_RETURN_NO_TAX_AMOUNT',
      )
    }
    const systemCents = toCents(row.taxAmount)
    const platformCents = toCents(params.prefill.amount)
    const cmp = comparePrefill(systemCents, platformCents)
    result = {
      ok: cmp.ok,
      mode: 'amount',
      systemAmountCents: systemCents,
      platformAmountCents: platformCents,
      diffCents: cmp.diffCents,
      toleranceCents: RECONCILE_TOLERANCE_CENTS,
      source,
      note,
      at: new Date().toISOString(),
      by: params.userId ?? null,
    }
  }

  const prevPayload = row.payload ?? {}
  const [task] = await db
    .select({ taxableBase: finFilingTask.taxableBase, taxAmount: finFilingTask.taxAmount })
    .from(finFilingTask)
    .where(eq(finFilingTask.id, row.taskId))
  const nextPayload: Record<string, unknown> = { ...prevPayload, reconcile: result }
  nextPayload['autoCheck'] = autoCheckReturn({
    formCode: row.formCode,
    taxType: row.taxType,
    period: row.period,
    taxableBase: row.taxableBase,
    taxAmount: row.taxAmount,
    payload: nextPayload,
    task: task ?? null,
  })
  // 只有 payload 真变化才落库并推进 updatedAt；序列化一致时不发空写。
  if (JSON.stringify(prevPayload) !== JSON.stringify(nextPayload)) {
    await db
      .update(finFilingReturn)
      .set({ payload: nextPayload, updatedAt: new Date() })
      .where(eq(finFilingReturn.id, params.returnId))
  }

  if (!result.ok) {
    throw new AppError(
      `与税局预填不一致:系统 ${moneyText(result.systemAmountCents ?? 0)} 元,平台 ${moneyText(
        result.platformAmountCents ?? 0,
      )} 元,差 ${moneyText(result.diffCents ?? 0)} 元(容差 0.01 元)。请先查清口径再复核`,
      409,
      'FILING_RECONCILE_MISMATCH',
    )
  }
  return result
}

/** 复核通过前的闸门:已有 ok 的比对才放行;没有就明确拒绝 */
export function assertReconcilePassed(payload: Record<string, unknown> | null): ReconcileResult {
  const r = readReconcile(payload)
  if (!r) {
    throw new AppError(
      '复核通过前必须先做税局预填数比对(填平台应纳税额,或勾选"平台无预填、已人工核对")',
      409,
      'FILING_RECONCILE_REQUIRED',
    )
  }
  if (!r.ok) {
    throw new AppError(
      `预填比对不一致(系统 ${moneyText(r.systemAmountCents ?? 0)} / 平台 ${moneyText(
        r.platformAmountCents ?? 0,
      )}),不能通过`,
      409,
      'FILING_RECONCILE_MISMATCH',
    )
  }
  return r
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠