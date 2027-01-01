// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 一次性审批与删除生命周期（R1 / 01 §6.4）。
 *
 * 关键纪律（与 approval_persistence 的 session/always 语义刻意不同）：
 * - 模型只能创建 pending 审批，不能直接删；
 * - 审批绑定 actor + definition + version + impactHash，执行前重跑预检；
 * - 审批 10 分钟过期，消费一次即失效，不存在"以后都允许"；
 * - 内置定义拒绝删除；软删保留 30 天才允许彻底删。
 */

import { failAgentRegistry as fail } from './agent-registry-errors.js'
import { createHash, randomBytes } from 'node:crypto'
import { and, desc, eq, gt, lte, or, sql } from 'drizzle-orm'
import { agentDefinitionVersions, agentDefinitions, agentManagementApprovals } from '@ihui/database'
import { type ApprovalStatus } from '@ihui/shared'
import { AppError } from '../errors/AppError.js'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import {
  canManageDefinition,
  findDefinitionOrThrow,
  isRegistryAdmin,
  rollbackUpdateFromSnapshot,
  toDefinitionView,
  writeDefinitionVersion,
  writeRegistryAudit,
  type AgentDefinitionView,
  type AgentRegistryActor,
} from './agent-registry-service.js'
import {
  buildPrecheckReport,
  precheckDefinitionDeletion,
  recheckBeforeExecution,
  verifyPrecheckToken,
  type PrecheckReport,
  type PrecheckResult,
} from './agent-registry-precheck-service.js'

const APPROVAL_TTL_MS = 10 * 60 * 1000
const DELETE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

interface AgentApprovalView {
  id: string
  action: 'delete' | 'purge' | 'rollback'
  status: ApprovalStatus
  definitionId: string | null
  definitionName: string
  definitionVersion: number
  impactSnapshot: Record<string, unknown>
  reason: string | null
  requestedAt: string
  decidedAt: string | null
  consumedAt: string | null
  expiresAt: string
  errorMessage: string | null
}

interface DeleteApprovalResult {
  approvalId: string
  status: 'pending'
  expiresAt: string
  impact: Record<string, unknown>
  auditId?: string
}

interface ApproveApprovalResult {
  approval: AgentApprovalView
  definition: AgentDefinitionView | null
  auditId: string
  purged?: boolean
}

/**
 * 读时派生过期状态（2026-12-13）。
 *
 * 为什么补：pending 行过了 expiresAt 之后，数据库里仍是 pending，而 approve 会直接
 * 抛 APPROVAL_EXPIRED。于是「待你确认」页和右栏计数照旧把这几条算作待办，
 * 用户点进去必然失败 —— 那是在拿假待办催人。这里不改库，只在读出时把已经过期的
 * pending 落成 expired，三处出口（列表 / 详情 / 计数）自动一致。
 */
function effectiveStatus(row: typeof agentManagementApprovals.$inferSelect): ApprovalStatus {
  if (row.status === 'pending' && row.expiresAt.getTime() <= Date.now()) return 'expired'
  return row.status
}

function toApprovalView(row: typeof agentManagementApprovals.$inferSelect): AgentApprovalView {
  return {
    id: row.id,
    action: row.action,
    status: effectiveStatus(row),
    definitionId: row.definitionId,
    definitionName: row.definitionName,
    definitionVersion: row.definitionVersion,
    impactSnapshot: row.impactSnapshot,
    reason: row.reason,
    requestedAt: row.requestedAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    consumedAt: row.consumedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt.toISOString(),
    errorMessage: row.errorMessage,
  }
}

