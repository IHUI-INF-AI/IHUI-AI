// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent BotInfo 拉取、全量落库与覆盖率统计。
 *
 * 端点优先级：
 *  1. `GET /v1/bots/:bot_id?is_published=true` —— 完整配置（推荐，官方 getMetadata 权限）
 *  2. 若未发布且允许草稿：`GET /v1/bots/:bot_id?is_published=false`
 *  3. 兼容旧端点：`GET /v1/bot/get_online_info?bot_id=...`（只返回在线子集，标记 partial）
 *
 * 没拿到 token 时不伪造数据：抛 `AGENT_TOKEN_MISSING`，由路由返回 503；
 * 批量同步入口在发请求前先检查凭据，避免把 116 条全部写成 error。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import {
  agents,
  agentBotSnapshots,
  agentVariables,
  type Agent,
  type AgentVariable,
} from '@ihui/database'
import type { AgentBotConfig } from '@ihui/types'
import { db, dbRead } from '../db/index.js'
import { mapAgentBotConfig, toAgentPublicCapabilities, type AgentConfigSource } from '../lib/agent-bot-config.js'
import { getAgentAccessToken, loadAgentOAuthConfig } from './agent-auth-utils.js'
import { AGENT_PLATFORM_DISABLED_MESSAGE, AGENT_PLATFORM_INTEGRATION_ENABLED } from '../lib/agent-platform.js'
import { UPSTREAM_API_BASE } from '../lib/upstream-config.js'


const FETCH_TIMEOUT_MS = 20000
const MAX_SYNC_BATCH = 100
const DEFAULT_SYNC_BATCH = 25

export type AgentSyncErrorCode =
  | 'AGENT_TOKEN_MISSING'
  | 'AGENT_BOT_ID_MISSING'
  | 'AGENT_AGENT_NOT_FOUND'
  | 'AGENT_BOT_NOT_FOUND'
  | 'AGENT_HTTP_ERROR'
  | 'AGENT_API_ERROR'
  | 'AGENT_TIMEOUT'
  | 'AGENT_RESPONSE_INVALID'
  | 'AGENT_PLATFORM_DISABLED'

export class AgentSyncError extends Error {
  code: AgentSyncErrorCode
  agentCode: number | null
  statusCode: number
  detail: string

  constructor(
    code: AgentSyncErrorCode,
    message: string,
    opts: { agentCode?: number | null; statusCode?: number; detail?: string } = {},
  ) {
    super(message)
    this.name = 'AgentSyncError'
    this.code = code
    this.agentCode = opts.agentCode ?? null
    this.statusCode = opts.statusCode ?? 500
    this.detail = opts.detail ?? ''
  }
}

export interface AgentCredentialStatus {
  configured: boolean
  mode: 'pat' | 'oauth' | 'none'
  envName: string | null
  baseUrl: string
}

function resolveAgentBaseUrl(): string {
  return (
    process.env.AGENT_API_BASE_URL ||
    process.env.AGENT_API_BASE ||
    UPSTREAM_API_BASE
  ).replace(/\/$/, '')
}

export function getAgentCredentialStatus(): AgentCredentialStatus {
  if (!AGENT_PLATFORM_INTEGRATION_ENABLED) {
    return { configured: false, mode: 'none', envName: null, baseUrl: resolveAgentBaseUrl() }
  }
  if (loadAgentOAuthConfig()) {
    return {
      configured: true,
      mode: 'oauth',
      envName: 'AGENT_OAUTH_JWT',
      baseUrl: resolveAgentBaseUrl(),
    }
  }
  const candidates = ['AGENT_API_KEY', 'AGENT_API_TOKEN', 'AGENT_PAT_TOKEN'] as const
  for (const name of candidates) {
    if (process.env[name]?.trim()) {
      return {
        configured: true,
        mode: 'pat',
        envName: name,
        baseUrl: resolveAgentBaseUrl(),
      }
    }
  }
  return {
    configured: false,
    mode: 'none',
    envName: null,
    baseUrl: resolveAgentBaseUrl(),
  }
}

