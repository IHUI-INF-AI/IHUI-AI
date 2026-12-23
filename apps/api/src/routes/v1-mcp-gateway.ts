// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /v1/mcp/* MCP 网关对外暴露端点(2026-07-31 立,补齐 New API 已有的扩展能力)。
 *
 * 新增能力:让外部客户端(IDE / Agent SDK)通过 Bearer API Key 鉴权,
 * 经 API 层转发到 ai-service 的 MCP 端点,获取工具列表 / 调用工具 / 读取资源。
 *
 * 端点清单:
 * 1. GET  /v1/mcp/tools          — 列出全部 MCP 工具
 * 2. POST /v1/mcp/tools/call     — 调用指定 MCP 工具(带计费)
 * 3. POST /v1/mcp/resources/read — 读取指定 URI 的 MCP 资源
 *
 * 待主 agent 在 routes/index.ts 注册:v1McpGatewayRoutes
 *
 * 鉴权:Bearer API Key(api-key-auth 插件 requireApiKeyAuth)
 * 转发:fetch 到 ai-service,用 mintInternalJwt(apiKey.userId) 签一枚短期 JWT 放进
 *       Authorization —— 与 v1-knowledge-tools / v1-multimodal 同一条内部调用通道。
 * 计费:tools/call 走 relay-billing-service(model=mcp-tool-{name})
 *
 * 错误码:
 * - 401:API Key 无效 / 取不到调用主体
 * - 1003:模型不在白名单(需用户添加 mcp-* 到 allowedModels)
 * - 5015:ai-service 不可用(网络错误 / 连接失败)
 * - 5016:内部凭据签发失败(JWT_SECRET 缺失等),本进程直接短路,不发空凭据出去
 * - 502:ai-service 返回错误(非 2xx 响应)
 * - 504:ai-service 响应超时(复用 ai-service-fetch 的默认 60s deadline,与 5015 区分:超时可重试)
 *
 * ai-service MCP 端点(参考 apps/ai-service/app/routers/mcp.py,**全部挂在 /api 前缀下**,
 * 见 app/main.py 的 `include_router(mcp.router, prefix="/api")`):
 * - GET  /api/mcp/tools              → {tools: [...], count: N}
 * - POST /api/mcp/tools/call         → body {name, arguments} → result
 * - GET  /api/mcp/resources/{uri}    → resource content(本网关用 POST + body {uri} 转发)
 *
 * 2026-11-01 安全强化(本文件此前整条链在生产不可用,四处叠加):
 * ① 转发路径漏了 `/api` 前缀 —— 全仓其他调用方(ai-frontend-routes / v1-knowledge-tools /
 *    llm-models / publish-analytics)都写 `${AI_SERVICE_URL}/api/...`,只有本文件写
 *    `/mcp/tools`,打过去是 404;
 * ② 不带 Authorization —— ai-service 的 JWTAuthMiddleware 在路由之前就要求
 *    `Bearer <JWT>` 或 auth_token cookie,无凭据一律 401;
 * ③ 只带 `X-Internal-Auth` —— 该头在 ai-service **零消费**(全仓 grep 无引用),纯摆设;
 * ④ 只带 `X-User-Id` —— 自报头,ai-service 侧已明令不得当身份用(见 core/inbound_identity.py)。
 * 四条叠起来的净效果是"网关看着在,调用全挂";而④那种写法一旦哪天真被采信,就是
 * 任意 API Key 持有人说自己是别人。
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireApiKeyAuth, modelInList } from '../plugins/api-key-auth.js'
import { isMagpieMcpOnlyKey } from '../services/relay-magpie-key-mcp.js'
import { requireCapabilityRules } from '../utils/capability-guard.js'
import { recordCall } from '../services/relay-billing-service.js'
// 格②(2026-09-26):耗时一律走单调钟出口,落库形态经唯一适配器投影
import { startStopwatch } from '../utils/elapsed-ms.js'
import { persistableLatency } from '../utils/latency-persistence.js'
import { success, error } from '../utils/response.js'
// L01 统一权限决策:入口准入
import { permissionDeniedMessage, requireEntryPermission } from '../services/permission-entries.js'
// 内部调用主体:与 v1-knowledge-tools / v1-multimodal 同一个出口(单一真相源,不另签一份)
import { mintInternalJwt } from './v1-shared.js'
// F-49(2026-11-08):转发统一走仓内既有 deadline 实现(默认 60s + AiServiceTimeoutError),
// 不在此另写超时逻辑 —— 超时语义与其它 ai-service 调用点保持单一真相源。
import {
  aiServiceFetch,
  AiServiceTimeoutError,
  DEFAULT_AI_SERVICE_TIMEOUT_MS,
} from '../utils/ai-service-fetch.js'