async function loadApprovalOrThrow(
  id: string,
): Promise<typeof agentManagementApprovals.$inferSelect> {
  const rows = await db
    .select()
    .from(agentManagementApprovals)
    .where(eq(agentManagementApprovals.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) fail('APPROVAL_NOT_FOUND', '审批不存在')
  return row
}

/** 预检入口（带管理权校验）。返回报告 + 一次性 token。 */
export async function precheckDelete(
  actor: AgentRegistryActor,
  definitionId: string,
): Promise<PrecheckResult> {
  const definition = await findDefinitionOrThrow(definitionId)
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权预检该智能体定义')
  }
  if (definition.isBuiltin) fail('AGENT_PROTECTED', '内置定义不能删除')
  if (definition.status === 'deleted') fail('AGENT_DELETED', '定义已经是删除状态')
  return precheckDefinitionDeletion(definition, actor.userId)
}

/** 发起软删审批。只创建 pending，不执行删除。 */
export async function createDeleteApproval(
  actor: AgentRegistryActor,
  definitionId: string,
  precheckToken: string,
  reason: string | undefined,
): Promise<DeleteApprovalResult> {
  const definition = await findDefinitionOrThrow(definitionId)
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权删除该智能体定义')
  }
  if (definition.isBuiltin) fail('AGENT_PROTECTED', '内置定义不能删除')
  if (definition.status === 'deleted') fail('AGENT_DELETED', '定义已经是删除状态')

  const report = await buildPrecheckReport(definition)
  verifyPrecheckToken(precheckToken, actor.userId, report)
  if (report.blocking.length > 0) {
    fail('AGENT_DELETE_BLOCKED', '存在阻断项，不能发起删除')
  }

  const tokenHash = createHash('sha256').update(precheckToken).digest('hex')
  const expiresAt = new Date(Date.now() + APPROVAL_TTL_MS)
  const created = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(agentManagementApprovals)
      .values({
        definitionId: definition.id,
        definitionName: definition.name,
        definitionVersion: definition.version,
        action: 'delete',
        actorUserId: actor.userId,
        status: 'pending',
        precheckTokenHash: tokenHash,
        impactHash: report.impactHash.replace(/^sha256:/, ''),
        impactSnapshot: report as unknown as Record<string, unknown>,
        reason: reason ?? null,
        requestId: actor.requestId ?? null,
        traceId: actor.traceId ?? null,
        ip: actor.ip ?? null,
        userAgent: actor.userAgent ?? null,
        expiresAt,
      })
      .returning()
    const approval = inserted[0]
    if (!approval) fail('AGENT_INTERNAL_ERROR', '创建审批后未返回行')

    const auditId = await writeRegistryAudit(
      actor,
      'agent.definition.delete_requested',
      definition,
      'success',
      {
        approvalId: approval.id,
        impactHash: report.impactHash,
      },
      tx,
    )
    return { approval, auditId }
  })
  return {
    approvalId: created.approval.id,
    status: 'pending',
    expiresAt: created.approval.expiresAt.toISOString(),
    impact: report as unknown as Record<string, unknown>,
    auditId: created.auditId,
  }
}

function purgeImpactHash(
  report: PrecheckReport,
  versions: Array<typeof agentDefinitionVersions.$inferSelect>,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        reportHash: report.impactHash,
        versions: versions.map((version) => ({
          version: version.version,
          changeKind: version.changeKind,
          snapshot: version.snapshot,
          createdAt: version.createdAt.toISOString(),
        })),
      }),
    )
    .digest('hex')
}

/**
 * 发起彻底清除审批（仅管理员，软删满 30 天）。
 *
 * “先归档再删”：本仓没有对象存储归档器，把定义与全部版本快照完整写进
 * approval.impact_snapshot 作为证据，审批行不随定义 CASCADE 删除。
 */