async function resolveAgentToken(): Promise<string> {
  // OAuth JWT 优先：一次配置长期自动换 token，PAT 只作为兜底。
  if (loadAgentOAuthConfig()) {
    const oauthToken = await getAgentAccessToken()
    if (oauthToken) return oauthToken
    console.error('[agent-bot-sync] OAuth JWT 未取到 token，回退 PAT')
  }
  const token =
    process.env.AGENT_API_KEY?.trim() ||
    process.env.AGENT_API_TOKEN?.trim() ||
    process.env.AGENT_PAT_TOKEN?.trim() ||
    ''
  if (!token) {
    throw new AgentSyncError(
      'AGENT_TOKEN_MISSING',
      'AGENT_OAUTH_APP_ID/AGENT_PUBLIC_KEY_ID/AGENT_PRIVATE_KEY(_PATH) 与 PAT 均未配置',
      { statusCode: 503 },
    )
  }
  return token
}

interface AgentApiEnvelope<T> {
  code: number
  msg?: string
  data?: T
  detail?: { logid?: string }
}

interface AgentFetchResult {
  data: AgentBotConfig
  source: Exclude<AgentConfigSource, 'legacy_cache'>
  isPublished: boolean
  agentCode: number
  logid?: string
}

async function agentGet<T>(
  token: string,
  baseUrl: string,
  path: string,
  params?: Record<string, string>,
): Promise<AgentApiEnvelope<T>> {
  const url = new URL(`${baseUrl}${path}`)
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: controller.signal,
    })
    const text = await res.text().catch(() => '')
    let body: AgentApiEnvelope<T>
    try {
      body = JSON.parse(text) as AgentApiEnvelope<T>
    } catch {
      throw new AgentSyncError('AGENT_RESPONSE_INVALID', `Agent 返回非 JSON（HTTP ${res.status}）`, {
        statusCode: 502,
        detail: text.slice(0, 500),
      })
    }
    if (!res.ok && body.code === undefined) {
      throw new AgentSyncError('AGENT_HTTP_ERROR', `Agent HTTP ${res.status}`, {
        statusCode: 502,
        detail: text.slice(0, 500),
      })
    }
    return body
  } catch (err) {
    if (err instanceof AgentSyncError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AgentSyncError('AGENT_TIMEOUT', `Agent 请求超时（>${FETCH_TIMEOUT_MS}ms）`, {
        statusCode: 504,
      })
    }
    throw new AgentSyncError('AGENT_HTTP_ERROR', errorMessage(err), {
      statusCode: 502,
    })
  } finally {
    clearTimeout(timer)
  }
}

function unwrapBotConfig(data: unknown): AgentBotConfig {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as Record<string, unknown>
    const nested = record.bot_info
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as AgentBotConfig
    }
    return record as AgentBotConfig
  }
  return {}
}

async function fetchBotConfig(
  token: string,
  baseUrl: string,
  botId: string,
  isPublished: boolean,
): Promise<AgentFetchResult> {
  const body = await agentGet<AgentBotConfig>(
    token,
    baseUrl,
    `/v1/bots/${encodeURIComponent(botId)}`,
    {
      is_published: String(isPublished),
    },
  )
  if (body.code === 0) {
    const data = unwrapBotConfig(body.data)
    if (!data.bot_id && !data.name) {
      throw new AgentSyncError('AGENT_RESPONSE_INVALID', 'Agent 返回空 BotInfo', {
        statusCode: 502,
        detail: 'BotInfo 为空(上游响应体不回传)',
      })
    }
    return {
      data,
      source: 'get_bot_config',
      isPublished,
      agentCode: body.code,
      logid: body.detail?.logid,
    }
  }
  // Agent 对不存在/已删除 Bot 可能返回两种业务码：
  //  - 4000 + "The parameter BotId is invalid"
  //  - 4200 + "Requested resource bot does not exist ..."（HTTP 404）
  if (
    (body.code === 4000 || body.code === 4200) &&
    /bot|resource identifier|resource does not exist/i.test(body.msg ?? '')
  ) {
    throw new AgentSyncError('AGENT_BOT_NOT_FOUND', 'Agent 上游不存在该 Bot（可能已删除或未发布）', {
      agentCode: body.code,
      statusCode: 404,
      detail: body.msg ?? '',
    })
  }
  throw new AgentSyncError('AGENT_API_ERROR', body.msg || `Agent 业务错误 code=${body.code}`, {
    agentCode: body.code,
    statusCode: 502,
    detail: JSON.stringify(body.detail ?? {}),
  })
}

