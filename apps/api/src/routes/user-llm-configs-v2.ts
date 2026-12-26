// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户 LLM 配置中心 v2 路由(Phase 1:1:N provider-model 数据模型)。
 *
 * 与 v1(user-llm-configs.ts)并存,**不破坏**现有接口,完全向后兼容。
 *
 * 数据模型(三张表):
 *  - ai_model_config            (v1 已有,作为 provider 主表)
 *  - ai_model_config_models     (Phase 1 新增,1:N 关联到 provider)
 *    注:extra_metadata 已按 O19b B 案摘除(2026-10-05),列保留待迁移票。
 *  - ai_model_config_groups     (Phase 1 新增,按用户分组聚合 provider)
 *
 * 设计原则:
 *  1. 全部 Zod 严格校验入参,禁止 any。
 *  2. 复用 v1 的 encryptJSON / decryptJSON / isEncryptedPayload(apiKey 加密存储)。
 *  3. 复用 v1 的 fetch + ai-service 协议做连通测试。
 *  4. 复用 PLATFORM_TEMPLATES(providerCode 必须在白名单内或 'custom')。
 *  5. 新表 schema 由 database subagent 同步落地,本文件**使用 raw SQL + db.execute**
 *     而非 Drizzle 对象,避免在 database 包未发布前 import 失败。
 *  6. 错误处理:表不存在 / 列不存在 → 返回空数据(列表)/ 503(写操作),不抛 500。
 *  7. 响应统一 { code, message, data }。
 *  8. 路由前缀:server.ts 注册 `prefix: '/api/v2/user'`,内部路径相对前缀。
 *
 * 接口清单(15 个):
 *  D. GET    /llm-providers/templates                预置平台模板
 *  A. GET    /llm-providers                          provider 列表(带 group 折叠)
 *  A. GET    /llm-providers/:id                      provider 详情(含 models)
 *  A. POST   /llm-providers                          创建 provider
 *  A. PUT    /llm-providers/:id                      更新 provider
 *  A. DELETE /llm-providers/:id                      删除 provider
 *  A. POST   /llm-providers/:id/test                 provider 连通测试
 *  A. POST   /llm-providers/:id/fetch-models         拉取上游模型列表
 *  A. POST   /llm-providers/:id/toggle               切换 enabled
 *  B. GET    /llm-providers/:id/models               model 列表
 *  B. POST   /llm-providers/:id/models               手动添加 model
 *  B. PUT    /llm-providers/:pid/models/:mid         更新 model
 *  B. DELETE /llm-providers/:pid/models/:mid         删除 model
 *  B. POST   /llm-providers/:pid/models/:mid/test    单 model 连通测试
 *  C. GET    /llm-groups                             group 列表
 *  C. POST   /llm-groups                             创建 group
 *  C. PUT    /llm-groups/:id                         更新 group
 *  C. DELETE /llm-groups/:id                         删除 group
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { eq, and, desc, sql, asc, isNull } from 'drizzle-orm'
import { db } from '../db/index.js'
import { aiModelConfig } from '@ihui/database'
import { authenticate } from '../plugins/auth.js'
import { isSystemAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { safeFetch, ensureSafeFetchUrl } from '../utils/ssrf-guard.js'
import { normalizeModelId } from '@ihui/shared'
import { encryptJSON } from '../utils/crypto.js'
import { AppError } from '../errors/AppError.js'
import {
  PLATFORM_TEMPLATES,
  TEMPLATE_MAP,
  type PlatformTemplate,
} from '../utils/platform-templates.js'
import { fetchProviderModels, SUPPORTED_PROVIDERS } from '../services/provider-models.js'
import {
  testLlmConnectivity,
  getDecryptedApiKey,
  type LlmConnectivityResult,
} from '../services/llm-connectivity-test.js'
import { pickChatModelCandidates } from '../services/provider-model-discovery.js'
import { fetchProviderBalance } from '../services/provider-balance.js'
import { providerRuntimeMode } from '../services/ai-provider-metadata.js'

// =============================================================================
// 常量
// =============================================================================

/** providerCode 白名单:已知模板 + custom */
const ALLOWED_PROVIDER_CODES = new Set<string>(PLATFORM_TEMPLATES.map((t) => t.code))

/** DB 缺失错误(relation/table 不存在)时的静默降级提示 */
const SCHEMA_NOT_READY_MSG = 'LLM 配置中心 v2 数据表尚未就绪,请等待 database 同步完成'

/** 全部 raw SQL 走 try/catch,捕获 42P01(relation not exists)/42703(column not exists) */
function isSchemaMissingError(err: unknown): boolean {
  const code = (err as { code?: string })?.code
  return code === '42P01' || code === '42703'
}

// =============================================================================
// Zod Schemas
// =============================================================================

const idParamSchema = z.object({ id: z.coerce.number().int().positive() })
const pidMidParamSchema = z.object({
  pid: z.coerce.number().int().positive(),
  mid: z.coerce.number().int().positive(),
})

/** 价格字段:用 numeric 字符串接收,避免 JS 浮点精度损失 */
const priceString = z
  .string()
  .regex(/^\d+(\.\d{1,6})?$/, '价格必须为非负数字字符串(最多 6 位小数)')
  .max(20)

const createProviderSchema = z.object({
  providerCode: z.string().min(1).max(64),
  name: z.string().min(1).max(100),
  apiKey: z.string().min(1).max(500),
  baseUrlOverride: z.url().max(500).optional(),
  apiFormat: z
    .enum(['openai_chat', 'anthropic_messages', 'openai_responses'])
    .default('openai_chat'),
  providerGroup: z.string().min(1).max(64).default('default'),
  groupLabel: z.string().min(1).max(64).optional(),
  description: z.string().max(500).optional(),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
})

const updateProviderSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  apiKey: z.string().min(1).max(500).optional(),
  baseUrlOverride: z.url().max(500).optional(),
  apiFormat: z.enum(['openai_chat', 'anthropic_messages', 'openai_responses']).optional(),
  providerGroup: z.string().min(1).max(64).optional(),
  groupLabel: z.string().min(1).max(64).optional(),
  description: z.string().max(500).optional(),
  sortOrder: z.number().int().min(-10000).max(10000).optional(),
  enabled: z.boolean().optional(),
})

const createModelSchema = z.object({
  modelId: z.string().min(1).max(128),
  displayName: z.string().min(1).max(128).optional(),
  contextLength: z.number().int().min(512).max(2000000).default(32000),
  inputPricePer1k: priceString.default('0'),
  outputPricePer1k: priceString.default('0'),
  defaultParams: z.record(z.string(), z.unknown()).default({}),
  enabled: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
})