// =============================================================================
// MCP tool 按次计费基准(非 token 计费,每次调用固定 1000 token 基准)。
// 后续可扩展为 per-tool 定价表,按 tool name 返回不同定价。
// =============================================================================
const MCP_TOOL_BASE_TOKENS = 1000

/**
 * F-49(2026-11-08):是否为上游超时。
 * 正常情况下由 ai-service-fetch 的 deadline 抛 AiServiceTimeoutError;
 * 兜底识别底层 abort 以 TimeoutError 冒泡出来的形态(区别于业务错误与上游 5xx)。
 */
function isUpstreamTimeout(e: unknown): boolean {
  return (
    e instanceof AiServiceTimeoutError ||
    (e as { name?: string } | null | undefined)?.name === 'TimeoutError'
  )
}

// =============================================================================
// 类型定义
// =============================================================================

/** 转发结果:成功返回 data,失败返回错误码 + HTTP 状态 + 消息 */
export type ForwardResult =
  { ok: true; data: unknown } | { ok: false; code: number; httpStatus: number; message: string }

// =============================================================================
// Zod schema:请求体校验
// =============================================================================

const toolCallBodySchema = z.object({
  name: z.string().min(1).max(200),
  arguments: z.record(z.string(), z.unknown()).default({}),
})

const resourceReadBodySchema = z.object({
  uri: z.string().min(1).max(2000),
})

// =============================================================================
// 内部辅助:转发到 ai-service
// =============================================================================

/**
 * 转发请求到 ai-service MCP 端点。
 *
 * @param request  当前 Fastify request(供 deadline 实现透传 traceparent,并取 requestId 记日志)
 * @param path     ai-service 路径,**含 `/api` 前缀**(如 `/api/mcp/tools`)
 * @param method   HTTP 方法
 * @param body     请求体(POST 时传入,GET 时传 undefined)
 * @param userId   调用主体(来自 request.apiKey.userId);缺失直接 401,不发出无主请求
 * @returns ForwardResult:成功 {ok:true, data} / 失败 {ok:false, code, httpStatus, message}
 */