async function fetchOnlineInfo(
  token: string,
  baseUrl: string,
  botId: string,
): Promise<AgentFetchResult> {
  const body = await agentGet<AgentBotConfig>(token, baseUrl, '/v1/bot/get_online_info', {
    bot_id: botId,
  })
  if (body.code === 0) {
    const data = unwrapBotConfig(body.data)
    return {
      data,
      source: 'get_online_info',
      isPublished: true,
      agentCode: body.code,
      logid: body.detail?.logid,
    }
  }
  throw new AgentSyncError('AGENT_API_ERROR', body.msg || `Agent 业务错误 code=${body.code}`, {
    agentCode: body.code,
    statusCode: 502,
    detail: JSON.stringify(body.detail ?? {}),
  })
}

/**
 * 优先完整配置；未发布时按 allowDraft 取草稿；完整端点不可用时回退在线版。
 * 鉴权错误（4101/401）不降级，避免把权限问题误报为“bot 不存在”。
 */
async function fetchAgentBot(
  botId: string,
  opts: { isPublished: boolean; allowDraft: boolean },
): Promise<AgentFetchResult> {
  const token = await resolveAgentToken()
  const baseUrl = getAgentCredentialStatus().baseUrl
  let firstError: AgentSyncError | null = null
  try {
    return await fetchBotConfig(token, baseUrl, botId, opts.isPublished)
  } catch (err) {
    firstError =
      err instanceof AgentSyncError ? err : new AgentSyncError('AGENT_API_ERROR', String(err))
    if (firstError.agentCode === 4101 || firstError.statusCode === 401) throw firstError
  }

  if (opts.allowDraft && opts.isPublished) {
    try {
      return await fetchBotConfig(token, baseUrl, botId, false)
    } catch (err) {
      const draftError =
        err instanceof AgentSyncError ? err : new AgentSyncError('AGENT_API_ERROR', String(err))
      if (draftError.agentCode === 4101 || draftError.statusCode === 401) throw draftError
    }
  }

  try {
    return await fetchOnlineInfo(token, baseUrl, botId)
  } catch (err) {
    const onlineError =
      err instanceof AgentSyncError ? err : new AgentSyncError('AGENT_API_ERROR', String(err))
    if (onlineError.agentCode === 4101 || onlineError.statusCode === 401) throw onlineError
    if (firstError) {
      throw new AgentSyncError(firstError.code, firstError.message, {
        agentCode: firstError.agentCode,
        statusCode: firstError.statusCode,
        detail: `get_bot_config: ${firstError.detail}; get_online_info: ${onlineError.detail}`,
      })
    }
    throw onlineError
  }
}

export interface SyncAgentResult {
  agentId: string
  botId: string | null
  status: 'synced' | 'partial' | 'error' | 'not_found' | 'skipped_no_token'
  source: AgentConfigSource | null
  isPublished: boolean | null
  updatedFields: string[]
  variables: number
  snapshotCreated: boolean
  message: string
}

export interface SyncAgentOptions {
  isPublished?: boolean
  allowDraft?: boolean
}

async function markSyncFailure(agent: Agent, err: AgentSyncError): Promise<void> {
  await db
    .update(agents)
    .set({
      agentConfigStatus:
        err.code === 'AGENT_TOKEN_MISSING'
          ? 'skipped_no_token'
          : err.code === 'AGENT_BOT_NOT_FOUND'
            ? 'not_found'
            : 'error',
      agentConfigError: `${err.code}: ${err.message}`.slice(0, 2000),
      updatedAt: new Date(),
    })
    .where(eq(agents.agentId, agent.agentId))
}