const updateModelSchema = z.object({
  displayName: z.string().min(1).max(128).optional(),
  contextLength: z.number().int().min(512).max(2000000).optional(),
  inputPricePer1k: priceString.optional(),
  outputPricePer1k: priceString.optional(),
  defaultParams: z.record(z.string(), z.unknown()).optional(),
  enabled: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  sortOrder: z.number().int().min(-10000).max(10000).optional(),
})

const createGroupSchema = z.object({
  label: z.string().min(1).max(64),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
})

const updateGroupSchema = z.object({
  label: z.string().min(1).max(64).optional(),
  sortOrder: z.number().int().min(-10000).max(10000).optional(),
})

/** 按 provider 名称拉取上游模型(7 个预置 provider) */
const fetchModelsByProviderSchema = z.object({
  provider: z.string().min(1).max(64),
  apiKey: z.string().min(1).max(500).optional(),
})

// =============================================================================
// Helpers
// =============================================================================

function resolveTemplate(code: string): PlatformTemplate {
  const t = TEMPLATE_MAP[code]
  if (!t) throw new AppError(`未知的平台模板: ${code}`, 400, 'INVALID_PROVIDER_CODE')
  return t
}

const getApiKey = getDecryptedApiKey
type TestResult = LlmConnectivityResult

/**
 * 兼容旧调用点:模板默认模型作为兜底,实际探测统一走共享服务。
 */
async function testConnectivity(row: {
  id: number
  baseUrl: string
  apiKeyEnc: string | null
  modelIdForTest: string | null
  providerCode: string
  apiFormat: string
  name: string
  ownerUuid: string | null
}): Promise<TestResult> {
  return testLlmConnectivity({
    baseUrl: row.baseUrl,
    apiKeyEnc: row.apiKeyEnc,
    providerCode: row.providerCode,
    apiFormat: row.apiFormat,
    modelId: row.modelIdForTest,
    fallbackModelId: TEMPLATE_MAP[row.providerCode]?.defaultModelId ?? null,
  })
}

interface UpstreamModel {
  id: string
  owned_by?: string
  context_length?: number
}

interface FetchModelsResult {
  ok: boolean
  models: UpstreamModel[]
  error?: string
}

/**
 * 调上游 /v1/models 拉取模型列表(OpenAI 兼容)。
 * 与 v1 行为一致:google 原生端点没有 list 路径,直接硬编码。
 */
