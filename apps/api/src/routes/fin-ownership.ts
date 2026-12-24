// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 财务域「平台共用、数据各自独立」的访问闸与归属校验（2026-12-17 立）。
 *
 * 背景：
 *   - 之前财务代账每条路由都挂 finance:ledger:view/manage 权限点，全库只有测试角色持有，
 *     普通平台用户调用一律 403；数据查询也不按人过滤，谁有权限谁能看全部客户。
 *   - 现在收口成一份闸门，挂在两个财务路由插件上（fin-accounting / fin-tax-routes）：
 *     1) 登录即可进入财务域（人用 JWT 或内部服务票，语义与既有 requireAnyPermission 一致）；
 *     2) 管理员（roleId>=1）不做归属过滤，看全量；
 *     3) 普通登录用户只允许访问「本人创建的客户」及挂在它们下面的账套/凭证/发票/银行/资产/税务数据，
 *        越权访问一律 403 FIN_SCOPE_FORBIDDEN（不暴露资源是否存在）；
 *     4) 列表/看板类接口无法从参数判断归属，由路由把 finOwnerId(request) 传进服务层过滤。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { and, eq, inArray } from 'drizzle-orm'

import { db } from '../db/index.js'
import { AppError } from '../errors/AppError.js'
import { authenticate } from '../plugins/auth.js'
import { checkInternalServiceToken, hasInternalServiceToken } from '../plugins/internal-service-token.js'
import { isJwtSystemAdmin } from '../plugins/require-permission.js'
import { error as errorResponse } from '../utils/response.js'
import { toUserFriendlyMessage } from '@ihui/shared'
import {
  finBankStatement,
  finClient,
  finFilingReturn,
  finFilingTask,
  finFixedAsset,
  finInvoice,
  finLedger,
  finTaxProfile,
  finVoucher,
} from '@ihui/database'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function forbidden(): AppError {
  return new AppError('无权访问该数据', 403, 'FIN_SCOPE_FORBIDDEN')
}

/**
 * 归属过滤用的登录用户 ID：管理员返回 null（不限归属），其余一律返回本人 userId。
 * 须在 finGuard 鉴权通过之后调用。
 */
export function finOwnerId(request: FastifyRequest): string | null {
  if (isJwtSystemAdmin(request)) return null
  return request.userId ?? null
}

/** 财务域统一准入闸：鉴权 + 按路由归属校验（挂为插件级 preHandler）。 */
export async function finGuard(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await authenticate(request)
  } catch (e) {
    if (hasInternalServiceToken(request)) {
      const ok = await checkInternalServiceToken(request, reply)
      if (!ok) return
    } else {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply
        .status(statusCode)
        .send({ code: statusCode, message: toUserFriendlyMessage(e) || 'Authentication required' })
    }
  }
  if (!request.userId) {
    return reply.status(401).send({ code: 401, message: '请先登录' })
  }
  try {
    await enforceFinRouteOwnership(request)
  } catch (e) {
    if (e instanceof AppError) {
      return reply.status(e.statusCode).send(errorResponse(e.statusCode, e.message, e.errorCode))
    }
    throw e
  }
}

// ============================ 归属断言 ============================

