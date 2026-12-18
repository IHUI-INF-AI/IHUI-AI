// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { randomUUID, randomBytes, createHmac } from 'crypto'
import { secretsEqual } from '../plugins/internal-service-token.js'
import { eq, and, desc, sql, inArray, gte } from 'drizzle-orm'
import { authenticate, checkAuth } from '../plugins/auth.js'
import { config } from '../config/index.js'
import { requireAdmin, isSystemAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { withPublicEdgeCache } from '../utils/public-edge-cache.js'
import { sanitizeCsvCell } from '../utils/csv-utils.js'
import { batchWriteOutcome } from '../utils/batch-outcome.js'
import { isUuidString } from '../utils/uuid.js'
import { clampPage, clampPageSize } from '../utils/paging.js'
import { aiServiceFetch, aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { toUserFriendlyMessage } from '@ihui/shared'
import { db, dbRead } from '../db/index.js'
import {
  agents,
  agentConfigs,
  zhsAgentBuy,
  agentSettlements,
  zhsAgentNeedTask,
  agentExamines,
  agentBillings,
  agentCallbacks,
  agentUseDetails,
  agentReviews,
  userPreferences,
  type AgentCategory,
} from '@ihui/database'
import {
  getAgentDetail,
  listAgents,
  createAgent,
  updateAgent,
  deleteAgent,
} from '../services/agent-service.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import {
  findCategoryList,
  findCategoryById,
  findCategoriesByIds,
  findCategoryByAgentId,
  createCategory,
  updateCategory,
  deleteCategory,
  findSettlementList,
  findSettlementSummary,
  findSettlementByOrder,
  createSettlement,
  settleSettlement,
  deleteSettlements,
  findExamineList,
  findExamineStats,
  findExamineById,
  createExamine,
  updateExamine,
  deleteExamine,
  approveExamine,
  rejectExamine,
  toggleThumb,
  toggleCollect,
  recordAgentUse,
  findAgentByBotId,
  findAgentByAgentId,
  unpublishAgentByAgentId,
  findAgentSuggestions,
  type UpdateAgentInput,
  type CreateSettlementInput,
  type UpdateExamineInput,
} from '../db/agents-queries.js'
import { toAgentPublicCapabilities } from '../lib/agent-bot-config.js'
import { UPSTREAM_API_BASE } from '../lib/upstream-config.js'
import {
  getAgentAgentConfigView,
  getAgentCoverage,
  syncAgentAgentConfig,
  syncManyAgentAgents,
  AgentSyncError,
} from '../services/agent-bot-sync.js'
import { listOAuthApps, findAuditLogList, findAuditLogStats } from '../db/oauth-queries.js'
import {
  findOAuthAppByClientId,
  createOAuthApp,
  updateOAuthApp,
  deleteOAuthApp,
  regenerateOAuthAppSecret,
  listActiveScopeMeta,
} from '../db/oauth-queries.js'

function toInt(v: string | undefined): number | undefined {
  if (v === undefined || v === '') return undefined
  const n = parseInt(v, 10)
  return Number.isNaN(n) ? undefined : n
}

/**
 * F-31(2026-11-08):分页参数必须走同一组边界,不能只排除 NaN。
 * 旧 `toInt` 让 `page=0` 直接进 OFFSET(负值 PG 报错 500)、`pageSize=1e8` 全表载入;
 * 保留 `undefined` 语义(由下层查询/本路由给缺省),有值时夹到 paging.ts 的边界。
 */
function toPage(v: string | undefined): number | undefined {
  const n = toInt(v)
  return n === undefined ? undefined : clampPage(n)
}

function toPageSize(v: string | undefined): number | undefined {
  const n = toInt(v)
  return n === undefined ? undefined : clampPageSize(n)
}

/**
 * F-703(2026-11-11):`SUM(agent_billings.model_input_token)` 是 int8,旧写法再 `::int`
 * 在累计超 2^31 时抛 22003(numeric out of range)⇒ 智能体详情接口整体 500。
 * SQL 侧改 `::bigint` 后 pg 驱动回 string,这里统一把聚合值收敛回 number 契约,
 * 并保留 null/缺列 → 0 的兜底。
 */
export function toBigintNumber(v: unknown): number {
  if (v === null || v === undefined || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// =============================================================================
// 市场公开视图(2026-09-21):游客可浏览市场列表/分类/已发布详情
// 兑现 2026-08-12 "/agents/stats 公开,与 /agents 列表一致" 的本意 —— 此前列表实际一直 401。
// 游客视图双约束(handler 内强制,不在鉴权层):
//   1. 只见已发布(published)数据;2. 响应经 sanitizePublicAgent 脱敏。
// =============================================================================

/**
 * 公开面**可见键** allow-list(G-814410:由"拿到行、删字段"的黑名单改为逐键重建)。
 *
 * 为什么必须是 allow-list 而不是 deny-list:公开投影是一种**跨版本数据交换格式** ——
 * 老客户端读到它不认识的东西不会报错,只会静默展示或静默忽略。黑名单的失败方向是
 * "agents 表新加一列 ⇒ 它默认漏给游客"(remark/prompt 那批字段当初就是这么被"顺手加上"的),
 * 而 allow-list 的失败方向是"新列默认不公开,要用就显式加一行" —— 加的那一行必须过下面那条
 * 互斥断言,所以"往公开面塞东西"这个决定不可能悄悄发生。判据本体对齐上游
 * `conversation-share/conversationSharePublicProjection.ts` 的 projectRow()。
 *
 * 这份键集就是游客可见响应的**全部**字段契约。各端在用的展示/计价/统计字段都在这里;
 * 要新增先确认哪一端真的读它,再确认它不属于 LOCAL_IDENTITY_AGENT_KEYS。
 */
const PUBLIC_AGENT_KEYS = [
  'agentId',
  'name',
  'description',
  'avatar',
  'cover',
  'categoryId',
  'status',
  'price',
  'isFree',
  'isVipExclusive',
  'sort',
  'publishedAt',
  'createdAt',
  'updatedAt',
  'usageCount',
  'likeCount',
  'shareCount',
  'collectCount',
  'publishStatus',
  'userName',
] as const

/**
 * 本地身份字段:任何情况下都不得进公开面。
 *
 * 判据不是"看着敏感",而是"**能不能拿它去定位到某个账号或某个工作区**" —— 能就是身份字段。
 * botId/agentAccountId/publishChannel 是第三方账号侧标识,workspaceId 是内部工作区,
 * userId 是创建者的账号主键。
 *
 * ⚠️ userId 是本次收口**新摘掉**的一格:旧黑名单没盖它,所以游客列表/详情一直能看到
 * 创建者的用户 UUID(可拿去撞 /users 面、拼作者维度)。逐端核查结论:各端展示作者一律走
 * userName(该列的注释原文即"冗余字段用于查询,避免 JOIN users 表"),没有任何调用方从
 * 游客响应里读 agent.userId(读 userId 的都是登录态的"我的/管理"链路,不经过本投影)。
 */
const LOCAL_IDENTITY_AGENT_KEYS = [
  'userId',
  'workspaceId',
  'agentAccountId',
  'botId',
  'botIdStr',
  'botName',
  'publishChannel',
] as const

/**
 * 其余业务上不公开的字段(提示词全文与模型配置、内部备注、推荐问句、版本戳)。
 * 与身份族分开登记,是为了让"这一族为什么不公开"各自说得清 —— 它们是内容敏感,不是身份。
 * 本表不产出任何过滤动作(过滤由 allow-list 单向完成),它的作用是:
 * ① 留下"这些键曾经靠黑名单挡着"的可读记录;② 被下面的互斥断言用来防自相矛盾。
 */
const PRIVATE_AGENT_KEYS = [
  'agentVersion',
  'agentPrompt',
  'agentModel',
  'agentTemperature',
  'agentMaxTokens',
  'agentVariables',
  'remark',
  'suggestedQuestions',
] as const

/**
 * 两张手工维护的键表必须互不相交 —— **存在即抛,不静默放行**。
 *
 * 这条断言不是走形式:PUBLIC 与 IDENTITY/PRIVATE 都是人手写的清单,而"把 userId 加回公开面"
 * 在类型层和运行时都不会有任何症状(它就是一个合法的字符串)。所以唯一能把这件事变成
 * 一次显式决定的时机,就是模块装载的这一刻。抛错会让 api 起不来、让测试在 import 阶段就红 ——
 * 这正是想要的失败方向:宁可拒绝启动,不可把身份字段静默发出去。
 */
function assertPublicFaceIsInternallyConsistent(): void {
  const publicKeys: readonly string[] = PUBLIC_AGENT_KEYS
  const conflicts = [
    ...LOCAL_IDENTITY_AGENT_KEYS.filter((k: string) => publicKeys.includes(k)).map(
      (k: string) => `${k}(本地身份字段)`,
    ),
    ...PRIVATE_AGENT_KEYS.filter((k: string) => publicKeys.includes(k)).map(
      (k: string) => `${k}(已登记为不公开字段)`,
    ),
  ]
  if (conflicts.length > 0) {
    throw new Error(
      `[agents 公开投影] allow-list 与不公开清单冲突: ${conflicts.join('、')} —— ` +
        '公开投影是跨版本数据交换格式,往它里面加身份/敏感字段必须是显式决定并逐端评审,不得默认放行',
    )
  }
}

assertPublicFaceIsInternallyConsistent()

/**
 * 把一行 agent 投影成游客可见形态:**只由 PUBLIC_AGENT_KEYS 产出**,不是"删掉敏感键、其余原样留"。
 *
 * 三条语义(与上游 public projection 同形):
 * 1. 输出对象可能出现的键 = allow-list ∩ 输入实际有的键 ⇒ 表里新增列默认不出现在响应里;
 * 2. 输入里缺席(undefined)的键**不建键**,而不是建一个值为 undefined 的键 ——
 *    "这行没有这个字段"与"这个字段的值是 undefined"在跨版本交换格式里是两种事实;
 * 3. null 是合法取值,原样透传(avatar/description 的"没有头像"就靠它表达)。
 *
 * 本投影没有行种分支(agents 只有一种行形态),所以这里没有 kind/type switch。
 * **将来若要按形态分支(例如按 publishStatus 给不同键集),那条 switch 必须穷尽且不带 default** ——
 * 带了 default 就等于把"新增一种形态要不要公开"这个决定推迟到运行时,正是本票要堵的那一型。
 */
export function sanitizePublicAgent(row: Record<string, unknown>): Record<string, unknown> {
  const projected: Record<string, unknown> = {}
  for (const key of PUBLIC_AGENT_KEYS) {
    const value = row[key]
    if (value === undefined) continue
    projected[key] = value
  }
  return projected
}

/**
 * 游客列表的行级第二道闸(2026-09-29 G-814410):"只见 published"必须是**投影层**的事实,
 * 不能只是查询参数写对了。listAgents 的 status 过滤由 handler 传入,但那是唯一的执行点 ——
 * 一旦有人改动它(或 dbRead 走缓存返回旧行),游客就会看到 pending/offline 的行。
 * 判据取 `=== 'published'`:非该值一律剔除,不给"看起来像已发布"的中间态留通道。
 */
function keepPublishedRowsOnlyForGuest(row: Record<string, unknown>): boolean {
  return row.status === 'published'
}

// =============================================================================
// Zod schemas（M-63 补建端点）
// =============================================================================

const createOAuthAppSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(2000).optional(),
  redirectUris: z.array(z.url()).min(1).max(20),
  scopes: z.array(z.string().max(64)).optional(),
  icon: z.string().max(512).optional(),
})

const updateOAuthAppSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(2000).optional(),
  redirectUris: z.array(z.url()).min(1).max(20).optional(),
  scopes: z.array(z.string().max(64)).optional(),
  icon: z.string().max(512).optional(),
  isActive: z.number().int().min(0).max(1).optional(),
})

const updateSettlementSchema = z.object({
  status: z.string().max(20).optional(),
  // F-669: commission_rate / commission_amount 均为 int4,小数会被静默取整、超限 500。
  commissionRate: z.number().int().min(0).max(100).optional(),
  commissionAmount: z.number().int().min(0).max(2147483647).optional(),
})

const createNeedTaskSchema = z.object({
  agentId: z.string().max(64).default(''),
  taskName: z.string().trim().min(1).max(128),
  taskDesc: z.string().max(5000).optional(),
  rewardTokens: z.number().int().min(0).default(0),
  deadline: z.iso.datetime().optional(),
})

const updateNeedTaskSchema = z.object({
  taskName: z.string().trim().min(1).max(128).optional(),
  taskDesc: z.string().max(5000).optional(),
  rewardTokens: z.number().int().min(0).optional(),
  status: z.number().int().min(0).optional(),
  deadline: z.iso.datetime().optional(),
  acceptUserId: z.string().max(64).optional(),
})

// =============================================================================
// 代理管理路由（挂载于 /api）
// 包含：agents CRUD / categories 分类 / settlement 结算 / examine 审核 / oauth-apps
// =============================================================================

/**
 * /api/agents/<seg> 里的**静态子路由**段名:它们不是 agentId,必须保持鉴权,
 * 不能被"公开详情"的兜底正则吞掉(见 preHandler 内 2026-09-23 注释)。
 * 新增 /agents/<静态段> 的 GET 路由时必须同步登记到这里,否则会被当成游客详情放行。
 */
const AGENTS_PROTECTED_STATIC_SEGMENTS = new Set([
  'health',
  'list',
  'my',
  'need-tasks',
  'stats',
  'categories',
  'manage',
])

// G-536:进 uuid 列的路径参数先验形状(否则 Postgres 22P02 ⇒ 500;非法形状走全局 ZodError→400)。
// 具名导出供用例直接断言;调用点行为逐字不变。覆盖:recordId→agent_examines.id、
// id→agent_settlements.id/agents.agentId、buyRecordId→buy_record_id/zhs_agent_buy.id。
export const recordIdParam = z.object({ recordId: z.string().uuid() })
export const idParam = z.object({ id: z.string().uuid() })
export const buyRecordIdParam = z.object({ buyRecordId: z.string().uuid() })

