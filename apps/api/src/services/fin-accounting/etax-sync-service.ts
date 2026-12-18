// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局自动取数落库(2026-12-17 立)。
 *
 * 把 etax-pull 规范化后的税种核定幂等地写进 fin_tax_profile:
 *   - 同 (客户, 税种) 已有 active 核定且口径一致 → 不动(不产生 id 漂移,申报任务不受影响);
 *   - 口径有变化 → 原地更新;
 *   - 还没有 → 新增一条 active。
 * 不自动停用平台里人工维护的其它税种 —— 取数只补「税局确实核定了的」,不替人做删除决定。
 */

import { and, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finClient, finTaxFilingHistory, finTaxProfile, users, type FinTaxFilingHistory } from '@ihui/database'
import type { TaxCredentials } from '../tax-session-vault.js'
import type { EtaxFilingRecord, EtaxTaxProfile } from './etax-pull.js'

export interface EtaxSyncCounts {
  created: number
  updated: number
  unchanged: number
}

function sameDate(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? null) === (b ?? null)
}

/** 幂等同步某个客户的税种核定;返回新增/更新/未变条数。 */
export async function syncEtaxTaxProfiles(
  clientId: string,
  profiles: EtaxTaxProfile[],
): Promise<EtaxSyncCounts> {
  const counts: EtaxSyncCounts = { created: 0, updated: 0, unchanged: 0 }
  const rows = await db
    .select()
    .from(finTaxProfile)
    .where(
      and(
        eq(finTaxProfile.clientId, clientId),
        eq(finTaxProfile.status, 'active'),
        isNull(finTaxProfile.deletedAt),
      ),
    )

  for (const p of profiles) {
    const existing = rows.find((r) => r.taxType === p.taxType)
    const rate = p.rate === null ? null : p.rate.toFixed(4)
    if (!existing) {
      await db.insert(finTaxProfile).values({
        clientId,
        taxType: p.taxType,
        collectionMethod: p.collectionMethod,
        filingCycle: p.filingCycle,
        dueMonthOffset: 1,
        dueDay: 15,
        rate: rate ?? '0.0000',
        effectiveFrom: p.effectiveFrom,
        effectiveTo: p.effectiveTo,
        remark: p.remark,
        status: 'active',
      })
      counts.created += 1
      continue
    }
    const nextRate = rate ?? Number(existing.rate).toFixed(4)
    const changed =
      existing.collectionMethod !== p.collectionMethod ||
      existing.filingCycle !== p.filingCycle ||
      !sameDate(existing.effectiveFrom, p.effectiveFrom) ||
      !sameDate(existing.effectiveTo, p.effectiveTo) ||
      Number(existing.rate).toFixed(4) !== Number(nextRate).toFixed(4) ||
      (existing.remark ?? null) !== (p.remark || null)
    if (!changed) {
      counts.unchanged += 1
      continue
    }
    await db
      .update(finTaxProfile)
      .set({
        collectionMethod: p.collectionMethod,
        filingCycle: p.filingCycle,
        rate: nextRate,
        effectiveFrom: p.effectiveFrom,
        effectiveTo: p.effectiveTo,
        remark: p.remark,
        updatedAt: new Date(),
      })
      .where(eq(finTaxProfile.id, existing.id))
    counts.updated += 1
  }
  return counts
}

export type ClientForSession =
  | { ok: true; clientId: string; matchedBy: 'taxNo' | 'owner' }
  | { ok: false; reason: string }

/**
 * 一条税局会话对应哪个客户(账套归属):
 *   1) 会话凭据里带纳税人识别号 → 按税号精确匹配客户;
 *   2) 否则按会话归属人:admin 或 user:<userId> 名下「唯一」的客户;
 *      名下有 0 个或多个客户时不猜,交回人工。
 */