export async function createPurgeApproval(
  actor: AgentRegistryActor,
  definitionId: string,
  confirmName: string,
  reason: string | undefined,
): Promise<DeleteApprovalResult> {
  if (!isRegistryAdmin(actor)) fail('AGENT_FORBIDDEN', '只有系统管理员可以彻底清除定义')
  const definition = await findDefinitionOrThrow(definitionId)
  if (definition.isBuiltin) fail('AGENT_PROTECTED', '内置定义不能彻底清除')
  if (definition.status !== 'deleted' || definition.purgeAfter === null) {
    fail('AGENT_NOT_RESTORABLE', '定义未处于待清除状态')
  }
  if (definition.purgeAfter.getTime() > Date.now()) {
    fail('AGENT_PURGE_TOO_EARLY', '30 天保留期未满，不能彻底清除')
  }
  if (confirmName !== definition.name) {
    fail('APPROVAL_MISMATCH', '输入的定义名与清除目标不一致')
  }

  const report = await buildPrecheckReport(definition)
  if (report.blocking.length > 0) {
    fail('AGENT_DELETE_BLOCKED', '存在阻断项，不能发起彻底清除')
  }
  const versions = await db
    .select()
    .from(agentDefinitionVersions)
    .where(eq(agentDefinitionVersions.definitionId, definition.id))
    .orderBy(agentDefinitionVersions.version)

  const impactHash = purgeImpactHash(report, versions)
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + APPROVAL_TTL_MS)
  const created = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(agentManagementApprovals)
      .values({
        definitionId: definition.id,
        definitionName: definition.name,
        definitionVersion: definition.version,
        action: 'purge',
        actorUserId: actor.userId,
        status: 'pending',
        precheckTokenHash: createHash('sha256').update(token).digest('hex'),
        impactHash,
        impactSnapshot: {
          ...report,
          kind: 'purge',
          archive: {
            definition: toDefinitionView(definition, true),
            versions: versions.map((version) => ({
              version: version.version,
              changeKind: version.changeKind,
              snapshot: version.snapshot,
              createdAt: version.createdAt.toISOString(),
            })),
          },
        } as unknown as Record<string, unknown>,
        reason: reason ?? null,
        requestId: actor.requestId ?? null,
        traceId: actor.traceId ?? null,
        ip: actor.ip ?? null,
        userAgent: actor.userAgent ?? null,
        expiresAt,
      })
      .returning()
    const approval = inserted[0]
    if (!approval) fail('AGENT_INTERNAL_ERROR', '创建清除审批后未返回行')

    const auditId = await writeRegistryAudit(
      actor,
      'agent.definition.purge_requested',
      definition,
      'success',
      { approvalId: approval.id, impactHash, archivedVersions: versions.length },
      tx,
    )
    return { approval, auditId }
  })
  return {
    approvalId: created.approval.id,
    status: 'pending',
    expiresAt: created.approval.expiresAt.toISOString(),
    impact: created.approval.impactSnapshot,
    auditId: created.auditId,
  }
}

/** 当前用户的审批列表。只返回自己的审批，不返回他人影响快照。 */
export async function listApprovals(
  actor: AgentRegistryActor,
  status: ApprovalStatus | undefined,
  limit = 20,
  offset = 0,
): Promise<{ items: AgentApprovalView[]; total: number }> {
  const filters = [eq(agentManagementApprovals.actorUserId, actor.userId)]
  if (status !== undefined) {
    // 2026-12-13：pending 与 expired 两个口径都要按 expiresAt 现算。
    // 库里过期的 pending 行仍停在 pending（approve 时才抛 APPROVAL_EXPIRED），
    // 若这里照 status 列直查，「待你确认」会把已经点不动的件算成待办并催人。
    if (status === 'pending') {
      // 2026-12-15 实测：只按 expiresAt 过滤会把 consumed/approved 的行继续算成
      // 「待确认」—— 审批落地后角标还亮着 1，点进「待你确认」却空空如也。
      // 终态也要一起排除，别让已经办完的件继续催人。
      filters.push(eq(agentManagementApprovals.status, 'pending'))
      filters.push(gt(agentManagementApprovals.expiresAt, new Date()))
    } else if (status === 'expired') {
      const due = or(
        eq(agentManagementApprovals.status, 'expired'),
        and(
          eq(agentManagementApprovals.status, 'pending'),
          lte(agentManagementApprovals.expiresAt, new Date()),
        ),
      )
      if (due) filters.push(due)
    } else {
      filters.push(eq(agentManagementApprovals.status, status))
    }
  }
  const where = and(...filters)
  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(agentManagementApprovals)
      .where(where)
      .orderBy(desc(agentManagementApprovals.requestedAt))
      .limit(Math.min(Math.max(limit, 1), 100))
      .offset(Math.max(offset, 0)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentManagementApprovals)
      .where(where),
  ])
  return { items: rows.map(toApprovalView), total: countRows[0]?.count ?? 0 }
}

