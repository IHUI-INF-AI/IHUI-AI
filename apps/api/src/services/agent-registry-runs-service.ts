// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 运行账本只读面（R1 / §4.2 runs 端点）。
 *
 * 写入口在 R2：ai-service 经内部票写 `agent_runs` / `agent_run_events`。
 * 这里只读，目的是让控制台能看"跑没跑、到哪步、花了多少、产物是什么"。
 * 读权限按 owner / 定义可见性 / 管理员三档，不信任前端传 owner。
 */

import { and, asc, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm'
import { agentDefinitions, agentRunEvents, agentRuns } from '@ihui/database'
import { httpStatusForErrorCode, type AgentErrorCode, type RunStatus } from '@ihui/shared'
import { summarizeRuns, type RunSummaryRow } from '@ihui/shared'
import { ADMIN_ROLE_ID } from '../plugins/require-permission.js'
import { AppError } from '../errors/AppError.js'
import { db } from '../db/index.js'
import { canReadDefinition, type AgentRegistryActor } from './agent-registry-service.js'

export interface AgentRunView {
  id: string
  definitionId: string | null
  definitionName: string
  /** 定义的中文显示名（2026-12-13）。历史 run 存的是机器名，中文界面不能直出。 */
  definitionDisplayName: string | null
  definitionVersion: number
  ownerUserId: string
  teamId: string | null
  parentRunId: string | null
  dispatchId: string | null
  sessionId: string | null
  mode: string
  goal: string
  status: string
  startedAt: string | null
  endedAt: string | null
  lastHeartbeatAt: string | null
  inputTokens: number
  outputTokens: number
  costPoints: string
  errorCode: string | null
  errorMessage: string | null
  artifactCount: number
  traceId: string
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface AgentRunEventView {
  seq: number
  type: string
  payload: Record<string, unknown>
  createdAt: string
}

function fail(code: AgentErrorCode, message: string): never {
  throw new AppError(message, httpStatusForErrorCode(code), code)
}

function isAdmin(actor: AgentRegistryActor): boolean {
  return actor.roleId === ADMIN_ROLE_ID
}

function toRunView(
  row: typeof agentRuns.$inferSelect,
  definitionDisplayName: string | null = null,
): AgentRunView {
  return {
    id: row.id,
    definitionId: row.definitionId,
    definitionName: row.definitionName,
    definitionDisplayName,
    definitionVersion: row.definitionVersion,
    ownerUserId: row.ownerUserId,
    teamId: row.teamId,
    parentRunId: row.parentRunId,
    dispatchId: row.dispatchId,
    sessionId: row.sessionId,
    mode: row.mode,
    goal: row.goal,
    status: row.status,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    lastHeartbeatAt: row.lastHeartbeatAt?.toISOString() ?? null,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    costPoints: String(row.costPoints),
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    artifactCount: row.artifactCount,
    traceId: row.traceId,
    metadata: row.metadata,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function displayNameOf(definition: {
  name?: string | null
  displayName?: string | null
}): string | null {
  const shown = (definition.displayName ?? '').trim()
  if (shown) return shown
  const fallback = (definition.name ?? '').trim()
  return /\p{Script=Han}/u.test(fallback) ? fallback : null
}

/**
 * 批量取中文显示名（2026-12-13）。
 *
 * `agent_runs.definition_name` 是运行时快照，老数据里是 `meeting-minutes-assistant`
 * 这类机器名；中文界面直接渲染会被用户读成乱码一样的英文标识。运行账本本身不改写，
 * 读取时按 definition_id 关联当前定义补一份 `definitionDisplayName`，前端优先用它。
 * 定义即使已软删也保留在表里，所以历史 run 仍能拿到中文名。
 */
async function loadDefinitionDisplayNames(
  definitionIds: ReadonlyArray<string | null | undefined>,
): Promise<Map<string, string>> {
  const ids = [...new Set(definitionIds.filter((id): id is string => Boolean(id)))]
  if (ids.length === 0) return new Map()
  const rows = await db
    .select({
      id: agentDefinitions.id,
      name: agentDefinitions.name,
      displayName: agentDefinitions.displayName,
    })
    .from(agentDefinitions)
    .where(inArray(agentDefinitions.id, ids))
  const names = new Map<string, string>()
  for (const row of rows) {
    const shown = displayNameOf(row)
    if (shown) names.set(row.id, shown)
  }
  return names
}

async function assertRunVisible(
  actor: AgentRegistryActor,
  run: typeof agentRuns.$inferSelect,
): Promise<void> {
  if (isAdmin(actor)) return
  if (run.ownerUserId === actor.userId) return
  if (run.definitionId !== null) {
    const rows = await db
      .select()
      .from(agentDefinitions)
      .where(eq(agentDefinitions.id, run.definitionId))
      .limit(1)
    const definition = rows[0]
    if (definition && (await canReadDefinition(actor, definition))) return
  }
  fail('AGENT_NOT_FOUND', '运行不存在或不可见')
}

async function loadRunOrThrow(runId: string): Promise<typeof agentRuns.$inferSelect> {
  const rows = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1)
  const row = rows[0]
  if (!row) fail('AGENT_RUN_NOT_FOUND', '运行不存在')
  return row
}

/** 某个定义下的运行列表。定义不可见时按 404，不返回空列表。 */
export async function listDefinitionRuns(
  actor: AgentRegistryActor,
  definitionId: string,
  query: { status?: RunStatus; limit?: number; offset?: number } = {},
): Promise<{ items: AgentRunView[]; total: number }> {
  const defRows = await db
    .select()
    .from(agentDefinitions)
    .where(eq(agentDefinitions.id, definitionId))
    .limit(1)
  const definition = defRows[0]
  if (!definition || !(await canReadDefinition(actor, definition))) {
    fail('AGENT_NOT_FOUND', '定义不存在或不可见')
  }

  const filters = [eq(agentRuns.definitionId, definitionId)]
  if (query.status !== undefined) filters.push(eq(agentRuns.status, query.status))
  const where = and(...filters)
  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(agentRuns)
      .where(where)
      .orderBy(desc(agentRuns.createdAt))
      .limit(Math.min(Math.max(query.limit ?? 20, 1), 100))
      .offset(Math.max(query.offset ?? 0, 0)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentRuns)
      .where(where),
  ])
  const shown = displayNameOf(definition)
  return { items: rows.map((row) => toRunView(row, shown)), total: countRows[0]?.count ?? 0 }
}

/**
 * 我的运行列表(2026-11-28):
 * 总管右侧只展示"这次对话里由总管派出去"的智能体,不是注册表的模板。
 * 以 sessionId 收口;owner 永远是当前用户,不信任前端传 owner。
 */
export async function listOwnerRuns(
  actor: AgentRegistryActor,
  query: {
    sessionId?: string
    status?: RunStatus
    limit?: number
    offset?: number
    excludeHidden?: boolean
  } = {},
): Promise<{ items: AgentRunView[]; total: number }> {
  const filters = [eq(agentRuns.ownerUserId, actor.userId)]
  if (query.sessionId) {
    // 总管派发时把 chat session 写进 metadata.masterSessionId;老 run 的 session_id
    // 是运行自己的会话载体,不能再当"哪次总管对话"用,所以这里只认 metadata。
    filters.push(sql`${agentRuns.metadata}->>'masterSessionId' = ${query.sessionId}`)
  }
  if (query.status !== undefined) filters.push(eq(agentRuns.status, query.status))
  if (query.excludeHidden) {
    filters.push(sql`${agentRuns.metadata}->>${HIDDEN_METADATA_KEY} IS DISTINCT FROM 'true'`)
  }
  const where = and(...filters)
  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(agentRuns)
      .where(where)
      .orderBy(desc(agentRuns.createdAt))
      .limit(Math.min(Math.max(query.limit ?? 50, 1), 100))
      .offset(Math.max(query.offset ?? 0, 0)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentRuns)
      .where(where),
  ])
  const names = await loadDefinitionDisplayNames(rows.map((row) => row.definitionId))
  return {
    items: rows.map((row) =>
      toRunView(row, row.definitionId ? (names.get(row.definitionId) ?? null) : null),
    ),
    total: countRows[0]?.count ?? 0,
  }
}