export async function syncAgentAgentConfig(
  agent: Agent,
  opts: SyncAgentOptions = {},
): Promise<SyncAgentResult> {
  if (!AGENT_PLATFORM_INTEGRATION_ENABLED) {
    throw new AgentSyncError('AGENT_PLATFORM_DISABLED', AGENT_PLATFORM_DISABLED_MESSAGE, {
      statusCode: 410,
    })
  }
  if (!agent.botId) {
    const err = new AgentSyncError('AGENT_BOT_ID_MISSING', 'agent.botId 为空，无法定位 Agent 智能体', {
      statusCode: 400,
    })
    await markSyncFailure(agent, err)
    throw err
  }

  const fetched = await fetchAgentBot(agent.botId, {
    isPublished: opts.isPublished ?? true,
    allowDraft: opts.allowDraft ?? true,
  })
  const mapped = mapAgentBotConfig(fetched.data, fetched.source)
  if (
    fetched.source === 'get_bot_config' &&
    fetched.data.bot_id &&
    fetched.data.bot_id !== agent.botId
  ) {
    mapped.patch.botId = fetched.data.bot_id
  }

  let snapshotCreated = false
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(agents).where(eq(agents.agentId, agent.agentId))
    const changed: Record<string, unknown> = {}
    if (current) {
      for (const [key, value] of Object.entries(mapped.patch)) {
        if (value !== undefined && (current as Record<string, unknown>)[key] !== value) {
          changed[key] = value
        }
      }
    }
    if (Object.keys(changed).length > 0) {
      await tx
        .update(agents)
        .set({ ...changed, updatedAt: new Date() })
        .where(eq(agents.agentId, agent.agentId))
    }

    const inserted = await tx
      .insert(agentBotSnapshots)
      .values({
        agentId: agent.agentId,
        botId: agent.botId!,
        source: fetched.source,
        isPublished: fetched.isPublished,
        version: mapped.version,
        payload: mapped.payload,
        payloadHash: mapped.hash,
        fetchedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning({ id: agentBotSnapshots.id })
    snapshotCreated = inserted.length > 0

    const rows = mapped.variables
      .filter((v) => typeof v.keyword === 'string' && v.keyword.trim() !== '')
      .map((v) => ({
        botId: agent.botId!,
        variableName: v.keyword!.slice(0, 100),
        variableValue: v.default_value ?? null,
        description: v.description ?? null,
        dataType: 'string',
        enabled: v.enable ?? true,
        promptEnable: v.prompt_enable ?? true,
        channel: (v.channel ?? 'custom').slice(0, 20),
        raw: v as Record<string, unknown>,
        syncedAt: new Date(),
      }))
    for (const row of rows) {
      await tx
        .insert(agentVariables)
        .values(row)
        .onConflictDoUpdate({
          target: [agentVariables.botId, agentVariables.variableName],
          set: {
            variableValue: row.variableValue,
            description: row.description,
            dataType: row.dataType,
            enabled: row.enabled,
            promptEnable: row.promptEnable,
            channel: row.channel,
            raw: row.raw,
            syncedAt: row.syncedAt,
            updatedAt: new Date(),
          },
        })
    }
  })

  return {
    agentId: agent.agentId,
    botId: agent.botId,
    status: fetched.source === 'get_bot_config' ? 'synced' : 'partial',
    source: fetched.source,
    isPublished: fetched.isPublished,
    updatedFields: mapped.updatedFields,
    variables: mapped.variables.length,
    snapshotCreated,
    message:
      fetched.source === 'get_bot_config'
        ? `已同步完整 BotInfo${fetched.isPublished ? '' : '（草稿版）'}`
        : '完整配置端点不可用，已回退在线版并标记 partial',
  }
}

export interface SyncManyOptions extends SyncAgentOptions {
  agentIds?: string[]
  limit?: number
  concurrency?: number
}

export interface SyncManyResult {
  requested: number
  synced: number
  partial: number
  errors: number
  notFound: number
  remaining: number
  results: SyncAgentResult[]
}