/** 审批详情。非本人按 404 处理，不泄漏是否存在。 */
export async function getApproval(
  actor: AgentRegistryActor,
  id: string,
): Promise<AgentApprovalView> {
  const row = await loadApprovalOrThrow(id)
  if (row.actorUserId !== actor.userId) fail('APPROVAL_NOT_FOUND', '审批不存在')
  return toApprovalView(row)
}

/** 拒绝。pending → rejected；不执行。 */
export async function rejectApproval(
  actor: AgentRegistryActor,
  id: string,
  reason: string | undefined,
): Promise<AgentApprovalView> {
  const row = await loadApprovalOrThrow(id)
  if (row.actorUserId !== actor.userId) fail('APPROVAL_NOT_FOUND', '审批不存在')
  if (row.status === 'consumed') fail('APPROVAL_CONSUMED', '审批已消费')
  if (row.status === 'expired') fail('APPROVAL_EXPIRED', '审批已过期')
  if (row.status !== 'pending' && row.status !== 'approved') {
    fail('APPROVAL_MISMATCH', `审批当前状态 ${row.status} 不能拒绝`)
  }
  const approval = await db.transaction(async (tx) => {
    const updated = await tx
      .update(agentManagementApprovals)
      .set({ status: 'rejected', decidedAt: new Date(), reason: reason ?? row.reason })
      .where(
        and(eq(agentManagementApprovals.id, id), eq(agentManagementApprovals.status, row.status)),
      )
      .returning()
    const rowAfter = updated[0]
    if (!rowAfter) fail('APPROVAL_CONSUMED', '审批状态已变化')
    await writeRegistryAudit(
      actor,
      'agent.definition.delete_rejected',
      { id: row.definitionId ?? '', name: row.definitionName, version: row.definitionVersion },
      'success',
      { approvalId: id },
      tx,
    )
    return rowAfter
  })
  return toApprovalView(approval)
}