const TERMINAL_RUN_STATUSES = new Set(['succeeded', 'failed', 'canceled', 'timeout'])
const HIDDEN_METADATA_KEY = 'masterHiddenFromMyTasks'

/**
 * 把已完成的任务组从「我的任务」永久收起。
 *
 * 只改 metadata，不删运行账本/事件/产物；因此审计、成本和产物仍可查。
 * 只处理当前 owner 且已经收尾的 run；运行中的 run 不允许被前端误隐藏。
 */
export async function hideOwnerRuns(
  actor: AgentRegistryActor,
  runIds: string[],
): Promise<{ hidden: number; skipped: number }> {
  const ids = [...new Set(runIds)].slice(0, 100)
  if (ids.length === 0) return { hidden: 0, skipped: 0 }
  const rows = await db
    .select()
    .from(agentRuns)
    .where(and(eq(agentRuns.ownerUserId, actor.userId), inArray(agentRuns.id, ids)))
    .limit(100)
  const hiddenAt = new Date().toISOString()
  const now = new Date()
  let hidden = 0
  let skipped = 0
  for (const row of rows) {
    if (!TERMINAL_RUN_STATUSES.has(row.status)) {
      skipped += 1
      continue
    }
    if (row.metadata?.[HIDDEN_METADATA_KEY] === true) {
      hidden += 1
      continue
    }
    await db
      .update(agentRuns)
      .set({
        metadata: {
          ...row.metadata,
          [HIDDEN_METADATA_KEY]: true,
          masterHiddenAt: hiddenAt,
        },
        updatedAt: now,
      })
      .where(eq(agentRuns.id, row.id))
    hidden += 1
  }
  return { hidden, skipped }
}