async function assertClientOwned(ownerId: string, clientId: string): Promise<void> {
  if (!UUID_RE.test(clientId)) throw forbidden()
  const [row] = await db
    .select({ id: finClient.id })
    .from(finClient)
    .where(and(eq(finClient.id, clientId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertLedgerOwned(ownerId: string, ledgerId: string): Promise<void> {
  if (!UUID_RE.test(ledgerId)) throw forbidden()
  const [row] = await db
    .select({ id: finLedger.id })
    .from(finLedger)
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(eq(finLedger.id, ledgerId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertLedgerIdsOwned(ownerId: string, ledgerIds: string[]): Promise<void> {
  const ids = Array.from(new Set(ledgerIds))
  if (ids.length === 0) return
  if (ids.some((id) => !UUID_RE.test(id))) throw forbidden()
  const rows = await db
    .select({ id: finLedger.id })
    .from(finLedger)
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(inArray(finLedger.id, ids), eq(finClient.createdBy, ownerId)))
  if (rows.length !== ids.length) throw forbidden()
}

async function assertVoucherOwned(ownerId: string, voucherId: string): Promise<void> {
  if (!UUID_RE.test(voucherId)) throw forbidden()
  const [row] = await db
    .select({ id: finVoucher.id })
    .from(finVoucher)
    .innerJoin(finLedger, eq(finVoucher.ledgerId, finLedger.id))
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(eq(finVoucher.id, voucherId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertInvoiceOwned(ownerId: string, invoiceId: string): Promise<void> {
  if (!UUID_RE.test(invoiceId)) throw forbidden()
  const [row] = await db
    .select({ id: finInvoice.id })
    .from(finInvoice)
    .innerJoin(finLedger, eq(finInvoice.ledgerId, finLedger.id))
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(eq(finInvoice.id, invoiceId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertStatementOwned(ownerId: string, statementId: string): Promise<void> {
  if (!UUID_RE.test(statementId)) throw forbidden()
  const [row] = await db
    .select({ id: finBankStatement.id })
    .from(finBankStatement)
    .innerJoin(finLedger, eq(finBankStatement.ledgerId, finLedger.id))
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(eq(finBankStatement.id, statementId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertStatementIdsOwned(ownerId: string, statementIds: string[]): Promise<void> {
  const ids = Array.from(new Set(statementIds))
  if (ids.length === 0) return
  if (ids.some((id) => !UUID_RE.test(id))) throw forbidden()
  const rows = await db
    .select({ id: finBankStatement.id })
    .from(finBankStatement)
    .innerJoin(finLedger, eq(finBankStatement.ledgerId, finLedger.id))
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(inArray(finBankStatement.id, ids), eq(finClient.createdBy, ownerId)))
  if (rows.length !== ids.length) throw forbidden()
}

async function assertAssetOwned(ownerId: string, assetId: string): Promise<void> {
  if (!UUID_RE.test(assetId)) throw forbidden()
  const [row] = await db
    .select({ id: finFixedAsset.id })
    .from(finFixedAsset)
    .innerJoin(finLedger, eq(finFixedAsset.ledgerId, finLedger.id))
    .innerJoin(finClient, eq(finLedger.clientId, finClient.id))
    .where(and(eq(finFixedAsset.id, assetId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertTaxProfileOwned(ownerId: string, profileId: string): Promise<void> {
  if (!UUID_RE.test(profileId)) throw forbidden()
  const [row] = await db
    .select({ id: finTaxProfile.id })
    .from(finTaxProfile)
    .innerJoin(finClient, eq(finTaxProfile.clientId, finClient.id))
    .where(and(eq(finTaxProfile.id, profileId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertFilingTaskOwned(ownerId: string, taskId: string): Promise<void> {
  if (!UUID_RE.test(taskId)) throw forbidden()
  const [row] = await db
    .select({ id: finFilingTask.id })
    .from(finFilingTask)
    .innerJoin(finClient, eq(finFilingTask.clientId, finClient.id))
    .where(and(eq(finFilingTask.id, taskId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

async function assertFilingTaskIdsOwned(ownerId: string, taskIds: string[]): Promise<void> {
  const ids = Array.from(new Set(taskIds))
  if (ids.length === 0) return
  if (ids.some((id) => !UUID_RE.test(id))) throw forbidden()
  const rows = await db
    .select({ id: finFilingTask.id })
    .from(finFilingTask)
    .innerJoin(finClient, eq(finFilingTask.clientId, finClient.id))
    .where(and(inArray(finFilingTask.id, ids), eq(finClient.createdBy, ownerId)))
  if (rows.length !== ids.length) throw forbidden()
}

async function assertFilingReturnOwned(ownerId: string, returnId: string): Promise<void> {
  if (!UUID_RE.test(returnId)) throw forbidden()
  const [row] = await db
    .select({ id: finFilingReturn.id })
    .from(finFilingReturn)
    .innerJoin(finClient, eq(finFilingReturn.clientId, finClient.id))
    .where(and(eq(finFilingReturn.id, returnId), eq(finClient.createdBy, ownerId)))
    .limit(1)
  if (!row) throw forbidden()
}

// ============================ 路由归属分派 ============================

function routePath(request: FastifyRequest): string {
  const raw = request.routeOptions?.url || request.url.split('?')[0] || '/'
  return raw.replace(/^\/api\/fin-accounting/, '') || '/'
}

function stringList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

/**
 * 按「路由模式」分派归属校验（非管理员才走到这里）。
 * 新增财务路由必须在下方有对应分支并在单测里登记，否则一律 403 FIN_SCOPE_UNCOVERED（默认拒绝）。
 */
async function enforceFinRouteOwnership(request: FastifyRequest): Promise<void> {
  const ownerId = finOwnerId(request)
  if (!ownerId) return

  const path = routePath(request)
  const params = (request.params ?? {}) as Record<string, string>
  const body = (request.body && typeof request.body === 'object' ? request.body : {}) as Record<
    string,
    unknown
  >

  // 全局批处理 / 到期提醒：影响全部客户，只给管理员
  if (path === '/filing-calendar/backfill' || path === '/filing/deadlines/remind') {
    throw new AppError('该操作仅管理员可用', 403, 'FIN_SCOPE_ADMIN_ONLY')
  }

  if (path === '/clients') return // GET 列表由 handler 过滤；POST 建档 created_by 落本人
  if (path.startsWith('/clients/')) {
    if (params.id) await assertClientOwned(ownerId, params.id)
    if (path.endsWith('/filing-calendar') || path.endsWith('/bind-ledger')) {
      if (typeof body.ledgerId === 'string' && body.ledgerId) {
        await assertLedgerOwned(ownerId, body.ledgerId)
      }
    }
    return
  }

  if (path === '/ledgers') {
    if (request.method === 'POST') {
      const clientId = typeof body.clientId === 'string' ? body.clientId : ''
      await assertClientOwned(ownerId, clientId)
    }
    return
  }
  if (path.startsWith('/ledgers/')) {
    if (params.id) await assertLedgerOwned(ownerId, params.id)
    return
  }
  if (path.startsWith('/vouchers/')) {
    if (params.id) await assertVoucherOwned(ownerId, params.id)
    return
  }
  if (path.startsWith('/assets/')) {
    if (params.assetId) await assertAssetOwned(ownerId, params.assetId)
    return
  }
  if (path === '/bulk/close-period') {
    await assertLedgerIdsOwned(ownerId, stringList(body.ledgerIds))
    return
  }
  if (path.startsWith('/invoices/')) {
    if (params.id) await assertInvoiceOwned(ownerId, params.id)
    return
  }
  if (path === '/statements/attach') {
    if (typeof body.voucherId === 'string' && body.voucherId) {
      await assertVoucherOwned(ownerId, body.voucherId)
    }
    await assertStatementIdsOwned(ownerId, stringList(body.statementIds))
    return
  }
  if (path.startsWith('/statements/')) {
    if (params.id) await assertStatementOwned(ownerId, params.id)
    return
  }
  if (path.startsWith('/tax-profiles/')) {
    if (params.id) await assertTaxProfileOwned(ownerId, params.id)
    return
  }
  if (
    path === '/filing-tasks' ||
    path === '/filing/deadlines' ||
    path === '/filing/summary' ||
    path === '/filing/returns' ||
    path === '/tax/filing-history' ||
    path === '/filing/prep-board' ||
    path === '/filing/history-reconcile' ||
    path === '/filing/coverage-check'
  ) {
    return // 列表/看板：handler 把 finOwnerId 传进服务层过滤
  }
  if (path === '/filing/history-reconcile/close-loop') {
    // 指定客户必须归属本人;不指定时 handler 只处理本人名下客户(ownerUserId 过滤)
    if (typeof body.clientId === 'string' && body.clientId) {
      await assertClientOwned(ownerId, body.clientId)
    }
    return
  }
  if (path === '/filing-tasks/bulk-mark-zero' || path === '/filing-tasks/bulk-derive') {
    await assertFilingTaskIdsOwned(ownerId, stringList(body.taskIds))
    return
  }
  if (
    path === '/filing-tasks/payment-official/batch-run' ||
    path === '/filing-tasks/certificate-official/batch-run'
  ) {
    // 指定客户必须归属本人;不指定时服务层按 ownerUserId 只筛本人名下客户的申报任务
    if (typeof body.clientId === 'string' && body.clientId) {
      await assertClientOwned(ownerId, body.clientId)
    }
    return
  }
  if (path.startsWith('/filing-tasks/')) {
    if (params.id) await assertFilingTaskOwned(ownerId, params.id)
    return
  }
  if (path === '/filing/returns/summary') {
    const q = (request.query ?? {}) as { taskId?: string }
    if (typeof q.taskId === 'string' && q.taskId) await assertFilingTaskOwned(ownerId, q.taskId)
    return
  }
  if (path === '/filing/returns/official/batch-run') {
    // 指定客户必须归属本人;不指定时服务层按 ownerUserId 只筛本人名下客户的申报表
    if (typeof body.clientId === 'string' && body.clientId) {
      await assertClientOwned(ownerId, body.clientId)
    }
    return
  }
  if (path === '/filing/returns/generate') {
    const taskId = typeof body.taskId === 'string' ? body.taskId : ''
    await assertFilingTaskOwned(ownerId, taskId)
    return
  }
  if (path.startsWith('/filing/returns/')) {
    if (params.id) await assertFilingReturnOwned(ownerId, params.id)
    return
  }

  throw new AppError('该接口暂未开放', 403, 'FIN_SCOPE_UNCOVERED')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