async function executePurgeApproval(
  actor: AgentRegistryActor,
  row: typeof agentManagementApprovals.$inferSelect,
  reason: string | undefined,
): Promise<ApproveApprovalResult> {
  if (!isRegistryAdmin(actor)) fail('AGENT_FORBIDDEN', '只有系统管理员可以彻底清除定义')
  const definition = await findDefinitionOrThrow(row.definitionId ?? '')
  if (definition.status !== 'deleted' || definition.purgeAfter === null) {
    fail('AGENT_NOT_RESTORABLE', '定义未处于待清除状态')
  }
  if (definition.purgeAfter.getTime() > Date.now()) {
    fail('AGENT_PURGE_TOO_EARLY', '30 天保留期未满，不能彻底清除')
  }
  if (definition.version !== row.definitionVersion) {
    fail('APPROVAL_MISMATCH', '定义版本已变化，审批失效')
  }

  const versions = await db
    .select()
    .from(agentDefinitionVersions)
    .where(eq(agentDefinitionVersions.definitionId, definition.id))
    .orderBy(agentDefinitionVersions.version)
  const report = await buildPrecheckReport(definition)
  if (report.blocking.length > 0) {
    fail('AGENT_DELETE_BLOCKED', '执行前复检出现阻断项')
  }
  if (purgeImpactHash(report, versions) !== row.impactHash) {
    fail('APPROVAL_MISMATCH', '归档快照或影响面已变化，审批失效')
  }

  try {
    const executed = await db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(agentManagementApprovals)
        .where(eq(agentManagementApprovals.id, row.id))
        .for('update')
        .limit(1)
      const lockedRow = locked[0]
      if (!lockedRow) fail('APPROVAL_NOT_FOUND', '审批不存在')
      if (lockedRow.status !== 'pending') fail('APPROVAL_CONSUMED', '审批已被处理')

      const now = new Date()
      const auditId = await writeRegistryAudit(
        actor,
        'agent.definition.purged',
        definition,
        'success',
        {
          approvalId: row.id,
          impactHash: row.impactHash,
          archivedVersions: versions.length,
          reason: reason ?? row.reason,
        },
        tx,
      )

      const deleted = await tx
        .delete(agentDefinitions)
        .where(
          and(
            eq(agentDefinitions.id, definition.id),
            eq(agentDefinitions.version, definition.version),
          ),
        )
        .returning({ id: agentDefinitions.id })
      if (!deleted[0]) fail('AGENT_VERSION_CONFLICT', '定义版本已变化，审批失效')

      const consumed = await tx
        .update(agentManagementApprovals)
        .set({
          status: 'consumed',
          decidedAt: now,
          consumedAt: now,
          errorMessage: null,
        })
        .where(
          and(
            eq(agentManagementApprovals.id, row.id),
            eq(agentManagementApprovals.status, 'pending'),
          ),
        )
        .returning()
      const consumedRow = consumed[0]
      if (!consumedRow) fail('APPROVAL_CONSUMED', '审批已被处理')
      return { consumedRow, auditId }
    })
    return {
      approval: toApprovalView(executed.consumedRow),
      definition: null,
      auditId: executed.auditId,
      purged: true,
    }
  } catch (error) {
    if (error instanceof AppError) {
      await db
        .update(agentManagementApprovals)
        .set({ status: 'failed', errorMessage: error.message.slice(0, 500) })
        .where(
          and(
            eq(agentManagementApprovals.id, row.id),
            eq(agentManagementApprovals.status, 'pending'),
          ),
        )
        .catch(() => undefined)
      throw error
    }
    logger.warn('[agent-registry] purge failed', { error: (error as Error).message })
    fail('AGENT_INTERNAL_ERROR', '执行彻底清除失败')
  }
}