export async function syncManyAgentAgents(opts: SyncManyOptions = {}): Promise<SyncManyResult> {
  if (!AGENT_PLATFORM_INTEGRATION_ENABLED) {
    throw new AgentSyncError('AGENT_PLATFORM_DISABLED', AGENT_PLATFORM_DISABLED_MESSAGE, {
      statusCode: 410,
    })
  }
  // 凭据缺失直接 503，不逐条写库；否则 116 条都会被标成 skipped_no_token。
  await resolveAgentToken()
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_SYNC_BATCH, 1), MAX_SYNC_BATCH)
  const concurrency = Math.min(Math.max(opts.concurrency ?? 4, 1), 8)
  const conditions = [isNotNull(agents.botId)]
  if (opts.agentIds?.length) conditions.push(inArray(agents.agentId, opts.agentIds))
  const candidates = await dbRead
    .select()
    .from(agents)
    .where(and(...conditions))
    .orderBy(sql`${agents.agentConfigSyncedAt} asc nulls first`, asc(agents.createdAt))
    .limit(limit)

  const results: SyncAgentResult[] = []
  let remaining = 0
  if (!opts.agentIds?.length) {
    const countRows = await dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agents)
      .where(and(...conditions))
    remaining = Math.max((countRows[0]?.count ?? 0) - candidates.length, 0)
  }

  let cursor = 0
  async function worker(): Promise<void> {
    for (;;) {
      const index = cursor
      cursor += 1
      if (index >= candidates.length) return
      const agent = candidates[index]!
      try {
        results.push(await syncAgentAgentConfig(agent, opts))
      } catch (err) {
        const e =
          err instanceof AgentSyncError ? err : new AgentSyncError('AGENT_API_ERROR', String(err))
        await markSyncFailure(agent, e)
        results.push({
          agentId: agent.agentId,
          botId: agent.botId,
          status:
            e.code === 'AGENT_TOKEN_MISSING'
              ? 'skipped_no_token'
              : e.code === 'AGENT_BOT_NOT_FOUND'
                ? 'not_found'
                : 'error',
          source: null,
          isPublished: null,
          updatedFields: [],
          variables: 0,
          snapshotCreated: false,
          message: `${e.code}: ${e.message}`,
        })
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()))

  return {
    requested: candidates.length,
    synced: results.filter((r) => r.status === 'synced').length,
    partial: results.filter((r) => r.status === 'partial').length,
    errors: results.filter((r) => r.status === 'error').length,
    notFound: results.filter((r) => r.status === 'not_found').length,
    remaining,
    results,
  }
}

export interface AgentAgentConfigView {
  agentId: string
  name: string
  botId: string | null
  botName: string | null
  status: string
  source: string | null
  error: string | null
  syncedAt: Date | null
  hash: string | null
  version: string | null
  prompt: {
    text: string | null
    mode: string | null
    prefixPrompt: Record<string, unknown> | null
  }
  model: {
    id: string | null
    name: string | null
    temperature: string | null
    topP: string | null
    topK: number | null
    maxTokens: number | null
    contextRound: number | null
    responseFormat: string | null
    presencePenalty: string | null
    frequencyPenalty: string | null
    parameters: Record<string, unknown> | null
  }
  onboarding: Record<string, unknown> | null
  prologue: string | null
  suggestedQuestions: unknown
  plugins: unknown[] | null
  workflows: unknown[] | null
  knowledge: unknown[] | null
  shortcutCommands: unknown[] | null
  voices: unknown[] | null
  mediaConfig: Record<string, unknown> | null
  backgroundImage: Record<string, unknown> | null
  suggestReply: Record<string, unknown> | null
  botMode: number | null
  defaultUserInputType: string | null
  folderId: string | null
  ownerUserId: string | null
  iconUrl: string | null
  description: string | null
  createTime: number | null
  updateTime: number | null
  variables: AgentVariable[]
  publicCapabilities: ReturnType<typeof toAgentPublicCapabilities>
  raw: Record<string, unknown> | null
  snapshots: Array<{
    id: string
    source: string
    version: string | null
    payloadHash: string
    fetchedAt: Date
    isPublished: boolean | null
  }>
}