export async function forwardToAiService(
  request: FastifyRequest,
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
  userId?: string,
): Promise<ForwardResult> {
  // 无主体不发请求:此前这里是"少带一个头照样发",对端要么 401 要么按匿名处理,
  // 两种结果都不是我们想要的 —— 缺主体是本进程能判定的错,就在本进程说清楚。
  if (!userId) {
    return { ok: false, code: 401, httpStatus: 401, message: '缺少调用主体' }
  }

  // 用 API Key 的主体签一枚短期 JWT。ai-service 的 JWTAuthMiddleware 只认
  // Authorization: Bearer / auth_token cookie,别的一概 401 —— 所以这一步不是"加强",
  // 是这条链**能不能通**的前提。
  let token: string
  try {
    token = await mintInternalJwt(userId)
  } catch {
    // 签发失败(JWT_SECRET 缺失/格式错)属于配置事故。绝不能退化成"不带凭据继续发":
    // 那会把一次显式的配置错误伪装成一次普通的上游 401,排障时一路怀疑错对象。
    return {
      ok: false,
      code: 5016,
      httpStatus: 503,
      message: '内部凭据签发失败(检查 JWT_SECRET 配置)',
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  let resp: Response
  try {
    // F-49(2026-11-08):此前这里是无 deadline 的裸 fetch —— 上游半开(不回 FIN)时永久挂起,
    // socket/内存随并发累积。改走 ai-service-fetch 的 fetchWithDeadline(默认 60s,
    // 超时抛 AiServiceTimeoutError),并把「超时」与「上游不可用/5xx」区分开:
    // 超时是上游慢(504,可重试),连不上/网络错误是上游不可用(503)。
    resp = await aiServiceFetch(request, path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    if (isUpstreamTimeout(e)) {
      // 记录 requestId:504 是"上游慢"而非本进程故障,排障时必须能把网关日志与对端请求对上。
      request.log.warn(
        {
          requestId: request.id,
          upstreamPath: path,
          timeoutMs: DEFAULT_AI_SERVICE_TIMEOUT_MS,
          code: 504,
        },
        '[mcp-gateway] ai-service 转发超时',
      )
      return {
        ok: false,
        code: 504,
        httpStatus: 504,
        message: `ai-service 响应超时(${DEFAULT_AI_SERVICE_TIMEOUT_MS}ms)`,
      }
    }
    // 网络错误 → ai-service 不可用
    return { ok: false, code: 5015, httpStatus: 503, message: 'ai-service 不可用' }
  }

  if (!resp.ok) {
    // ai-service 返回非 2xx → 502 网关错误
    const errText = await resp.text().catch(() => '')
    const snippet = errText.slice(0, 300) || `HTTP ${resp.status}`
    return {
      ok: false,
      code: 502,
      httpStatus: 502,
      message: `ai-service 返回错误: ${snippet}`,
    }
  }

  try {
    const data = await resp.json()
    return { ok: true, data }
  } catch {
    return {
      ok: false,
      code: 502,
      httpStatus: 502,
      message: 'ai-service 返回了无效的 JSON',
    }
  }
}

/**
 * 检查 API Key 的 allowedModels 是否允许 mcp-tools。
 * allowedModels 为 null/空数组 = 不限制;非空时需包含 mcp-* 或 mcp-tools。
 *
 * @returns true=允许 / false=不在白名单
 */
export function isMcpToolsAllowed(allowedModels: string[] | null): boolean {
  if (!allowedModels || allowedModels.length === 0) return true
  // Magpie「mcp only」Key（models: none）用专用哨兵存 allowedModels：模型一律不可用，但 MCP 工具必须放行。
  if (isMagpieMcpOnlyKey(allowedModels)) return true
  return modelInList('mcp-tools', allowedModels)
}

// =============================================================================
// Fastify 路由插件
// =============================================================================

const v1McpGatewayRoutes: FastifyPluginAsync = async (server) => {
  // 所有 /v1/mcp/* 端点统一走 API Key 鉴权
  server.addHook('preHandler', requireApiKeyAuth)
  // O3 能力闸:此前只要 active key 即可调 tools/call,现按 scope + 工具清单二次授权
  server.addHook(
    'preHandler',
    requireCapabilityRules([
      { methods: ['GET'], pattern: /^\/v1\/mcp\/tools$/, scope: 'tools:read' },
      { methods: ['POST'], pattern: /^\/v1\/mcp\/tools\/call$/, scope: 'tools:call' },
      { methods: ['POST'], pattern: /^\/v1\/mcp\/resources\/read$/, scope: 'tools:read' },
    ]),
  )

  // ===== 1. GET /v1/mcp/tools — 列出全部 MCP 工具 =====
  server.get('/v1/mcp/tools', async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) {
      return reply.status(401).send(error(401, 'API key authentication required'))
    }

    // 模型白名单检查:mcp-tools 默认不在白名单,需用户添加 mcp-*
    if (!isMcpToolsAllowed(apiKey.allowedModels)) {
      return reply
        .status(403)
        .send(error(1003, '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels'))
    }

    const result = await forwardToAiService(
      request,
      '/api/mcp/tools',
      'GET',
      undefined,
      apiKey.userId,
    )
    if (!result.ok) {
      return reply.status(result.httpStatus).send(error(result.code, result.message))
    }
    return reply.send(success(result.data))
  })

  // ===== 2. POST /v1/mcp/tools/call — 调用指定 MCP 工具 =====
  server.post('/v1/mcp/tools/call', async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) {
      return reply.status(401).send(error(401, 'API key authentication required'))
    }

    // 模型白名单检查
    if (!isMcpToolsAllowed(apiKey.allowedModels)) {
      return reply
        .status(403)
        .send(error(1003, '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels'))
    }

    // 校验请求体
    const parsed = toolCallBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { name, arguments: args } = parsed.data

    // L01:入口准入(参数级判据仍在 ai-service 侧;这里只判"这条入口这次调用可否进入")。
    try {
      await requireEntryPermission({
        entry: 'mcp',
        sessionId: request.id,
        userId: apiKey.userId,
      })
    } catch (e) {
      const denied = permissionDeniedMessage(e)
      if (denied) return reply.status(403).send(error(403, denied))
      throw e
    }
    // 格②(2026-09-26):原 `const startTime = Date.now()` 是墙钟 epoch,换成单调钟表
    const sw = startStopwatch()

    // 转发到 ai-service
    const result = await forwardToAiService(
      request,
      '/api/mcp/tools/call',
      'POST',
      { name, arguments: args },
      apiKey.userId,
    )

    if (!result.ok) {
      const latency = persistableLatency(sw.stop())
      void recordCall({
        apiKeyId: apiKey.id,
        userId: apiKey.userId,
        model: `mcp-tool-${name}`,
        prompt: JSON.stringify({ name, arguments: args }),
        response: null,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: MCP_TOOL_BASE_TOKENS,
        latencyMs: latency.latencyMs,
        status: 'error',
        errorMessage: result.message,
        metadata: {
          protocol: 'mcp-gateway',
          toolName: name,
          latencyTrusted: latency.latencyTrusted,
        },
        clientIp: request.ip,
      }).catch(() => {})
      return reply.status(result.httpStatus).send(error(result.code, result.message))
    }

    const latency = persistableLatency(sw.stop())
    void recordCall({
      apiKeyId: apiKey.id,
      userId: apiKey.userId,
      model: `mcp-tool-${name}`,
      prompt: JSON.stringify({ name, arguments: args }),
      response: JSON.stringify(result.data).slice(0, 2000),
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: MCP_TOOL_BASE_TOKENS,
      latencyMs: latency.latencyMs,
      status: 'success',
      metadata: {
        protocol: 'mcp-gateway',
        toolName: name,
        latencyTrusted: latency.latencyTrusted,
      },
      clientIp: request.ip,
    }).catch(() => {})

    return reply.send(success(result.data))
  })

  // ===== 3. POST /v1/mcp/resources/read — 读取指定 URI 的 MCP 资源 =====
  server.post('/v1/mcp/resources/read', async (request, reply) => {
    const apiKey = request.apiKey
    if (!apiKey) {
      return reply.status(401).send(error(401, 'API key authentication required'))
    }

    // 模型白名单检查
    if (!isMcpToolsAllowed(apiKey.allowedModels)) {
      return reply
        .status(403)
        .send(error(1003, '模型不在白名单,请添加 mcp-* 到 API Key 的 allowedModels'))
    }

    // 校验请求体
    const parsed = resourceReadBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { uri } = parsed.data

    // ai-service 用 GET /api/mcp/resources/{uri:path} 读取资源
    // 本网关接受 POST + body {uri},转发时转为 GET + path 参数
    const encodedUri = encodeURIComponent(uri)
    const result = await forwardToAiService(
      request,
      `/api/mcp/resources/${encodedUri}`,
      'GET',
      undefined,
      apiKey.userId,
    )

    if (!result.ok) {
      return reply.status(result.httpStatus).send(error(result.code, result.message))
    }
    return reply.send(success(result.data))
  })
}

export default v1McpGatewayRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