async function executeRollbackApproval(
  actor: AgentRegistryActor,
  row: typeof agentManagementApprovals.$inferSelect,
  reason: string | undefined,
): Promise<ApproveApprovalResult> {
  const definition = await findDefinitionOrThrow(row.definitionId ?? '')
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权执行该审批')
  }
  if (definition.status === 'deleted') fail('AGENT_DELETED', '已删除的定义不能回滚')
  if (definition.version !== row.definitionVersion) {
    fail('APPROVAL_MISMATCH', '定义版本已变化，审批失效')
  }
  const targetVersion = Number(row.impactSnapshot.targetVersion)
  if (!Number.isInteger(targetVersion) || targetVersion <= 0) {
    fail('APPROVAL_MISMATCH', '审批缺少有效目标版本')
  }
  const targetRows = await db
    .select()
    .from(agentDefinitionVersions)
    .where(
      and(
        eq(agentDefinitionVersions.definitionId, definition.id),
        eq(agentDefinitionVersions.version, targetVersion),
      ),
    )
    .limit(1)
  const target = targetRows[0]
  if (!target) fail('AGENT_NOT_FOUND', '目标版本不存在')
  const expectedHash = createHash('sha256')
    .update(
      JSON.stringify({
        kind: 'rollback',
        definitionId: definition.id,
        definitionVersion: row.definitionVersion,
        targetVersion,
        targetSnapshot: target.snapshot,
      }),
    )
    .digest('hex')
  if (expectedHash !== row.impactHash) {
    fail('APPROVAL_MISMATCH', '目标版本快照已变化，审批失效')
  }

  try {
    const executed = await db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(agentManagementApprovals)
        .where(eq(agentManagementApprovals.id, row.id))
        .for('update')
        .limit(1)
      const lockedRow = locked[0]
      if (!lockedRow) fail('APPROVAL_NOT_FOUND', '审批不存在')
      if (lockedRow.status !== 'pending') fail('APPROVAL_CONSUMED', '审批已被处理')

      const now = new Date()
      const updated = await tx
        .update(agentDefinitions)
        .set(rollbackUpdateFromSnapshot(target.snapshot, definition.version + 1, actor.userId))
        .where(
          and(
            eq(agentDefinitions.id, definition.id),
            eq(agentDefinitions.version, definition.version),
          ),
        )
        .returning()
      const updatedDefinition = updated[0]
      if (!updatedDefinition) fail('AGENT_VERSION_CONFLICT', '定义版本已变化，审批失效')

      await writeDefinitionVersion(
        tx,
        updatedDefinition,
        'rollback',
        actor.userId,
        reason ?? `审批回滚到 v${targetVersion}`,
      )
      const auditId = await writeRegistryAudit(
        actor,
        'agent.definition.rolled_back',
        updatedDefinition,
        'success',
        {
          approvalId: row.id,
          fromVersion: definition.version,
          toVersion: targetVersion,
          newVersion: updatedDefinition.version,
        },
        tx,
      )
      const consumed = await tx
        .update(agentManagementApprovals)
        .set({
          status: 'consumed',
          decidedAt: now,
          consumedAt: now,
          errorMessage: null,
        })
        .where(
          and(
            eq(agentManagementApprovals.id, row.id),
            eq(agentManagementApprovals.status, 'pending'),
          ),
        )
        .returning()
      const consumedRow = consumed[0]
      if (!consumedRow) fail('APPROVAL_CONSUMED', '审批已被处理')
      return { consumedRow, updatedDefinition, auditId }
    })
    return {
      approval: toApprovalView(executed.consumedRow),
      definition: toDefinitionView(executed.updatedDefinition, true),
      auditId: executed.auditId,
    }
  } catch (error) {
    if (error instanceof AppError) {
      await db
        .update(agentManagementApprovals)
        .set({ status: 'failed', errorMessage: error.message.slice(0, 500) })
        .where(
          and(
            eq(agentManagementApprovals.id, row.id),
            eq(agentManagementApprovals.status, 'pending'),
          ),
        )
        .catch(() => undefined)
      throw error
    }
    logger.warn('[agent-registry] rollback approval failed', { error: (error as Error).message })
    fail('AGENT_INTERNAL_ERROR', '执行回滚失败')
  }
}

