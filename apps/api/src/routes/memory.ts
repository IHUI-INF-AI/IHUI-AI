// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一记忆读写路由(P0-3 api 侧)。
 *
 * 作为 cli / ai-service / api 三端记忆同步的中枢。三端通过 HTTP 同步记忆:
 *  - cli 端:文件 MEMORY.md → 调用本接口上传/拉取
 *  - ai-service:Redis 消息列表 → 调用本接口持久化
 *  - api 端:conversations 表 → 本接口提供统一读写
 *
 * Redis key 格式:memory:<userId>:<scope>:<sessionId|projectKey|global>
 * Redis 不可用时降级为进程内 Map(仅开发环境,重启失效)。
 *
 * 端点:
 *  - GET    /memory            查询当前用户记忆(可选 scope/sessionId/projectKey 筛选)
 *  - POST   /memory            写入一条记忆
 *  - DELETE /memory/:id        删除指定记忆条目
 *  - GET    /memory/graph      记忆图谱子图(P3 #41 面板数据源;代理 ai-service 8803)
 *  - GET    /memory/status     四层记忆状态聚合(G-962 #76;MemoryPanel 数据源)
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
// G-815966:百分比裁剪走具名唯一出口,不再内联手搓(棘轮门基线 0)
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import {
  MEMORY_ENTRY_TYPES,
  MEMORY_SCOPES,
  type MemoryEntry,
  type MemoryScope,
  type MemoryEntryType,
} from '@ihui/types'
import {
  agentMemoryEpisodic,
  agentMemoryProcedural,
  agentMemorySemantic,
  agentMetaLessons,
  agentMultimodalMemory,
  agentSessionSummary,
  agentWorkingMemoryCompression,
  agents,
  chatConversations,
  userMemories,
} from '@ihui/database'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { isSystemAdminUser } from '../db/queries.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { db } from '../db/index.js'
import { success, error } from '../utils/response.js'

const SCOPES: readonly MemoryScope[] = MEMORY_SCOPES

import { countNoiseMemories, isLikelyEmptyMemory } from '../utils/empty-memory-detect.js'
import {
  classifyMemorySource,
  isInternalSessionId,
  listInternalSessionLikePatterns,
  listInternalSessionPrefixes,
} from '../utils/memory-provenance.js'

// 空记忆判定已抽到 ../utils/empty-memory-detect（真相源 = apps/ai-service/app/data/empty_memory_markers.json）：
// 判据零依赖、可被单测直接钉住，写入侧 Python 侧共读同一份。
export { isLikelyEmptyMemory }

const createEntrySchema = z.object({
  scope: z.enum(MEMORY_SCOPES).default('session'),
  type: z.enum(MEMORY_ENTRY_TYPES).default('fact'),
  category: z.string().default('未分类'),
  text: z.string().min(1).max(2000),
  source: z.string().default('api'),
  sessionId: z.string().optional(),
  projectKey: z.string().optional(),
})

const listQuerySchema = z.object({
  scope: z.enum(MEMORY_SCOPES).optional(),
  sessionId: z.string().optional(),
  projectKey: z.string().optional(),
})

const deleteQuerySchema = z.object({
  scope: z.enum(MEMORY_SCOPES).optional(),
  sessionId: z.string().optional(),
  projectKey: z.string().optional(),
})

/** 记忆层查询参数（2026-12-13，总管记忆面板真实数据源）。 */
const layersQuerySchema = z.object({
  // 默认 60：语义层常见上百条，面板一次要看到"真记忆"而不只是一屏空话。
  limit: z.coerce.number().int().min(1).max(100).default(60),
})

/** 记忆层单条改写参数：文本长度与写入侧上限保持一致，四层共用。 */
const layerUpdateBodySchema = z.object({
  text: z.string().trim().min(1, '记忆内容不能为空').max(2000, '记忆内容最多 2000 字'),
})

/** 记忆层单条删除参数。layer 白名单即"可删的四张表"。 */
const layerDeleteParamsSchema = z.object({
  layer: z.enum(['semantic', 'episodic', 'procedural', 'user']),
  id: z.string().min(1).max(64),
})

/** 记忆层手工写入参数：总管记忆面板「新增记忆」与 memory_write 同落语义层。 */
const layerWriteBodySchema = z.object({
  text: z.string().trim().min(1, '记忆内容不能为空').max(2000, '记忆内容最多 2000 字'),
  importance: z.number().min(0).max(1).optional(),
})

/** 记忆图谱查询参数(P3 #41)。 */
const graphQuerySchema = z.object({
  query: z.string().trim().min(1, 'query 不能为空'),
})

/** 记忆状态聚合查询参数(G-962 #76)。range 形如 24h/7d/30d,宽松解析,非法值回退 30d。 */
const memoryStatusQuerySchema = z.object({
  user_id: z.string().trim().min(1).max(200).optional(),
  range: z.string().trim().max(16).optional(),
})

interface MemoryStatusEntry {
  id: string
  content: string
  createdAt: string
  importance: number
}

function parseRangeMs(range: string | undefined): number {
  const m = /^(\d+)\s*([hdw])$/i.exec(range ?? '')
  if (!m) return 30 * 86_400_000
  const n = Number(m[1])
  const unit = (m[2] as string).toLowerCase()
  const factor = unit === 'h' ? 3_600_000 : unit === 'd' ? 86_400_000 : 604_800_000
  return n * factor
}

/** importance 归一到 0-100:score<=1 视为 0-1 小数(如 confidence)×100,否则按原值截断。 */
// numeric 列经 pg 回来可能是 string（drizzle 不替你做数值化），这里显式归一，
// 既满足类型，也避免 "0.7" 这类值参与比较时靠 JS 隐式转换碰运气。
function normalizeImportance(score: number | string | null | undefined): number {
  if (score === null || score === undefined) return 0
  const num = typeof score === 'string' ? Number(score) : score
  if (Number.isNaN(num)) return 0
  const v = num <= 1 ? num * 100 : num
  return Math.round(clampPercent(v))
}

function toIso(ts: Date | null | undefined): string {
  return ts ? new Date(ts).toISOString() : ''
}

/** ai-service 记忆图谱统一响应 {code, message, data}。 */
interface MemoryGraphResp {
  code?: number
  message?: string
  data?: {
    nodes?: Array<{ id: string; content: string; importanceScore: string; hit: boolean }>
    edges?: Array<{ source: string; target: string; relation: string; weight: string }>
  }
}

/** Redis 不可用时的进程内降级存储 */
const memFallback = new Map<string, MemoryEntry[]>()

function buildKey(
  userId: string,
  scope: MemoryScope,
  sessionId?: string,
  projectKey?: string,
): string {
  const suffix =
    scope === 'session'
      ? (sessionId ?? 'default')
      : scope === 'project'
        ? (projectKey ?? 'default')
        : scope
  return `memory:${userId}:${scope}:${suffix}`
}

async function readEntries(
  redis: { get: (k: string) => Promise<string | null> },
  key: string,
): Promise<MemoryEntry[]> {
  try {
    const raw = await redis.get(key)
    if (!raw) return []
    return JSON.parse(raw) as MemoryEntry[]
  } catch {
    return memFallback.get(key) ?? []
  }
}

async function writeEntries(
  redis: { set: (k: string, v: string) => Promise<unknown> },
  key: string,
  entries: MemoryEntry[],
): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(entries))
  } catch {
    memFallback.set(key, entries)
  }
}