/**
 * 当前总管对话的完整运行集合(2026-11-29):
 * `listOwnerRuns` 只认 metadata.masterSessionId，能拿到父 run；两级编排的子 run
 * 历史数据不一定带这个 metadata，但一定有 parentRunId。产物按 run 的 sessionId
 * 归属，所以这里把子 run 一并取出，供「当前对话产物」按会话白名单过滤。
 * 只读当前 owner 的 run，不信任前端传 owner。
 */
export async function listConversationRuns(
  actor: AgentRegistryActor,
  masterSessionId: string,
): Promise<{ runs: AgentRunView[]; total: number }> {
  const parents = await listOwnerRuns(actor, { sessionId: masterSessionId, limit: 100 })
  const parentIds = parents.items.map((run) => run.id)
  if (parentIds.length === 0) return { runs: parents.items, total: parents.total }

  const childRows = await db
    .select()
    .from(agentRuns)
    .where(and(eq(agentRuns.ownerUserId, actor.userId), inArray(agentRuns.parentRunId, parentIds)))
    .orderBy(desc(agentRuns.createdAt))
    .limit(200)
  const childNames = await loadDefinitionDisplayNames(childRows.map((row) => row.definitionId))
  return {
    runs: [
      ...parents.items,
      ...childRows.map((row) =>
        toRunView(row, row.definitionId ? (childNames.get(row.definitionId) ?? null) : null),
      ),
    ],
    total: parents.total + childRows.length,
  }
}

export async function getAgentRun(actor: AgentRegistryActor, runId: string): Promise<AgentRunView> {
  const run = await loadRunOrThrow(runId)
  await assertRunVisible(actor, run)
  const names = await loadDefinitionDisplayNames([run.definitionId])
  return toRunView(run, run.definitionId ? (names.get(run.definitionId) ?? null) : null)
}

/** 事件按 seq 升序；afterSeq 用于断线续读，limit 默认 50 最大 200。 */
export async function listAgentRunEvents(
  actor: AgentRegistryActor,
  runId: string,
  query: { afterSeq?: number; limit?: number } = {},
): Promise<{ items: AgentRunEventView[]; nextSeq: number | null; truncated: boolean }> {
  const run = await loadRunOrThrow(runId)
  await assertRunVisible(actor, run)
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 200)
  const filters = [eq(agentRunEvents.runId, runId)]
  if (query.afterSeq !== undefined) filters.push(gt(agentRunEvents.seq, query.afterSeq))
  const rows = await db
    .select()
    .from(agentRunEvents)
    .where(and(...filters))
    .orderBy(asc(agentRunEvents.seq))
    .limit(limit + 1)
  const page = rows.slice(0, limit)
  const truncated = page.some((row) => row.payload?.truncated === true)
  return {
    items: page.map((row) => ({
      seq: row.seq,
      type: row.type,
      payload: row.payload,
      createdAt: row.createdAt.toISOString(),
    })),
    nextSeq: rows.length > limit ? (page[page.length - 1]?.seq ?? null) : null,
    truncated,
  }
}