/** 批准并执行软删。行锁 + 状态 CAS + 重跑预检，三者缺一不可。 */
export async function approveApproval(
  actor: AgentRegistryActor,
  id: string,
  typedName: string,
  reason: string | undefined,
): Promise<ApproveApprovalResult> {
  const row = await loadApprovalOrThrow(id)
  if (row.actorUserId !== actor.userId) fail('APPROVAL_NOT_FOUND', '审批不存在')
  if (row.status === 'consumed') fail('APPROVAL_CONSUMED', '审批已消费')
  if (row.status === 'expired') fail('APPROVAL_EXPIRED', '审批已过期')
  if (row.status !== 'pending') fail('APPROVAL_MISMATCH', `审批当前状态 ${row.status} 不能批准`)
  if (row.expiresAt.getTime() <= Date.now()) {
    await db
      .update(agentManagementApprovals)
      .set({ status: 'expired', decidedAt: new Date() })
      .where(
        and(eq(agentManagementApprovals.id, id), eq(agentManagementApprovals.status, 'pending')),
      )
    fail('APPROVAL_EXPIRED', '审批已过期')
  }
  if (typedName !== row.definitionName) {
    fail('APPROVAL_MISMATCH', '输入的定义名与审批目标不一致')
  }
  if (row.action === 'purge') {
    return executePurgeApproval(actor, row, reason)
  }
  if (row.action === 'rollback') {
    return executeRollbackApproval(actor, row, reason)
  }
  if (row.action !== 'delete') {
    fail('FEATURE_DISABLED', `审批动作 ${row.action} 暂不支持`)
  }

  const definition = await findDefinitionOrThrow(row.definitionId ?? '')
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权执行该审批')
  }
  if (definition.isBuiltin) fail('AGENT_PROTECTED', '内置定义不能删除')
  if (definition.status === 'deleted') fail('AGENT_DELETED', '定义已经是删除状态')
  if (definition.version !== row.definitionVersion) {
    fail('APPROVAL_MISMATCH', '定义版本已变化，审批失效')
  }
  await recheckBeforeExecution(definition, `sha256:${row.impactHash}`)

  try {
    const executed = await db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(agentManagementApprovals)
        .where(eq(agentManagementApprovals.id, id))
        .for('update')
        .limit(1)
      const lockedRow = locked[0]
      if (!lockedRow) fail('APPROVAL_NOT_FOUND', '审批不存在')
      if (lockedRow.status !== 'pending') fail('APPROVAL_CONSUMED', '审批已被处理')

      const now = new Date()
      const deleted = await tx
        .update(agentDefinitions)
        .set({
          status: 'deleted',
          deletedAt: now,
          purgeAfter: new Date(now.getTime() + DELETE_RETENTION_MS),
          version: definition.version + 1,
          updatedBy: actor.userId,
          updatedAt: now,
        })
        .where(
          and(
            eq(agentDefinitions.id, definition.id),
            eq(agentDefinitions.version, definition.version),
          ),
        )
        .returning()
      const updatedDefinition = deleted[0]
      if (!updatedDefinition) fail('AGENT_VERSION_CONFLICT', '定义版本已变化，审批失效')

      await writeDefinitionVersion(
        tx,
        updatedDefinition,
        'delete',
        actor.userId,
        reason ?? '审批删除',
      )

      const auditId = await writeRegistryAudit(
        actor,
        'agent.definition.deleted',
        updatedDefinition,
        'success',
        {
          approvalId: id,
          precheckHash: row.precheckTokenHash,
          impactHash: row.impactHash,
        },
        tx,
      )

      const consumed = await tx
        .update(agentManagementApprovals)
        .set({
          status: 'consumed',
          decidedAt: now,
          consumedAt: now,
          errorMessage: null,
        })
        .where(
          and(eq(agentManagementApprovals.id, id), eq(agentManagementApprovals.status, 'pending')),
        )
        .returning()
      const consumedRow = consumed[0]
      if (!consumedRow) fail('APPROVAL_CONSUMED', '审批已被处理')
      return { updatedDefinition, consumedRow, auditId }
    })

    return {
      approval: toApprovalView(executed.consumedRow),
      definition: toDefinitionView(executed.updatedDefinition),
      auditId: executed.auditId,
    }
  } catch (error) {
    if (error instanceof AppError) {
      await db
        .update(agentManagementApprovals)
        .set({ status: 'failed', errorMessage: error.message.slice(0, 500) })
        .where(
          and(eq(agentManagementApprovals.id, id), eq(agentManagementApprovals.status, 'pending')),
        )
        .catch(() => undefined)
      throw error
    }
    logger.warn('[agent-registry] approve failed', { error: (error as Error).message })
    fail('AGENT_INTERNAL_ERROR', '执行删除失败')
  }
}

