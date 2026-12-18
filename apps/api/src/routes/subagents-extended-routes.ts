// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Subagent 扩展路由(2026-07-24 立,补建前端调用但后端缺失的端点)。
 *
 * 路径(server.ts 用 prefix:'/api' 注册 → 最终 /api/subagents/*):
 *  - POST   /subagents/auto-plan                       智能规划(LLM 集成,失败降级空桩; purpose='team' 时按经营目标拆岗位班底)
 *  - GET    /subagents/roles/custom                    列出自定义角色
 *  - POST   /subagents/roles/custom                    创建自定义角色
 *  - GET    /subagents/roles/custom/:id                获取单个自定义角色
 *  - PUT    /subagents/roles/custom/:id                更新自定义角色
 *  - DELETE /subagents/roles/custom/:id                删除自定义角色
 *  - POST   /subagents/roles/auto-generate             LLM 自动生成角色(失败降级模板桩)
 *  - GET    /subagents/agents/:role/evolution-history  Agent 演化历史
 *  - POST   /subagents/agents/:role/evolve             LLM 演化分析(失败降级空补丁)
 *  - POST   /subagents/agents/:role/apply-evolution    应用演化补丁
 *  - GET    /subagents/:id/collaboration               协作消息流(从 dispatch-service 拉取)
 *
 * 设计:
 *  - 进程内 Map 存储(零迁移,与 subagent-dispatch.ts 一致)
 *  - LLM 类端点(auto-plan/auto-generate/evolve)调用 ai-service /api/llm/complete,
 *    失败/stub/超时时降级为空数据桩,保证 200 返回不阻塞前端
 *  - 鉴权:复用 packages/auth 的 authenticate(同 subagent-dispatch.ts 模式)
 *  - 校验:Zod
 *  - 响应:{ code: 0, message: 'success', data: ... }
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { and, asc, eq, ne } from 'drizzle-orm'
import { subagentCustomRoles } from '@ihui/database'
import { db } from '../db/index.js'
import { isUuidString } from '../utils/uuid.js'
import { authenticate } from '../plugins/auth.js'
import { requireAdminRouteGuard } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { AGENT_ROLE_VALUES } from '@ihui/shared'
import { subagentDispatchService } from '../services/subagent-dispatch-service.js'
// S-ACL 归属判据的唯一出口(与 subagent-dispatch.ts 共用同一份,不在本文件重写谓词)
import { isAdminViewer, ownsDispatchById } from '../utils/dispatch-ownership.js'

// ---------- 进程内存储(零迁移) ----------

export interface CustomRole {
  id: string
  /** 创建者(2026-11-02):本 Map 此前无 owner ⇒ 任何登录用户都能列出/改写/删除别人的角色 */
  ownerUserId: string
  role: string
  displayName: string
  systemPrompt: string
  skills: string[]
  recommendedTasks: string[]
  createdAt: string
  updatedAt: string
}

interface PromptPatch {
  originalText: string
  suggestedReplacement: string
  reason: string
}

interface EvolutionVersion {
  version: string
  prompt: string
  changes: PromptPatch[]
  createdAt: string
}

interface AgentEvolutionRecord {
  dispatchId: string
  agentRole: string
  taskDescription: string
  result: string
  retryCount: number
  userFeedback: string | undefined
  success: boolean
  durationMs: number
  tokenUsage: number
  recordedAt: string
}

interface EvolutionHistory {
  agentRole: string
  currentPrompt: string
  versions: EvolutionVersion[]
  recentRecords: AgentEvolutionRecord[]
}

/**
 * 演化历史(2026-11-02):键从「role」改为「`${userId}:${role}`」。
 *
 * 原实现只以 role 为键 ⇒ 同一内置角色在全局只有一份历史,任何登录用户读/写
 * `evolution-history` / `evolve` / `apply-evolution` 都在动别人的 prompt 版本与补丁。
 * 选「复合键」而不是「记录内 ownerUserId 再过滤」的理由:隔离写进**键**本身后,
 * 每个读写点只有一次 O(1) 取用,不存在「忘了过滤」这一档;过滤式实现要求四处
 * 都记得判 owner,漏一处即越权,正是本票要根除的形态。
 */
const evolutionHistories = new Map<string, EvolutionHistory>()

function evolutionKey(userId: string, role: string): string {
  return `${userId}:${role}`
}

/**
 * 只读出口(总管统一清单用):只返回本人角色,与外层 404 防枚举口径一致 ——
 * 别人的角色在这个出口根本不出现在结果里,而不是出现后再由调用方过滤。
 *
 * 2026-12-07 落库：读的是 `subagent_custom_roles`（此前是进程内 Map，
 * 多实例不共享、重启即丢）。
 */