export async function resolveClientForVaultSession(
  accountKey: string,
  creds: TaxCredentials,
): Promise<ClientForSession> {
  const nsrsbh = (creds.nsrsbh || '').trim()
  if (nsrsbh) {
    const hit = await db
      .select({ id: finClient.id })
      .from(finClient)
      .where(and(eq(finClient.taxNo, nsrsbh), isNull(finClient.deletedAt)))
      .limit(1)
    if (hit[0]) return { ok: true, clientId: hit[0].id, matchedBy: 'taxNo' }
  }
  let ownerId: string | null = null
  if (accountKey.startsWith('user:')) ownerId = accountKey.slice(5)
  else if (accountKey === 'admin') {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, 'admin'))
      .limit(2)
    if (rows.length === 1) ownerId = rows[0]!.id
  }
  if (!ownerId) return { ok: false, reason: '无法确定这条税局会话归属哪个账号' }
  const owned = await db
    .select({ id: finClient.id, name: finClient.name })
    .from(finClient)
    .where(and(eq(finClient.createdBy, ownerId), isNull(finClient.deletedAt)))
    .limit(3)
  if (owned.length === 1) return { ok: true, clientId: owned[0]!.id, matchedBy: 'owner' }
  if (owned.length === 0) return { ok: false, reason: '该账号名下还没有客户档案,先用税号建客户' }
  return { ok: false, reason: '该账号名下有多个客户,无法凭会话确定归属(需在会话里带税号)' }
}

/**
 * 幂等写入申报历史:按 (clientId, externalId) 去重,已存在的记录本轮不再改写。
 * 返回本次新落库的条数。
 */
export async function syncEtaxFilingHistory(
  clientId: string,
  records: EtaxFilingRecord[],
): Promise<{ inserted: number }> {
  if (!records.length) return { inserted: 0 }
  let inserted = 0
  // 分批插,避免一次占满参数位(税局历史可能很多年几百上千条)
  for (let i = 0; i < records.length; i += 200) {
    const chunk = records.slice(i, i + 200)
    const rows = await db
      .insert(finTaxFilingHistory)
      .values(
        chunk.map((r) => ({
          clientId,
          externalId: r.externalId,
          taxType: r.taxType,
          period: r.period,
          periodStart: r.periodStart || null,
          periodEnd: r.periodEnd || null,
          declaredAt: r.declaredAt,
          formCode: r.formCode || null,
          formName: r.formName || null,
          declaredTax: r.declaredTax,
        })),
      )
      .onConflictDoNothing({ target: [finTaxFilingHistory.clientId, finTaxFilingHistory.externalId] })
      .returning({ id: finTaxFilingHistory.id })
    inserted += rows.length
  }
  return { inserted }
}

export interface FilingHistoryQuery {
  clientId?: string | undefined
  taxType?: string | undefined
  period?: string | undefined
  limit?: number | undefined
  offset?: number | undefined
  /** 归属过滤:传登录用户 ID 时只返回本人名下客户的申报历史;管理员不传即全量 */
  ownerUserId?: string | null | undefined
}

/** 查询税局申报历史(按申报日期倒序)。 */
export async function listEtaxFilingHistoryRecords(
  params: FilingHistoryQuery,
): Promise<{ list: FinTaxFilingHistory[]; total: number }> {
  const filters: SQL[] = []
  if (params.clientId) filters.push(eq(finTaxFilingHistory.clientId, params.clientId))
  if (params.taxType) filters.push(eq(finTaxFilingHistory.taxType, params.taxType))
  if (params.period) filters.push(eq(finTaxFilingHistory.period, params.period))
  if (params.ownerUserId) {
    filters.push(
      inArray(
        finTaxFilingHistory.clientId,
        db.select({ id: finClient.id }).from(finClient).where(eq(finClient.createdBy, params.ownerUserId)),
      ),
    )
  }
  const where = filters.length > 0 ? and(...filters) : undefined
  const limit = Math.min(params.limit ?? 100, 500)
  const offset = Math.max(params.offset ?? 0, 0)
  const list = await db
    .select()
    .from(finTaxFilingHistory)
    .where(where)
    .orderBy(desc(finTaxFilingHistory.periodStart), desc(finTaxFilingHistory.declaredAt))
    .limit(limit)
    .offset(offset)
  const [countRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(finTaxFilingHistory)
    .where(where)
  return { list, total: countRow?.n ?? 0 }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