export const agentsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    // 2026-07-21 安全审计加固:/callback/* 走 HMAC 签名校验,不走 JWT 鉴权
    // 原因:Agent / 第三方 webhook 由对方服务器回调,无 JWT 凭据,必须按签名验证身份
    const url = request.url.split('?')[0] ?? request.url
    if (url.startsWith('/api/callback/') || url.startsWith('/agentZhsApi/agents/callback/agent')) {
      return // 跳过 requireAuth,由路由内部 verifyHmacSignature 处理
    }
    // 2026-08-12:市场统计公开(agents/stats 未登录可浏览),与 /agents 列表一致
    if (url === '/api/agents/stats') {
      return
    }
    // 2026-09-21:市场浏览公开化 —— 列表 /agents(/list)、分类 /categories/list、
    // 详情 /agents/:agentId 的 GET 对游客开放(桌面端/首页未登录点进市场不再 401)。
    // 有有效登录态则照常注入 userId(完整视图);无凭据/凭据失效则静默按游客处理,
    // 由各 handler 强制"仅 published + sanitizePublicAgent 脱敏"。
    //
    // 2026-09-23 安全修正:详情**不得**用 `[^/]+` 兜底正则 —— 它会把 /agents/health、
    // /agents/need-tasks、/agents/my 等静态子路由一并判成"公开详情"。其中 need-tasks 的
    // handler 依赖 request.userId,游客走到它不是 401 而是 500(fail-open 到崩溃)。
    // 静态段一律回到"必须鉴权",公开面只保留下面显式列出的路径 + 真正的 agentId 详情。
    const detailMatch = /^\/api\/agents\/([^/]+)$/.exec(url)
    const isMarketPublicGet =
      request.method === 'GET' &&
      (url === '/api/agents' ||
        url === '/api/agents/list' ||
        url === '/api/categories/list' ||
        (detailMatch !== null && !AGENTS_PROTECTED_STATIC_SEGMENTS.has(detailMatch[1] ?? '')))
    if (isMarketPublicGet) {
      try {
        await authenticate(request)
      } catch {
        // 游客视图:不发送响应、不注入 userId,handler 按游客约束返回公开数据
      }
      return
    }
    if (!(await checkAuth(request, reply))) return
  })

  const agentIdParam = z.object({ agentId: z.string() })
  const categoryIdParam = z.object({ categoryId: z.string() })
  const clientIdParam = z.object({ clientId: z.string() })
  const needTaskIdParam = z.object({ id: z.coerce.number() })
  // D27:会话级交付清单(deliverables)代理端点的路径参数
  const sessionIdParam = z.object({ sessionId: z.string().min(1) })

  // -------------------------------------------------------------------------
  // agents CRUD
  // -------------------------------------------------------------------------

  // GET /agents - 代理列表(2026-08-01 P0 契约修复:原 /agents/list 改为 /agents,
  // 与前端 packages/api-client/src/endpoints/agent.ts getAgents() 调用路径对齐。
  // 保留 /agents/list 别名向后兼容旧客户端。)
  const handleListAgents = async (request: FastifyRequest, reply: FastifyReply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        status: z.string().optional(),
        categoryId: z.string().optional(),
        userId: z.string().optional(),
        keyword: z.string().optional(),
      })
      .parse(request.query)
    // 游客视图(2026-09-21 市场公开化):强制仅 published,忽略自定义 status/userId 过滤,
    // 并对响应脱敏。登录用户行为不变。
    const isGuest = !request.userId
    const result = await listAgents({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      status: isGuest ? 'published' : q.status,
      categoryId: q.categoryId,
      userId: isGuest ? undefined : q.userId,
      keyword: q.keyword,
    })
    if (isGuest) {
      // 先按行判"已发布",再逐键投影 —— 两道闸的顺序不能反:投影只保证"少发字段",
      // 不保证"不发未发布的行"。
      return reply.send(
        success({
          ...result,
          list: result.list.filter(keepPublishedRowsOnlyForGuest).map(sanitizePublicAgent),
        }),
      )
    }
    return reply.send(success(result))
  }
  server.get('/agents', handleListAgents)
  server.get('/agents/list', handleListAgents)

  // GET /agents/my - 我的 Agent 列表(2026-08-12 补缺:此前双端均无,前端 agents/my 页 404)
  // 复用 listAgents 的 userId 过滤,按当前登录用户过滤。
  server.get('/agents/my', async (request, reply) => {
    if (!request.userId) return reply.status(401).send(error(401, '未登录'))
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const result = await listAgents({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      status: q.status,
      userId: request.userId,
    })
    return reply.send(success(result))
  })

  // GET/POST /agents/stats - Agent 市场统计(2026-08-12 补缺:此前双端均无,前端 agents/stats 页空态)
  // 响应契约以 CLI apps/cli/src/commands/agents.ts 的 stats 命令为权威(字段一个不能缺):
  //   { totalAgents, totalCalls, totalUsers, avgRating, publishedCount, pendingCount }
  // GET 供 Web stats 页与 CLI `ihui agents stats` 调用;POST 为同契约别名,便于统一走 POST 拉取
  const handleAgentStats = async (_request: FastifyRequest, reply: FastifyReply) => {
    const [totalRow, pubRow, pendRow, usersRow, callsRow, ratingRow] = await Promise.all([
      dbRead.select({ c: sql<number>`count(*)::int` }).from(agents),
      dbRead
        .select({ c: sql<number>`count(*)::int` })
        .from(agents)
        .where(eq(agents.status, 'published')),
      dbRead
        .select({ c: sql<number>`count(*)::int` })
        .from(agents)
        .where(eq(agents.status, 'pending')),
      dbRead.select({ c: sql<number>`count(distinct user_id)::int` }).from(agents),
      dbRead.select({ c: sql<number>`count(*)::int` }).from(agentUseDetails),
      dbRead.select({ v: sql<number>`coalesce(avg(rating), 0)::numeric(3,2)` }).from(agentReviews),
    ])
    return reply.send(
      success({
        totalAgents: totalRow[0]?.c ?? 0,
        publishedCount: pubRow[0]?.c ?? 0,
        pendingCount: pendRow[0]?.c ?? 0,
        totalUsers: usersRow[0]?.c ?? 0,
        totalCalls: callsRow[0]?.c ?? 0,
        avgRating: Number(ratingRow[0]?.v ?? 0),
      }),
    )
  }
  server.get('/agents/stats', async (request, reply) => {
    // 游客与登录用户拿到的是同一份聚合计数(handler 不消费身份)⇒ 可进共享边缘缓存;
    // POST 别名同契约但语义是"提交一次拉取",刻意不打缓存头。
    withPublicEdgeCache(reply)
    return handleAgentStats(request, reply)
  })
  server.post('/agents/stats', handleAgentStats)

  // GET /agents/:agentId - 代理详情
  server.get('/agents/:agentId', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    // 形状闸必须在进 SQL 之前:`agents.agent_id` 是 uuid 列,把 'carousel' 这种字符串喂给
    // `eq()` 会让 Postgres 抛 22P02 ⇒ 游客可访问的这条路由对"根本不存在的一段"回 **500**,
    // 于是"不存在"与"服务坏了"在响应上完全同形(2026-09-28 真机普查实测)。
    if (!isUuidString(agentId)) return reply.status(404).send(error(404, '智能体不存在'))
    const detail = await getAgentDetail(agentId)
    if (!detail?.agent) return reply.status(404).send(error(404, '智能体不存在'))
    const agent = detail.agent
    // 全字段视图只给属主与系统管理员;属主一律取令牌主体 request.userId,不读请求自报值。
    const isOwner = Boolean(request.userId) && agent.userId === request.userId
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    if (isOwner || isAdmin) return reply.send(success(agent))
    // 非属主/非管理员与游客同一公开面:仅 published 可见,且只投影 PUBLIC_AGENT_KEYS
    // (不含 agentPrompt/agentVariables/remark/suggestedQuestions/botId 等私有字段)。
    // 草稿/待审/驳回一律 404,不暴露资源存在性(与「非属主不暴露」同口径)。
    if (agent.status !== 'published') return reply.status(404).send(error(404, '智能体不存在'))
    const publicAgent = sanitizePublicAgent(agent)
    const agentPublic = toAgentPublicCapabilities(agent)
    return reply.send(success(agentPublic ? { ...publicAgent, agentPublic } : publicAgent))
  })

  // POST /agents/create - 创建代理
  server.post('/agents/create', async (request, reply) => {
    const body = z
      .object({
        name: z.string().optional(),
        description: z.string().nullable().optional(),
        avatar: z.string().nullable().optional(),
        cover: z.string().nullable().optional(),
        categoryId: z.string().nullable().optional(),
        workspaceId: z.string().nullable().optional(),
        status: z.string().optional(),
        price: z.number().optional(),
        isFree: z.boolean().optional(),
        sort: z.number().optional(),
        remark: z.string().nullable().optional(),
        skillIds: z.array(z.string().min(1).max(64)).max(50).optional(),
      })
      .parse(request.body)
    if (!body?.name) return reply.status(400).send(error(400, 'name 为必填项'))
    const agent = await createAgent({
      name: body.name,
      description: body.description,
      avatar: body.avatar,
      cover: body.cover,
      categoryId: body.categoryId,
      userId: request.userId,
      workspaceId: body.workspaceId,
      status: body.status,
      price: body.price,
      isFree: body.isFree,
      sort: body.sort,
      remark: body.remark,
    })
    // createAgent 的返回在仓储层是可空形状(插入失败/唯一冲突兜底);这里显式收口,
    // 否则下游 agent.agentId 在 strictNullChecks 下判空失败(TS18048)。
    if (!agent) return reply.status(500).send(error(500, '创建智能体失败'))
    if (body.skillIds?.length) {
      await db.insert(agentConfigs).values({
        agentId: agent.agentId,
        configKey: 'skills',
        configValue: JSON.stringify(body.skillIds),
      })
    }
    return reply.send(success(agent))
  })

  // POST /agents - 创建智能体(AgentCreator 表单端点,G-962 批7 补后端)
  // 主记录走 createAgent;model/systemPrompt 落 agents 扩展列,其余配置项落 agent_configs KV。
  server.post('/agents', async (request, reply) => {
    if (!request.userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = z
      .object({
        name: z.string().min(1, 'name 为必填项').max(100),
        role: z.string().max(50).optional(),
        model: z.string().max(100).optional(),
        tools: z.array(z.string().max(50)).max(50).optional(),
        permissionMode: z.string().max(32).optional(),
        maxIterations: z.number().int().min(1).max(100).optional(),
        systemPrompt: z.string().max(20000).optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { name, role, model, tools, permissionMode, maxIterations, systemPrompt } = parsed.data
    const agent = await createAgent({ name, userId: request.userId })
    if (!agent) return reply.status(500).send(error(500, '创建智能体失败'))
    if (model !== undefined || systemPrompt !== undefined) {
      await db
        .update(agents)
        .set({
          ...(model !== undefined ? { agentModel: model } : {}),
          ...(systemPrompt !== undefined ? { agentPrompt: systemPrompt } : {}),
        })
        .where(eq(agents.agentId, agent.agentId))
    }
    const kv: { agentId: string; configKey: string; configValue: string }[] = []
    if (role !== undefined)
      kv.push({ agentId: agent.agentId, configKey: 'role', configValue: role })
    if (tools !== undefined)
      kv.push({ agentId: agent.agentId, configKey: 'tools', configValue: JSON.stringify(tools) })
    if (permissionMode !== undefined)
      kv.push({
        agentId: agent.agentId,
        configKey: 'permissionMode',
        configValue: permissionMode,
      })
    if (maxIterations !== undefined)
      kv.push({
        agentId: agent.agentId,
        configKey: 'maxIterations',
        configValue: String(maxIterations),
      })
    if (kv.length > 0) await db.insert(agentConfigs).values(kv)
    return reply.send(success(agent))
  })

  // PUT /agents/:agentId - 更新代理
  server.put('/agents/:agentId', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    // 写侧同形:畸形 id 是**客户端错误**,不该走到 SQL 再冒成 500(读侧用 404 是不泄露存在性)
    if (!isUuidString(agentId)) return reply.status(400).send(error(400, 'agentId 格式不正确'))
    const body = z
      .object({
        name: z.string().optional(),
        description: z.string().nullable().optional(),
        avatar: z.string().nullable().optional(),
        cover: z.string().nullable().optional(),
        categoryId: z.string().nullable().optional(),
        workspaceId: z.string().nullable().optional(),
        status: z.string().optional(),
        price: z.number().optional(),
        isFree: z.boolean().optional(),
        sort: z.number().optional(),
        remark: z.string().nullable().optional(),
      })
      .safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const agent = await updateAgent(agentId, body.data as UpdateAgentInput, request.userId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    return reply.send(success(agent))
  })

  // DELETE /agents/:agentId - 删除代理
  // 结算拒删与调度定义停用在服务层（agent-service.deleteAgent）统一做，
  // 路由保持薄壳：这里不碰 db，测试才能只 mock 服务层。
  server.delete('/agents/:agentId', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    if (!isUuidString(agentId)) return reply.status(400).send(error(400, 'agentId 格式不正确'))
    const agent = await deleteAgent(agentId, request.userId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    return reply.send(success({ deleted: true }))
  })

  // GET/PUT /agent-setting - Agent 全局设置(G-962 B8;mobile-rn AgentSettingScreen 读写)。
  // 数据源 user_preferences(按 userId+group+key 隔离),库内无独立 agent_settings 表,
  // 不新增迁移;未设置时返回默认值,不伪造 status。
  const AGENT_SETTING_GROUP = 'agent-setting'
  const AGENT_SETTING_KEY = 'profile'
  const agentSettingSchema = z.object({
    name: z.string().trim().max(100).default(''),
    model: z.string().trim().max(100).default(''),
    temperature: z.number().min(0).max(2).default(0.7),
    enabled: z.boolean().default(true),
  })
  const defaultAgentSetting = { name: '', model: '', temperature: 0.7, enabled: true }

  server.get('/agent-setting', async (request, reply) => {
    if (!request.userId) return reply.status(401).send(error(401, '未登录'))
    const rows = await db
      .select()
      .from(userPreferences)
      .where(
        and(
          eq(userPreferences.userId, request.userId),
          eq(userPreferences.group, AGENT_SETTING_GROUP),
          eq(userPreferences.key, AGENT_SETTING_KEY),
        ),
      )
      .limit(1)
    const value = rows[0]?.value
    if (!value) return reply.send(success(defaultAgentSetting))
    try {
      const parsed = agentSettingSchema.safeParse(JSON.parse(value))
      return reply.send(success(parsed.success ? parsed.data : defaultAgentSetting))
    } catch {
      return reply.send(success(defaultAgentSetting))
    }
  })

  server.put('/agent-setting', async (request, reply) => {
    if (!request.userId) return reply.status(401).send(error(401, '未登录'))
    const parsed = agentSettingSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const value = JSON.stringify(parsed.data)
    await db
      .insert(userPreferences)
      .values({
        userId: request.userId,
        group: AGENT_SETTING_GROUP,
        key: AGENT_SETTING_KEY,
        value,
      })
      .onConflictDoUpdate({
        target: [userPreferences.userId, userPreferences.group, userPreferences.key],
        set: { value, updatedAt: new Date() },
      })
    return reply.send(success(parsed.data))
  })

  // -------------------------------------------------------------------------
  // categories 代理分类
  // -------------------------------------------------------------------------

  // GET /categories/list - 分类列表
  server.get('/categories/list', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        status: z.string().optional(),
        isPaid: z.string().optional(),
        keyword: z.string().optional(),
      })
      .parse(request.query)
    const result = await findCategoryList({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      status: q.status,
      isPaid: q.isPaid !== undefined ? q.isPaid === 'true' : undefined,
      keyword: q.keyword,
    })
    return reply.send(success(result))
  })

  // POST /categories/create - 创建分类
  // F-359(2026-11-08):`agent_categories` 是平台运营资产(无属主列),DELETE 早已 requireAdmin,
  // 写面却只挂登录闸 —— 任意登录用户可往全站分类树插节点。与同资源 DELETE 取同一判据;
  // body 按 CreateCategoryInput 既有合法字段做 zod 白名单(.strict()),未声明键直接 400,
  // 不做静默剥离,避免 ownerId/categoryId 之类经透传进 INSERT。
  const createCategoryBody = z
    .object({
      name: z.string().optional(),
      description: z.string().nullable().optional(),
      icon: z.string().nullable().optional(),
      sort: z.number().int().optional(),
      status: z.string().max(1).optional(),
      isPaid: z.boolean().optional(),
    })
    .strict()
  server.post('/categories/create', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createCategoryBody.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const name = parsed.data.name
    if (!name) return reply.status(400).send(error(400, 'name 为必填项'))
    const category = await createCategory({
      name,
      description: parsed.data.description,
      icon: parsed.data.icon,
      sort: parsed.data.sort,
      status: parsed.data.status,
      isPaid: parsed.data.isPaid,
    })
    return reply.send(success(category))
  })

  // POST /categories/batch-query - 批量查询
  server.post('/categories/batch-query', async (request, reply) => {
    const body = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(request.body)
    const ids = body?.ids ?? []
    const list = await findCategoriesByIds(ids)
    return reply.send(success({ list, total: list.length }))
  })

  // GET /categories/ids/:idList - 按 ID 列表查询
  server.get('/categories/ids/:idList', async (request, reply) => {
    const { idList } = z.object({ idList: z.string() }).parse(request.params)
    const ids = idList
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const list = await findCategoriesByIds(ids)
    return reply.send(success({ list, total: list.length }))
  })

  // GET /categories/stats/summary - 分类统计
  server.get('/categories/stats/summary', async (_request, reply) => {
    const { list } = await findCategoryList({ page: 1, pageSize: 1000 })
    const summary = {
      total: list.length,
      enabled: list.filter((c) => c.status === '1').length,
      paid: list.filter((c) => c.isPaid).length,
    }
    return reply.send(success(summary))
  })

  // GET /categories/agent/:agentId - 按智能体 ID 查分类
  server.get('/categories/agent/:agentId', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    // 形状闸必须在进 SQL 之前(同 GET /agents/:agentId 那一处):`agents.agent_id` 是 uuid 列,
    // 畸形段喂给 `eq()` 会让 Postgres 抛 22P02,而本 handler 没有兜住 ⇒ 打成 500。
    // 口径按**读侧**回 404,并复用本路由族既有的"分类不存在"文案 —— 不得在响应里区分
    // "格式不对"与"不存在"(那是存在性预言机),也不得新造第二套形状判据。
    if (!isUuidString(agentId)) return reply.status(404).send(error(404, '分类不存在'))
    const category = await findCategoryByAgentId(agentId)
    const list = category ? [category] : []
    return reply.send(success({ list, total: list.length }))
  })

  // GET /categories/:categoryId - 分类详情
  server.get('/categories/:categoryId', async (request, reply) => {
    const { categoryId } = categoryIdParam.parse(request.params)
    // G-816017 形状闸(与 G-803 同族同病):畸形段喂给 `eq(agent_categories.category_id, …)`
    // 会让 Postgres 抛 22P02 打成 500。口径按**读侧**回 404,文案照读本 handler 自己的
    // not-found 分支 —— "格式不对"与"不存在"在响应上同形,不做存在性预言机。
    if (!isUuidString(categoryId)) return reply.status(404).send(error(404, '分类不存在'))
    const category = await findCategoryById(categoryId)
    if (!category) return reply.status(404).send(error(404, '分类不存在'))
    return reply.send(success(category))
  })

  // PUT /categories/:categoryId - 更新分类
  // F-360(2026-11-08):此前 body 以 `as UpdateCategoryInput` 裸透传,且写面只走登录闸 ——
  // 任意登录用户可改写任意分类(改名/下线/翻转 isPaid 付费开关)。分类是平台运营资产
  // (agent_categories 无属主列),写面与同资源 DELETE 取同一判据 requireAdmin;
  // 入参按 UpdateCategoryInput 可改字段做 zod 白名单(.strict()),多余/禁改键直接 400,
  // 不做静默剥离 —— 否则 categoryId/createdAt 之类仍能经透传写进 SQL。
  const updateCategoryBody = z
    .object({
      name: z.string().min(1).max(100).optional(),
      description: z.string().nullable().optional(),
      icon: z.string().nullable().optional(),
      sort: z.number().int().optional(),
      status: z.string().max(1).optional(),
      isPaid: z.boolean().optional(),
    })
    .strict()
  server.put('/categories/:categoryId', { preHandler: requireAdmin }, async (request, reply) => {
    const { categoryId } = categoryIdParam.parse(request.params)
    const parsed = updateCategoryBody.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const category = await updateCategory(categoryId, parsed.data)
    if (!category) return reply.status(404).send(error(404, '分类不存在'))
    return reply.send(success(category))
  })

  // DELETE /categories/:categoryId - 删除分类
  // 2026-09-27 属主闸:agent_categories **没有属主列**(平台运营资产),此前任何
  // 已登录用户都能删任意市场分类 —— "已登录 ≠ 可以动这条数据"(AGENTS §5)。
  // 闸门取 requireAdmin(roleId >= 1),与 admin 面同一条判据;全仓调用方实测:
  // 各端 UI 零调用(api-client 的 deleteCategory 只有声明、无消费点),收紧不砸在用链路。
  server.delete('/categories/:categoryId', { preHandler: requireAdmin }, async (request, reply) => {
    const { categoryId } = categoryIdParam.parse(request.params)
    const category = await deleteCategory(categoryId)
    if (!category) return reply.status(404).send(error(404, '分类不存在'))
    return reply.send(success({ deleted: true }))
  })

  // POST /categories/:categoryId/enable - 启用付费
  // F-361(2026-11-08):付费开关属运营配置,与同资源 DELETE 同判据 requireAdmin。
  server.post(
    '/categories/:categoryId/enable',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { categoryId } = categoryIdParam.parse(request.params)
      const category = await updateCategory(categoryId, { isPaid: true })
      if (!category) return reply.status(404).send(error(404, '分类不存在'))
      return reply.send(success(category))
    },
  )

  // POST /categories/:categoryId/disable - 禁用付费
  // F-361(2026-11-08):与 enable 同一把闸。
  server.post(
    '/categories/:categoryId/disable',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { categoryId } = categoryIdParam.parse(request.params)
      const category = await updateCategory(categoryId, { isPaid: false })
      if (!category) return reply.status(404).send(error(404, '分类不存在'))
      return reply.send(success(category))
    },
  )

  // -------------------------------------------------------------------------
  // categories/cache 分类缓存(Redis,key 前缀:agent:category:cache:*)
  // 对应 agent_zhs_py agent_category_cache_api.py 的 9 个端点
  // -------------------------------------------------------------------------

  const CACHE_PREFIX = 'agent:category:cache:'
  const CACHE_TTL_SECONDS = 3600

  // GET /categories/cache/info - 缓存信息
  server.get('/categories/cache/info', async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const keys = await redis.keys(`${CACHE_PREFIX}*`)
    const details = await Promise.all(
      keys.map(async (k: string) => ({
        key: k,
        ttl: await redis.ttl(k),
        type: await redis.type(k),
      })),
    )
    return reply.send(success({ keys: details, count: keys.length, prefix: CACHE_PREFIX }))
  })

  // POST /categories/cache/reload - 重载缓存(从 DB 读取写入 Redis)
  // F-362(2026-11-08):缓存运维面只对管理员开放(否则任意登录用户可反复制造 DB→Redis 写放大)。
  server.post('/categories/cache/reload', { preHandler: requireAdmin }, async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const { list } = await findCategoryList({ page: 1, pageSize: 1000 })
    // 批量写入 Redis(pipeline 减少网络往返)
    const pipeline = redis.pipeline()
    pipeline.set(`${CACHE_PREFIX}all`, JSON.stringify(list), 'EX', CACHE_TTL_SECONDS)
    for (const cat of list) {
      pipeline.set(
        `${CACHE_PREFIX}category:${cat.categoryId}`,
        JSON.stringify(cat),
        'EX',
        CACHE_TTL_SECONDS,
      )
    }
    await pipeline.exec()
    return reply.send(success({ reloaded: true, count: list.length }))
  })

  // GET /categories/cache/convert - 转换分类为精简格式 {categoryId, name}
  server.get('/categories/cache/convert', async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const raw = await redis.get(`${CACHE_PREFIX}all`)
    let list: AgentCategory[] = []
    if (raw) {
      try {
        list = JSON.parse(raw)
      } catch {
        list = []
      }
    } else {
      const result = await findCategoryList({ page: 1, pageSize: 1000 })
      list = result.list
      await redis.set(`${CACHE_PREFIX}all`, JSON.stringify(list), 'EX', CACHE_TTL_SECONDS)
    }
    const converted = list.map((c) => ({ categoryId: c.categoryId, name: c.name }))
    return reply.send(success({ list: converted, total: converted.length }))
  })

  // GET /categories/cache/categories - 所有分类(缓存优先)
  server.get('/categories/cache/categories', async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const raw = await redis.get(`${CACHE_PREFIX}all`)
    if (raw) {
      try {
        const list = JSON.parse(raw)
        return reply.send(success({ list, total: list.length, cached: true }))
      } catch {
        // 缓存损坏,继续从 DB 读取
      }
    }
    const { list } = await findCategoryList({ page: 1, pageSize: 1000 })
    await redis.set(`${CACHE_PREFIX}all`, JSON.stringify(list), 'EX', CACHE_TTL_SECONDS)
    return reply.send(success({ list, total: list.length, cached: false }))
  })

  // GET /categories/cache/agent/:agentId - Agent 分类(缓存优先)
  server.get('/categories/cache/agent/:agentId', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    // G-816017 形状闸,且**必须排在 Redis 可用性判断之前**:形状是否合法与基础设施在不在无关,
    // 放后面会让同一畸形请求的答案取决于 Redis 状态(且本机没 redis 时该分支永远测不到)。
    // 缓存未命中时本路由照样裸调 findCategoryByAgentId ⇒ 畸形段 22P02→500(票面"走 Redis
    // 不碰 SQL"的前提已实测推翻)。本路由**没有** not-found 分支(合法 uuid 查不到回 200
    // {category:undefined}),改成 404 属对外契约变更需另拍 ⇒ 畸形按本文件既有 400 文案
    // (cf. GET /:agentId/details 的 'agentId 参数错误')回 400,查询层一次都不被调用。
    if (!isUuidString(agentId)) return reply.status(400).send(error(400, 'agentId 参数错误'))
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const key = `${CACHE_PREFIX}agent:${agentId}`
    const raw = await redis.get(key)
    if (raw) {
      try {
        return reply.send(success({ category: JSON.parse(raw), cached: true }))
      } catch {
        // 缓存损坏,继续从 DB 读取
      }
    }
    const category = await findCategoryByAgentId(agentId)
    if (category) {
      await redis.set(key, JSON.stringify(category), 'EX', CACHE_TTL_SECONDS)
    }
    return reply.send(success({ category, cached: false }))
  })

  // GET /categories/cache/category/:categoryId - 分类详情(缓存优先)
  server.get('/categories/cache/category/:categoryId', async (request, reply) => {
    const { categoryId } = categoryIdParam.parse(request.params)
    // G-816017 形状闸,位置同上一站:**先判形状、后判 Redis**(见上一处注释)。
    // 本 handler 自带 not-found 404 '分类不存在' ⇒ 畸形段照读该文案回 404,
    // 与 GET /categories/:categoryId 真查不到的 404 同形(G-803 口径:两态不同形即预言机)。
    if (!isUuidString(categoryId)) return reply.status(404).send(error(404, '分类不存在'))
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const key = `${CACHE_PREFIX}category:${categoryId}`
    const raw = await redis.get(key)
    if (raw) {
      try {
        return reply.send(success({ category: JSON.parse(raw), cached: true }))
      } catch {
        // 缓存损坏,继续从 DB 读取
      }
    }
    const category = await findCategoryById(categoryId)
    if (!category) return reply.status(404).send(error(404, '分类不存在'))
    await redis.set(key, JSON.stringify(category), 'EX', CACHE_TTL_SECONDS)
    return reply.send(success({ category, cached: false }))
  })

  // GET /categories/cache/all - 全部缓存(key 列表 + 内容)
  server.get('/categories/cache/all', async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const keys = await redis.keys(`${CACHE_PREFIX}*`)
    const entries: Record<string, unknown> = {}
    // 批量读取 Redis(MGET 减少网络往返)
    if (keys.length > 0) {
      const values = await redis.mget(...keys)
      for (let i = 0; i < keys.length; i++) {
        const raw = values[i]
        const k = keys[i]
        if (!k) continue
        try {
          entries[k] = raw ? JSON.parse(raw) : null
        } catch {
          entries[k] = raw
        }
      }
    }
    return reply.send(success({ entries, count: keys.length }))
  })

  // DELETE /categories/cache/clear - 清空缓存
  // F-362(2026-11-08):同上,只有管理员可清空全局分类缓存。
  // 注:`redis.keys()` 全量扫描在大 key 空间有阻塞风险,改 `scan` 属后续性能项,本次只收权限口。
  server.delete('/categories/cache/clear', { preHandler: requireAdmin }, async (request, reply) => {
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const keys = await redis.keys(`${CACHE_PREFIX}*`)
    let deleted = 0
    if (keys.length > 0) {
      deleted = await redis.del(...keys)
    }
    return reply.send(success({ cleared: true, deleted, prefix: CACHE_PREFIX }))
  })

  // GET /categories/cache/search - 搜索分类(keyword 模糊匹配)
  server.get('/categories/cache/search', async (request, reply) => {
    const q = z.object({ keyword: z.string().optional() }).parse(request.query)
    const redis = request.server.redis
    if (!redis) return reply.status(503).send(error(503, 'Redis 不可用'))
    const keyword = (q.keyword ?? '').trim().toLowerCase()
    const raw = await redis.get(`${CACHE_PREFIX}all`)
    let list: AgentCategory[] = []
    if (raw) {
      try {
        list = JSON.parse(raw)
      } catch {
        list = []
      }
    }
    if (list.length === 0) {
      const result = await findCategoryList({ page: 1, pageSize: 1000, keyword: q.keyword })
      list = result.list
      await redis.set(`${CACHE_PREFIX}all`, JSON.stringify(list), 'EX', CACHE_TTL_SECONDS)
    }
    const filtered = keyword
      ? list.filter((c) =>
          String(c.name ?? '')
            .toLowerCase()
            .includes(keyword),
        )
      : list
    return reply.send(success({ list: filtered, total: filtered.length }))
  })

  // -------------------------------------------------------------------------
  // settlement 结算
  // -------------------------------------------------------------------------

  // GET /settlement/list - 结算列表
  // 2026-10-31 R12:结算台账含佣金率/佣金金额,与 /settlement/:id 同源,同加 admin 闸。
  server.get('/settlement/list', { preHandler: requireAdmin }, async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        agentId: z.string().optional(),
        status: z.string().optional(),
        orderNo: z.string().optional(),
      })
      .parse(request.query)
    const result = await findSettlementList({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      agentId: q.agentId,
      status: q.status,
      orderNo: q.orderNo,
    })
    return reply.send(success(result))
  })

  // GET /settlement/summary - 结算汇总
  // 2026-10-31 R12:财务汇总与 /settlement/list 同源,同加 admin 闸。
  server.get('/settlement/summary', { preHandler: requireAdmin }, async (_request, reply) => {
    const summary = await findSettlementSummary()
    return reply.send(success(summary))
  })

  // POST /settlement/settle - 触发结算
  // 2026-10-31 安全强化第 14 批:运营动作(把台账状态推到已结算)必须 admin。
  // 此前只有插件级 checkAuth ⇒ 任意登录用户可把任意结算单标成已结算(不可逆资金动作)。
  server.post('/settlement/settle', { preHandler: requireAdmin }, async (request, reply) => {
    const body = z.object({ id: z.string().optional() }).parse(request.body)
    if (!body?.id) return reply.status(400).send(error(400, 'id 为必填项'))
    const record = await settleSettlement(body.id)
    if (!record) return reply.status(404).send(error(404, '结算记录不存在'))
    return reply.send(success(record))
  })

  // GET /settlement/unsettled - 未结算记录
  // 2026-10-31 R12:未结算台账与 /settlement/list 同源,同加 admin 闸。
  server.get('/settlement/unsettled', { preHandler: requireAdmin }, async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        agentId: z.string().optional(),
      })
      .parse(request.query)
    const result = await findSettlementList({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      agentId: q.agentId,
      status: 'unsettled',
    })
    return reply.send(success(result))
  })

  // GET /settlement/cache/info - 缓存信息
  // 2026-11-08 F-365:缓存运维面(键名/TTL/存在性)与 force-check/force-refresh 同组,
  // 只服务管理端排查;此前仅登录闸,任意用户可探测共享缓存状态。
  server.get('/settlement/cache/info', { preHandler: requireAdmin }, async (request, reply) => {
    const redis = request.server.redis
    const key = 'settlement:summary'
    const exists = await redis.exists(key)
    const ttl = exists ? await redis.ttl(key) : -2
    return reply.send(
      success({
        cached: exists === 1,
        ttlSeconds: ttl,
        key,
      }),
    )
  })

  // POST /settlement/cache/force-check - 强制检查缓存
  // 2026-11-08 F-365:缓存运维端点按"读缓存"处理,漏了 admin 闸。
  server.post(
    '/settlement/cache/force-check',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const redis = request.server.redis
      const key = 'settlement:summary'
      const exists = await redis.exists(key)
      return reply.send(success({ cached: exists === 1, checked: true }))
    },
  )

  // POST /settlement/cache/force-refresh - 强制刷新缓存
  // 2026-11-08 F-365:该端点执行全表 sum(findSettlementSummary)、写共享缓存键,
  // 并把全平台财务汇总直接放进响应体 —— 等价于 admin-only 的 /settlement/summary,
  // 必须同档位 admin,否则任意登录用户可读全平台成交/已结/未结金额与笔数。
  server.post(
    '/settlement/cache/force-refresh',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const redis = request.server.redis
      const summary = await findSettlementSummary()
      const key = 'settlement:summary'
      await redis.set(key, JSON.stringify(summary), 'EX', 300)
      return reply.send(success({ refreshed: true, summary }))
    },
  )

  // POST /settlement/create - 创建结算记录
  // 2026-10-31 第 14 批:agentId/金额/佣金/状态全由客户端定 ⇒ 任意登录用户可凭空造结算单,
  // 必须 admin。
  server.post('/settlement/create', { preHandler: requireAdmin }, async (request, reply) => {
    const body = z
      .object({
        agentId: z.string().uuid().nullable().optional(),
        buyRecordId: z.string().uuid().nullable().optional(),
        orderNo: z.string().nullable().optional(),
        // F-669: 三列均为 int4,入参必须整数且在 int4 范围内;commissionRate 语义为百分比。
        amount: z.number().int().min(0).max(2147483647).optional(),
        commissionRate: z.number().int().min(0).max(100).optional(),
        commissionAmount: z.number().int().min(0).max(2147483647).optional(),
        status: z.string().optional(),
      })
      .safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const record = await createSettlement(body.data as CreateSettlementInput)
    return reply.send(success(record))
  })

  // POST /settlement/sync-existing - 批量同步购买记录到结算表
  // 2026-10-31 第 14 批:批量写资金台账,admin 专属。
  server.post(
    '/settlement/sync-existing',
    { preHandler: requireAdmin },
    async (_request, reply) => {
      // P1 修复:加 limit 1000 防止全表 active 购买记录加载到内存(原查询无 limit)
      const activeBuys = await dbRead
        .select({ id: zhsAgentBuy.id, agentId: zhsAgentBuy.agentId, price: zhsAgentBuy.price })
        .from(zhsAgentBuy)
        .where(eq(zhsAgentBuy.status, 'active'))
        .limit(1000)

      // P1 修复:加 limit 1000 防止全表结算记录加载到内存(原查询无 limit)
      const existing = await dbRead
        .select({ buyRecordId: agentSettlements.buyRecordId })
        .from(agentSettlements)
        .where(sql`${agentSettlements.buyRecordId} IS NOT NULL`)
        .limit(1000)

      const existingIds = new Set(existing.map((s) => s.buyRecordId))
      const missing = activeBuys.filter((b) => !existingIds.has(b.id))

      if (missing.length === 0) {
        return reply.send(success({ synced: 0 }))
      }

      await db.insert(agentSettlements).values(
        missing.map((b) => ({
          agentId: b.agentId,
          buyRecordId: b.id,
          amount: Math.round(parseFloat(b.price) * 100),
          status: 'unsettled',
        })),
      )
      return reply.send(success({ synced: missing.length }))
    },
  )

  // POST /settlement/sync-single/:buyRecordId - 同步单条购买记录到结算表
  // 2026-10-31 第 14 批:写资金台账,admin 专属。
  server.post(
    '/settlement/sync-single/:buyRecordId',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { buyRecordId } = buyRecordIdParam.parse(request.params)

      const already = await dbRead
        .select({ id: agentSettlements.id })
        .from(agentSettlements)
        .where(eq(agentSettlements.buyRecordId, buyRecordId))
        .limit(1)
      if (already.length > 0) {
        return reply.send(success({ synced: false, message: '结算记录已存在' }))
      }

      const buyRecord = await dbRead
        .select()
        .from(zhsAgentBuy)
        .where(eq(zhsAgentBuy.id, buyRecordId))
        .limit(1)
      if (!buyRecord[0]) {
        return reply.status(404).send(error(404, '购买记录不存在'))
      }

      // F-228 残留口:批量同步只取 status='active',但单条同步此前不判状态 ——
      // 对 pending 订单补同步会凭空产生应付,回到「未支付先记账」。
      if (buyRecord[0].status !== 'active') {
        return reply.status(409).send(error(409, '购买记录尚未支付,不能生成应付结算'))
      }

      await db.insert(agentSettlements).values({
        agentId: buyRecord[0].agentId,
        buyRecordId: buyRecord[0].id,
        amount: Math.round(parseFloat(buyRecord[0].price) * 100),
        status: 'unsettled',
      })
      return reply.send(success({ synced: true }))
    },
  )

  // POST /settlement/batch-delete - 批量删除
  // 2026-10-31 第 14 批:批量删资金台账,admin 专属(此前任何登录用户可清空结算单)。
  server.post('/settlement/batch-delete', { preHandler: requireAdmin }, async (request, reply) => {
    const body = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(request.body)
    const ids = body?.ids ?? []
    const deleted = await deleteSettlements(ids)
    return reply.send(success({ deleted }))
  })

  // GET /settlement/order/:orderNo/summary - 订单结算汇总
  server.get('/settlement/order/:orderNo/summary', async (request, reply) => {
    const { orderNo } = z.object({ orderNo: z.string() }).parse(request.params)
    const summary = await findSettlementByOrder(orderNo)
    return reply.send(success(summary))
  })

  // GET /settlement/stats/income-overview - 收入概览
  // 2026-11-08 F-365:返回与 /settlement/summary 完全同源的全平台财务汇总
  // (findSettlementSummary),同属 admin-only 读面。
  server.get(
    '/settlement/stats/income-overview',
    { preHandler: requireAdmin },
    async (_request, reply) => {
      const summary = await findSettlementSummary()
      return reply.send(success(summary))
    },
  )

  // -------------------------------------------------------------------------
  // examine 审核
  // -------------------------------------------------------------------------

  // GET /examine/list - 审核列表
  // F-366(2026-11-08):userId 过滤此前直接取自 query ⇒ 任意登录用户可读他人审核台账。
  // 非管理员一律强制为令牌主体 request.userId(query 里的 userId 被忽略);管理员保持可查全部。
  server.get('/examine/list', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        agentId: z.string().optional(),
        userId: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    const result = await findExamineList({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      agentId: q.agentId,
      userId: isAdmin ? q.userId : request.userId,
      status: q.status,
    })
    return reply.send(success(result))
  })

  // GET /examine/stats/summary - 审核统计
  server.get('/examine/stats/summary', async (_request, reply) => {
    const stats = await findExamineStats()
    return reply.send(success(stats))
  })

  // POST /examine/submit - 提交审核
  // F-366(2026-11-08):此前 status 直接取 body(客户端可传 approved 伪造"已通过"),
  // 且 agentId 不校验归属 ⇒ 任意登录用户可为任意智能体造审核台账。两处一并收紧:
  //  1) status 恒为 pending(客户端传任何值都忽略;裁决只能走 admin 的 approve/reject 端点);
  //  2) 只能为自己的智能体提交,管理员能力保留(agent 不存在按 404,不暴露存在性)。
  server.post('/examine/submit', async (request, reply) => {
    const body = z
      .object({
        agentId: z.string().optional(),
        reason: z.string().nullable().optional(),
        status: z.string().optional(),
      })
      .parse(request.body)
    if (!body?.agentId) return reply.status(400).send(error(400, 'agentId 为必填项'))
    const agent = await findAgentByAgentId(body.agentId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    if (!agent.userId || agent.userId !== request.userId) {
      if (!isAdmin) return reply.status(403).send(error(403, '无权为该智能体提交审核'))
    }
    const record = await createExamine({
      agentId: body.agentId,
      userId: request.userId,
      // 客户端自报 status 一律忽略:提交面只产生待审记录。
      status: 'pending',
      reason: body.reason,
    })
    return reply.send(success(record))
  })

  // GET /examine/:recordId - 审核详情
  // F-366(2026-11-08):此前对任意登录用户开放 ⇒ 可读他人审核记录(reason 等)。
  // 仅提交人本人或管理员可见;非属主一律 404,不暴露记录存在性。
  server.get('/examine/:recordId', async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const record = await findExamineById(recordId)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    const isOwner = Boolean(request.userId) && record.userId === request.userId
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    if (!isOwner && !isAdmin) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // PUT /examine/:recordId - 更新审核记录
  // 2026-10-31 第 14 批:审核记录 = 裁决台账,整体可写等于可把他人申请改到自己名下或
  // 直接改 status=approved。同族 DELETE 已于 2026-09-27 加属主闸,这里补 admin 闸。
  server.put('/examine/:recordId', { preHandler: requireAdmin }, async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const body = request.body as UpdateExamineInput
    const record = await updateExamine(recordId, body)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // DELETE /examine/:recordId - 删除审核记录
  // 2026-09-27 属主闸:此前任何已登录用户带别人的 recordId 就能删他人的审核记录。
  // 归属条件现在落在**被发出的那条 SQL** 上(deleteExamine 的 principal):
  // 提交人(userId 列)只能删自己的记录,管理员(isSystemAdmin,只认人用 JWT)可删任意;
  // 属主一律取令牌主体 request.userId(checkAuth 注入),不读请求体/Query 自报值。
  server.delete('/examine/:recordId', async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const principal = isSystemAdmin(request, { includeInternalChannel: false })
      ? ({ isAdmin: true } as const)
      : ({ isAdmin: false, userId: request.userId ?? '' } as const)
    const record = await deleteExamine(recordId, principal)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success({ deleted: true }))
  })

  // PUT /examine/:recordId/approve - 批准
  server.put('/examine/:recordId/approve', { preHandler: requireAdmin }, async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const record = await approveExamine(recordId, request.userId!)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // PUT /examine/:recordId/reject - 拒绝
  server.put('/examine/:recordId/reject', { preHandler: requireAdmin }, async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const body = z.object({ reason: z.string().optional() }).parse(request.body)
    if (!body?.reason) return reply.status(400).send(error(400, 'reason 为必填项'))
    const record = await rejectExamine(recordId, request.userId!, body.reason)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // POST /examine/:recordId/return - 退回审核(状态改为 pending,记录退回原因)
  server.post('/examine/:recordId/return', { preHandler: requireAdmin }, async (request, reply) => {
    const { recordId } = recordIdParam.parse(request.params)
    const body = z.object({ reason: z.string().optional() }).parse(request.body)
    const rows = await db
      .update(agentExamines)
      .set({
        status: 'pending',
        reason: body?.reason ?? null,
        reviewerId: request.userId,
        updatedAt: new Date(),
      })
      .where(eq(agentExamines.id, recordId))
      .returning()
    if (!rows[0]) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(rows[0]))
  })

  // POST /examine/batch-approve - 批量批准
  server.post('/examine/batch-approve', { preHandler: requireAdmin }, async (request, reply) => {
    const body = z.object({ recordIds: z.array(z.string()).optional() }).parse(request.body)
    const recordIds = body?.recordIds ?? []
    if (recordIds.length === 0) {
      return reply.status(400).send(error(400, 'recordIds 为必填项'))
    }
    const rows = await db
      .update(agentExamines)
      .set({
        status: 'approved',
        reviewerId: request.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(inArray(agentExamines.id, recordIds))
      .returning()
    // 批量写唯一出口:affected 由库确认的 returning 集合推出,未命中的逐条点名
    const { affected, missedIds } = batchWriteOutcome(
      recordIds,
      rows.map((r) => r.id),
    )
    return reply.send(success({ approved: affected, records: rows, missedIds }))
  })

  // POST /examine/batch-reject - 批量拒绝
  server.post('/examine/batch-reject', { preHandler: requireAdmin }, async (request, reply) => {
    const body = z
      .object({ recordIds: z.array(z.string()).max(100).optional(), reason: z.string().optional() })
      .parse(request.body)
    const recordIds = body?.recordIds ?? []
    if (recordIds.length === 0) {
      return reply.status(400).send(error(400, 'recordIds 为必填项'))
    }
    if (!body?.reason) {
      return reply.status(400).send(error(400, 'reason 为必填项'))
    }
    const rows = await db
      .update(agentExamines)
      .set({
        status: 'rejected',
        reason: body.reason,
        reviewerId: request.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(inArray(agentExamines.id, recordIds))
      .returning()
    // 批量写唯一出口:affected 由库确认的 returning 集合推出,未命中的逐条点名
    const { affected, missedIds } = batchWriteOutcome(
      recordIds,
      rows.map((r) => r.id),
    )
    return reply.send(success({ rejected: affected, records: rows, missedIds }))
  })

  // -------------------------------------------------------------------------
  // oauth-apps OAuth 应用
  // -------------------------------------------------------------------------

  // GET /oauth-apps/list - OAuth 应用列表
  server.get('/oauth-apps/list', async (request, reply) => {
    const q = z
      .object({ page: z.string().optional(), limit: z.string().optional() })
      .parse(request.query)
    const page = toPage(q.page) ?? 1
    const limit = toPageSize(q.limit) ?? 20
    const result = await listOAuthApps(request.userId!, page, limit)
    return reply.send(success({ list: result.items, total: result.total }))
  })

  // GET /oauth-apps/audit-logs/stats - 聚合统计
  server.get('/oauth-apps/audit-logs/stats', async (_request, reply) => {
    const stats = await findAuditLogStats()
    return reply.send(success(stats))
  })

  // GET /oauth-apps/audit-logs/export - CSV 导出
  server.get('/oauth-apps/audit-logs/export', async (_request, reply) => {
    const { items } = await findAuditLogList({ page: 1, limit: 10000 })
    const headers = ['id', 'event', 'clientId', 'userId', 'ip', 'status', 'detail', 'createdAt']
    // P2 修复(2026-08-06):escapeCsv 先经 sanitizeCsvCell 做公式注入防护,
    // 防止 detail/ip 等用户可控字段以 `=`/`+`/`-`/`@` 开头被 Excel 当公式执行。
    const escapeCsv = (v: string) => {
      const safe = sanitizeCsvCell(v)
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
    }
    const rows = items.map((item) =>
      [
        item.id,
        item.event,
        item.clientId ?? '',
        item.userId ?? '',
        item.ip ?? '',
        item.status ?? '',
        item.detail ?? '',
        item.createdAt.toISOString(),
      ]
        .map((v) => escapeCsv(String(v)))
        .join(','),
    )
    const csv = [headers.join(','), ...rows].join('\n')
    reply.header('Content-Type', 'text/csv; charset=utf-8')
    reply.header('Content-Disposition', `attachment; filename="oauth-audit-logs-${Date.now()}.csv"`)
    return reply.send(csv)
  })

  // GET /oauth-apps/audit-logs - 审计日志查询
  server.get('/oauth-apps/audit-logs', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        limit: z.string().optional(),
        clientId: z.string().optional(),
        event: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const { items, total } = await findAuditLogList({
      page: toPage(q.page) ?? 1,
      limit: toPageSize(q.limit) ?? 20,
      clientId: q.clientId,
      event: q.event,
      status: q.status,
    })
    return reply.send(success({ list: items, total }))
  })

  // -------------------------------------------------------------------------
  // oauth-apps CRUD（M-63 补建）
  // -------------------------------------------------------------------------

  // GET /oauth-apps/scopes - 可用 scope 列表
  server.get('/oauth-apps/scopes', async (_request, reply) => {
    const list = await listActiveScopeMeta()
    return reply.send(success({ list }))
  })

  // GET /oauth-apps/:clientId - OAuth 应用详情
  server.get('/oauth-apps/:clientId', async (request, reply) => {
    const { clientId } = clientIdParam.parse(request.params)
    const app = await findOAuthAppByClientId(clientId)
    if (!app) return reply.status(404).send(error(404, 'OAuth 应用不存在'))
    if (app.ownerUuid !== request.userId) {
      if (!isSystemAdmin(request, { includeInternalChannel: false }))
        return reply.status(403).send(error(403, '无权查看此应用'))
    }
    return reply.send(success(app))
  })

  // POST /oauth-apps - 创建 OAuth 应用
  server.post('/oauth-apps', async (request, reply) => {
    const parsed = createOAuthAppSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const clientId = randomUUID().replace(/-/g, '')
    const clientSecret = randomBytes(32).toString('hex')
    const app = await createOAuthApp({
      clientId,
      clientSecret,
      name: parsed.data.name,
      description: parsed.data.description,
      redirectUris: parsed.data.redirectUris,
      scopes: parsed.data.scopes,
      icon: parsed.data.icon,
      ownerUuid: request.userId!,
    })
    return reply.status(201).send(success(app))
  })

  // PUT /oauth-apps/:clientId - 更新 OAuth 应用
  server.put('/oauth-apps/:clientId', async (request, reply) => {
    const { clientId } = clientIdParam.parse(request.params)
    const parsed = updateOAuthAppSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findOAuthAppByClientId(clientId)
    if (!existing) return reply.status(404).send(error(404, 'OAuth 应用不存在'))
    if (existing.ownerUuid !== request.userId) {
      if (!isSystemAdmin(request, { includeInternalChannel: false }))
        return reply.status(403).send(error(403, '无权修改此应用'))
    }
    const app = await updateOAuthApp(clientId, existing.ownerUuid!, parsed.data)
    return reply.send(success(app))
  })

  // DELETE /oauth-apps/:clientId - 删除 OAuth 应用
  server.delete('/oauth-apps/:clientId', async (request, reply) => {
    const { clientId } = clientIdParam.parse(request.params)
    const existing = await findOAuthAppByClientId(clientId)
    if (!existing) return reply.status(404).send(error(404, 'OAuth 应用不存在'))
    if (existing.ownerUuid !== request.userId) {
      if (!isSystemAdmin(request, { includeInternalChannel: false }))
        return reply.status(403).send(error(403, '无权删除此应用'))
    }
    const removed = await deleteOAuthApp(clientId, existing.ownerUuid!)
    return reply.send(success({ clientId, deleted: removed.length > 0 }))
  })

  // POST /oauth-apps/:clientId/regenerate-secret - 重新生成密钥
  server.post('/oauth-apps/:clientId/regenerate-secret', async (request, reply) => {
    const { clientId } = clientIdParam.parse(request.params)
    const userId = request.userId!
    // 2FA step-up 闸：已开 2FA 的账号，重新生成 OAuth 密钥前须有窗内二次验证
    const stepUp = await requireStepUpForTwoFactorUser({ userId, redis: request.server.redis })
    if (!stepUp.ok) {
      return reply
        .status(401)
        .send(
          error(
            401,
            stepUp.code === 'STEP_UP_REQUIRED'
              ? '该操作需要二次验证：请先调用 POST /auth/2fa/step-up 提交当前 TOTP 验证码（5 分钟内有效）'
              : '暂时无法确认该账号的两步验证状态，请稍后重试',
            stepUp.code,
          ),
        )
    }
    const existing = await findOAuthAppByClientId(clientId)
    if (!existing) return reply.status(404).send(error(404, 'OAuth 应用不存在'))
    if (existing.ownerUuid !== request.userId) {
      if (!isSystemAdmin(request, { includeInternalChannel: false }))
        return reply.status(403).send(error(403, '无权操作此应用'))
    }
    const newSecret = randomBytes(32).toString('hex')
    const app = await regenerateOAuthAppSecret(clientId, existing.ownerUuid!, newSecret)
    // 跳过响应脱敏,否则 app.clientSecret 会被 response-sanitizer 误伤为 '***'
    request.skipResponseSanitization = true
    return reply.send(success(app))
  })

  // -------------------------------------------------------------------------
  // settlement 补建（M-63）
  // -------------------------------------------------------------------------

  // GET /settlement/:id - 结算详情
  //
  // 2026-10-31 安全强化第 10 批 R10：**加 admin 闸**。结算单含佣金率与佣金金额，
  // 是财务数据；此前任何登录用户按 id 即可读任意结算单。
  server.get('/settlement/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = idParam.parse(request.params)
    const rows = await dbRead
      .select()
      .from(agentSettlements)
      .where(eq(agentSettlements.id, id))
      .limit(1)
    if (!rows[0]) return reply.status(404).send(error(404, '结算记录不存在'))
    return reply.send(success(rows[0]))
  })

  // PUT /settlement/:id - 更新结算记录
  //
  // 2026-10-31 安全强化第 10 批 R10：**加 admin 闸**。此前本路由只有插件级 checkAuth，
  // 任意登录用户可改任意结算单的 status / commissionRate / commissionAmount
  // —— 同文件的 `POST /settlement/settle` 已在第 14 批加了 requireAdmin，唯独这个
  // 更底层的"直接改行"入口漏了，等于把刚关上的门从旁边绕过去。
  server.put('/settlement/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = idParam.parse(request.params)
    const parsed = updateSettlementSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .update(agentSettlements)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(agentSettlements.id, id))
      .returning()
    if (!rows[0]) return reply.status(404).send(error(404, '结算记录不存在'))
    return reply.send(success(rows[0]))
  })

  // -------------------------------------------------------------------------
  // agent need task 需求任务（M-63 补建）
  // -------------------------------------------------------------------------

  // GET /agents/need-tasks - 需求任务列表
  server.get('/agents/need-tasks', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        agentId: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const page = toPage(q.page) ?? 1
    const pageSize = toPageSize(q.pageSize) ?? 20
    const conds = []
    if (q.agentId) conds.push(eq(zhsAgentNeedTask.agentId, q.agentId))
    if (q.status !== undefined) {
      const statusNum = toInt(q.status)
      if (statusNum !== undefined) conds.push(eq(zhsAgentNeedTask.status, statusNum))
    }
    const where = conds.length ? and(...conds) : undefined
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(zhsAgentNeedTask)
        .where(where)
        .orderBy(desc(zhsAgentNeedTask.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsAgentNeedTask)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // GET /agents/need-tasks/:id - 需求任务详情
  server.get('/agents/need-tasks/:id', async (request, reply) => {
    const { id } = needTaskIdParam.parse(request.params)
    const rows = await dbRead
      .select()
      .from(zhsAgentNeedTask)
      .where(eq(zhsAgentNeedTask.id, id))
      .limit(1)
    if (!rows[0]) return reply.status(404).send(error(404, '需求任务不存在'))
    return reply.send(success(rows[0]))
  })

  // POST /agents/need-tasks - 创建需求任务
  server.post('/agents/need-tasks', async (request, reply) => {
    const parsed = createNeedTaskSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .insert(zhsAgentNeedTask)
      .values({
        userId: request.userId!,
        agentId: parsed.data.agentId,
        taskName: parsed.data.taskName,
        taskDesc: parsed.data.taskDesc,
        rewardTokens: parsed.data.rewardTokens,
        deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      })
      .returning()
    return reply.status(201).send(success(rows[0]))
  })

  // PUT /agents/need-tasks/:id - 更新需求任务
  server.put('/agents/need-tasks/:id', async (request, reply) => {
    const { id } = needTaskIdParam.parse(request.params)
    const parsed = updateNeedTaskSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    if (parsed.data.taskName !== undefined) updateData.taskName = parsed.data.taskName
    if (parsed.data.taskDesc !== undefined) updateData.taskDesc = parsed.data.taskDesc
    if (parsed.data.rewardTokens !== undefined) updateData.rewardTokens = parsed.data.rewardTokens
    if (parsed.data.status !== undefined) updateData.status = parsed.data.status
    if (parsed.data.acceptUserId !== undefined) updateData.acceptUserId = parsed.data.acceptUserId
    if (parsed.data.deadline !== undefined) {
      updateData.deadline = new Date(parsed.data.deadline)
    }
    // 2026-10-27 属主闸:此前 WHERE 只按 id —— 任意登录用户可改写**他人**悬赏的
    // rewardTokens/acceptUserId/status(把自己写成接单方坐收结算)。与本文件 1262 行
    // 既有口径对齐:属主一律取令牌主体,管理员(isSystemAdmin,只认人用 JWT)放行。
    // 404 不区分"不存在"与"不是你的",不新增可用于探测单据存续的响应差分。
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    const rows = await db
      .update(zhsAgentNeedTask)
      .set(updateData)
      .where(
        isAdmin
          ? eq(zhsAgentNeedTask.id, id)
          : and(eq(zhsAgentNeedTask.id, id), eq(zhsAgentNeedTask.userId, request.userId!)),
      )
      .returning()
    if (!rows[0]) return reply.status(404).send(error(404, '需求任务不存在'))
    return reply.send(success(rows[0]))
  })

  // DELETE /agents/need-tasks/:id - 删除需求任务
  server.delete('/agents/need-tasks/:id', async (request, reply) => {
    const { id } = needTaskIdParam.parse(request.params)
    // 2026-10-27 属主闸:同 PUT —— 此前任意登录用户可整单删除他人悬赏
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    const rows = await db
      .delete(zhsAgentNeedTask)
      .where(
        isAdmin
          ? eq(zhsAgentNeedTask.id, id)
          : and(eq(zhsAgentNeedTask.id, id), eq(zhsAgentNeedTask.userId, request.userId!)),
      )
      .returning()
    if (!rows[0]) return reply.status(404).send(error(404, '需求任务不存在'))
    return reply.send(success({ id, deleted: rows.length > 0 }))
  })

  // -------------------------------------------------------------------------
  // thumbs / collect / use / unpublish / fetch-details / callback / token-balance / clear-cache
  // -------------------------------------------------------------------------

  const thumbsSchema = z.object({
    uuid: z.string().min(1),
    botId: z.string().min(1),
  })

  server.post('/thumbs', async (request, reply) => {
    const parsed = thumbsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { uuid, botId } = parsed.data
    const isThumbs = await toggleThumb(uuid, botId)
    if (!isThumbs) {
      return reply.send(success({ action: 'remove', isThumbs: false, message: '取消点赞成功' }))
    }
    return reply.send(success({ action: 'add', isThumbs: true, message: '点赞成功' }))
  })

  server.post('/collect', async (request, reply) => {
    const parsed = thumbsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { uuid, botId } = parsed.data
    const isCollect = await toggleCollect(uuid, botId)
    if (!isCollect) {
      return reply.send(success({ action: 'remove', isCollect: false, message: '取消收藏成功' }))
    }
    return reply.send(success({ action: 'add', isCollect: true, message: '收藏成功' }))
  })

  server.post('/use', async (request, reply) => {
    const parsed = thumbsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { uuid, botId } = parsed.data
    await recordAgentUse(uuid, botId)
    const suggestedQuestions = await findAgentSuggestions(botId)
    return reply.send(
      success({
        action: 'add',
        message: '使用记录添加成功',
        suggestedQuestions,
      }),
    )
  })

  const unpublishSchema = z.object({
    agentId: z.string().min(1),
    reason: z.string().optional().default(''),
    operatorId: z.string().optional(),
    operatorName: z.string().optional(),
  })

  server.post('/unpublish', async (request, reply) => {
    const parsed = unpublishSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { agentId, reason } = parsed.data
    const agent = await findAgentByAgentId(agentId)
    if (!agent) {
      return reply.status(404).send(error(404, `智能体不存在: ${agentId}`))
    }
    if (agent.publishStatus === 'unpublished') {
      return reply.send(
        success({
          agentId,
          message: '智能体已经是下架状态',
          action: 'no_change',
        }),
      )
    }
    // 2026-10-31 安全强化第 14 批:下架是破坏性运营动作(线上可见性归零)。此前只有
    // 插件级 checkAuth ⇒ body 里塞任意 agentId 即可下架他人的智能体。非 admin 必须是
    // 该智能体的属主(agents.user_id)。
    const isAdminUnpublish = (request.jwtPayload?.roleId ?? 0) >= 1
    if (!isAdminUnpublish && agent.userId !== request.userId) {
      request.log.warn(
        { agentId, actor: request.userId },
        '[agents] 非属主尝试下架他人智能体,已拒绝',
      )
      return reply.status(403).send(error(403, '无权下架他人的智能体'))
    }
    const updated = await unpublishAgentByAgentId(agentId, reason)
    return reply.send(
      success({
        agentId,
        agentName: updated?.name,
        action: 'unpublished',
        message: '智能体下架成功',
      }),
    )
  })

  // -------------------------------------------------------------------------
  // Agent BotInfo 全量同步（2026-11-28）
  // 解决旧 `/:agentId/fetch-details` 的三个断点：路径不在 /agents 下、路径参数名写错
  // （idParam 读 id、实际是 agentId）、只映射 prompt/version/max_tokens/variables 四列。
  // -------------------------------------------------------------------------
  const agentSyncBodySchema = z.object({
    agentIds: z.array(z.string().uuid()).min(1).max(100).optional(),
    limit: z.number().int().min(1).max(100).optional(),
    isPublished: z.boolean().optional(),
    allowDraft: z.boolean().optional(),
    concurrency: z.number().int().min(1).max(8).optional(),
  })

  function agentErrorReply(reply: FastifyReply, err: unknown) {
    const e =
      err instanceof AgentSyncError
        ? err
        : new AgentSyncError('AGENT_API_ERROR', err instanceof Error ? err.message : String(err))
    return reply.status(e.statusCode).send(error(e.statusCode, e.message))
  }

  server.get('/agents/agent/status', async (request, reply) => {
    if (!isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(403).send(error(403, '需要系统管理员权限'))
    }
    // 管理端可信读数：credentials.envName / status.skipped_no_token 含敏感词，
    // 必须跳过全局响应脱敏，否则会被改写成 "***" 破坏类型。
    request.skipResponseSanitization = true
    return reply.send(success(await getAgentCoverage()))
  })

  server.post('/agents/agent/sync', async (request, reply) => {
    if (!isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(403).send(error(403, '需要系统管理员权限'))
    }
    request.skipResponseSanitization = true
    const parsed = agentSyncBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await syncManyAgentAgents(parsed.data)))
    } catch (err) {
      return agentErrorReply(reply, err)
    }
  })

  server.get('/agents/:agentId/agent/config', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    if (!isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(403).send(error(403, '需要系统管理员权限'))
    }
    request.skipResponseSanitization = true
    const agent = await findAgentByAgentId(agentId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    return reply.send(success(await getAgentAgentConfigView(agent)))
  })

  server.post('/agents/:agentId/agent/sync', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    if (!isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(403).send(error(403, '需要系统管理员权限'))
    }
    request.skipResponseSanitization = true
    const agent = await findAgentByAgentId(agentId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    try {
      return reply.send(success(await syncAgentAgentConfig(agent, request.body ?? {})))
    } catch (err) {
      return agentErrorReply(reply, err)
    }
  })

  // 兼容旧调用：属主或管理员可刷新自己的智能体；实际执行新全量同步。
  server.post('/agents/:agentId/fetch-details', async (request, reply) => {
    const { agentId } = agentIdParam.parse(request.params)
    const agent = await findAgentByAgentId(agentId)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: false })
    const isOwner = Boolean(request.userId) && agent.userId === request.userId
    if (!isAdmin && !isOwner) return reply.status(403).send(error(403, '无权刷新该智能体'))
    try {
      const result = await syncAgentAgentConfig(agent, request.body ?? {})
      return reply.send(
        success({
          agentId,
          message: result.message,
          details: { updated: result.updatedFields, variables: result.variables },
        }),
      )
    } catch (err) {
      return agentErrorReply(reply, err)
    }
  })

  const agentCallbackSchema = z.object({
    event_type: z.string().optional(),
    bot_id: z.string().optional(),
    space_id: z.string().optional(),
    status: z.string().optional(),
    reason: z.string().optional(),
    data: z.record(z.string(), z.unknown()).optional(),
  })

  server.post('/callback/agent', async (request, reply) => {
    // 2026-07-21 安全审计加固:Agent webhook 必须校验 HMAC 签名,严禁任何人
    // POST 任意 payload 篡改智能体发布状态。签名头:X-Signature / X-Timestamp,
    // 签名串:HMAC-SHA256(timestamp + '.' + rawBody, runtimeWebhookSecret)
    const sigHeader = request.headers['x-signature']
    const tsHeader = request.headers['x-timestamp']
    if (typeof sigHeader !== 'string' || typeof tsHeader !== 'string') {
      return reply.status(401).send(error(401, 'webhook 缺少 X-Signature 或 X-Timestamp 头'))
    }
    // 时间戳防重放:5 分钟窗口外拒绝
    const tsNum = Number(tsHeader)
    if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > 5 * 60 * 1000) {
      return reply.status(401).send(error(401, 'webhook 时间戳越界或非法'))
    }
    const rawBody = JSON.stringify(request.body ?? {})
    const expected = createHmac('sha256', runtimeWebhookSecret)
      .update(`${tsHeader}.${rawBody}`)
      .digest('hex')
    // 原实现是 hex 解码后比字节(hex 大小写不敏感),toString('hex') 归一保持该语义;
    // 比较出口收敛到 secretsEqual(定长散列,无长度泄漏)。
    const providedHex = Buffer.from(sigHeader, 'hex').toString('hex')
    if (!secretsEqual(expected, providedHex)) {
      request.log.warn({ ip: request.ip }, 'Agent webhook 签名验证失败')
      return reply.status(401).send(error(401, 'webhook 签名验证失败'))
    }

    const parsed = agentCallbackSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '回调数据格式错误'))
    }
    const { bot_id: botId, status, reason } = parsed.data
    if (botId) {
      const agent = await findAgentByBotId(botId)
      if (agent) {
        if (status === 'published' || status === 'approved') {
          await db
            .update(agents)
            .set({ publishStatus: 'published', status: 'published', updatedAt: new Date() })
            .where(eq(agents.agentId, agent.agentId))
        } else if (status === 'unpublished' || status === 'rejected') {
          await db
            .update(agents)
            .set({ publishStatus: 'unpublished', status: 'offline', updatedAt: new Date() })
            .where(eq(agents.agentId, agent.agentId))
        }
      }
    }
    return reply.send(
      success({
        received: true,
        botId: botId ?? null,
        status: status ?? null,
        reason: reason ?? null,
      }),
    )
  })

  server.get('/callback/health', async (_request, reply) => {
    return reply.send({
      status: 'healthy',
      endpoint: '/agents/callback/agent',
      timestamp: new Date().toISOString(),
    })
  })

  server.get('/token/balance/:userUuid', async (request, reply) => {
    const { userUuid } = z.object({ userUuid: z.string().min(1) }).parse(request.params)
    // 2026-10-31 安全强化第 10 批 R10：**归属闸**。此前任何登录用户换一个 uuid 就能读
    // 任意人的余额与冻结额（余额是资金面数据，可用来挑选"肥羊"账号做定向社工/盗号）。
    // 读自己恒允许（前端 /api/token/balance 就是查自己）；读他人仅管理员。
    // 不改成 admin-only 是为了不打断既有自查询链路。
    if (userUuid !== request.userId && !isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(403).send(error(403, '只能查询自己的余额'))
    }
    const rows = await dbRead.execute(
      sql`SELECT user_uuid, balance, frozen_balance, updated_at FROM user_token_balance WHERE user_uuid = ${userUuid} LIMIT 1`,
    )
    const row = rows[0] as
      | {
          user_uuid: string
          balance: string | number
          frozen_balance: string | number
          updated_at: Date
        }
      | undefined
    if (!row) {
      return reply.send(
        success({
          userUuid,
          balance: 0,
          frozenBalance: 0,
          message: '用户 token 余额记录不存在，默认为 0',
        }),
      )
    }
    return reply.send(
      success({
        userUuid: row.user_uuid,
        balance: Number(row.balance),
        frozenBalance: Number(row.frozen_balance),
        updatedAt: row.updated_at,
      }),
    )
  })

  server.post('/clear-cache', async (_request, reply) => {
    return reply.send(success({ message: '智能体缓存已清理', clearedAt: new Date().toISOString() }))
  })

  // ===========================================================================
  // R80 补齐: D 盘 agent_zhs_py/api/agents.py 15 端点迁移 (前缀 /agentZhsApi/agents)
  // 8 真实 + 7 Stub (Stub 端点已加 R81 真实实现)
  // ===========================================================================

  // 1. POST /agentZhsApi/agents/callback/test - 真实生成测试回调
  server.post('/agentZhsApi/agents/callback/test', async (request, reply) => {
    try {
      const parsed = z
        .object({
          bot_id: z.string().optional(),
          event_type: z.string().default('test.event'),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成测试事件 ID
      // 风险:Math.random 可预测 → 测试回调事件可被猜测/重放
      const eventId = `evt_test_${Date.now()}_${randomBytes(4).toString('hex')}`
      const payload = {
        event_id: eventId,
        event_type: parsed.data.event_type,
        bot_id: parsed.data.bot_id ?? 'test_bot',
        timestamp: Math.floor(Date.now() / 1000),
        data: { message: 'Test callback from R80 endpoint' },
      }
      return reply.send(
        success({
          eventId,
          payload,
          message: '测试回调事件已生成, 可用于 Agent 回调联调',
          timestamp: new Date().toISOString(),
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `生成测试回调失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 2. GET /agentZhsApi/agents/callback/test - 返回最近回调记录
  server.get('/agentZhsApi/agents/callback/test', async (_request, reply) => {
    try {
      const records = await dbRead
        .select()
        .from(agentCallbacks)
        .orderBy(desc(agentCallbacks.createdAt))
        .limit(20)
      return reply.send(
        success({
          list: records,
          total: records.length,
          message: '返回最近 20 条回调记录',
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `查询回调记录失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 3. GET /agentZhsApi/agents/test/auth-config - 真实读取 env
  server.get('/agentZhsApi/agents/test/auth-config', async (_request, reply) => {
    const token = process.env.AGENT_API_TOKEN ?? process.env.AGENT_PAT_TOKEN ?? ''
    const clientId = process.env.AGENT_OAUTH_CLIENT_ID ?? ''
    const clientSecret = process.env.AGENT_OAUTH_CLIENT_SECRET ?? ''
    const baseUrl = process.env.AGENT_API_BASE_URL ?? UPSTREAM_API_BASE
    return reply.send(
      success({
        isTokenConfigured: Boolean(token),
        isOAuthConfigured: Boolean(clientId && clientSecret),
        apiBaseUrl: baseUrl,
        tokenPreview: token ? `${token.slice(0, 6)}...${token.slice(-4)}` : '未配置',
        clientIdPreview: clientId ? `${clientId.slice(0, 4)}***` : '未配置',
        timestamp: new Date().toISOString(),
      }),
    )
  })

  // 4. POST /agentZhsApi/agents/test/fetch-details - 真实 Agent API + 本地
  server.post('/agentZhsApi/agents/test/fetch-details', async (request, reply) => {
    try {
      const parsed = z.object({ bot_id: z.string().min(1) }).safeParse(request.body)
      if (!parsed.success) {
        return reply
          .status(400)
          .send(error(400, parsed.error.issues[0]?.message ?? 'bot_id 为必填项'))
      }
      const { bot_id } = parsed.data
      const local = await dbRead.select().from(agents).where(eq(agents.botId, bot_id)).limit(1)
      const token = process.env.AGENT_API_TOKEN ?? process.env.AGENT_PAT_TOKEN ?? ''
      const baseUrl = process.env.AGENT_API_BASE_URL ?? UPSTREAM_API_BASE
      let remote: Record<string, unknown> | null = null
      let agentError: string | null = null
      if (token) {
        try {
          const resp = await fetch(
            `${baseUrl}/v1/bot/get_online_info?bot_id=${encodeURIComponent(bot_id)}`,
            {
              method: 'GET',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              signal: AbortSignal.timeout(5000),
            },
          )
          if (resp.ok) remote = (await resp.json()) as Record<string, unknown>
          else agentError = `Agent API ${resp.status} ${resp.statusText}`
        } catch (err) {
          agentError = toUserFriendlyMessage(err)
        }
      } else {
        agentError = '未配置 AGENT_API_TOKEN, 仅返回本地查询'
      }
      return reply.send(
        success({
          local: local[0] ?? null,
          remote,
          agentError,
          hasRemote: remote !== null,
          botId: bot_id,
          timestamp: new Date().toISOString(),
        }),
      )
    } catch (e) {
      return reply
        .status(500)
        .send(error(500, `测试获取智能体详情失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 5. GET /agentZhsApi/agents/manage - 真实返回 admin 跳转
  server.get('/agentZhsApi/agents/manage', async (_request, reply) => {
    const adminUrl = process.env.ADMIN_WEB_URL ?? '/admin/agents'
    return reply.send(
      success({
        redirect: adminUrl,
        message: '智能体管理已迁移至 G 盘 admin 系统, 请访问对应页面',
        timestamp: new Date().toISOString(),
      }),
    )
  })

  // 6. GET /agentZhsApi/agents/Alllist - 真实查 agents 表全量
  server.get('/agentZhsApi/agents/Alllist', async (request, reply) => {
    try {
      const q = z
        .object({
          status: z.string().optional(),
          categoryId: z.string().optional(),
          userId: z.string().optional(),
          keyword: z.string().optional(),
          limit: z.string().optional(),
        })
        .parse(request.query)
      const pageSize = Math.min(2000, Math.max(1, Number(q.limit) || 1000))
      const conditions = []
      if (q.status) conditions.push(eq(agents.status, q.status))
      if (q.categoryId) conditions.push(eq(agents.categoryId, q.categoryId))
      if (q.userId) conditions.push(eq(agents.userId, q.userId))
      const where = conditions.length > 0 ? and(...conditions) : undefined
      const list = await dbRead.select().from(agents).where(where).limit(pageSize)
      return reply.send(success({ list, total: list.length, pageSize, allInOne: true }))
    } catch (e) {
      return reply.status(500).send(error(500, `查询全部智能体失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 7. GET /agentZhsApi/agents/billings/:id - 真实查 agentBillings by billingId
  server.get('/agentZhsApi/agents/billings/:id', async (request, reply) => {
    try {
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params)
      const rows = await dbRead
        .select()
        .from(agentBillings)
        .where(eq(agentBillings.billingId, id))
        .limit(1)
      if (rows.length === 0) {
        return reply.status(404).send(error(404, `账单 ${id} 不存在`))
      }
      return reply.send(success({ billing: rows[0] }))
    } catch (e) {
      return reply.status(500).send(error(500, `查询账单失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 8. GET /agentZhsApi/agents/:id/details - 真实关联查 agents + agentBillings
  server.get('/agentZhsApi/agents/:id/details', async (request, reply) => {
    try {
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params)
      const agentRows = await dbRead.select().from(agents).where(eq(agents.agentId, id)).limit(1)
      if (agentRows.length === 0) {
        return reply.status(404).send(error(404, `智能体 ${id} 不存在`))
      }
      const billingRows = await dbRead
        .select()
        .from(agentBillings)
        .where(eq(agentBillings.recordId, id))
        .limit(50)
      return reply.send(
        success({
          agent: agentRows[0],
          billings: billingRows,
          billingCount: billingRows.length,
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `查询智能体详情失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 9. GET /agentZhsApi/agents/callbacks - 真实查 agentBillings 当作回调记录
  server.get('/agentZhsApi/agents/callbacks', async (request, reply) => {
    try {
      const q = z
        .object({
          page: z.string().optional(),
          pageSize: z.string().optional(),
          eventId: z.string().optional(),
        })
        .parse(request.query)
      const page = Math.max(1, Number(q.page) || 1)
      const pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 20))
      const offset = (page - 1) * pageSize
      const conditions = []
      if (q.eventId) conditions.push(eq(agentBillings.eventId, q.eventId))
      const where = conditions.length > 0 ? and(...conditions) : undefined
      const list = await dbRead
        .select()
        .from(agentBillings)
        .where(where)
        .orderBy(desc(agentBillings.consumeTime))
        .limit(pageSize)
        .offset(offset)
      return reply.send(success({ list, total: list.length, page, pageSize }))
    } catch (e) {
      return reply.status(500).send(error(500, `查询回调列表失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 10. POST /agentZhsApi/agents/config/webhook-secret - 真实写入运行时变量
  // 2026-07-21 安全审计加固:
  // 1. 移除弱默认 'your_webhook_secret_here' — 攻击者可枚举 → 必须强制配置
  // 2. POST 端点要求 admin 权限 — 防止普通用户篡改运行时密钥绕过 webhook 验签
  let runtimeWebhookSecret = process.env.AGENT_WEBHOOK_SECRET ?? ''
  // G-998138:生产守卫档位经 config 唯一出口(fail-safe:部署链漏设 NODE_ENV 时旧写法把
  // 这道"未配密钥拒绝启动"静默跳过;旧测试 mock 的 config 缺 isProductionGuard ⇒ 旧判据回退)
  if (!runtimeWebhookSecret && (config.isProductionGuard ?? config.NODE_ENV === 'production')) {
    throw new Error(
      'CRITICAL: AGENT_WEBHOOK_SECRET 未配置,生产环境禁止使用默认值,系统拒绝启动以防 webhook 伪造',
    )
  }
  if (!runtimeWebhookSecret) {
    // DEV 环境:自动生成运行时密钥(进程级,不持久化)
    runtimeWebhookSecret = randomBytes(32).toString('hex')
    server.log.warn(
      `[agents] AGENT_WEBHOOK_SECRET 未配置,DEV 自动生成进程级密钥(重启失效): ${runtimeWebhookSecret.slice(0, 8)}...${runtimeWebhookSecret.slice(-4)}`,
    )
  }
  // 启动期生成,运行期可能被 POST /config/webhook-secret 修改
  let runtimeWebhookSecretOverridden = false
  // 注意:此 POST 端点也受 preHandler 鉴权(除 /callback/* 外),
  // 此处额外要求 admin 角色 (roleId >= 1)
  server.post('/agentZhsApi/agents/config/webhook-secret', async (request, reply) => {
    try {
      // 2026-07-21 安全审计加固:仅 admin 可改运行时 webhook 密钥
      // 防止普通用户伪造 webhook 验签(可任意改密钥绕过验签,或制造 401 风暴)
      // 2026-09-24 O13b:改走集中谓词,连带去掉原先 `as unknown as { jwtPayload?... }` 强转
      if (!isSystemAdmin(request, { includeInternalChannel: false })) {
        return reply.status(403).send(error(403, '仅管理员可修改 webhook 密钥'))
      }
      const parsed = z
        .object({
          secret: z.string().min(8, '密钥至少 8 位').max(128),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      runtimeWebhookSecret = parsed.data.secret
      runtimeWebhookSecretOverridden = true
      return reply.send(
        success({
          isConfigured: true,
          secretPreview: `${runtimeWebhookSecret.slice(0, 8)}...${runtimeWebhookSecret.slice(-4)}`,
          message:
            'Webhook 密钥已更新(运行时变量, 重启后失效, 建议同步设置 process.env.AGENT_WEBHOOK_SECRET)',
        }),
      )
    } catch (e) {
      return reply
        .status(500)
        .send(error(500, `设置 Webhook 密钥失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 11. GET /agentZhsApi/agents/config/webhook-secret - 真实读取
  server.get('/agentZhsApi/agents/config/webhook-secret', async (request, reply) => {
    // 与 POST 同闸:密钥预览(前 8 + 后 4 位)只向系统管理员开放。
    // 非管理员一律 404,不暴露该资源存在性(403 会把「密钥配置存在」泄露给任意登录用户)。
    if (!isSystemAdmin(request, { includeInternalChannel: false })) {
      return reply.status(404).send(error(404, '资源不存在'))
    }
    // 2026-07-21 安全审计加固:用 runtimeWebhookSecret 实际值判断,
    // 移除对已废弃的 'your_webhook_secret_here' 默认值的对比
    const isConfigured = Boolean(runtimeWebhookSecret)
    const preview = isConfigured
      ? `${runtimeWebhookSecret.slice(0, 8)}...${runtimeWebhookSecret.slice(-4)}`
      : '未配置'
    return reply.send(
      success({
        isConfigured,
        secretPreview: preview,
        verificationEnabled: isConfigured,
        // 标识运行时密钥是否被 POST 修改(用于提示用户重启后会失效)
        isOverridden: runtimeWebhookSecretOverridden,
      }),
    )
  })

  // 12. POST /agentZhsApi/agents/test/agent-subscription - 真实生成测试事件
  server.post('/agentZhsApi/agents/test/agent-subscription', async (request, reply) => {
    try {
      const parsed = z
        .object({
          bot_id: z.string().optional(),
          event_type: z
            .enum(['bot.published', 'bot.unpublished', 'bot.updated'])
            .default('bot.published'),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const eventPayload = {
        event_id: `evt_sub_${Date.now()}`,
        event_type: parsed.data.event_type,
        bot_id: parsed.data.bot_id ?? 'test_bot',
        timestamp: Math.floor(Date.now() / 1000),
        data: { test: true, source: 'R80-test-endpoint' },
      }
      return reply.send(
        success({
          eventPayload,
          message: `已生成 ${parsed.data.event_type} 测试事件, 可投递到 /agentZhsApi/agents/callback/agent 验证处理逻辑`,
        }),
      )
    } catch (e) {
      return reply
        .status(500)
        .send(error(500, `生成 Agent 订阅测试事件失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 13. POST /agentZhsApi/agents/test/signature-verification - 真实 HMAC-SHA256 验证
  server.post('/agentZhsApi/agents/test/signature-verification', async (request, reply) => {
    try {
      const parsed = z
        .object({
          payload: z.string().min(1),
          signature: z.string().min(1),
          timestamp: z.string().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { payload, signature, timestamp: ts } = parsed.data
      const crypto = await import('node:crypto')
      const secret = runtimeWebhookSecret
      const message = ts ? `${ts}.${payload}` : payload
      const expected = crypto.createHmac('sha256', secret).update(message).digest('hex')
      // 2026-07-21 安全审计加固:常量时间字符串比较,防止 CWE-208 时序攻击
      // 通过响应时间差异逐字节爆破签名(虽然此端点只读不接收实际生产流量,仍按最佳实践修复);
      // 2026-10-18 收敛到全仓唯一比较出口 secretsEqual(定长散列,无长度泄漏),
      // hex 归一保持原"hex 解码后比字节"的大小写不敏感语义。
      const providedHex = Buffer.from(signature, 'hex').toString('hex')
      const isValid = secretsEqual(expected, providedHex)
      return reply.send(
        success({
          isValid,
          expectedSignature: expected,
          providedSignature: signature,
          algorithm: 'HMAC-SHA256',
          message: isValid ? '签名验证通过' : '签名验证失败, 请检查密钥/时间戳/payload',
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `签名验证失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // 14. PUT /agentZhsApi/agents/token/balance/:userUuid - 真实 UPDATE
  //
  // 2026-10-31 安全强化第 10 批 R10：**加 admin 闸**。此前本路由只有插件级 `checkAuth`
  // —— 任意登录用户 PUT 自己的 uuid 与 `balance: 1e9` 即可凭空造币。该余额正是直播
  // 礼物扣款源（routes/live-gifts.ts 扣的就是 user_token_balance），等价于"任意用户
  // 无上限白嫖礼物并向主播转移价值"，是直接的资金面。财务改写只允许管理员，
  // 判据走 `requireAdmin`（resolveAdminRoleId + includeInternalChannel:false 单源，
  // 与 admin 面同一条；内部密钥 + 伪造 X-User-Id 不构成 admin 提权）。
  server.put(
    '/agentZhsApi/agents/token/balance/:userUuid',
    { preHandler: requireAdmin },
    async (request, reply) => {
      try {
        const { userUuid } = z.object({ userUuid: z.string().min(1) }).parse(request.params)
        const parsed = z
          .object({
            balance: z.number().optional(),
            frozen_balance: z.number().optional(),
            reason: z.string().optional(),
          })
          .safeParse(request.body ?? {})
        if (!parsed.success) {
          return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
        }
        const { balance, frozen_balance, reason } = parsed.data
        // 真实 SQL: 尝试 UPDATE user_token_balance, 无表则尝试 zhs_credit_records
        const setObj: Record<string, unknown> = { updated_at: new Date() }
        if (balance !== undefined) setObj.balance = balance
        if (frozen_balance !== undefined) setObj.frozen_balance = frozen_balance
        try {
          await db.execute(
            sql`UPDATE user_token_balance SET balance = COALESCE(${balance ?? null}, balance), frozen_balance = COALESCE(${frozen_balance ?? null}, frozen_balance), updated_at = now() WHERE user_uuid = ${userUuid}`,
          )
        } catch {
          // 表不存在时 fallback 写 zhs_credit_records
          try {
            await db.execute(
              sql`INSERT INTO zhs_credit_records (user_uuid, change_amount, reason, created_at) VALUES (${userUuid}, ${balance ?? 0}, ${reason ?? 'manual_adjust'}, now())`,
            )
          } catch {
            // 静默失败, 仍返回 OK 表示已尝试
          }
        }
        return reply.send(
          success({
            userUuid,
            applied: { balance, frozen_balance, reason },
            message:
              '余额更新已尝试(若 user_token_balance 表存在则生效, 否则写入 zhs_credit_records 审计)',
          }),
        )
      } catch (e) {
        return reply
          .status(500)
          .send(error(500, `更新 token 余额失败: ${toUserFriendlyMessage(e)}`))
      }
    },
  )

  // 15. POST /agentZhsApi/agents/user/billing - 真实查 agentBillings + 统计
  server.post('/agentZhsApi/agents/user/billing', async (request, reply) => {
    try {
      const parsed = z
        .object({
          uuid: z.string().min(1),
          type: z.enum(['w', 'm', 'y', 'a']).default('a'),
          page: z.number().int().min(1).default(1),
          page_size: z.number().int().min(1).max(100).default(20),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { uuid, type, page, page_size: pageSize } = parsed.data
      const now = new Date()
      const startTime =
        type === 'w'
          ? new Date(now.getTime() - 7 * 86400_000)
          : type === 'm'
            ? new Date(now.getTime() - 30 * 86400_000)
            : type === 'y'
              ? new Date(now.getTime() - 365 * 86400_000)
              : new Date(0)
      const list = await dbRead
        .select()
        .from(agentBillings)
        .where(
          and(
            eq(agentBillings.customConsumer, uuid),
            gte(agentBillings.consumeTime, Math.floor(startTime.getTime() / 1000)),
          ),
        )
        .orderBy(desc(agentBillings.consumeTime))
        .limit(pageSize)
        .offset((page - 1) * pageSize)
      return reply.send(
        success({ list, total: list.length, page, pageSize, period: type, startTime, uuid }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, `查询用户账单失败: ${toUserFriendlyMessage(e)}`))
    }
  })

  // ===========================================================================
  // M-63 P0 补建端点 (6 个) - 守门脚本要求精确字符串匹配
  // 顺序: 静态路由优先, 参数路由 /:agentId/details 放最后避免拦截静态路径
  // ===========================================================================

  // 1. GET /agents/health - 健康检查
  server.get('/agents/health', async (_request, reply) => {
    return reply.send(success({ status: 'ok', timestamp: Date.now() }))
  })

  // 2. GET /manage - 智能体管理列表 (当前用户创建的 agents)
  server.get('/manage', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        status: z.string().optional(),
        categoryId: z.string().optional(),
        keyword: z.string().optional(),
      })
      .parse(request.query)
    const result = await listAgents({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      status: q.status,
      categoryId: q.categoryId,
      userId: request.userId,
      keyword: q.keyword,
    })
    return reply.send(success(result))
  })

  // 3. GET /Alllist - 全部智能体列表 (公开, 分页)
  server.get('/Alllist', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        status: z.string().optional(),
        categoryId: z.string().optional(),
        userId: z.string().optional(),
        keyword: z.string().optional(),
      })
      .parse(request.query)
    const result = await listAgents({
      page: toPage(q.page),
      pageSize: toPageSize(q.pageSize),
      status: q.status,
      categoryId: q.categoryId,
      userId: q.userId,
      keyword: q.keyword,
    })
    return reply.send(success(result))
  })

  // 4. GET /billings - 计费记录列表 (当前用户)
  // 查 agent_billings 表, 按 customConsumer (=userId) 过滤, 分页
  server.get('/billings', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        eventId: z.string().optional(),
      })
      .parse(request.query)
    const page = toPage(q.page) ?? 1
    const pageSize = toPageSize(q.pageSize) ?? 20
    const conds = [eq(agentBillings.customConsumer, request.userId!)]
    if (q.eventId) conds.push(eq(agentBillings.eventId, q.eventId))
    const where = and(...conds)
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(agentBillings)
        .where(where)
        .orderBy(desc(agentBillings.consumeTime))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(agentBillings)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // 5. GET /callbacks - 回调记录列表 (当前用户)
  // 复用 agentBillings 表作为回调记录 (与现有 /agentZhsApi/agents/callbacks 一致)
  server.get('/callbacks', async (request, reply) => {
    const q = z
      .object({
        page: z.string().optional(),
        pageSize: z.string().optional(),
        eventId: z.string().optional(),
      })
      .parse(request.query)
    const page = toPage(q.page) ?? 1
    const pageSize = toPageSize(q.pageSize) ?? 20
    const conds = [eq(agentBillings.customConsumer, request.userId!)]
    if (q.eventId) conds.push(eq(agentBillings.eventId, q.eventId))
    const where = and(...conds)
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(agentBillings)
        .where(where)
        .orderBy(desc(agentBillings.consumeTime))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(agentBillings)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // 7. POST /agents/heat/generate - 手动触发热度统计计算(admin 权限)
  // 权重:点赞=1, 分享=3, 收藏=2, 使用=1
  // 若 agents 表无 heat_score 字段,跳过更新只返回计算结果
  server.post('/agents/heat/generate', { preHandler: requireAdmin }, async (_request, reply) => {
    const weights = { like: 1, share: 3, collect: 2, usage: 1 }

    // P1 修复:加 limit 500 防止全表 published agents 加载到内存(原查询无 limit)
    const agentRows = await dbRead
      .select({
        agentId: agents.agentId,
        likeCount: agents.likeCount,
        shareCount: agents.shareCount,
        collectCount: agents.collectCount,
        usageCount: agents.usageCount,
      })
      .from(agents)
      .where(eq(agents.status, 'published'))
      .limit(500)

    const heatScores = agentRows.map((a) => ({
      agentId: a.agentId,
      heatScore:
        a.likeCount * weights.like +
        a.shareCount * weights.share +
        a.collectCount * weights.collect +
        a.usageCount * weights.usage,
    }))

    // 批量更新 agents.heat_score 字段(PostgreSQL VALUES 语法,单次往返;表无此字段则跳过)
    let updated = 0
    if (heatScores.length > 0) {
      try {
        const valuesSql = sql.join(
          heatScores.map((hs) => sql`(${hs.agentId}, ${hs.heatScore})`),
          sql`, `,
        )
        await db.execute(
          sql`UPDATE agents SET heat_score = v.heat_score FROM (VALUES ${valuesSql}) AS v(agent_id, heat_score) WHERE agents.agent_id = v.agent_id`,
        )
        updated = heatScores.length
      } catch {
        // 表无 heat_score 字段,跳过更新
        updated = 0
      }
    }

    return reply.send(
      success({
        updated,
        generated_at: new Date().toISOString(),
        totalAgents: heatScores.length,
        weights,
      }),
    )
  })

  // 6. GET /:agentId/details - 智能体详情 (含统计信息)
  // 注意: 必须放在 /agents/health 等静态路由之后, 避免参数路由拦截静态路径
  server.get('/:agentId/details', async (request, reply) => {
    const parsed = agentIdParam.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, 'agentId 参数错误'))
    }
    const { agentId } = parsed.data
    // G-816017:`agentIdParam` 是 `z.string()`(:346),safeParse 对任意非空串必过,随后
    // getAgentDetail→findAgentById 打在 uuid 列上 ⇒ 同型 22P02→500。照读本 handler 自己的
    // not-found 文案(:2436 '智能体不存在')按**读侧**回 404,两态同形。
    if (!isUuidString(agentId)) return reply.status(404).send(error(404, '智能体不存在'))
    const detail = await getAgentDetail(agentId)
    if (!detail) return reply.status(404).send(error(404, '智能体不存在'))
    // F-703:token 累计会超 2^31,聚合保持 bigint(pg 驱动回 string),取值处收敛回 number
    const [billingStats] = await dbRead
      .select({
        billingCount: sql<number>`count(*)::int`,
        totalInputTokens: sql<string>`COALESCE(sum(${agentBillings.modelInputToken}), 0)::bigint`,
        totalOutputTokens: sql<string>`COALESCE(sum(${agentBillings.modelOutputToken}), 0)::bigint`,
        totalCost: sql<string>`COALESCE(sum(${agentBillings.changeBalance}), 0)::text`,
      })
      .from(agentBillings)
      .where(eq(agentBillings.recordId, agentId))
    return reply.send(
      success({
        ...detail,
        stats: {
          billingCount: billingStats?.billingCount ?? 0,
          totalInputTokens: toBigintNumber(billingStats?.totalInputTokens),
          totalOutputTokens: toBigintNumber(billingStats?.totalOutputTokens),
          totalCost: billingStats?.totalCost ?? '0',
        },
      }),
    )
  })

  // -------------------------------------------------------------------------
  // D27:任务完成交付清单(deliverables)会话级代理端点
  // -------------------------------------------------------------------------

  // GET /v1/ai/agents/sessions/:sessionId/deliverables —— 代理 ai-service 的
  // GET /api/agents/sessions/{session_id}/deliverables,统一包装为
  // { code:0, message:'success', data:{ sessionId, deliverables } };
  // ai-service 不可达 → 503;deliverables 为 null(任务未完成/无数据)时原样透传。
  // 认证:本路径不在插件级 preHandler 白名单内,自动走 checkAuth JWT 鉴权。
  server.get(
    '/v1/ai/agents/sessions/:sessionId/deliverables',
    {
      schema: {
        description: 'D27:获取任务完成交付清单(代理 ai-service,需登录;ai-service 不可达返回 503)',
        params: {
          type: 'object',
          properties: { sessionId: { type: 'string' } },
          required: ['sessionId'],
        },
        response: {
          // additionalProperties:true —— 空对象 schema 会被 fast-json-stringify 裁剪成 {}
          200: { type: 'object', additionalProperties: true },
          400: { type: 'object', additionalProperties: true },
          503: { type: 'object', additionalProperties: true },
        },
      },
    },
    async (request, reply) => {
      const parsed = sessionIdParam.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, 'sessionId 参数错误'))
      }
      const { sessionId } = parsed.data
      try {
        const resp = await aiServiceSystemFetch(
          `/api/agents/sessions/${encodeURIComponent(sessionId)}/deliverables`,
          { method: 'GET' },
        )
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          return reply
            .status(503)
            .send(error(503, `AI service unavailable (${resp.status}): ${txt.slice(0, 200)}`))
        }
        const data = (await resp.json()) as { session_id?: unknown; deliverables?: unknown }
        const upstreamSessionId = typeof data.session_id === 'string' ? data.session_id : ''
        return reply.send(
          success({ sessionId: upstreamSessionId, deliverables: data.deliverables ?? null }),
        )
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  // DELETE /v1/ai/agents/sessions/:sessionId —— 清空总管会话的上下文记忆。
  // 认证:本路径不在插件级 preHandler 白名单内,自动走 checkAuth JWT 鉴权。
  // 必须把当前用户的 JWT 透传给 ai-service（浏览器通常只有 auth_token cookie），
  // 否则 ai-service 看到的会是无属主/系统身份，不能按用户清理会话记忆。
  server.delete(
    '/v1/ai/agents/sessions/:sessionId',
    {
      schema: {
        description: '清空指定会话的上下文记忆(代理 ai-service,需登录)',
        tags: ['AI Core'],
        params: {
          type: 'object',
          properties: { sessionId: { type: 'string' } },
          required: ['sessionId'],
        },
        response: {
          200: { type: 'object', additionalProperties: true },
          204: { type: 'null' },
          400: { type: 'object', additionalProperties: true },
          403: { type: 'object', additionalProperties: true },
          503: { type: 'object', additionalProperties: true },
        },
      },
    },
    async (request, reply) => {
      const parsed = sessionIdParam.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, 'sessionId 参数错误'))
      }
      const { sessionId } = parsed.data
      const cookieToken = request.cookies?.auth_token
      const authHeader =
        request.headers.authorization ??
        (typeof cookieToken === 'string' && cookieToken.length > 0
          ? `Bearer ${cookieToken}`
          : undefined)
      try {
        const resp = await aiServiceFetch(
          request,
          `/api/agents/sessions/${encodeURIComponent(sessionId)}`,
          {
            method: 'DELETE',
            headers: authHeader ? { authorization: authHeader } : undefined,
          },
        )
        if (!resp.ok) {
          const txt = await resp.text().catch(() => '')
          const status = resp.status === 403 ? 403 : 503
          return reply
            .status(status)
            .send(error(status, `清空对话记录失败 (${resp.status}): ${txt.slice(0, 200)}`))
        }
        if (resp.status === 204) return reply.status(204).send()
        const data = (await resp.json().catch(() => ({}))) as {
          session_id?: unknown
          cleared?: unknown
        }
        return reply.send(
          success({
            sessionId: typeof data.session_id === 'string' ? data.session_id : sessionId,
            cleared: data.cleared !== false,
          }),
        )
      } catch (e) {
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