/**
 * 压缩计数的运行时容错：pg 可能把 integer 以字符串返回，字符串直接参与加法会变成拼接
 * (`"5" + 3 === "53"`)。统一归一为有限数字，非法/缺失按 0。
 */
export function toFiniteCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

/** 压缩条目展示文案；计数一律先经 toFiniteCount 归一，避免类型漂移造成静默错值。 */
export function formatWorkingCompression(
  originalMessages: unknown,
  compressedTo: unknown,
  strategy: string | null,
): string {
  return `压缩 ${toFiniteCount(originalMessages)} 条 → ${toFiniteCount(compressedTo)}(${strategy ?? 'summary'})`
}

export const memoryRoutes: FastifyPluginAsync = async (server) => {
  // GET /memory — 查询当前用户记忆
  server.get('/memory', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const userId = request.userId!

    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const { scope, sessionId, projectKey } = parsed.data
    let entries: MemoryEntry[] = []

    if (scope) {
      const key = buildKey(userId, scope, sessionId, projectKey)
      entries = await readEntries(server.redis, key)
    } else {
      // 无 scope:聚合所有作用域
      const lists = await Promise.all(
        SCOPES.map((s) => readEntries(server.redis, buildKey(userId, s, sessionId, projectKey))),
      )
      entries = lists.flat()
    }

    return reply.send(success({ entries, total: entries.length }))
  })

  // POST /memory — 写入一条记忆
  server.post('/memory', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const userId = request.userId!

    const parsed = createEntrySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const { scope, type, category, text, source, sessionId, projectKey } = parsed.data
    const now = new Date().toISOString()
    const entry: MemoryEntry = {
      id: randomUUID(),
      scope,
      type: type as MemoryEntryType,
      category,
      text,
      source,
      createdAt: now,
      updatedAt: now,
    }

    const key = buildKey(userId, scope as MemoryScope, sessionId, projectKey)
    const entries = await readEntries(server.redis, key)
    entries.push(entry)
    await writeEntries(server.redis, key, entries)

    return reply.status(201).send(success(entry))
  })

  // DELETE /memory/:id — 删除指定记忆条目
  server.delete<{ Params: { id: string } }>('/memory/:id', async (request, reply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const userId = request.userId!

    const parsed = deleteQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const { scope, sessionId, projectKey } = parsed.data
    const targetScopes = scope ? [scope as MemoryScope] : SCOPES
    const targetKeys = targetScopes.map((s) => buildKey(userId, s, sessionId, projectKey))
    const lists = await Promise.all(targetKeys.map((key) => readEntries(server.redis, key)))

    for (let i = 0; i < targetScopes.length; i++) {
      const entries = lists[i]!
      const idx = entries.findIndex((e) => e.id === request.params.id)
      if (idx >= 0) {
        const removed = entries.splice(idx, 1)
        await writeEntries(server.redis, targetKeys[i]!, entries)
        return reply.send(success({ id: request.params.id, deleted: removed.length > 0 }))
      }
    }

    return reply.status(404).send(error(404, '记忆条目不存在'))
  })

  // GET /memory/graph — 记忆图谱子图(P3 #41 阶段3 前端面板的数据源;代理 ai-service 8803)
  //
  // 2026-09-17 补齐:ai-service 侧实现早已存在(`app/routers/memory_graph.py`,
  // prefix="/api" → GET /api/memory/graph,服务层 graph_service 已按
  // {nodes:[{id,content,importanceScore,hit}], edges:[{source,target,relation,weight}]}
  // 返回),web 端 `memory-graph-panel.tsx` 也在调它,但 **api 层从未注册该路由** →
  // 生产 nginx `location /api/` 直连 api(8802,不经 Next rewrite)→ 线上恒 404,
  // 记忆图谱面板永远空图。此处按 agent-canvas 的既有代理模式补通路。
  //
  // 身份:aiServiceFetch 透传用户 Authorization,ai-service 从 request.state.user_id 取值
  // (与 /api/llm/* 同源;metadata.userId 不可信)。
  server.get('/memory/graph', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = graphQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const resp = await aiServiceFetch(
        request,
        `/api/memory/graph?query=${encodeURIComponent(parsed.data.query)}`,
      )
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        const status = resp.status === 400 ? 400 : 502
        return reply
          .status(status)
          .send(
            error(status, `ai-service memory graph failed: ${resp.status} ${text.slice(0, 200)}`),
          )
      }
      const payload = (await resp.json()) as MemoryGraphResp
      if (payload.code !== 0) {
        return reply.status(502).send(error(502, payload.message ?? 'ai-service 响应异常'))
      }
      return reply.send(
        success({ nodes: payload.data?.nodes ?? [], edges: payload.data?.edges ?? [] }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(502).send(error(502, '记忆图谱查询失败'))
    }
  })

  // GET /memory/status — 四层记忆状态聚合(G-962 批 4a #76;MemoryPanel 消费 {layers:[...]})
  //
  // 真实数据源为引擎记忆四表(agent-state schema):
  //  working    ← agent_working_memory_compression(工作记忆压缩审计日志)
  //  episodic   ← agent_session_summary(会话摘要)
  //  semantic   ← agent_multimodal_memory(多模态记忆)
  //  procedural ← agent_meta_lessons(元经验教训)
  server.get('/memory/status', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = memoryStatusQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // 身份只认承载层注入的主体(§5「认证不等于授权」)。
    // 旧口径 `parsed.data.user_id ?? request.userId` 让**客户端参数优先**,于是任一登录用户
    // 改一个 ?user_id= 就能读别人(或任意 agent)的四层记忆**内容本体**(摘要文本、多模态
    // caption、元经验教训标题与正文)——注释里自称"已知残段",但四张表的谓词确实只由它决定。
    // 现在只承认三种格:等于本人 / 是本人名下的 agent(必须查 agents 归属证明) / 系统管理员。
    // 拒绝时回 404 而不是 403:403 等于替人确认"这个 id 确实存在",id 就变成可枚举资源。
    const principal = request.userId!
    const requestedScope = parsed.data.user_id
    let userId = principal
    if (requestedScope && requestedScope !== principal) {
      const ownedAgent = await db
        .select({ agentId: agents.agentId })
        .from(agents)
        .where(and(eq(agents.agentId, requestedScope), eq(agents.userId, principal)))
        .limit(1)
      const allowed = ownedAgent.length > 0 || (await isSystemAdminUser(principal))
      if (!allowed) return reply.status(404).send(error(404, '记忆数据不存在'))
      userId = requestedScope
    }
    const since = new Date(Date.now() - parseRangeMs(parsed.data.range))

    const wCond = and(
      eq(agentWorkingMemoryCompression.userId, userId),
      gte(agentWorkingMemoryCompression.createdAt, since),
    )
    const eCond = and(
      eq(agentSessionSummary.userId, userId),
      gte(agentSessionSummary.createdAt, since),
    )
    const sCond = and(
      eq(agentMultimodalMemory.userId, userId),
      gte(agentMultimodalMemory.createdAt, since),
    )
    const pCond = and(eq(agentMetaLessons.userId, userId), gte(agentMetaLessons.createdAt, since))

    const [
      workingCount,
      episodicCount,
      semanticCount,
      proceduralCount,
      workingRows,
      episodicRows,
      semanticRows,
      proceduralRows,
    ] = await Promise.all([
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentWorkingMemoryCompression)
        .where(wCond),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentSessionSummary)
        .where(eCond),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentMultimodalMemory)
        .where(sCond),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentMetaLessons)
        .where(pCond),
      db
        .select({
          id: agentWorkingMemoryCompression.id,
          originalMessages: agentWorkingMemoryCompression.originalMessages,
          compressedTo: agentWorkingMemoryCompression.compressedTo,
          strategy: agentWorkingMemoryCompression.strategy,
          createdAt: agentWorkingMemoryCompression.createdAt,
        })
        .from(agentWorkingMemoryCompression)
        .where(wCond)
        .orderBy(desc(agentWorkingMemoryCompression.createdAt))
        .limit(20),
      db
        .select({
          id: agentSessionSummary.id,
          summary: agentSessionSummary.summary,
          importanceScore: agentSessionSummary.importanceScore,
          createdAt: agentSessionSummary.createdAt,
        })
        .from(agentSessionSummary)
        .where(eCond)
        .orderBy(desc(agentSessionSummary.createdAt))
        .limit(20),
      db
        .select({
          id: agentMultimodalMemory.id,
          caption: agentMultimodalMemory.caption,
          importanceScore: agentMultimodalMemory.importanceScore,
          createdAt: agentMultimodalMemory.createdAt,
        })
        .from(agentMultimodalMemory)
        .where(sCond)
        .orderBy(desc(agentMultimodalMemory.createdAt))
        .limit(20),
      db
        .select({
          id: agentMetaLessons.id,
          title: agentMetaLessons.title,
          content: agentMetaLessons.content,
          confidence: agentMetaLessons.confidence,
          createdAt: agentMetaLessons.createdAt,
        })
        .from(agentMetaLessons)
        .where(pCond)
        .orderBy(desc(agentMetaLessons.createdAt))
        .limit(20),
    ])

    const workingEntries: MemoryStatusEntry[] = workingRows.map((r) => ({
      id: r.id,
      content: formatWorkingCompression(r.originalMessages, r.compressedTo, r.strategy),
      createdAt: toIso(r.createdAt),
      importance: 0,
    }))
    const episodicEntries: MemoryStatusEntry[] = episodicRows.map((r) => ({
      id: r.id,
      content: r.summary ?? '',
      createdAt: toIso(r.createdAt),
      importance: normalizeImportance(r.importanceScore),
    }))
    const semanticEntries: MemoryStatusEntry[] = semanticRows.map((r) => ({
      id: r.id,
      content: r.caption ?? '',
      createdAt: toIso(r.createdAt),
      importance: normalizeImportance(r.importanceScore),
    }))
    const proceduralEntries: MemoryStatusEntry[] = proceduralRows.map((r) => ({
      id: String(r.id),
      content: r.title ? `${r.title}:${r.content ?? ''}` : (r.content ?? ''),
      createdAt: toIso(r.createdAt),
      importance: normalizeImportance(r.confidence),
    }))

    return reply.send(
      success({
        layers: [
          { layer: 'working', count: workingCount[0]?.c ?? 0, entries: workingEntries },
          { layer: 'episodic', count: episodicCount[0]?.c ?? 0, entries: episodicEntries },
          { layer: 'semantic', count: semanticCount[0]?.c ?? 0, entries: semanticEntries },
          { layer: 'procedural', count: proceduralCount[0]?.c ?? 0, entries: proceduralEntries },
        ],
      }),
    )
  })

  /**
   * GET /memory/layers — 总管「记忆」面板的真实数据源（2026-12-13 立）。
   *
   * 为什么不复用现有两条：
   *  - GET /memory 读 Redis 的 MemoryEntry —— 总管对话从不往那里写，恒空；
   *  - GET /memory/status 查 agent_multimodal_memory / agent_meta_lessons —— 长期为 0；
   *  - 引擎真正在写的是 agent_memory_semantic / episodic / procedural 与 user_memories。
   * 面板读错源 ⇒ 看到「总管还没有记住任何内容」，而库里其实有上百条。
   *
   * 身份只认 request.userId：不接受 ?user_id=（避开 /memory/status 修过的越权形态）。
   */
  server.get('/memory/layers', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = layersQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const limit = parsed.data.limit

    const [
      semanticRows,
      episodicRows,
      proceduralRows,
      userRows,
      semanticCount,
      episodicCount,
      proceduralCount,
      userCount,
      semanticAllContents,
    ] = await Promise.all([
      db
        .select({
          id: agentMemorySemantic.id,
          content: agentMemorySemantic.content,
          importanceScore: agentMemorySemantic.importanceScore,
          createdAt: agentMemorySemantic.createdAt,
          lastAccessedAt: agentMemorySemantic.lastAccessedAt,
          // 只取来源键，不整列拖 metadata（可能含长篇理由文本）
          sessionId: sql<string | null>`${agentMemorySemantic.metadata}->>'sessionId'`,
        })
        .from(agentMemorySemantic)
        .where(eq(agentMemorySemantic.userId, userId))
        .orderBy(desc(agentMemorySemantic.createdAt))
        .limit(limit),
      db
        .select({
          id: agentMemoryEpisodic.id,
          content: agentMemoryEpisodic.content,
          summary: agentMemoryEpisodic.summary,
          importanceScore: agentMemoryEpisodic.importanceScore,
          createdAt: agentMemoryEpisodic.createdAt,
          sessionId: agentMemoryEpisodic.sessionId,
        })
        .from(agentMemoryEpisodic)
        .where(eq(agentMemoryEpisodic.userId, userId))
        .orderBy(desc(agentMemoryEpisodic.createdAt))
        .limit(limit),
      db
        .select({
          id: agentMemoryProcedural.id,
          pattern: agentMemoryProcedural.pattern,
          toolName: agentMemoryProcedural.toolName,
          successCount: agentMemoryProcedural.successCount,
          failureCount: agentMemoryProcedural.failureCount,
          importanceScore: agentMemoryProcedural.importanceScore,
          createdAt: agentMemoryProcedural.createdAt,
        })
        .from(agentMemoryProcedural)
        .where(eq(agentMemoryProcedural.userId, userId))
        .orderBy(desc(agentMemoryProcedural.importanceScore))
        .limit(limit),
      db
        .select({
          id: userMemories.id,
          memoryType: userMemories.memoryType,
          content: userMemories.content,
          summary: userMemories.summary,
          importance: userMemories.importance,
          createdAt: userMemories.createdAt,
        })
        .from(userMemories)
        .where(and(eq(userMemories.userId, userId), eq(userMemories.status, 'active')))
        .orderBy(desc(userMemories.createdAt))
        .limit(limit),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentMemorySemantic)
        .where(eq(agentMemorySemantic.userId, userId)),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentMemoryEpisodic)
        .where(eq(agentMemoryEpisodic.userId, userId)),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(agentMemoryProcedural)
        .where(eq(agentMemoryProcedural.userId, userId)),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(userMemories)
        .where(and(eq(userMemories.userId, userId), eq(userMemories.status, 'active'))),
      // 空话计数必须按「全量」算：旧写法只统计本页 limit 条，库里 4 条空话、
      // 面板只报 1 条，其余落在分页之外，用户既看不见也清不掉。
      // 只取 content 一列（不碰 embedding），几百条量级开销可忽略。
      db
        .select({ content: agentMemorySemantic.content })
        .from(agentMemorySemantic)
        .where(eq(agentMemorySemantic.userId, userId)),
    ])

    // ── 来源追溯（2026-12-13）────────────────────────────────────────────
    // 语义记忆的来源只记在 metadata.sessionId 里；能 join 到会话才给标题。
    // 批量补标题（一次查询，不按条回表）：只查真会话 id，评测前缀直接跳过。
    const sourceConversationIds = Array.from(
      new Set(
        [...semanticRows, ...episodicRows]
          .map((r) => r.sessionId)
          .filter((sid): sid is string => Boolean(sid) && !isInternalSessionId(sid)),
      ),
    )
    const conversationTitles = new Map<string, string>()
    const matchedConversationIds = new Set<string>()
    if (sourceConversationIds.length > 0) {
      const titleRows = await db
        .select({
          id: sql<string>`${chatConversations.id}::text`,
          title: chatConversations.title,
        })
        .from(chatConversations)
        .where(
          sql`${chatConversations.id}::text IN (${sql.join(
            sourceConversationIds.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        )
      for (const row of titleRows) {
        matchedConversationIds.add(row.id)
        const title = (row.title ?? '').trim()
        if (title) conversationTitles.set(row.id, title)
      }
    }

    /**
     * 给 classifyMemorySource 的第二个入参：
     * null = 会话查不到（来源不可考）；'' = 会话在、标题空；否则是标题。
     */
    const conversationTitleFor = (sessionId: string | null): string | null => {
      if (!sessionId) return null
      if (conversationTitles.has(sessionId)) return conversationTitles.get(sessionId) ?? ''
      return matchedConversationIds.has(sessionId) ? '' : null
    }

    const semanticItems = semanticRows.map((r) => ({
      id: r.id,
      text: r.content,
      importance: normalizeImportance(r.importanceScore),
      createdAt: toIso(r.createdAt),
      lastAccessedAt: toIso(r.lastAccessedAt),
      noise: isLikelyEmptyMemory(r.content),
      source: classifyMemorySource(r.sessionId, conversationTitleFor(r.sessionId ?? null)),
    }))
    const episodicItems = episodicRows.map((r) => ({
      id: r.id,
      text: (r.summary ?? '').trim() || r.content,
      importance: normalizeImportance(r.importanceScore),
      createdAt: toIso(r.createdAt),
      noise: isLikelyEmptyMemory(r.summary ?? r.content),
      source: classifyMemorySource(r.sessionId, conversationTitleFor(r.sessionId)),
    }))
    const proceduralItems = proceduralRows.map((r) => ({
      id: r.id,
      text: r.pattern,
      toolName: r.toolName,
      successCount: r.successCount,
      failureCount: r.failureCount,
      importance: normalizeImportance(r.importanceScore),
      createdAt: toIso(r.createdAt),
      noise: false,
    }))
    const userItems = userRows.map((r) => ({
      id: r.id,
      text: (r.summary ?? '').trim() || r.content,
      memoryType: r.memoryType,
      importance: clampPercent(r.importance) / 100,
      createdAt: toIso(r.createdAt),
      noise: isLikelyEmptyMemory(r.summary ?? r.content),
    }))

    const layers = [
      {
        key: 'semantic' as const,
        label: '语义记忆',
        hint: '从对话里提炼的长期事实与偏好',
        total: semanticCount[0]?.c ?? 0,
        items: semanticItems,
      },
      {
        key: 'episodic' as const,
        label: '情景记忆',
        hint: '过去会话的片段摘要',
        total: episodicCount[0]?.c ?? 0,
        items: episodicItems,
      },
      {
        key: 'procedural' as const,
        label: '程序记忆',
        hint: '工具用法的成功与失败经验',
        total: proceduralCount[0]?.c ?? 0,
        items: proceduralItems,
      },
      {
        key: 'user' as const,
        label: '用户画像',
        hint: '关于你的结构化画像条目',
        total: userCount[0]?.c ?? 0,
        items: userItems,
      },
    ]

    const total = layers.reduce((sum, layer) => sum + layer.total, 0)
    // 全量口径：与 total 对齐，不再只数本页那 60 条
    const noiseCount = countNoiseMemories(semanticAllContents.map((r) => r.content))

    // 评测来源同样是全量口径：面板要能说清「这些不是你的记忆」，并能一键清。
    // ARRAY[…]::text[] 的 cast 不能省 —— 参数化后 PG 推断不出 $n 的类型。
    // 百分号必须进参数值（listInternalSessionLikePatterns 给 'task-suite-%'），
    // 若把 % 拼在占位符外面，渲染成 `$1%`，PG 直接 syntax error（2026-12-13 实测）。
    const internalPrefixArray = sql`ARRAY[${sql.join(
      listInternalSessionLikePatterns().map((pattern) => sql`${pattern}`),
      sql`, `,
    )}]::text[]`
    const internalSourceCount = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(agentMemorySemantic)
      .where(
        and(
          eq(agentMemorySemantic.userId, userId),
          sql`(${agentMemorySemantic.metadata}->>'sessionId') LIKE ANY (${internalPrefixArray})`,
        ),
      )

    return reply.send(
      success({
        total,
        noiseCount,
        internalSourceCount: internalSourceCount[0]?.c ?? 0,
        layers,
      }),
    )
  })

  /**
   * POST /memory/layers — 用户亲手新增一条语义记忆（2026-12-31 Q4-01）。
   *
   * UI 上的「新增记忆」和总管 memory_write 落同一张 agent_memory_semantic 表；
   * 不生成 embedding（零付费），召回时该条走关键词兜底，后续如果接入免费向量再回填。
   */
  server.post('/memory/layers', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = layerWriteBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const text = parsed.data.text
    const importance = parsed.data.importance ?? 0.7
    try {
      const [row] = await db
        .insert(agentMemorySemantic)
        .values({
          userId,
          content: text,
          importanceScore: String(importance),
          metadata: { source: 'master_memory_manual' },
        })
        .returning({
          id: agentMemorySemantic.id,
          createdAt: agentMemorySemantic.createdAt,
        })
      if (!row) return reply.status(500).send(error(500, '写入记忆失败'))
      return reply.send(
        success({
          item: {
            id: row.id,
            text,
            importance,
            createdAt: toIso(row.createdAt),
            noise: isLikelyEmptyMemory(text),
          },
        }),
      )
    } catch (reason) {
      request.log?.warn?.({ err: reason }, 'manual memory write failed')
      return reply.status(500).send(error(500, '写入记忆失败'))
    }
  })

  /**
   * PATCH /memory/layers/:layer/:id — 用户亲手改写一条引擎记忆（2026-12-20）。
   *
   * 只改展示文本，归属仍由 user_id = 当前主体 兜底；找不到就 404。
   * 语义层刻意保留原 embedding：编辑请求不触发外部向量调用（零付费），
   * 原有向量仍能按原语义邻近召回这条记忆，文本则以用户改写后的为准。
   */
  server.patch<{ Params: { layer: string; id: string } }>(
    '/memory/layers/:layer/:id',
    async (request, reply) => {
      if (!(await checkAuthOrInternalService(request, reply))) return
      const parsedParams = layerDeleteParamsSchema.safeParse(request.params)
      if (!parsedParams.success) {
        return reply
          .status(400)
          .send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
      }
      const parsedBody = layerUpdateBodySchema.safeParse(request.body ?? {})
      if (!parsedBody.success) {
        return reply.status(400).send(error(400, parsedBody.error.issues[0]?.message ?? '参数错误'))
      }
      const { layer, id } = parsedParams.data
      const userId = request.userId!
      const text = parsedBody.data.text
      const summary = text.slice(0, 500)

      try {
        let updated: Array<{ id: string }> = []
        if (layer === 'semantic') {
          updated = await db
            .update(agentMemorySemantic)
            .set({ content: text })
            .where(and(eq(agentMemorySemantic.id, id), eq(agentMemorySemantic.userId, userId)))
            .returning({ id: agentMemorySemantic.id })
        } else if (layer === 'episodic') {
          updated = await db
            .update(agentMemoryEpisodic)
            .set({ content: text, summary })
            .where(and(eq(agentMemoryEpisodic.id, id), eq(agentMemoryEpisodic.userId, userId)))
            .returning({ id: agentMemoryEpisodic.id })
        } else if (layer === 'procedural') {
          const [current] = await db
            .select({ id: agentMemoryProcedural.id, pattern: agentMemoryProcedural.pattern })
            .from(agentMemoryProcedural)
            .where(and(eq(agentMemoryProcedural.id, id), eq(agentMemoryProcedural.userId, userId)))
            .limit(1)
          updated = current ? [{ id: current.id }] : []
          if (current && current.pattern !== text) {
            const changed = { pattern: text }
            await db
              .update(agentMemoryProcedural)
              .set({ ...changed, updatedAt: new Date() })
              .where(
                and(eq(agentMemoryProcedural.id, id), eq(agentMemoryProcedural.userId, userId)),
              )
          }
        } else {
          const [current] = await db
            .select({
              id: userMemories.id,
              content: userMemories.content,
              summary: userMemories.summary,
            })
            .from(userMemories)
            .where(and(eq(userMemories.id, id), eq(userMemories.userId, userId)))
            .limit(1)
          updated = current ? [{ id: current.id }] : []
          if (current) {
            const changed: { content?: string; summary?: string } = {}
            if (current.content !== text) changed.content = text
            if (current.summary !== summary) changed.summary = summary
            if (Object.keys(changed).length > 0) {
              await db
                .update(userMemories)
                .set({ ...changed, updatedAt: new Date() })
                .where(and(eq(userMemories.id, id), eq(userMemories.userId, userId)))
            }
          }
        }

        if (updated.length === 0) {
          return reply.status(404).send(error(404, '记忆条目不存在'))
        }
        return reply.send(success({ id, layer, text, noise: isLikelyEmptyMemory(text) }))
      } catch (reason) {
        if ((reason as { code?: string }).code === '23505') {
          return reply.status(409).send(error(409, '已经有完全相同的程序记忆'))
        }
        throw reason
      }
    },
  )

  /**
   * DELETE /memory/layers/:layer/:id — 真的把某条引擎记忆删掉（2026-12-13）。
   *
   * 与 DELETE /memory/:id 的区别：那条只删 Redis MemoryEntry（总管从不写），点「忘记」
   * 等于什么都没删。这里按层落到 agent_memory_semantic / episodic / procedural / user_memories，
   * 归属由 user_id = 当前主体 兜底，删不到就 404（不替人确认 id 是否存在）。
   */
  server.delete<{ Params: { layer: string; id: string } }>(
    '/memory/layers/:layer/:id',
    async (request, reply) => {
      if (!(await checkAuthOrInternalService(request, reply))) return
      const parsed = layerDeleteParamsSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { layer, id } = parsed.data
      const userId = request.userId!

      let removed: Array<{ id: string }> = []
      if (layer === 'semantic') {
        removed = await db
          .delete(agentMemorySemantic)
          .where(and(eq(agentMemorySemantic.id, id), eq(agentMemorySemantic.userId, userId)))
          .returning({ id: agentMemorySemantic.id })
      } else if (layer === 'episodic') {
        removed = await db
          .delete(agentMemoryEpisodic)
          .where(and(eq(agentMemoryEpisodic.id, id), eq(agentMemoryEpisodic.userId, userId)))
          .returning({ id: agentMemoryEpisodic.id })
      } else if (layer === 'procedural') {
        removed = await db
          .delete(agentMemoryProcedural)
          .where(and(eq(agentMemoryProcedural.id, id), eq(agentMemoryProcedural.userId, userId)))
          .returning({ id: agentMemoryProcedural.id })
      } else {
        removed = await db
          .delete(userMemories)
          .where(and(eq(userMemories.id, id), eq(userMemories.userId, userId)))
          .returning({ id: userMemories.id })
      }

      if (removed.length === 0) {
        return reply.status(404).send(error(404, '记忆条目不存在'))
      }
      return reply.send(success({ id, layer }))
    },
  )

  /**
   * POST /memory/layers/purge-internal — 清掉评测/自检写进来的记忆（2026-12-13）。
   *
   * 为什么需要：写入侧刚加了拒收（memory_provenance.is_internal_session_id），但存量
   * 还躺在库里。实测本机 169 条语义记忆全部来自 benchmarks/tool-use —— 这些是测试用例
   * 编的事实（「月薪 15000、两个孩子」），留着会被真实对话召回，等于总管对用户的认知
   * 从根上就是错的。
   *
   * 安全：必须显式 confirm=true 才动手；只删 session id 命中内部前缀的条目，不碰真会话；
   * 身份只认 request.userId。
   */
  server.post('/memory/layers/purge-internal', async (request, reply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = z
      .object({ confirm: z.literal(true, { message: '需要 confirm=true 才会清理' }) })
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const prefixes = listInternalSessionPrefixes()
    // ARRAY[…]::text[] 的 cast 不能省，否则 PG 推断不出参数类型；
    // 百分号同样必须在参数值内部（见上方 internalPrefixArray 的注释）。
    const prefixArray = sql`ARRAY[${sql.join(
      listInternalSessionLikePatterns().map((pattern) => sql`${pattern}`),
      sql`, `,
    )}]::text[]`

    // 语义层：来源记在 metadata.sessionId
    const removedSemantic = await db
      .delete(agentMemorySemantic)
      .where(
        and(
          eq(agentMemorySemantic.userId, userId),
          sql`(${agentMemorySemantic.metadata}->>'sessionId') LIKE ANY (${prefixArray})`,
        ),
      )
      .returning({ id: agentMemorySemantic.id })
    // 情景层：来源是自家 session_id 列
    const removedEpisodic = await db
      .delete(agentMemoryEpisodic)
      .where(
        and(
          eq(agentMemoryEpisodic.userId, userId),
          sql`${agentMemoryEpisodic.sessionId} LIKE ANY (${prefixArray})`,
        ),
      )
      .returning({ id: agentMemoryEpisodic.id })

    return reply.send(
      success({
        removed: removedSemantic.length + removedEpisodic.length,
        removedSemantic: removedSemantic.length,
        removedEpisodic: removedEpisodic.length,
        prefixes,
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
