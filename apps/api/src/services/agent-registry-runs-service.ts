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

import { finiteNumberOrZero } from '@ihui/shared/utils/number-guard'
import { and, asc, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm'
import { agentDefinitions, agentRunEvents, agentRuns } from '@ihui/database'
import { httpStatusForErrorCode, type AgentErrorCode, type RunStatus } from '@ihui/shared'
import { summarizeRuns, type RunSummaryRow } from '@ihui/shared'
import { ADMIN_ROLE_ID } from '../plugins/require-permission.js'
import { AppError } from '../errors/AppError.js'
import { db } from '../db/index.js'
import { canReadDefinition, listAgentDefinitions, type AgentRegistryActor } from './agent-registry-service.js'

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

  // 2026-12-15 修：内置定义全平台共用一份，运行记录却按人分开存。
  // 这里原先只按 definitionId 过滤，于是「某个智能体的履历」把全平台所有人的运行
  // （含别人的任务正文与失败原因）一起列了出来；同一屏的「累计跑了 / 近 7 天 / 成功率」
  // 却按 owner 统计，两处对不上——和 listAgentDefinitions 的 stats 是同一个根因。
  // 定义共享不等于战绩共享：列表也必须按当前 actor 收口，和 getAgentRun 的越权校验同一口径。
  const filters = [eq(agentRuns.definitionId, definitionId), eq(agentRuns.ownerUserId, actor.userId)]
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

/**
 * 全员巡检（2026-12-14 立）。
 *
 * 回答李总那句「哪个智能体不行了」：一屏给出每个智能体的红黄绿。
 * 口径只用账本能证的四件事——窗口内跑了几次、成了几次、失败几次、最近三次连不连败；
 * 不由前端自己按列数据二次推断（前端一算就会与后端两个口径）。
 *
 * 未参战（idle）必须单独一档：没派过活的智能体不是「健康」，写成绿色等于拿 0 冒充正常。
 */
export type AgentHealthVerdict = 'healthy' | 'watch' | 'critical' | 'idle'

export interface AgentHealthRow {
  definitionId: string
  /** 定义的中文名；没有就退回机器名。 */
  displayName: string
  name: string
  scope: string
  /** 定义自身状态：active / disabled / draft … */
  definitionStatus: string
  total: number
  succeeded: number
  failed: number
  inFlight: number
  successRate: number
  avgDurationMs: number | null
  lastRunAt: string | null
  lastFailedAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  verdict: AgentHealthVerdict
  /** 一句话结论，前端直出，不在前端拼句子。 */
  reason: string
}

export interface AgentHealthSummary {
  windowDays: number
  since: string
  generatedAt: string
  counts: { agents: number; healthy: number; watch: number; critical: number; idle: number }
  rows: AgentHealthRow[]
}

/**
 * 结论口径（可讲清楚，不玩黑箱打分）：
 * - 窗口内一次没跑 → idle「未参战」，绝不写成健康；
 * - 零失败 → healthy；
 * - 最近三次里连着失败 ≥2 次，或成功率 <60% → critical；
 * - 有失败但还撑得住 → watch。
 */
export function verdictOf(input: {
  total: number
  succeeded: number
  failed: number
  recent: string[]
}): { verdict: AgentHealthVerdict; reason: string } {
  if (input.total === 0) return { verdict: 'idle', reason: '这个窗口里没派过活' }
  if (input.failed === 0) return { verdict: 'healthy', reason: `${input.total} 次全成` }
  // 连败要数「从头开始连续几次没成」，不是窗口里有几次失败：
  // 最近三次是 失败/失败/成功，那是「刚缓过来」，不是连败。
  // 取消（canceled）是用户主动停的，不算没成，直接跳过不参与连败判断。
  const recent = input.recent.filter((s) => s !== 'canceled')
  let streak = 0
  for (const status of recent) {
    if (status === 'failed' || status === 'timeout') streak += 1
    else break
  }
  const terminal = input.succeeded + input.failed
  const rate = terminal === 0 ? 1 : input.succeeded / terminal
  const pct = Math.round(rate * 100)
  if (streak >= 2) return { verdict: 'critical', reason: `最近 ${streak} 次连着没成` }
  if (rate < 0.6) return { verdict: 'critical', reason: `${input.failed} 次失败，成功率 ${pct}%` }
  return { verdict: 'watch', reason: `${input.failed} 次失败，成功率 ${pct}%` }
}

const VERDICT_ORDER: Record<AgentHealthVerdict, number> = {
  critical: 0,
  watch: 1,
  idle: 2,
  healthy: 3,
}

function toIso(value: unknown): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}


/**
 * 显示名只取冒号前那一段（2026-12-14）。
 *
 * 库里不少内置定义的 displayName 是「代码助手:实现功能、修复 bug、写代码…」这种
 * 名称 + 描述合写的形态；体检一行只有两栏，40 个字的名字会把结论挤没。
 * 前端 `runAgentLabel` 早就在做同一件事，这里在源头统一，两边不必各拆一遍。
 */