export async function getAgentAgentConfigView(agent: Agent): Promise<AgentAgentConfigView> {
  const variables = agent.botId
    ? await dbRead
        .select()
        .from(agentVariables)
        .where(eq(agentVariables.botId, agent.botId))
        .orderBy(asc(agentVariables.variableName))
    : []
  const snapshots = await dbRead
    .select({
      id: agentBotSnapshots.id,
      source: agentBotSnapshots.source,
      version: agentBotSnapshots.version,
      payloadHash: agentBotSnapshots.payloadHash,
      fetchedAt: agentBotSnapshots.fetchedAt,
      isPublished: agentBotSnapshots.isPublished,
    })
    .from(agentBotSnapshots)
    .where(eq(agentBotSnapshots.agentId, agent.agentId))
    .orderBy(desc(agentBotSnapshots.fetchedAt))
    .limit(10)

  return {
    agentId: agent.agentId,
    name: agent.name,
    botId: agent.botId ?? null,
    botName: agent.botName ?? null,
    status: agent.agentConfigStatus,
    source: agent.agentConfigSource ?? null,
    error: agent.agentConfigError ?? null,
    syncedAt: agent.agentConfigSyncedAt ?? null,
    hash: agent.agentConfigHash ?? null,
    version: agent.agentConfigVersion ?? null,
    prompt: {
      text: agent.agentPrompt ?? null,
      mode: agent.agentPromptMode ?? null,
      prefixPrompt: (agent.agentPrefixPrompt as Record<string, unknown> | null) ?? null,
    },
    model: {
      id: agent.agentModelId ?? null,
      name: agent.agentModelName ?? null,
      temperature: agent.agentTemperature ?? null,
      topP: agent.agentTopP ?? null,
      topK: agent.agentTopK ?? null,
      maxTokens: agent.agentMaxTokens ?? null,
      contextRound: agent.agentContextRound ?? null,
      responseFormat: agent.agentResponseFormat ?? null,
      presencePenalty: agent.agentPresencePenalty ?? null,
      frequencyPenalty: agent.agentFrequencyPenalty ?? null,
      parameters: (agent.agentModelParameters as Record<string, unknown> | null) ?? null,
    },
    onboarding: (agent.agentOnboarding as Record<string, unknown> | null) ?? null,
    prologue: agent.agentPrologue ?? null,
    suggestedQuestions: (() => {
      if (!agent.suggestedQuestions) return null
      try {
        return JSON.parse(agent.suggestedQuestions)
      } catch {
        return null
      }
    })(),
    plugins: (agent.agentPlugins as unknown[] | null) ?? null,
    workflows: (agent.agentWorkflows as unknown[] | null) ?? null,
    knowledge: (agent.agentKnowledge as unknown[] | null) ?? null,
    shortcutCommands: (agent.agentShortcutCommands as unknown[] | null) ?? null,
    voices: (agent.agentVoices as unknown[] | null) ?? null,
    mediaConfig: (agent.agentMediaConfig as Record<string, unknown> | null) ?? null,
    backgroundImage: (agent.agentBackgroundImage as Record<string, unknown> | null) ?? null,
    suggestReply: (agent.agentSuggestReply as Record<string, unknown> | null) ?? null,
    botMode: agent.agentBotMode ?? null,
    defaultUserInputType: agent.agentDefaultUserInputType ?? null,
    folderId: agent.agentFolderId ?? null,
    ownerUserId: agent.agentOwnerUserId ?? null,
    iconUrl: agent.agentIconUrl ?? null,
    description: agent.agentDescription ?? null,
    createTime: agent.agentCreateTime ?? null,
    updateTime: agent.agentUpdateTime ?? null,
    variables,
    publicCapabilities: toAgentPublicCapabilities(agent),
    raw: (agent.agentConfigRaw as Record<string, unknown> | null) ?? null,
    snapshots,
  }
}

export interface AgentCoverage {
  credentials: AgentCredentialStatus
  totalBots: number
  status: {
    synced: number
    partial: number
    error: number
    not_found: number
    skipped_no_token: number
    never: number
  }
  fieldCoverage: Array<{ key: string; label: string; nonNull: number }>
  variables: { rows: number; bots: number }
  lastSyncedAt: Date | null
  batch: { size: number; max: number; concurrency: number }
}