/** 产物只返回引用，不返回正文。 */
export async function listRunArtifacts(
  actor: AgentRegistryActor,
  runId: string,
): Promise<{ items: Array<Record<string, unknown>>; count: number }> {
  const run = await loadRunOrThrow(runId)
  await assertRunVisible(actor, run)
  const rows = await db
    .select({ payload: agentRunEvents.payload })
    .from(agentRunEvents)
    .where(and(eq(agentRunEvents.runId, runId), inArray(agentRunEvents.type, ['artifact'])))
    .orderBy(asc(agentRunEvents.seq))
    .limit(500)
  const items = rows.map((row) => row.payload)
  return { items, count: items.length }
}

/** 统计：tokens/points/耗时/步数/重试/预算 hold。以账本为准，不由前端累加。 */
export async function getAgentRunStats(
  actor: AgentRegistryActor,
  runId: string,
): Promise<Record<string, unknown>> {
  const run = await loadRunOrThrow(runId)
  await assertRunVisible(actor, run)
  const [stepRows, errorRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentRunEvents)
      .where(and(eq(agentRunEvents.runId, runId), inArray(agentRunEvents.type, ['step', 'tool']))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentRunEvents)
      .where(and(eq(agentRunEvents.runId, runId), eq(agentRunEvents.type, 'error'))),
  ])
  const durationMs =
    run.startedAt && run.endedAt ? run.endedAt.getTime() - run.startedAt.getTime() : null
  return {
    runId: run.id,
    status: run.status,
    inputTokens: run.inputTokens,
    outputTokens: run.outputTokens,
    tokens: run.inputTokens + run.outputTokens,
    costPoints: String(run.costPoints),
    durationMs,
    stepCount: stepRows[0]?.count ?? 0,
    errorCount: errorRows[0]?.count ?? 0,
    artifactCount: run.artifactCount,
    budgetHold: run.metadata.budgetHold ?? null,
  }
}

/**
 * 我的运行汇总（2026-12-09 立）：回答「最近 N 天干得怎么样」。
 *
 * 只统计当前账号 owner 的 run（不信任前端传 owner）；可按智能体定义、某次总管会话收口。
 * 统计口径全部在 @ihui/shared 的 summarizeRuns 里，本函数只负责取数（裁剪列 + 窗口）。
 * 窗口默认 7 天、最多 90 天；逐行上限 2000 条——足够看清趋势，也不会把账本整表搬进内存。
 */
export async function summarizeOwnerRuns(
  actor: AgentRegistryActor,
  query: { days?: number; definitionId?: string; sessionId?: string } = {},
): Promise<ReturnType<typeof summarizeRuns> & { windowDays: number; since: string }> {
  const windowDays = Math.min(Math.max(query.days ?? 7, 1), 90)
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000)
  const filters = [eq(agentRuns.ownerUserId, actor.userId), gte(agentRuns.createdAt, since)]
  if (query.definitionId) filters.push(eq(agentRuns.definitionId, query.definitionId))
  if (query.sessionId) {
    filters.push(sql`${agentRuns.metadata}->>'masterSessionId' = ${query.sessionId}`)
  }
  const rows = await db
    .select({
      mode: agentRuns.mode,
      status: agentRuns.status,
      startedAt: agentRuns.startedAt,
      endedAt: agentRuns.endedAt,
      inputTokens: agentRuns.inputTokens,
      outputTokens: agentRuns.outputTokens,
      costPoints: agentRuns.costPoints,
    })
    .from(agentRuns)
    .where(and(...filters))
    .orderBy(desc(agentRuns.createdAt))
    .limit(2000)
  const summaryRows: RunSummaryRow[] = rows.map((row) => ({
    mode: row.mode,
    status: row.status,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    costPoints: String(row.costPoints),
  }))
  return {
    windowDays,
    since: since.toISOString(),
    ...summarizeRuns(summaryRows),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