async function listCustomRolesDb(userId: string): Promise<CustomRole[]> {
  const rows = await db
    .select()
    .from(subagentCustomRoles)
    .where(eq(subagentCustomRoles.ownerUserId, userId))
    .orderBy(asc(subagentCustomRoles.createdAt))
  return rows.map(toCustomRole)
}

/**
 * 写出口：HTTP 路由与内部票面（`subagent-roles-internal.ts`）共用同一套
 * 归属/唯一性判定，不各写一遍。不存在与非本人统一当「不存在」，防枚举。
 */
async function getCustomRoleDb(userId: string, id: string): Promise<CustomRole | undefined> {
  // 非 uuid 直接当不存在：不让 PG 的 22P02 冒成 500，也不给调用方探测形状的机会
  if (!isUuidString(id)) return undefined
  const rows = await db
    .select()
    .from(subagentCustomRoles)
    .where(and(eq(subagentCustomRoles.ownerUserId, userId), eq(subagentCustomRoles.id, id)))
    .limit(1)
  return rows[0] ? toCustomRole(rows[0]) : undefined
}

export type CustomRoleWriteResult =
  { ok: true; role: CustomRole } | { ok: false; code: 'ROLE_TAKEN' | 'NOT_FOUND'; message: string }

async function createCustomRoleDb(
  userId: string,
  input: Omit<CustomRole, 'id' | 'ownerUserId' | 'createdAt' | 'updatedAt'>,
): Promise<CustomRoleWriteResult> {
  const taken = await db
    .select({ id: subagentCustomRoles.id })
    .from(subagentCustomRoles)
    .where(
      and(eq(subagentCustomRoles.ownerUserId, userId), eq(subagentCustomRoles.role, input.role)),
    )
    .limit(1)
  if (taken.length > 0) {
    return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
  }
  try {
    const [row] = await db
      .insert(subagentCustomRoles)
      .values({ ownerUserId: userId, ...input })
      .returning()
    return { ok: true, role: toCustomRole(row!) }
  } catch (err) {
    // 并发下先查后插仍有窗口，唯一索引是最终裁决（23505 = 违反唯一约束）
    if (isUniqueViolation(err)) {
      return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
    }
    throw err
  }
}

async function updateCustomRoleDb(
  userId: string,
  id: string,
  input: Omit<CustomRole, 'id' | 'ownerUserId' | 'createdAt' | 'updatedAt'>,
): Promise<CustomRoleWriteResult> {
  if (!isUuidString(id)) return { ok: false, code: 'NOT_FOUND', message: '角色不存在' }
  const taken = await db
    .select({ id: subagentCustomRoles.id })
    .from(subagentCustomRoles)
    .where(
      and(
        eq(subagentCustomRoles.ownerUserId, userId),
        eq(subagentCustomRoles.role, input.role),
        ne(subagentCustomRoles.id, id),
      ),
    )
    .limit(1)
  if (taken.length > 0) {
    return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
  }
  try {
    const existingRows = await db
      .select()
      .from(subagentCustomRoles)
      .where(and(eq(subagentCustomRoles.ownerUserId, userId), eq(subagentCustomRoles.id, id)))
      .limit(1)
    const existing = existingRows[0]
    if (!existing) return { ok: false, code: 'NOT_FOUND', message: '角色不存在' }
    // 先取现值按键比较，无变化不发 UPDATE、不盖 updatedAt。
    const changed: Partial<typeof subagentCustomRoles.$inferInsert> = {}
    if (existing.role !== input.role) changed.role = input.role
    if (existing.displayName !== input.displayName) changed.displayName = input.displayName
    if (existing.systemPrompt !== input.systemPrompt) changed.systemPrompt = input.systemPrompt
    if (JSON.stringify(existing.skills) !== JSON.stringify(input.skills))
      changed.skills = input.skills
    if (JSON.stringify(existing.recommendedTasks) !== JSON.stringify(input.recommendedTasks)) {
      changed.recommendedTasks = input.recommendedTasks
    }
    if (Object.keys(changed).length === 0) return { ok: true, role: toCustomRole(existing) }
    const [row] = await db
      .update(subagentCustomRoles)
      .set({ ...changed, updatedAt: new Date() })
      .where(and(eq(subagentCustomRoles.ownerUserId, userId), eq(subagentCustomRoles.id, id)))
      .returning()
    if (!row) return { ok: false, code: 'NOT_FOUND', message: '角色不存在' }
    return { ok: true, role: toCustomRole(row) }
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { ok: false, code: 'ROLE_TAKEN', message: `角色技术名 ${input.role} 已存在` }
    }
    throw err
  }
}