export async function getAgentCoverage(): Promise<AgentCoverage> {
  const baseWhere = isNotNull(agents.botId)
  const [statusRows, fieldRows, variableRows] = await Promise.all([
    dbRead
      .select({
        total: sql<number>`count(*)::int`,
        synced: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'synced')::int`,
        partial: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'partial')::int`,
        error: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'error')::int`,
        notFound: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'not_found')::int`,
        skipped: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'skipped_no_token')::int`,
        never: sql<number>`count(*) filter (where ${agents.agentConfigStatus} = 'never')::int`,
        lastSyncedAt: sql<Date | null>`max(${agents.agentConfigSyncedAt})`,
      })
      .from(agents)
      .where(baseWhere),
    dbRead
      .select({
        prompt: sql<number>`count(*) filter (where ${agents.agentPrompt} is not null)::int`,
        promptMode: sql<number>`count(*) filter (where ${agents.agentPromptMode} is not null)::int`,
        modelId: sql<number>`count(*) filter (where ${agents.agentModelId} is not null)::int`,
        modelName: sql<number>`count(*) filter (where ${agents.agentModelName} is not null)::int`,
        temperature: sql<number>`count(*) filter (where ${agents.agentTemperature} is not null)::int`,
        topP: sql<number>`count(*) filter (where ${agents.agentTopP} is not null)::int`,
        topK: sql<number>`count(*) filter (where ${agents.agentTopK} is not null)::int`,
        maxTokens: sql<number>`count(*) filter (where ${agents.agentMaxTokens} is not null)::int`,
        contextRound: sql<number>`count(*) filter (where ${agents.agentContextRound} is not null)::int`,
        responseFormat: sql<number>`count(*) filter (where ${agents.agentResponseFormat} is not null)::int`,
        presence: sql<number>`count(*) filter (where ${agents.agentPresencePenalty} is not null)::int`,
        frequency: sql<number>`count(*) filter (where ${agents.agentFrequencyPenalty} is not null)::int`,
        modelParameters: sql<number>`count(*) filter (where ${agents.agentModelParameters} is not null)::int`,
        botMode: sql<number>`count(*) filter (where ${agents.agentBotMode} is not null)::int`,
        inputType: sql<number>`count(*) filter (where ${agents.agentDefaultUserInputType} is not null)::int`,
        onboarding: sql<number>`count(*) filter (where ${agents.agentOnboarding} is not null)::int`,
        prologue: sql<number>`count(*) filter (where ${agents.agentPrologue} is not null)::int`,
        plugins: sql<number>`count(*) filter (where ${agents.agentPlugins} is not null)::int`,
        workflows: sql<number>`count(*) filter (where ${agents.agentWorkflows} is not null)::int`,
        knowledge: sql<number>`count(*) filter (where ${agents.agentKnowledge} is not null)::int`,
        shortcuts: sql<number>`count(*) filter (where ${agents.agentShortcutCommands} is not null)::int`,
        voices: sql<number>`count(*) filter (where ${agents.agentVoices} is not null)::int`,
        media: sql<number>`count(*) filter (where ${agents.agentMediaConfig} is not null)::int`,
        background: sql<number>`count(*) filter (where ${agents.agentBackgroundImage} is not null)::int`,
        suggestReply: sql<number>`count(*) filter (where ${agents.agentSuggestReply} is not null)::int`,
        variables: sql<number>`count(*) filter (where ${agents.agentVariablesRaw} is not null)::int`,
        raw: sql<number>`count(*) filter (where ${agents.agentConfigRaw} is not null)::int`,
      })
      .from(agents)
      .where(baseWhere),
    dbRead
      .select({
        rows: sql<number>`count(*)::int`,
        bots: sql<number>`count(distinct ${agentVariables.botId})::int`,
      })
      .from(agentVariables),
  ])

  const s = statusRows[0]
  const f = fieldRows[0]
  const labels: Array<[keyof NonNullable<typeof f>, string]> = [
    ['prompt', '提示词 prompt'],
    ['promptMode', '提示词模式 prompt_mode'],
    ['modelId', '模型 ID model_id'],
    ['modelName', '模型名 model_name'],
    ['temperature', '温度 temperature'],
    ['topP', 'Top P'],
    ['topK', 'Top K'],
    ['maxTokens', '最大 token'],
    ['contextRound', '上下文轮数'],
    ['responseFormat', '输出格式'],
    ['presence', '重复主题惩罚'],
    ['frequency', '重复语句惩罚'],
    ['modelParameters', '模型扩展参数'],
    ['botMode', 'Bot 模式'],
    ['inputType', '默认输入方式'],
    ['onboarding', '开场白对象'],
    ['prologue', '开场白'],
    ['plugins', '插件'],
    ['workflows', '工作流'],
    ['knowledge', '知识库'],
    ['shortcuts', '快捷指令'],
    ['voices', '音色'],
    ['media', '语音通话配置'],
    ['background', '背景图配置'],
    ['suggestReply', '问题建议配置'],
    ['variables', '变量数组'],
    ['raw', '原始 payload'],
  ]

  return {
    credentials: getAgentCredentialStatus(),
    totalBots: s?.total ?? 0,
    status: {
      synced: s?.synced ?? 0,
      partial: s?.partial ?? 0,
      error: s?.error ?? 0,
      not_found: s?.notFound ?? 0,
      skipped_no_token: s?.skipped ?? 0,
      never: s?.never ?? 0,
    },
    fieldCoverage: labels.map(([key, label]) => ({
      key,
      label,
      nonNull: f?.[key] ?? 0,
    })),
    variables: { rows: variableRows[0]?.rows ?? 0, bots: variableRows[0]?.bots ?? 0 },
    lastSyncedAt: s?.lastSyncedAt ?? null,
    batch: { size: DEFAULT_SYNC_BATCH, max: MAX_SYNC_BATCH, concurrency: 4 },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