/** 恢复。30 天内、名称仍可用、定义确实处于 deleted。 */
export async function restoreAgentDefinition(
  actor: AgentRegistryActor,
  id: string,
): Promise<AgentDefinitionView> {
  const definition = await findDefinitionOrThrow(id)
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权恢复该智能体定义')
  }
  if (definition.status !== 'deleted' || definition.purgeAfter === null) {
    fail('AGENT_NOT_RESTORABLE', '定义不处于可恢复的删除状态')
  }
  if (definition.purgeAfter.getTime() <= Date.now()) {
    fail('AGENT_NOT_RESTORABLE', '已过 30 天保留期，不能恢复')
  }

  const conflict = await db
    .select({ id: agentDefinitions.id })
    .from(agentDefinitions)
    .where(
      and(
        eq(agentDefinitions.scope, definition.scope),
        eq(agentDefinitions.name, definition.name),
        definition.scope === 'personal'
          ? eq(agentDefinitions.ownerUserId, definition.ownerUserId ?? '')
          : definition.scope === 'team'
            ? eq(agentDefinitions.teamId, definition.teamId ?? '')
            : sql`true`,
        eq(agentDefinitions.status, 'active'),
      ),
    )
    .limit(1)
  if (conflict.length > 0) fail('AGENT_NAME_TAKEN', '同名定义已存在，不能恢复')

  const restored = await db.transaction(async (tx) => {
    const rows = await tx
      .update(agentDefinitions)
      .set({
        status: 'active',
        deletedAt: null,
        purgeAfter: null,
        version: definition.version + 1,
        updatedBy: actor.userId,
        updatedAt: new Date(),
      })
      .where(and(eq(agentDefinitions.id, id), eq(agentDefinitions.version, definition.version)))
      .returning()
    const row = rows[0]
    if (!row) fail('AGENT_VERSION_CONFLICT', '定义版本已变化，请重试')
    await writeDefinitionVersion(tx, row, 'restore', actor.userId, '恢复定义')
    const auditId = await writeRegistryAudit(
      actor,
      'agent.definition.restored',
      row,
      'success',
      {
        fromDeletedAt: definition.deletedAt?.toISOString() ?? null,
      },
      tx,
    )
    return { row, auditId }
  })
  return { ...toDefinitionView(restored.row, true), auditId: restored.auditId }
}

/**
 * 撤回「新建 / 克隆 / 恢复」智能体：不进模型可见工具，只由总管撤回台账的逆操作调用。
 * 仍然走 30 天回收站的软删，不硬删；版本变了或已有活跃引用/运行/定时等阻断项时如实报错。
 */
export async function discardDefinitionForUndo(
  actor: AgentRegistryActor,
  id: string,
  expectedVersion?: number,
): Promise<AgentDefinitionView & { auditId: string }> {
  const definition = await findDefinitionOrThrow(id)
  if (!(await canManageDefinition(actor, definition))) {
    fail('AGENT_FORBIDDEN', '无权撤回该智能体定义')
  }
  if (definition.isBuiltin) fail('AGENT_PROTECTED', '内置定义不能撤回')
  if (definition.status === 'deleted') fail('AGENT_DELETED', '定义已经是删除状态')
  if (expectedVersion !== undefined && definition.version !== expectedVersion) {
    fail('AGENT_VERSION_CONFLICT', '这个智能体建好之后又被改过，不能自动撤回，请手动处理')
  }
  const report = await buildPrecheckReport(definition)
  if (report.blocking.length > 0) {
    fail(
      'AGENT_DELETE_BLOCKED',
      '这个智能体已经被任务、定时或会话引用，不能自动撤回；请先停用或解除引用后再手动删除',
    )
  }
  const now = new Date()
  const purgeAfter = new Date(now.getTime() + DELETE_RETENTION_MS)
  const discarded = await db.transaction(async (tx) => {
    const rows = await tx
      .update(agentDefinitions)
      .set({
        status: 'deleted',
        deletedAt: now,
        purgeAfter,
        version: definition.version + 1,
        updatedBy: actor.userId,
        updatedAt: now,
      })
      .where(and(eq(agentDefinitions.id, id), eq(agentDefinitions.version, definition.version)))
      .returning()
    const row = rows[0]
    if (!row) fail('AGENT_VERSION_CONFLICT', '定义版本已变化，撤回失败，请手动处理')
    await writeDefinitionVersion(tx, row, 'delete', actor.userId, '撤回新建/克隆/恢复')
    const auditId = await writeRegistryAudit(
      actor,
      'agent.definition.discarded_for_undo',
      row,
      'success',
      { impactHash: report.impactHash, fromVersion: definition.version },
      tx,
    )
    return { row, auditId }
  })
  return { ...toDefinitionView(discarded.row, true), auditId: discarded.auditId }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