async function fetchUpstreamModels(row: {
  baseUrl: string
  apiKeyEnc: string | null
  providerCode: string
  apiFormat: string
}): Promise<FetchModelsResult> {
  const apiKey = await getApiKey(row)
  if (!apiKey) return { ok: false, models: [], error: 'API Key 未配置' }
  if (!row.baseUrl) return { ok: false, models: [], error: 'Base URL 未配置' }
  if (row.providerCode === 'google' && !row.baseUrl.includes('/openai')) {
    return {
      ok: true,
      models: [
        { id: 'gemini-1.5-pro', context_length: 1000000 },
        { id: 'gemini-1.5-flash', context_length: 1000000 },
        { id: 'gemini-1.5-flash-8b', context_length: 1000000 },
        { id: 'gemini-2.0-flash-exp', context_length: 1000000 },
      ],
    }
  }
  // baseUrl 由用户提供 ⇒ 走 SSRF 守卫出口(裸 fetch 可被指向内网/元数据地址并回显响应体)
  const url = `${row.baseUrl.replace(/\/$/, '')}/models`
  try {
    const resp = await safeFetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}`, 'x-api-key': apiKey },
      signal: AbortSignal.timeout(10_000),
    })
    if (!resp.ok) {
      const t = await resp.text()
      return { ok: false, models: [], error: `HTTP ${resp.status}: ${t.slice(0, 200)}` }
    }
    const data = (await resp.json()) as { data?: UpstreamModel[]; models?: UpstreamModel[] }
    const list = data.data ?? data.models ?? []
    const models = list
      .filter((m) => typeof m.id === 'string' && m.id.length > 0)
      .map((m) => ({ id: m.id, owned_by: m.owned_by, context_length: m.context_length }))
    return { ok: true, models }
  } catch (e) {
    return { ok: false, models: [], error: (e as Error).message }
  }
}

function resultRows<T>(res: unknown): T[] {
  return Array.isArray(res) ? (res as unknown as T[]) : ((res as { rows?: T[] }).rows ?? [])
}

/** 密钥无效/鉴权失败/额度耗尽这类错误，换模型重试没有意义，直接停止回退。 */
function isFatalConnectivityError(message: string | undefined | null): boolean {
  if (!message) return false
  return /(401|403|unauthorized|forbidden|invalid\s*api\s*key|incorrect\s*api\s*key|authentication|api key|密钥|鉴权|认证|quota|insufficient|余额不足|欠费)/i.test(
    message,
  )
}

// =============================================================================
// Model 行序列化
// =============================================================================

interface ModelRow {
  id: number
  config_id: number
  model_id: string
  display_name: string | null
  context_length: number
  input_price_per_1k: string
  output_price_per_1k: string
  default_params: unknown
  enabled: boolean
  is_default: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

function parseModelRow(row: ModelRow): Record<string, unknown> {
  let defaultParams: Record<string, unknown> = {}
  if (row.default_params) {
    if (typeof row.default_params === 'string') {
      try {
        defaultParams = JSON.parse(row.default_params) as Record<string, unknown>
      } catch {
        /* ignore */
      }
    } else if (typeof row.default_params === 'object') {
      defaultParams = row.default_params as Record<string, unknown>
    }
  }
  return {
    id: row.id,
    configId: row.config_id,
    modelId: row.model_id,
    displayName: row.display_name,
    contextLength: row.context_length,
    inputPricePer1k: row.input_price_per_1k,
    outputPricePer1k: row.output_price_per_1k,
    defaultParams,
    enabled: row.enabled,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
    // 健康与用量统计在 provider 主表；model 子表无这四列，保持返回形状稳定由前端按可选值展示。
    healthStatus: 'unknown',
    lastHealthCheckAt: null,
    usage30dTokens: 0,
    usage30dCostCents: 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// =============================================================================
// 鉴权 preHandler
// =============================================================================

export const userLlmConfigV2Routes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      // 2026-08-06 修复:必须 return reply,否则 handler 会继续执行(同 user-llm-configs.ts)
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '需要登录'))
    }
  })

  // ---------------------------------------------------------------------------
  // D. 平台模板
  // ---------------------------------------------------------------------------
  server.get('/llm-providers/templates', async (_request, reply) => {
    return reply.send(success({ templates: PLATFORM_TEMPLATES }))
  })

  // ---------------------------------------------------------------------------
  // A. Provider 列表(带 group 折叠)
  // ---------------------------------------------------------------------------
  server.get('/llm-providers', async (request, reply) => {
    const userId = request.userId!
    const providers = await db
      .select({
        id: aiModelConfig.id,
        name: aiModelConfig.name,
        providerCode: aiModelConfig.providerCode,
        isBuiltin: aiModelConfig.isBuiltin,
        baseUrl: aiModelConfig.baseUrl,
        apiFormat: aiModelConfig.apiFormat,
        modelIdForTest: aiModelConfig.modelIdForTest,
        enabled: aiModelConfig.enabled,
        description: aiModelConfig.description,
        sortOrder: aiModelConfig.sortOrder,
        providerGroup: aiModelConfig.providerGroup,
        groupLabel: aiModelConfig.groupLabel,
        defaultModelId: aiModelConfig.defaultModelId,
        sortOrderInGroup: aiModelConfig.sortOrderInGroup,
        healthStatus: aiModelConfig.healthStatus,
        lastHealthCheckAt: aiModelConfig.lastHealthCheckAt,
        usage30dTokens: aiModelConfig.usage30dTokens,
        usage30dCostCents: aiModelConfig.usage30dCostCents,
        hasApiKey: sql<boolean>`${aiModelConfig.apiKeyEnc} IS NOT NULL`,
        lastTestStatus: aiModelConfig.lastTestStatus,
        lastTestedAt: aiModelConfig.lastTestedAt,
        createdAt: aiModelConfig.createdAt,
      })
      .from(aiModelConfig)
      .where(eq(aiModelConfig.ownerUuid, userId))
      .orderBy(
        asc(sql`COALESCE(${aiModelConfig.providerGroup}, 'default')`),
        asc(aiModelConfig.sortOrderInGroup),
        asc(aiModelConfig.sortOrder),
        desc(aiModelConfig.createdAt),
      )

    // 列出每个 provider 下的 models(用 raw SQL 静默降级)
    const providerIds = providers.map((p) => p.id)
    let modelRows: ModelRow[] = []
    if (providerIds.length > 0) {
      try {
        const res = await db.execute(sql`
          SELECT * FROM ai_model_config_models
          WHERE config_id IN (${sql.join(
            providerIds.map((id) => sql`${id}`),
            sql`, `,
          )})
          ORDER BY config_id, sort_order ASC, id ASC
        `)
        modelRows = Array.isArray(res)
          ? (res as unknown as ModelRow[])
          : ((res as { rows?: ModelRow[] }).rows ?? [])
      } catch (e) {
        if (!isSchemaMissingError(e)) throw e
        // schema 未就绪 → 静默降级,modelRows 留空
      }
    }
    const modelsByProvider = new Map<number, ReturnType<typeof parseModelRow>[]>()
    for (const m of modelRows) {
      const parsed = parseModelRow(m)
      // raw SQL 返回的 config_id 可能是字符串而 provider.id 是数字，统一按数字作 Map 键，避免模型挂载丢失
      const configId = Number(m.config_id)
      const arr = modelsByProvider.get(configId) ?? []
      arr.push(parsed)
      modelsByProvider.set(configId, arr)
    }

    // 按 group 折叠
    const groupMap = new Map<
      string,
      { group: string; groupLabel: string; providers: Array<Record<string, unknown>> }
    >()
    for (const p of providers) {
      const g: string = p.providerGroup ?? 'default'
      const existing = groupMap.get(g)
      const entry = {
        ...p,
        models: modelsByProvider.get(Number(p.id)) ?? [],
      }
      if (existing) {
        existing.providers.push(entry)
      } else {
        groupMap.set(g, { group: g, groupLabel: p.groupLabel ?? g, providers: [entry] })
      }
    }

    // 管理员专属：附带平台公共直连通道（owner_uuid IS NULL）的只读概览，
    // 避免管理员在个人配置页误以为此前在管理后台配置的密钥丢失。
    // 反代账号池/本机桥/Mock 不在这里展示：它们分别在反代账号池与管理后台内统一管理。
    let platform:
      | {
          total: number
          enabledCount: number
          keyedCount: number
          items: Array<{
            id: number
            name: string
            providerCode: string
            baseUrl: string
            apiFormat: string
            enabled: boolean
            keyConfigured: boolean
            lastTestStatus: string | null
            lastTestedAt: Date | string | null
            modelCount: number
          }>
        }
      | undefined
    if (isSystemAdmin(request, { includeInternalChannel: false })) {
      const platformRows = await db
        .select({
          id: aiModelConfig.id,
          name: aiModelConfig.name,
          providerCode: aiModelConfig.providerCode,
          baseUrl: aiModelConfig.baseUrl,
          apiFormat: aiModelConfig.apiFormat,
          enabled: aiModelConfig.enabled,
          hasApiKey: sql<boolean>`${aiModelConfig.apiKeyEnc} IS NOT NULL`,
          lastTestStatus: aiModelConfig.lastTestStatus,
          lastTestedAt: aiModelConfig.lastTestedAt,
        })
        .from(aiModelConfig)
        .where(isNull(aiModelConfig.ownerUuid))
        .orderBy(desc(aiModelConfig.enabled), asc(aiModelConfig.sortOrder), asc(aiModelConfig.id))

      const publicHttpRows = platformRows.filter(
        (p) => providerRuntimeMode(p.providerCode, { hasApiKey: p.hasApiKey === true }) === 'http',
      )

      const modelCountByConfig = new Map<number, number>()
      if (platformRows.length > 0) {
        try {
          const countRes = await db.execute(sql`
            SELECT config_id, count(*)::int AS n
            FROM ai_model_config_models
            WHERE config_id IN (SELECT id FROM ai_model_config WHERE owner_uuid IS NULL)
            GROUP BY config_id
          `)
          const countRows = resultRows<{ config_id: number | string; n: number | string }>(countRes)
          for (const row of countRows) {
            modelCountByConfig.set(Number(row.config_id), Number(row.n) || 0)
          }
        } catch (e) {
          if (!isSchemaMissingError(e)) throw e
        }
      }

      platform = {
        total: publicHttpRows.length,
        enabledCount: publicHttpRows.filter((p) => p.enabled).length,
        keyedCount: publicHttpRows.filter((p) => p.hasApiKey).length,
        items: publicHttpRows.map((p) => ({
          id: p.id,
          name: p.name,
          providerCode: p.providerCode,
          baseUrl: p.baseUrl,
          apiFormat: p.apiFormat,
          enabled: p.enabled,
          // 字段名避开 response-sanitizer 的 apiKey 子串规则，否则布尔值会被洗成 "***"
          keyConfigured: p.hasApiKey,
          lastTestStatus: p.lastTestStatus,
          lastTestedAt: p.lastTestedAt,
          modelCount: modelCountByConfig.get(Number(p.id)) ?? 0,
        })),
      }
    }

    return reply.send(
      success({
        groups: Array.from(groupMap.values()),
        total: providers.length,
        ...(platform ? { platform } : {}),
      }),
    )
  })

  // ---------------------------------------------------------------------------
  // A. Provider 详情(含 models)
  // ---------------------------------------------------------------------------
  server.get<{ Params: { id: number } }>('/llm-providers/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const [row] = await db
      .select()
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    let models: ReturnType<typeof parseModelRow>[] = []
    try {
      const res = await db.execute(sql`
        SELECT * FROM ai_model_config_models
        WHERE config_id = ${p.data.id}
        ORDER BY sort_order ASC, id ASC
      `)
      const rows = Array.isArray(res)
        ? (res as unknown as ModelRow[])
        : ((res as { rows?: ModelRow[] }).rows ?? [])
      models = rows.map(parseModelRow)
    } catch (e) {
      if (!isSchemaMissingError(e)) throw e
    }

    return reply.send(success({ ...row, models }))
  })

  // ---------------------------------------------------------------------------
  // A. 创建 provider
  // ---------------------------------------------------------------------------
  server.post('/llm-providers', async (request, reply) => {
    const parsed = createProviderSchema.safeParse(request.body)
    if (!parsed.success) {
      // G-718:具名透传 zod issues 的字段 path(不再只回第一条 message),
      // 客户端 toast 能点名是哪个字段不合法
      const detail = parsed.error.issues
        .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
        .join('; ')
      return reply.status(400).send(error(400, detail || '参数错误'))
    }
    const data = parsed.data
    if (!ALLOWED_PROVIDER_CODES.has(data.providerCode)) {
      return reply.status(400).send(error(400, `providerCode 必须在白名单内或为 'custom'`))
    }
    const tpl = resolveTemplate(data.providerCode)
    if (data.providerCode === 'custom' && !data.baseUrlOverride) {
      return reply.status(400).send(error(400, '自定义平台必须填写 baseUrl'))
    }
    const baseUrl = data.baseUrlOverride || tpl.baseUrl
    if (!baseUrl) return reply.status(400).send(error(400, 'Base URL 未配置'))

    // F-187:保存链必须做 SSRF 守卫 —— 用户自定义 baseUrl 会成为 ai-service 的
    // api_base,不拦就等于允许把内网/云元数据地址写进调用链。字面 IP 直接命中,
    // 域名走解析后逐 IP 复检;上游常用非常端,故放行自定义端口。
    try {
      await ensureSafeFetchUrl(baseUrl, { allowCustomPort: true })
    } catch (e) {
      return reply.status(400).send(error(400, (e as Error).message))
    }

    const userId = request.userId!
    const [created] = await db
      .insert(aiModelConfig)
      .values({
        name: data.name,
        providerCode: tpl.code,
        isBuiltin: false,
        baseUrl,
        apiFormat: data.apiFormat,
        apiKeyEnc: JSON.stringify(encryptJSON(data.apiKey)),
        // 模板默认模型先落为测试模型:创建后即便上游 /models 拉取失败,auto-configure
        // 也能直接用模板默认模型测试连通,兑现「选模板后零填写」。
        modelIdForTest: tpl.defaultModelId?.trim() || null,
        enabled: true,
        description: data.description ?? null,
        sortOrder: data.sortOrder,
        ownerUuid: userId,
        // Phase 1: 写入专用列,不再走 extraConfig
        providerGroup: data.providerGroup,
        groupLabel: data.groupLabel ?? data.providerGroup,
        sortOrderInGroup: data.sortOrder,
        healthStatus: 'unknown',
      })
      .returning({ id: aiModelConfig.id })
    if (!created) return reply.status(500).send(error(500, '创建失败'))
    return reply.status(201).send(success({ id: created.id, created: true, name: data.name }))
  })

  // ---------------------------------------------------------------------------
  // A. 更新 provider
  // ---------------------------------------------------------------------------
  server.put<{ Params: { id: number } }>('/llm-providers/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const body = updateProviderSchema.safeParse(request.body)
    if (!body.success) {
      // G-718:同上,具名透传 issues path
      const detail = body.error.issues
        .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
        .join('; ')
      return reply.status(400).send(error(400, detail || '参数错误'))
    }
    const id = p.data.id
    const userId = request.userId!
    const [existing] = await db
      .select()
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    const update: Record<string, unknown> = { updatedAt: new Date() }
    if (body.data.name !== undefined) update.name = body.data.name
    if (body.data.baseUrlOverride !== undefined) {
      // F-187:更新链与创建链同一把尺子,防"先建合法再改成内网"
      try {
        await ensureSafeFetchUrl(body.data.baseUrlOverride, { allowCustomPort: true })
      } catch (e) {
        return reply.status(400).send(error(400, (e as Error).message))
      }
      update.baseUrl = body.data.baseUrlOverride
    }
    if (body.data.apiFormat !== undefined) update.apiFormat = body.data.apiFormat
    if (body.data.description !== undefined) update.description = body.data.description
    if (body.data.enabled !== undefined) update.enabled = body.data.enabled
    if (body.data.sortOrder !== undefined) update.sortOrder = body.data.sortOrder
    if (body.data.apiKey) update.apiKeyEnc = JSON.stringify(encryptJSON(body.data.apiKey))

    // providerGroup / groupLabel 写入专用列(2026-07-22 立)
    if (body.data.providerGroup !== undefined) update.providerGroup = body.data.providerGroup
    if (body.data.groupLabel !== undefined) update.groupLabel = body.data.groupLabel

    // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
    const updatedRows = await db
      .update(aiModelConfig)
      .set(update as never)
      .where(and(eq(aiModelConfig.id, id), eq(aiModelConfig.ownerUuid, userId)))
      .returning({ id: aiModelConfig.id })
    return reply.send(success({ id, updated: updatedRows.length > 0 }))
  })

  // ---------------------------------------------------------------------------
  // A. 删除 provider(CASCADE 自动删 models)
  // ---------------------------------------------------------------------------
  server.delete<{ Params: { id: number } }>('/llm-providers/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const result = await db
      .delete(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .returning({ id: aiModelConfig.id })
    if (result.length === 0) return reply.status(404).send(error(404, 'provider 不存在或无权限'))
    return reply.send(success({ id: p.data.id, deleted: result.length > 0 }))
  })

  // ---------------------------------------------------------------------------
  // A. provider 测试连通
  // ---------------------------------------------------------------------------
  server.post<{ Params: { id: number } }>('/llm-providers/:id/test', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const [row] = await db
      .select()
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    const result = await testConnectivity(row)
    await db
      .update(aiModelConfig)
      .set({
        lastTestStatus: result.status,
        lastTestResponseMs: result.responseMs ?? null,
        lastTestedAt: new Date().toISOString(),
        lastTestError: result.error ?? null,
        updatedAt: new Date(),
      } as never)
      .where(eq(aiModelConfig.id, p.data.id))

    if (!result.ok) {
      // F-186:配置缺失是调用方问题(4xx),不得混成上游故障 502
      if (result.code) {
        return reply.status(400).send(error(400, result.error ?? '配置不完整,无法测试连通性'))
      }
      return reply
        .status(502)
        .send(
          error(
            502,
            `连通失败: ${result.error ?? '未知错误'}${result.responseMs ? ` (${result.responseMs}ms)` : ''}`,
          ),
        )
    }
    return reply.send(
      success({
        status: 'success',
        responseMs: result.responseMs,
        modelEcho: result.modelEcho,
        message: `连通成功 (${result.responseMs ?? 0}ms)${result.modelEcho ? ` · ${result.modelEcho}` : ''}`,
      }),
    )
  })

  // ---------------------------------------------------------------------------
  // A. 拉取上游模型
  // ---------------------------------------------------------------------------
  server.post<{ Params: { id: number } }>(
    '/llm-providers/:id/fetch-models',
    async (request, reply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
      const userId = request.userId!
      const [row] = await db
        .select()
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

      const result = await fetchUpstreamModels(row)
      if (!result.ok) {
        return reply.status(502).send(error(502, `拉取模型失败: ${result.error ?? '未知错误'}`))
      }
      return reply.send(
        success({
          total: result.models.length,
          models: result.models,
          message: `已拉取 ${result.models.length} 个模型`,
        }),
      )
    },
  )

  // ---------------------------------------------------------------------------
  // A. 查询上游剩余额度（只读、不计费；平台不支持时返回 supported:false）
  // ---------------------------------------------------------------------------
  server.get<{ Params: { id: number } }>('/llm-providers/:id/balance', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const [row] = await db
      .select()
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))
    const balance = await fetchProviderBalance(row)
    return reply.send(success({ providerId: p.data.id, balance }))
  })

  // ---------------------------------------------------------------------------
  // A. 一键自动配置：并行拉取上游全部可对话模型 + 查询余额，补齐模型后只测代表模型
  //    （不对全部模型逐个发起真实对话测试，避免产生额外 token 费用）
  // ---------------------------------------------------------------------------
  server.post<{ Params: { id: number } }>(
    '/llm-providers/:id/auto-configure',
    async (request, reply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
      const userId = request.userId!
      const [row] = await db
        .select()
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

      const template = TEMPLATE_MAP[row.providerCode] ?? null
      const [upstream, balance] = await Promise.all([
        fetchUpstreamModels(row),
        fetchProviderBalance(row),
      ])
      const upstreamModels = upstream.ok ? upstream.models : []
      const upstreamTotal = upstreamModels.length
      let candidates = pickChatModelCandidates(upstreamModels, {
        templateDefaultModelId: template?.defaultModelId ?? null,
        defaultContextLength: template?.defaultContextLength ?? 128000,
        max: 150,
      })
      let upstreamError: string | null = upstream.ok ? null : (upstream.error ?? '拉取上游模型失败')
      if (candidates.length === 0) {
        const fallbackId = template?.defaultModelId?.trim()
        if (fallbackId) {
          candidates = [
            {
              modelId: normalizeModelId(fallbackId),
              contextLength: template?.defaultContextLength ?? 128000,
            },
          ]
          if (!upstreamError) {
            upstreamError =
              upstreamModels.length > 0
                ? '上游未返回可对话模型，已使用平台默认模型'
                : '上游模型列表为空，已使用平台默认模型'
          }
        } else if (!upstreamError) {
          upstreamError = upstreamModels.length > 0 ? '上游未返回可对话模型' : '上游模型列表为空'
        }
      }

      let modelsAdded = 0
      let testedModelId: string | null = null
      let testOk: boolean | null = null
      let testError: string | null = null
      let testMessage: string | null = null
      let testResponseMs: number | null = null
      const modelError: string | null =
        candidates.length === 0 ? (upstreamError ?? '上游未返回可用模型') : null

      let finalRows: ModelRow[] = []
      if (candidates.length > 0) {
        try {
          const beforeRows = resultRows<ModelRow>(
            await db.execute(sql`
              SELECT * FROM ai_model_config_models
              WHERE config_id = ${p.data.id}
            `),
          )
          const existingLower = new Set(beforeRows.map((r) => r.model_id.toLowerCase()))
          const existingDefault = beforeRows.find((r) => r.is_default)?.model_id ?? null
          const templateDefaultLower = template?.defaultModelId
            ? normalizeModelId(template.defaultModelId).toLowerCase()
            : ''
          const preferred = templateDefaultLower
            ? candidates.find((c) => c.modelId.toLowerCase() === templateDefaultLower)
            : undefined
          const defaultCandidateId =
            existingDefault ?? preferred?.modelId ?? candidates[0]?.modelId ?? null
          const newRows = candidates.filter((c) => !existingLower.has(c.modelId.toLowerCase()))
          const insertRows = newRows.map((c, idx) => ({
            ...c,
            isDefault: existingDefault === null && c.modelId === defaultCandidateId,
            sortOrder: idx,
          }))
          if (insertRows.length > 0) {
            const values = sql.join(
              insertRows.map(
                (r) => sql`(${r.modelId}, ${r.contextLength}, ${r.isDefault}, ${r.sortOrder})`,
              ),
              sql`, `,
            )
            const res = await db.execute(sql`
              INSERT INTO ai_model_config_models (
                config_id, model_id, display_name, context_length,
                input_price_per_1k, output_price_per_1k,
                default_params, enabled, is_default, sort_order,
                created_at, updated_at
              )
              SELECT ${p.data.id}, v.model_id, v.model_id, v.context_length::integer,
                '0', '0', '{}'::jsonb, TRUE, v.is_default::boolean, v.sort_order::integer,
                NOW(), NOW()
              FROM (VALUES ${values}) AS v(model_id, context_length, is_default, sort_order)
              ON CONFLICT DO NOTHING
              RETURNING id
            `)
            modelsAdded = resultRows<{ id: number }>(res).length
          }
          if (
            existingDefault === null &&
            defaultCandidateId &&
            !insertRows.some((r) => r.modelId === defaultCandidateId)
          ) {
            await db.execute(sql`
              UPDATE ai_model_config_models
              SET is_default = TRUE, updated_at = NOW()
              WHERE config_id = ${p.data.id} AND LOWER(model_id) = LOWER(${defaultCandidateId})
            `)
          }
          const afterInsertRows = resultRows<ModelRow>(
            await db.execute(sql`
              SELECT * FROM ai_model_config_models
              WHERE config_id = ${p.data.id}
              ORDER BY is_default DESC, sort_order ASC, id ASC
            `),
          )
          const currentDefault = afterInsertRows.find((r) => r.is_default)?.model_id ?? null
          const tryList: string[] = []
          const pushTry = (id: string | null | undefined) => {
            if (!id) return
            if (!tryList.some((x) => x.toLowerCase() === id.toLowerCase())) tryList.push(id)
          }
          pushTry(currentDefault)
          for (const c of candidates) pushTry(c.modelId)
          for (const r of afterInsertRows) pushTry(r.model_id)
          for (let i = 0; i < Math.min(2, tryList.length); i++) {
            const mid = tryList[i]!
            const r = await testConnectivity({ ...row, modelIdForTest: mid })
            testedModelId = mid
            if (r.ok) {
              testOk = true
              testResponseMs = r.responseMs ?? null
              testMessage = `连通成功 (${r.responseMs ?? 0}ms)${r.modelEcho ? ` · ${r.modelEcho}` : ''}`
              if (currentDefault !== mid) {
                await db.execute(sql`
                  UPDATE ai_model_config_models
                  SET is_default = (LOWER(model_id) = LOWER(${mid})), updated_at = NOW()
                  WHERE config_id = ${p.data.id}
                `)
              }
              break
            }
            testOk = false
            testError = r.error ?? '未知错误'
            testResponseMs = r.responseMs ?? null
            testMessage = null
            if (r.code || isFatalConnectivityError(r.error)) break
          }
          finalRows = resultRows<ModelRow>(
            await db.execute(sql`
              SELECT * FROM ai_model_config_models
              WHERE config_id = ${p.data.id}
              ORDER BY is_default DESC, sort_order ASC, id ASC
            `),
          )
        } catch (e) {
          if (isSchemaMissingError(e)) {
            return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
          }
          throw e
        }
      }

      const finalDefaultModelId =
        finalRows.find((r) => r.is_default)?.model_id ?? finalRows[0]?.model_id ?? null
      if (finalDefaultModelId || testOk !== null) {
        const providerUpdate: Record<string, unknown> = { updatedAt: new Date() }
        if (finalDefaultModelId) {
          providerUpdate.modelIdForTest = finalDefaultModelId
          providerUpdate.defaultModelId = finalDefaultModelId
        }
        if (testOk !== null) {
          providerUpdate.lastTestStatus = testOk ? 'success' : 'failed'
          providerUpdate.lastTestResponseMs = testResponseMs
          providerUpdate.lastTestedAt = new Date().toISOString()
          providerUpdate.lastTestError = testOk ? null : testError
        }
        await db
          .update(aiModelConfig)
          .set(providerUpdate as never)
          .where(eq(aiModelConfig.id, p.data.id))
      }

      return reply.send(
        success({
          providerId: p.data.id,
          upstreamTotal,
          modelsAdded,
          modelsTotal: finalRows.length,
          models: finalRows.map(parseModelRow),
          testedModelId,
          testOk,
          testError,
          testMessage,
          testResponseMs,
          balance,
          upstreamError,
          modelError,
        }),
      )
    },
  )

  // ---------------------------------------------------------------------------
  // A. 按 provider 名称拉取上游模型(7 个预置 provider,Redis 缓存 24h,失败降级 FALLBACK)
  //    POST /llm-providers/fetch-models  body: { provider, apiKey? }
  //    与上面的 :id/fetch-models 区别:此处按 provider 名称(非用户已保存配置),
  //    使用环境变量 API key(或 body 传入),命中 Redis 缓存优先返回。
  // ---------------------------------------------------------------------------
  server.post('/llm-providers/fetch-models', async (request, reply) => {
    const body = fetchModelsByProviderSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const { provider, apiKey } = body.data
    if (!SUPPORTED_PROVIDERS.includes(provider)) {
      return reply.status(400).send(error(400, `不支持的 provider: ${provider}`))
    }
    // 安全修复(2026-09-26):用户可带自己的账号 apiKey 拉清单,结果含该账号可见的私有模型,
    // 缓存键必须绑定身份 —— userId 取本文件 authenticate preHandler(:382)产出的 request.userId,
    // 与同文件其余路由同一鉴权出口,不自立新闸。
    const result = await fetchProviderModels(provider, apiKey, server.redis, request.userId)
    return reply.send(success(result))
  })

  // ---------------------------------------------------------------------------
  // A. 切换 enabled
  // ---------------------------------------------------------------------------
  server.post<{ Params: { id: number } }>('/llm-providers/:id/toggle', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const [row] = await db
      .select({ id: aiModelConfig.id, enabled: aiModelConfig.enabled })
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    const next = !row.enabled
    await db
      .update(aiModelConfig)
      .set({ enabled: next, updatedAt: new Date() } as never)
      .where(eq(aiModelConfig.id, p.data.id))
    return reply.send(success({ id: p.data.id, enabled: next }))
  })

  // ---------------------------------------------------------------------------
  // B. 列出某 provider 下所有 models
  // ---------------------------------------------------------------------------
  server.get<{ Params: { id: number } }>('/llm-providers/:id/models', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    const [row] = await db
      .select({ id: aiModelConfig.id })
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    try {
      const res = await db.execute(sql`
        SELECT * FROM ai_model_config_models
        WHERE config_id = ${p.data.id}
        ORDER BY sort_order ASC, id ASC
      `)
      const rows = Array.isArray(res)
        ? (res as unknown as ModelRow[])
        : ((res as { rows?: ModelRow[] }).rows ?? [])
      return reply.send(success({ list: rows.map(parseModelRow), total: rows.length }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
      }
      throw e
    }
  })

  // ---------------------------------------------------------------------------
  // B. 手动添加 model(isDefault 唯一性用事务保证)
  // ---------------------------------------------------------------------------
  server.post<{ Params: { id: number } }>('/llm-providers/:id/models', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const body = createModelSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const data = body.data
    // 2026-09-13:模型名统一为官方名/小写写库,防同一模型大小写并存
    // (ai_model_config_models 已有 (config_id, LOWER(model_id)) 表达式唯一索引,不归一会直接撞索引)。
    const normalizedModelId = normalizeModelId(data.modelId)
    const userId = request.userId!
    const [parent] = await db
      .select({ id: aiModelConfig.id })
      .from(aiModelConfig)
      .where(and(eq(aiModelConfig.id, p.data.id), eq(aiModelConfig.ownerUuid, userId)))
      .limit(1)
    if (!parent) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

    try {
      const result = await db.transaction(async (tx) => {
        if (data.isDefault) {
          // 同一 provider 下其他 is_default=true 全部置为 false
          await tx.execute(sql`
            UPDATE ai_model_config_models
            SET is_default = FALSE, updated_at = NOW()
            WHERE config_id = ${p.data.id} AND is_default = TRUE
          `)
        }
        const res = await tx.execute(sql`
          INSERT INTO ai_model_config_models (
            config_id, model_id, display_name, context_length,
            input_price_per_1k, output_price_per_1k,
            default_params, enabled, is_default, sort_order,
            created_at, updated_at
          ) VALUES (
            ${p.data.id}, ${normalizedModelId}, ${data.displayName ?? normalizedModelId}, ${data.contextLength},
            ${data.inputPricePer1k}, ${data.outputPricePer1k},
            ${JSON.stringify(data.defaultParams)}::jsonb, ${data.enabled}, ${data.isDefault}, ${data.sortOrder},
            NOW(), NOW()
          )
          RETURNING id
        `)
        const rows = Array.isArray(res)
          ? (res as unknown as Array<{ id: number }>)
          : ((res as { rows?: Array<{ id: number }> }).rows ?? [])
        return rows[0]?.id
      })
      if (!result) return reply.status(500).send(error(500, '创建失败'))
      return reply
        .status(201)
        .send(success({ id: result, created: true, modelId: normalizedModelId }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
      }
      throw e
    }
  })

  // ---------------------------------------------------------------------------
  // B. 更新 model
  // ---------------------------------------------------------------------------
  server.put<{ Params: { pid: number; mid: number } }>(
    '/llm-providers/:pid/models/:mid',
    async (request, reply) => {
      const p = pidMidParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
      const body = updateModelSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const userId = request.userId!
      const [parent] = await db
        .select({ id: aiModelConfig.id })
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.id, p.data.pid), eq(aiModelConfig.ownerUuid, userId)))
        .limit(1)
      if (!parent) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

      try {
        const updated = await db.transaction(async (tx) => {
          if (body.data.isDefault === true) {
            await tx.execute(sql`
              UPDATE ai_model_config_models
              SET is_default = FALSE, updated_at = NOW()
              WHERE config_id = ${p.data.pid} AND id <> ${p.data.mid} AND is_default = TRUE
            `)
          }
          const sets: ReturnType<typeof sql>[] = []
          if (body.data.displayName !== undefined)
            sets.push(sql`display_name = ${body.data.displayName}`)
          if (body.data.contextLength !== undefined)
            sets.push(sql`context_length = ${body.data.contextLength}`)
          if (body.data.inputPricePer1k !== undefined)
            sets.push(sql`input_price_per_1k = ${body.data.inputPricePer1k}`)
          if (body.data.outputPricePer1k !== undefined)
            sets.push(sql`output_price_per_1k = ${body.data.outputPricePer1k}`)
          if (body.data.defaultParams !== undefined)
            sets.push(sql`default_params = ${JSON.stringify(body.data.defaultParams)}::jsonb`)
          if (body.data.enabled !== undefined) sets.push(sql`enabled = ${body.data.enabled}`)
          if (body.data.isDefault !== undefined) sets.push(sql`is_default = ${body.data.isDefault}`)
          if (body.data.sortOrder !== undefined) sets.push(sql`sort_order = ${body.data.sortOrder}`)
          sets.push(sql`updated_at = NOW()`)
          // 改真(守门 134 的"裸 SQL 写链"普查):本 UPDATE 原先**不带 RETURNING**,而响应无条件
          // 回 `updated: true` —— ① 只有 `updated_at` 一列时这里直接 return,整趟事务没发任何写;
          // ② `WHERE id = … AND config_id = …` 零命中(model 不存在或不属于该 provider)时事务照样提交。
          // 两种情况与"真改了一行"在响应上完全同形,故补 `RETURNING id` 并按库答复取值;
          // 取值的归一形态沿用本文件既有写法(见 POST /llm-providers/:id/models 的 res→rows 归一)。
          if (sets.length === 1) return false
          const res = await tx.execute(sql`
            UPDATE ai_model_config_models
            SET ${sql.join(sets, sql`, `)}
            WHERE id = ${p.data.mid} AND config_id = ${p.data.pid}
            RETURNING id
          `)
          const rows = Array.isArray(res)
            ? (res as unknown as Array<{ id: number }>)
            : ((res as { rows?: Array<{ id: number }> }).rows ?? [])
          return rows.length > 0
        })
        return reply.send(success({ id: p.data.mid, updated }))
      } catch (e) {
        if (isSchemaMissingError(e)) {
          return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
        }
        throw e
      }
    },
  )

  // ---------------------------------------------------------------------------
  // B. 删除 model
  // ---------------------------------------------------------------------------
  server.delete<{ Params: { pid: number; mid: number } }>(
    '/llm-providers/:pid/models/:mid',
    async (request, reply) => {
      const p = pidMidParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
      const userId = request.userId!
      const [parent] = await db
        .select({ id: aiModelConfig.id })
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.id, p.data.pid), eq(aiModelConfig.ownerUuid, userId)))
        .limit(1)
      if (!parent) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

      try {
        const res = await db.execute(sql`
          DELETE FROM ai_model_config_models
          WHERE id = ${p.data.mid} AND config_id = ${p.data.pid}
          RETURNING id
        `)
        const rows = Array.isArray(res)
          ? (res as unknown as Array<{ id: number }>)
          : ((res as { rows?: Array<{ id: number }> }).rows ?? [])
        if (rows.length === 0) return reply.status(404).send(error(404, 'model 不存在'))
        return reply.send(success({ id: p.data.mid, deleted: rows.length > 0 }))
      } catch (e) {
        if (isSchemaMissingError(e)) {
          return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
        }
        throw e
      }
    },
  )

  // ---------------------------------------------------------------------------
  // B. 单 model 连通测试(用该 model 的 model_id 替换 provider 默认 model)
  // ---------------------------------------------------------------------------
  server.post<{ Params: { pid: number; mid: number } }>(
    '/llm-providers/:pid/models/:mid/test',
    async (request, reply) => {
      const p = pidMidParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
      const userId = request.userId!
      const [row] = await db
        .select()
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.id, p.data.pid), eq(aiModelConfig.ownerUuid, userId)))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, 'provider 不存在或无权限'))

      let modelIdForTest: string | null = null
      try {
        const res = await db.execute(sql`
          SELECT model_id FROM ai_model_config_models
          WHERE id = ${p.data.mid} AND config_id = ${p.data.pid}
          LIMIT 1
        `)
        const rows = Array.isArray(res)
          ? (res as unknown as Array<{ model_id: string }>)
          : ((res as { rows?: Array<{ model_id: string }> }).rows ?? [])
        modelIdForTest = rows[0]?.model_id ?? null
      } catch (e) {
        if (!isSchemaMissingError(e)) throw e
      }
      if (!modelIdForTest) return reply.status(404).send(error(404, 'model 不存在'))

      const result = await testConnectivity({ ...row, modelIdForTest })
      if (!result.ok) {
        if (result.code) {
          return reply.status(400).send(error(400, result.error ?? '配置不完整,无法测试连通性'))
        }
        return reply
          .status(502)
          .send(
            error(
              502,
              `连通失败: ${result.error ?? '未知错误'}${result.responseMs ? ` (${result.responseMs}ms)` : ''}`,
            ),
          )
      }
      return reply.send(
        success({
          status: 'success',
          responseMs: result.responseMs,
          modelEcho: result.modelEcho,
          message: `连通成功 (${result.responseMs ?? 0}ms)${result.modelEcho ? ` · ${result.modelEcho}` : ''}`,
        }),
      )
    },
  )

  // ---------------------------------------------------------------------------
  // C. Group 列表
  // ---------------------------------------------------------------------------
  server.get('/llm-groups', async (request, reply) => {
    const userId = request.userId!
    try {
      const res = await db.execute(sql`
        SELECT id, group_label AS label, sort_order, created_at
        FROM ai_model_config_groups
        WHERE user_uuid = ${userId}
        ORDER BY sort_order ASC, id ASC
      `)
      const rows = Array.isArray(res)
        ? (res as unknown as Array<Record<string, unknown>>)
        : ((res as { rows?: Array<Record<string, unknown>> }).rows ?? [])
      return reply.send(success({ list: rows, total: rows.length }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.send(success({ list: [], total: 0, schemaPending: true }))
      }
      throw e
    }
  })

  // ---------------------------------------------------------------------------
  // C. 创建 group
  // ---------------------------------------------------------------------------
  server.post('/llm-groups', async (request, reply) => {
    const parsed = createGroupSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    try {
      const res = await db.execute(sql`
        INSERT INTO ai_model_config_groups (user_uuid, group_code, group_label, sort_order, created_at)
        VALUES (${userId}, ${parsed.data.label}, ${parsed.data.label}, ${parsed.data.sortOrder}, NOW())
        RETURNING id
      `)
      const rows = Array.isArray(res)
        ? (res as unknown as Array<{ id: number }>)
        : ((res as { rows?: Array<{ id: number }> }).rows ?? [])
      if (!rows[0]) return reply.status(500).send(error(500, '创建失败'))
      return reply
        .status(201)
        .send(success({ id: rows[0].id, created: true, label: parsed.data.label }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
      }
      throw e
    }
  })

  // ---------------------------------------------------------------------------
  // C. 更新 group
  // ---------------------------------------------------------------------------
  server.put<{ Params: { id: number } }>('/llm-groups/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const body = updateGroupSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const sets: ReturnType<typeof sql>[] = []
    if (body.data.label !== undefined) sets.push(sql`group_label = ${body.data.label}`)
    if (body.data.sortOrder !== undefined) sets.push(sql`sort_order = ${body.data.sortOrder}`)
    if (sets.length === 0) return reply.send(success({ id: p.data.id, updated: false, noop: true }))
    try {
      const res = await db.execute(sql`
        UPDATE ai_model_config_groups
        SET ${sql.join(sets, sql`, `)}
        WHERE id = ${p.data.id} AND user_uuid = ${userId}
        RETURNING id
      `)
      const rows = Array.isArray(res)
        ? (res as unknown as Array<{ id: number }>)
        : ((res as { rows?: Array<{ id: number }> }).rows ?? [])
      if (rows.length === 0) return reply.status(404).send(error(404, 'group 不存在或无权限'))
      // updated 由本链 UPDATE … RETURNING 的命中集派生(守门 134),不再回字面量 true。
      return reply.send(success({ id: p.data.id, updated: rows.length > 0 }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
      }
      throw e
    }
  })

  // ---------------------------------------------------------------------------
  // C. 删除 group(若 group 下还有 provider → 拒绝)
  // ---------------------------------------------------------------------------
  server.delete<{ Params: { id: number } }>('/llm-groups/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '无效的 ID'))
    const userId = request.userId!
    try {
      // F-189:锁序 → 组行 → 按"组表当前 label"计数 → 删,四步必须在**同一事务**内。
      // 修复前四步裸走 db.execute:守卫算完 0 到删组之间,并发打标(provider 写 provider_group)
      // 会插进来,删完就成了孤儿 provider。两条 advisory xact 锁把"同用户删组"与
      // "同用户打这个 label"排到同一把键上,事务结束自动释放。
      const outcome = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`llm-groups:${userId}`}))`)
        const groupRes = await tx.execute(sql`
        SELECT id, group_label AS label FROM ai_model_config_groups
        WHERE id = ${p.data.id} AND user_uuid = ${userId}
        LIMIT 1 FOR UPDATE
      `)
        const groupRows = Array.isArray(groupRes)
          ? (groupRes as unknown as Array<{ id: number; label: string }>)
          : ((groupRes as { rows?: Array<{ id: number; label: string }> }).rows ?? [])
        if (groupRows.length === 0) return { kind: 'missing' as const }
        const label = groupRows[0]?.label ?? String(p.data.id)

        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`llm-group-label:${userId}:${label}`}))`,
        )
        const countRes = await tx.execute(sql`
        SELECT COUNT(*)::int AS cnt FROM ai_model_config
        WHERE owner_uuid = ${userId}
          AND provider_group = ${label}
      `)
        const cntRows = Array.isArray(countRes)
          ? (countRes as unknown as Array<{ cnt: number }>)
          : ((countRes as { rows?: Array<{ cnt: number }> }).rows ?? [])
        const cnt = cntRows[0]?.cnt ?? 0
        if (cnt > 0) return { kind: 'in-use' as const, cnt }

        const delRes = await tx.execute(sql`
        DELETE FROM ai_model_config_groups
        WHERE id = ${p.data.id} AND user_uuid = ${userId}
        RETURNING id
      `)
        const delRows = Array.isArray(delRes)
          ? (delRes as unknown as Array<{ id: number }>)
          : ((delRes as { rows?: Array<{ id: number }> }).rows ?? [])
        // 组行已在 FOR UPDATE 下读过,仍删到 0 行只可能是并发抢删 ⇒ 如实 404
        if (delRows.length === 0) return { kind: 'missing' as const }
        return { kind: 'deleted' as const }
      })
      if (outcome.kind === 'missing')
        return reply.status(404).send(error(404, 'group 不存在或无权限'))
      if (outcome.kind === 'in-use') {
        return reply
          .status(409)
          .send(error(409, `group 下还有 ${outcome.cnt} 个 provider,无法删除`))
      }
      return reply.send(success({ id: p.data.id, deleted: true }))
    } catch (e) {
      if (isSchemaMissingError(e)) {
        return reply.status(503).send(error(503, SCHEMA_NOT_READY_MSG))
      }
      throw e
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