function shortDisplayName(value: string): string {
  const head = value.split(/[:：]/)[0]?.trim() ?? ''
  return head || value
}

export async function summarizeAgentHealth(
  actor: AgentRegistryActor,
  query: { days?: number } = {},
): Promise<AgentHealthSummary> {
  const windowDays = Math.min(Math.max(query.days ?? 7, 1), 90)
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000)
  // 窗口边界用 ISO 字符串 + 显式 ::timestamptz 转型：postgres-js 的预编译路径
  // 传 Date 实例会抛 ERR_INVALID_ARG_TYPE（实测 2026-12-14），字符串最稳。
  const sinceIso = since.toISOString()

  const [aggRows, failRows, definitions] = await Promise.all([
    db.execute(sql`
      SELECT
        r.definition_id AS definition_id,
        max(r.definition_name) AS definition_name,
        count(*)::int AS total,
        count(*) FILTER (WHERE r.status = 'succeeded')::int AS succeeded,
        count(*) FILTER (WHERE r.status = 'failed')::int AS failed,
        count(*) FILTER (WHERE r.status IN ('queued','running','paused','blocked'))::int AS in_flight,
        avg(EXTRACT(EPOCH FROM (r.ended_at - r.started_at)) * 1000)
          FILTER (WHERE r.started_at IS NOT NULL AND r.ended_at IS NOT NULL) AS avg_duration_ms,
        max(r.created_at) AS last_run_at,
        max(r.created_at) FILTER (WHERE r.status = 'failed') AS last_failed_at,
        (array_agg(r.status ORDER BY r.created_at DESC))[1:3] AS recent
      FROM agent_runs r
      WHERE r.owner_user_id = ${actor.userId}
        AND r.created_at >= ${sinceIso}::timestamptz
        AND r.definition_id IS NOT NULL
      GROUP BY r.definition_id
    `),
    db.execute(sql`
      SELECT DISTINCT ON (r.definition_id)
        r.definition_id AS definition_id,
        r.error_code AS error_code,
        r.error_message AS error_message
      FROM agent_runs r
      WHERE r.owner_user_id = ${actor.userId}
        AND r.created_at >= ${sinceIso}::timestamptz
        AND r.definition_id IS NOT NULL
        AND r.status = 'failed'
      ORDER BY r.definition_id, r.created_at DESC
    `),
    listAgentDefinitions(actor, { limit: 200 }),
  ])

  const aggById = new Map<string, Record<string, unknown>>()
  for (const row of aggRows as unknown as Array<Record<string, unknown>>) {
    aggById.set(String(row.definition_id), row)
  }
  const failById = new Map<string, Record<string, unknown>>()
  for (const row of failRows as unknown as Array<Record<string, unknown>>) {
    failById.set(String(row.definition_id), row)
  }

  const rows: AgentHealthRow[] = definitions.list.map((def) => {
    const agg = aggById.get(def.id)
    const fail = failById.get(def.id)
    const total = finiteNumberOrZero(agg?.total)
    const succeeded = finiteNumberOrZero(agg?.succeeded)
    const failed = finiteNumberOrZero(agg?.failed)
    const recentRaw = (agg?.recent as unknown[] | undefined) ?? []
    const recent = recentRaw.map((s) => String(s))
    const { verdict, reason } = verdictOf({ total, succeeded, failed, recent })
    const terminal = succeeded + failed
    return {
      definitionId: def.id,
      displayName: shortDisplayName(def.displayName || def.name),
      name: def.name,
      scope: def.scope,
      definitionStatus: def.status,
      total,
      succeeded,
      failed,
      inFlight: finiteNumberOrZero(agg?.in_flight),
      successRate: terminal === 0 ? 0 : succeeded / terminal,
      avgDurationMs:
        agg?.avg_duration_ms === null || agg?.avg_duration_ms === undefined
          ? null
          : Math.round(finiteNumberOrZero(agg.avg_duration_ms)),
      lastRunAt: toIso(agg?.last_run_at),
      lastFailedAt: toIso(agg?.last_failed_at),
      lastErrorCode: fail?.error_code ? String(fail.error_code) : null,
      lastErrorMessage: fail?.error_message ? String(fail.error_message) : null,
      verdict,
      reason,
    }
  })

  rows.sort((a, b) => {
    const byVerdict = VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]
    if (byVerdict !== 0) return byVerdict
    const at = a.lastRunAt ? Date.parse(a.lastRunAt) : 0
    const bt = b.lastRunAt ? Date.parse(b.lastRunAt) : 0
    if (bt !== at) return bt - at
    return a.displayName.localeCompare(b.displayName, 'zh-CN')
  })

  const counts = {
    agents: rows.length,
    healthy: rows.filter((r) => r.verdict === 'healthy').length,
    watch: rows.filter((r) => r.verdict === 'watch').length,
    critical: rows.filter((r) => r.verdict === 'critical').length,
    idle: rows.filter((r) => r.verdict === 'idle').length,
  }

  return {
    windowDays,
    since: since.toISOString(),
    generatedAt: new Date().toISOString(),
    counts,
    rows,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