async function deleteCustomRoleDb(userId: string, id: string): Promise<boolean> {
  if (!isUuidString(id)) return false
  const rows = await db
    .delete(subagentCustomRoles)
    .where(and(eq(subagentCustomRoles.ownerUserId, userId), eq(subagentCustomRoles.id, id)))
    .returning({ id: subagentCustomRoles.id })
  return rows.length > 0
}

function toCustomRole(row: typeof subagentCustomRoles.$inferSelect): CustomRole {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    role: row.role,
    displayName: row.displayName,
    systemPrompt: row.systemPrompt,
    skills: Array.isArray(row.skills) ? row.skills : [],
    recommendedTasks: Array.isArray(row.recommendedTasks) ? row.recommendedTasks : [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

/**
 * PostgreSQL 唯一约束冲突（23505）：只认这一档，别把别的库错误也当"重名"。
 *
 * drizzle 0.38 会把驱动错误包一层（`Error` → `cause: PostgresError`），
 * `code` 不在最外层 —— 沿 cause 链找，否则并发重名会冒成 500 而不是 409。
 */
function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return false
    if ((current as { code?: unknown }).code === '23505') return true
    current = (current as { cause?: unknown }).cause
  }
  return false
}

// ---------- 存储接口（2026-12-07 落库，去进程内 Map） ----------

export type CustomRoleInput = Omit<CustomRole, 'id' | 'ownerUserId' | 'createdAt' | 'updatedAt'>

/**
 * 存储接口：只换介质、不换判据。
 * 生产唯一实现 = 上面的 Db 五函数（`subagent_custom_roles` 表，多实例共享、重启不丢）；
 * 测试可注入内存替身 —— `apps/api/vitest.config.ts` 的默认档是 mock 测试，
 * 不能让两个租户隔离用例被迫连真库。
 */
export interface CustomRoleRepository {
  list(ownerUserId: string): Promise<CustomRole[]>
  get(ownerUserId: string, id: string): Promise<CustomRole | undefined>
  create(ownerUserId: string, input: CustomRoleInput): Promise<CustomRoleWriteResult>
  update(ownerUserId: string, id: string, input: CustomRoleInput): Promise<CustomRoleWriteResult>
  remove(ownerUserId: string, id: string): Promise<boolean>
}

const dbCustomRoleRepository: CustomRoleRepository = {
  list: listCustomRolesDb,
  get: getCustomRoleDb,
  create: createCustomRoleDb,
  update: updateCustomRoleDb,
  remove: deleteCustomRoleDb,
}

let customRoleRepository: CustomRoleRepository = dbCustomRoleRepository

/** 只读出口(总管统一清单用):只返回本人角色（跨租户一条都不出现，防枚举）。 */
export function listCustomRolesByOwner(userId: string): Promise<CustomRole[]> {
  return customRoleRepository.list(userId)
}

/** 写出口：HTTP 路由与内部票面共用；不存在与非本人统一当「不存在」。 */
export function getCustomRoleByOwner(userId: string, id: string): Promise<CustomRole | undefined> {
  return customRoleRepository.get(userId, id)
}

export function createCustomRoleByOwner(
  userId: string,
  input: CustomRoleInput,
): Promise<CustomRoleWriteResult> {
  return customRoleRepository.create(userId, input)
}

export function updateCustomRoleByOwner(
  userId: string,
  id: string,
  input: CustomRoleInput,
): Promise<CustomRoleWriteResult> {
  return customRoleRepository.update(userId, id, input)
}

export function deleteCustomRoleByOwner(userId: string, id: string): Promise<boolean> {
  return customRoleRepository.remove(userId, id)
}

/** 内置角色初始 prompt(对应 5 个 SubagentRole) */
const INITIAL_PROMPTS: Record<string, string> = {
  researcher: 'You are a research agent. Gather information and summarize findings.',
  coder: 'You are a coding agent. Write clean, minimal code following existing patterns.',
  reviewer: 'You are a code review agent. Identify issues and suggest improvements.',
  architect: 'You are an architecture agent. Design systems with clear boundaries.',
  debugger: 'You are a debugging agent. Diagnose root causes and propose fixes.',
}

function nowIso(): string {
  return new Date().toISOString()
}

/** 从任务描述生成 kebab-case 角色 slug(用于 auto-generate 桩) */
function taskToRoleSlug(task: string): string {
  const slug = task
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 32)
  return slug || 'custom-agent'
}

// ---------- LLM 调用 helper(2026-08-04 立,实装 LLM 类空桩端点) ----------

/** ai-service /api/llm/complete 响应(简化结构,只取业务关心的字段) */
interface LlmCompleteResponse {
  content?: string
  error?: boolean
  error_message?: string
  stub?: boolean
}

/**
 * 调用 ai-service /api/llm/complete 端点(15s 超时,失败返回 null)。
 *
 * 用于 LLM 类端点(auto-plan/auto-generate/evolve)获取真实 LLM 响应;
 * 失败 / stub / 超时 / 网络异常时返回 null,调用方降级为空桩数据,
 * 保证端点始终返回 200 不阻塞前端。
 *
 * 复用 utils/ai-service-fetch.ts 的 aiServiceFetch(自动注入 traceparent 头)。
 * 不引入 axios 等新依赖,用原生 fetch + AbortController 控制超时。
 *
 * @param systemPrompt 系统提示(定义任务和返回格式)
 * @param userMessage  用户消息(具体输入数据)
 * @param timeoutMs    超时毫秒(默认 15s,ai-service 可能慢)
 * @returns LLM 响应文本(trim 后)或 null
 */
export async function callAiService(
  systemPrompt: string,
  userMessage: string,
  timeoutMs = 15_000,
): Promise<string | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const body: Record<string, unknown> = {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      // temperature=0 确定性输出(编排/角色生成/演化分析均不需要创造性)
      temperature: 0,
    }
    const res = await aiServiceFetch(null, '/api/llm/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!res.ok) return null
    const json = (await res.json()) as LlmCompleteResponse
    // ai-service 返回 error=true 表示 LLM 调用失败(无 API key / provider 异常)
    if (json.error) return null
    // stub 模式表示 ai-service 无真实 LLM(降级返回的占位内容),不作为有效响应
    if (json.stub) return null
    const text = json.content ?? ''
    return text.trim() || null
  } catch {
    // AbortError(超时)/ fetch 网络异常 / JSON 解析异常 → 降级 null
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 安全解析 LLM 返回的 JSON 内容。
 *
 * LLM 经常在 JSON 前后加 ```json 围栏或解释文字,需要:
 *  1. 优先提取 ```json ... ``` 或 ``` ... ``` 围栏内容
 *  2. 回退到首个 { 到末尾 } 的子串
 *  3. JSON.parse 失败时返回 null(调用方降级为空桩)
 *
 * @returns 解析后的对象或 null
 */
export function safeParseLlmJson<T>(text: string): T | null {
  // 1. 提取 ```json ... ``` 或 ``` ... ``` 围栏内容
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenceMatch ? fenceMatch[1]! : text
  // 2. 提取首个 { 到末尾 } 的子串(跳过 LLM 解释文字)
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T
  } catch {
    return null
  }
}

/**
 * 按经营目标拆数字员工班底（2026-12-17 立，一人公司扩编）。
 *
 * 与派活编排（purpose 省略）的区别：派活编排为「这一单活」临时分工；
 * 这里为「老板要长期干成的事」拆常驻岗位 —— 每个岗位要能直接建成注册表定义
 * （展示名 + 角色 + 一句话职责 + 完整系统提示词），不是一次性任务说明。
 */
const TEAM_PLAN_SYSTEM_PROMPT =
  '你在帮一位老板把经营目标拆成一支 AI 数字员工班子。全程用中文。' +
  '只返回 JSON：{"agents":[{"displayName":"岗位名（中文，2–8 个字，如：选品调研）","role":"researcher|coder|reviewer|architect|debugger|frontend-dev|backend-dev|devops|security-auditor|test-engineer|custom","goal":"一句话职责（15–40 字，说清对老板交付什么）","systemPrompt":"这个岗位的完整系统提示词（中文，写明身份、职责、产出标准；并写明：涉及对外发送、付款、上架、改账号或权限的动作，只写清方案与步骤，交老板在页面上确认，不直接执行）"}]}。' +
  '要求：岗位 3 到 6 个，互不重叠、只留最必要的；岗位名直接口语化，不堆术语；没有相关领域时 role 用 custom。'

/** role 只认注册表封闭集，模型写了别的就当 custom（与 agent-registry 的 roleSchema 同一份清单）。 */
const TEAM_ROLE_SET: ReadonlySet<string> = new Set<string>(AGENT_ROLE_VALUES)

interface TeamPlanAgent {
  displayName: string
  role: string
  goal: string
  systemPrompt: string
}

/** 把模型返回的单个岗位收成前端能直接建岗的形状；缺展示名或提示词的整条丢掉。 */
function normalizeTeamAgent(raw: unknown): TeamPlanAgent | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const displayName = typeof row.displayName === 'string' ? row.displayName.trim().slice(0, 24) : ''
  const systemPrompt =
    typeof row.systemPrompt === 'string' ? row.systemPrompt.trim().slice(0, 4000) : ''
  if (!displayName || !systemPrompt) return null
  const role = typeof row.role === 'string' && TEAM_ROLE_SET.has(row.role) ? row.role : 'custom'
  const goal = typeof row.goal === 'string' ? row.goal.trim().slice(0, 200) : ''
  return { displayName, role, goal, systemPrompt }
}

export const subagentsExtendedRoutes: FastifyPluginAsync = async (server) => {
  // 鉴权 helper(复用 subagent-dispatch.ts 模式)
  const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  }

  // ---------- Zod schemas ----------

  const autoPlanSchema = z.object({
    task: z.string().min(1, '任务描述不能为空'),
    constraints: z.object({ maxAgents: z.number().int().min(1).max(20).optional() }).optional(),
    // 2026-12-17 立：'team' = 按经营目标拆常驻岗位（扩编面板用）；不传 = 原派活编排口径，老调用方不受影响。
    purpose: z.enum(['dispatch', 'team']).optional(),
  })

  const customRoleSchema = z.object({
    role: z.string().min(1).max(64),
    displayName: z.string().min(1).max(128),
    systemPrompt: z.string().min(1).max(8000),
    skills: z.array(z.string()).max(50).default([]),
    recommendedTasks: z.array(z.string()).max(50).default([]),
  })

  const autoGenerateSchema = z.object({
    task: z.string().min(1, '任务描述不能为空'),
  })

  const applyEvolutionSchema = z.object({
    patches: z
      .array(
        z.object({
          originalText: z.string(),
          suggestedReplacement: z.string(),
          reason: z.string(),
        }),
      )
      .min(1, '至少一个补丁'),
  })

  // ---------- POST /subagents/auto-plan(调用 ai-service 生成编排计划) ----------

  server.post('/subagents/auto-plan', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const parsed = autoPlanSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    // 按经营目标拆班子（2026-12-17 立）：另一套提示词与归一化，不混进派活编排那条口径。
    if (parsed.data.purpose === 'team') {
      const maxAgents = Math.min(8, Math.max(1, parsed.data.constraints?.maxAgents ?? 6))
      const llmText = await callAiService(
        TEAM_PLAN_SYSTEM_PROMPT,
        JSON.stringify({ goal: parsed.data.task, maxAgents }),
      )
      if (llmText) {
        const plan = safeParseLlmJson<{ agents?: unknown }>(llmText)
        const rawAgents = Array.isArray(plan?.agents) ? plan.agents : []
        const agents = rawAgents
          .map(normalizeTeamAgent)
          .filter((a): a is TeamPlanAgent => a !== null)
          .slice(0, maxAgents)
        if (agents.length > 0) {
          return reply.send(
            success({
              orchestration: 'team',
              agents,
              estimatedDuration: '0s',
              estimatedCost: '0',
              reasoning: 'LLM 按经营目标拆出的岗位',
              topologyStats: [],
              generatedAt: nowIso(),
            }),
          )
        }
      }
      // 模型没回来 / 没拆出可用岗位 → 明确给空列表，由前端提示改走现成班组或再试一次。
      return reply.send(
        success({
          orchestration: 'team',
          agents: [],
          estimatedDuration: '0s',
          estimatedCost: '0',
          reasoning: '模型没有返回可用的岗位拆解。',
          topologyStats: [],
          generatedAt: nowIso(),
        }),
      )
    }

    // 调用 ai-service /api/llm/complete,要求 LLM 返回 JSON 编排计划
    const systemPrompt =
      'Analyze the following task and suggest a multi-agent orchestration plan. ' +
      'Return JSON: { orchestration: "parallel"|"sequential"|"pipeline", ' +
      'agents: [{ role, goal, systemPrompt }], estimatedDuration, reasoning }'
    const userMessage = JSON.stringify({
      task: parsed.data.task,
      constraints: parsed.data.constraints,
    })

    const llmText = await callAiService(systemPrompt, userMessage)
    if (llmText) {
      const plan = safeParseLlmJson<{
        orchestration?: string
        agents?: Array<{
          role?: string
          goal?: string
          systemPrompt?: string
        }>
        estimatedDuration?: string
        reasoning?: string
      }>(llmText)
      if (plan && Array.isArray(plan.agents)) {
        // 过滤无效 agent(必须包含 role 字符串)
        const agents = plan.agents.filter(
          (a): a is { role: string; goal: string; systemPrompt: string } =>
            !!a && typeof a.role === 'string' && typeof a.systemPrompt === 'string',
        )
        return reply.send(
          success({
            orchestration: plan.orchestration ?? 'parallel',
            agents,
            estimatedDuration: plan.estimatedDuration ?? '0s',
            estimatedCost: '0',
            reasoning: plan.reasoning ?? 'LLM 生成的编排计划',
            topologyStats: [],
            generatedAt: nowIso(),
          }),
        )
      }
    }

    // fallback:LLM 不可达 / 返回无效 JSON / 解析失败 → 返回空桩(保留前端兼容格式)
    return reply.send(
      success({
        orchestration: 'parallel',
        agents: [],
        estimatedDuration: '0s',
        estimatedCost: '0',
        reasoning: 'LLM 不可达或返回无效,返回空规划。',
        topologyStats: [],
        generatedAt: nowIso(),
      }),
    )
  })

  // ---------- GET /subagents/roles/custom ----------

  server.get('/subagents/roles/custom', async (request, reply) => {
    await requireAuth(request, reply)
    const userId = request.userId
    if (!userId) return

    // 只列本人创建的角色:库里混着别的租户的 id / systemPrompt,不能整表返回
    // （落库后排序在 SQL 里做：`order by created_at`）
    const roles = await listCustomRolesByOwner(userId)
    return reply.send(success({ roles }))
  })

  // ---------- POST /subagents/roles/custom ----------

  server.post(
    '/subagents/roles/custom',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const parsed = customRoleSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const input = parsed.data
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))

      // role 唯一性校验:只在**本人**的角色集合内判重(2026-11-02)。
      // 原实现是全租户唯一 ⇒ 别的租户先占了同名,本租户就被 409 挡下 —— 既泄漏
      // 「全局已有该名」的存在性,又让租户之间的命名互相干扰。跨租户同名现在各自成立。
      const created = await createCustomRoleByOwner(userId, input)
      if (!created.ok) {
        return reply.status(409).send(error(409, created.message))
      }
      return reply.send(success({ role: created.role }))
    },
  )

  // ---------- GET /subagents/roles/custom/:id ----------

  server.get('/subagents/roles/custom/:id', async (request, reply) => {
    await requireAuth(request, reply)
    const userId = request.userId
    if (!userId) return

    const { id } = request.params as { id: string }
    // 不存在与「非本人」合并成同一个 404(无 403):不让调用方探测 id 是否真实存在
    const role = await getCustomRoleByOwner(userId, id)
    if (!role) {
      return reply.status(404).send(error(404, '角色不存在'))
    }
    return reply.send(success({ role }))
  })

  // ---------- PUT /subagents/roles/custom/:id ----------

  server.put(
    '/subagents/roles/custom/:id',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))

      const existing = await getCustomRoleByOwner(userId, id)
      // 归属闸在解析 body 之前:跨租户请求无论 body 是否合法都只得到 404,不暴露记录的存否
      if (!existing) {
        return reply.status(404).send(error(404, '角色不存在'))
      }

      const parsed = customRoleSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const input = parsed.data

      // role 唯一性校验(排除自身,且只在本人角色集合内判重 —— 与创建同口径)
      const updated = await updateCustomRoleByOwner(userId, id, input)
      if (!updated.ok) {
        const status = updated.code === 'ROLE_TAKEN' ? 409 : 404
        return reply.status(status).send(error(status, updated.message))
      }
      return reply.send(success({ role: updated.role }))
    },
  )

  // ---------- DELETE /subagents/roles/custom/:id ----------

  server.delete(
    '/subagents/roles/custom/:id',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))
      // 归属闸在删除之前:跨租户 DELETE 一律 404,且绝不能先删后补(别人的记录原样留在库里)
      const deleted = await deleteCustomRoleByOwner(userId, id)
      if (!deleted) {
        return reply.status(404).send(error(404, '角色不存在'))
      }
      return reply.send(success({ deleted }))
    },
  )

  // ---------- POST /subagents/roles/auto-generate(调用 ai-service 生成角色定义) ----------

  server.post(
    '/subagents/roles/auto-generate',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const parsed = autoGenerateSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { task } = parsed.data

      // 调用 ai-service /api/llm/complete,要求 LLM 返回 JSON 角色定义
      const systemPrompt =
        'Generate a specialized agent role definition for the task. ' +
        'Return JSON: { role, displayName, systemPrompt, skills: [], recommendedTasks: [] }'
      const llmText = await callAiService(systemPrompt, task)
      if (llmText) {
        const role = safeParseLlmJson<{
          role?: string
          displayName?: string
          systemPrompt?: string
          skills?: unknown
          recommendedTasks?: unknown
        }>(llmText)
        // 必须包含 role + systemPrompt 才视为有效生成
        if (role && typeof role.role === 'string' && typeof role.systemPrompt === 'string') {
          // 安全转换 skills / recommendedTasks(必须是 string[],否则降级为空数组)
          const skills = Array.isArray(role.skills)
            ? role.skills.filter((s): s is string => typeof s === 'string')
            : []
          const recommendedTasks = Array.isArray(role.recommendedTasks)
            ? role.recommendedTasks.filter((s): s is string => typeof s === 'string')
            : []
          return reply.send(
            success({
              role: role.role,
              displayName:
                typeof role.displayName === 'string'
                  ? role.displayName
                  : `${task.slice(0, 24)} 专家`,
              systemPrompt: role.systemPrompt,
              skills,
              recommendedTasks,
              reasoning: 'LLM 自动生成',
            }),
          )
        }
      }

      // fallback:LLM 不可达 / 返回无效 / 解析失败 → 返回模板桩(保留前端兼容格式)
      return reply.send(
        success({
          role: taskToRoleSlug(task),
          displayName: `${task.slice(0, 24)} 专家`,
          systemPrompt: `You are a specialized agent for: ${task}.`,
          skills: [],
          recommendedTasks: [],
          reasoning: 'LLM 不可达或返回无效,返回模板桩。',
        }),
      )
    },
  )

  // ---------- GET /subagents/agents/:role/evolution-history ----------

  server.get('/subagents/agents/:role/evolution-history', async (request, reply) => {
    await requireAuth(request, reply)
    const userId = request.userId
    if (!userId) return

    const { role } = request.params as { role: string }
    // 只取本人命名空间的历史(复合键见 evolutionHistories 注释);别人的记录结构上取不到
    const stored = evolutionHistories.get(evolutionKey(userId, role))
    if (stored) {
      return reply.send(success(stored))
    }
    // 返回初始空历史
    return reply.send(
      success({
        agentRole: role,
        currentPrompt: INITIAL_PROMPTS[role] ?? '',
        versions: [],
        recentRecords: [],
      }),
    )
  })

  // ---------- POST /subagents/agents/:role/evolve(调用 ai-service 分析演化) ----------

  server.post(
    '/subagents/agents/:role/evolve',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const { role } = request.params as { role: string }
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))

      // 读取**本人**的演化历史记录;无记录 → 无需演化,直接返回空桩(避免无谓 LLM 调用)
      const stored = evolutionHistories.get(evolutionKey(userId, role))
      const recentRecords = stored?.recentRecords ?? []
      if (recentRecords.length === 0) {
        return reply.send(
          success({
            agentRole: role,
            scannedRecords: 0,
            needsEvolution: false,
            patches: [],
            summary: '无演化记录,跳过分析。',
            analyzedAt: nowIso(),
          }),
        )
      }

      // 调用 ai-service /api/llm/complete,要求 LLM 分析记录并返回补丁
      const systemPrompt =
        "Analyze the agent's recent execution records and suggest prompt improvements. " +
        'Return JSON: { needsEvolution: boolean, patches: [{ originalText, suggestedReplacement, reason }], summary }'
      // 只取最近 10 条记录(避免上下文过长 + token 浪费)
      const recordsSample = recentRecords.slice(-10)
      const userMessage = JSON.stringify({
        agentRole: role,
        currentPrompt: stored?.currentPrompt ?? INITIAL_PROMPTS[role] ?? '',
        recentRecords: recordsSample,
      })

      const llmText = await callAiService(systemPrompt, userMessage)
      if (llmText) {
        const result = safeParseLlmJson<{
          needsEvolution?: boolean
          patches?: Array<{
            originalText?: unknown
            suggestedReplacement?: unknown
            reason?: unknown
          }>
          summary?: string
        }>(llmText)
        if (result) {
          // 安全过滤有效 patch(必须 originalText + suggestedReplacement 都是字符串)
          const patches: PromptPatch[] = []
          if (Array.isArray(result.patches)) {
            for (const p of result.patches) {
              if (
                p &&
                typeof p.originalText === 'string' &&
                typeof p.suggestedReplacement === 'string' &&
                typeof p.reason === 'string'
              ) {
                patches.push({
                  originalText: p.originalText,
                  suggestedReplacement: p.suggestedReplacement,
                  reason: p.reason,
                })
              }
            }
          }
          return reply.send(
            success({
              agentRole: role,
              scannedRecords: recentRecords.length,
              // needsEvolution 显式 false 时尊重 LLM 判断;否则按 patches 是否非空推断
              needsEvolution:
                typeof result.needsEvolution === 'boolean'
                  ? result.needsEvolution
                  : patches.length > 0,
              patches,
              summary: result.summary ?? `LLM 分析了 ${recentRecords.length} 条记录`,
              analyzedAt: nowIso(),
            }),
          )
        }
      }

      // fallback:LLM 不可达 / 返回无效 / 解析失败 → 返回空补丁桩
      return reply.send(
        success({
          agentRole: role,
          scannedRecords: recentRecords.length,
          needsEvolution: false,
          patches: [],
          summary: 'LLM 不可达或返回无效,跳过演化分析。',
          analyzedAt: nowIso(),
        }),
      )
    },
  )

  // ---------- POST /subagents/agents/:role/apply-evolution ----------

  server.post(
    '/subagents/agents/:role/apply-evolution',
    { preHandler: requireAdminRouteGuard },
    async (request, reply) => {
      const { role } = request.params as { role: string }
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))
      const parsed = applyEvolutionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { patches } = parsed.data

      // 应用补丁到**本人**的内存历史(复合键):别人的 currentPrompt / versions / recentRecords
      // 与本次写入完全不相交,B 的补丁不可能出现在 A 的版本里,也不可能清掉 A 的记录。
      const key = evolutionKey(userId, role)
      const stored = evolutionHistories.get(key)
      const currentPrompt = stored?.currentPrompt ?? INITIAL_PROMPTS[role] ?? ''
      let newPrompt = currentPrompt
      for (const p of patches) {
        if (p.originalText.length > 0) {
          newPrompt = newPrompt.replace(p.originalText, p.suggestedReplacement)
        }
      }

      const version: EvolutionVersion = {
        version: `v${(stored?.versions.length ?? 0) + 1}`,
        prompt: newPrompt,
        changes: patches,
        createdAt: nowIso(),
      }

      const history: EvolutionHistory = {
        agentRole: role,
        currentPrompt: newPrompt,
        versions: [...(stored?.versions ?? []), version],
        recentRecords: [],
      }
      evolutionHistories.set(key, history)
      return reply.send(success({ version }))
    },
  )

  // ---------- GET /subagents/:id/collaboration(从 subagent-dispatch-service 拉取) ----------

  server.get('/subagents/:id/collaboration', async (request, reply) => {
    await requireAuth(request, reply)
    const userId = request.userId
    if (!userId) return

    const { id } = request.params as { id: string }
    // S-ACL(2026-11-02):本端点此前按 id 直读 messages / dispatchStats —— 知道 id 就能跨租户
    // 读他人的协作消息与运行统计。闸必须在**读之前**,且与其余按 id 端点同源(ownsDispatchById):
    // 不存在与「不属于你」合并成同一个 404,不告诉调用方该 id 是否真实存在(防枚举,无 403)。
    if (!(await ownsDispatchById(id, userId, isAdminViewer(request)))) {
      return reply.status(404).send(error(404, '派单不存在'))
    }

    // 从 subagent-dispatch-service 获取协作消息(with_communication 模式产生)
    const messages = subagentDispatchService.getMessages(id)
    // 派单资源统计(若派单不存在返回 null,前端可据此判断 dispatch 是否存在)
    const dispatchStats = subagentDispatchService.getDispatchStats(id) ?? null

    // 推导协作关系(from→to:type 边,聚合 count 便于前端渲染关系图)
    // 用 Map 聚合避免相同 from→to:type 边重复出现
    const relationMap = new Map<string, { from: string; to: string; type: string; count: number }>()
    for (const msg of messages) {
      const key = `${msg.from}->${msg.to}:${msg.type}`
      const existing = relationMap.get(key)
      if (existing) {
        existing.count++
      } else {
        relationMap.set(key, { from: msg.from, to: msg.to, type: msg.type, count: 1 })
      }
    }
    const relations = Array.from(relationMap.values())

    return reply.send(
      success({
        dispatchId: id,
        // 派单不存在时 status='unknown',前端据此显示"派单未找到"
        dispatchStatus: dispatchStats?.status ?? 'unknown',
        messages,
        relations,
        totalMessages: messages.length,
      }),
    )
  })
}

export default subagentsExtendedRoutes

/**
 * 供回归测试 import 的进程内状态与判据(§22c:测试直接引源,不另写一份键/归属口径)。
 * 只给测试注入/读取进程内 Map,不挂任何路由、不改变对外契约。
 */
export const __test__ = {
  evolutionHistories,
  evolutionKey,
  /**
   * 注入内存替身（只换介质、不换判据）。落库后默认档测试不该被逼连真库：
   * `apps/api/vitest.config.ts` 的 include 面是 mock 测试，真库用例走 *.real.test.ts。
   */
  setCustomRoleRepository(repo: CustomRoleRepository) {
    customRoleRepository = repo
  },
  /** 恢复生产实现（DB）。 */
  resetCustomRoleRepository() {
    customRoleRepository = dbCustomRoleRepository
  },
  /** 唯一冲突判据（drizzle 会把 code 包进 cause，单测直接钉形状）。 */
  isUniqueViolation,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
