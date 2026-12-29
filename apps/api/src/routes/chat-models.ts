// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Chat 多模型直连端点（迁移自旧架构 server/app/api/v1/chat/）。
 *
 * 9 个模型直连模块：
 *   deepseek / deepseek_ws / kling / multi / qwen / qwen_omni / zhipu / history / agent
 *
 * 注册(server.ts):
 *   server.register(chatModelRoutes, { prefix: '/api/chat' })
 *
 * 环境变量:
 *   DEEPSEEK_API_KEY / DASHSCOPE_API_KEY(或 QWEN_API_KEY) / ZHIPU_API_KEY
 *   DOUBAO_API_KEY(火山方舟豆包,用于 /ws/doubao)
 *   KLING_ACCESS_KEY + KLING_SECRET_KEY
 *   AGENT_API_KEY(或 AGENT_PRIVATE_KEY) / AGENT_API_BASE
 *   OPENROUTER_API_KEY 等(multi)
 */
import { fetchWithTimeout } from '../utils/fetch-with-timeout.js'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { wsUpgradeRequiresCredential } from '../plugins/ws-helpers.js'
import { z } from 'zod'
import { SignJWT } from 'jose'
import { checkAuth } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  isPaidChannelRequestAllowed,
  paidChannelDeniedResponse,
  resolveVendorRoutePaidTarget,
} from '../services/ai-paid-channel-policy.js'
import {
  chargeMediaPoints,
  ensureMediaPointsBalance,
  releaseMediaPointsHold,
} from '../services/media-billing.js'
import { verifyAccessToken } from '@ihui/auth'
import { success, error } from '../utils/response.js'
import { degradedMode, getBulkhead } from '../plugins/resilience-extended.js'
import { MEDIA_BASE64_BODY_LIMIT } from '../config/body-limits.js'

/** 在线模型直连并发体量闸：默认 10，可用 IHUI_AI_CALL_BULKHEAD_MAX 调整（不改变上游配额）。 */
const AI_CALL_BULKHEAD_MAX = (() => {
  const raw = Number(process.env.IHUI_AI_CALL_BULKHEAD_MAX ?? 10)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 10
})()

/** 校验环境变量是否配置,返回 key 或发送 503 并返回 null。 */
function requireKey(envName: string, serviceName: string, reply: FastifyReply): string | null {
  const key = process.env[envName]
  if (!key) {
    reply.status(503).send(error(503, `${serviceName} 服务未配置`))
    return null
  }
  return key
}

/** WebSocket 无法带自定义请求头，允许把单次同意短票放在 query.paid_consent 里。 */
function wsPaidConsentRequest(request: FastifyRequest, userId: string) {
  const query = (request.query as Record<string, unknown> | undefined) ?? {}
  const candidate =
    typeof query.paid_consent === 'string'
      ? query.paid_consent
      : typeof query.x_ihui_paid_consent === 'string'
        ? query.x_ihui_paid_consent
        : ''
  return {
    userId,
    headers: candidate
      ? { ...request.headers, 'x-ihui-paid-consent': candidate }
      : request.headers,
  }
}

/** WebSocket 鉴权:从 token 验证并返回 userId,失败时调用 onFail 并返回 null。 */
async function wsAuth(
  token: string | undefined,
  onFail: (code: number, reason: string) => void,
): Promise<string | null> {
  if (!token) {
    onFail(4001, '缺少 token')
    return null
  }
  try {
    const payload = await verifyAccessToken(token)
    return payload.userId
  } catch {
    onFail(4003, 'token 无效')
    return null
  }
}

// ============================================================================
// HTTP 辅助
// ============================================================================

/** SSE 流式代理:向上游发起 POST,逐行转发为 SSE 事件到客户端。 */
async function streamSSE(
  reply: FastifyReply,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs = 60_000,
): Promise<void> {
  reply.hijack()
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })

  // 出站生命周期三件事必须同住一个作用域:①总超时(deadline)②客户端离开③reader 归还。
  // 旧实现 `clearTimeout(timer)` 紧跟在拿到响应头之后 ⇒ 主体阶段**没有任何期限**:
  // 上游发完 header 就 stall 时,这条 Fastify reply 与一个 undici socket 被永久占住
  // (finally 只有在读到字节或抛错时才轮到);同时这里从不监听连接关闭,
  // 移动端/代理断连后我方继续消费上游、继续烧 token。
  // 对照正确实现:routes/ai-chat-stream.ts:591-602,961-965(raw.on('close') + finally 清定时器)。
  const controller = new AbortController()
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  let clientGone = false
  const onClose = (): void => {
    clientGone = true
    controller.abort()
  }
  reply.raw.on('close', onClose)
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '')
      reply.raw.write(
        `data: ${JSON.stringify({ error: `upstream ${resp.status}: ${errText.slice(0, 200)}` })}\n\n`,
      )
      return
    }

    reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (line.trim()) reply.raw.write(`data: ${line}\n\n`)
      }
    }
    if (buffer.trim()) reply.raw.write(`data: ${buffer}\n\n`)
  } catch (e) {
    // 客户端先走不算我方故障:对已关的连接写错误帧没意义,也不该记成超时。
    if (!clientGone) {
      const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
      reply.raw.write(`data: ${JSON.stringify({ error: msg })}\n\n`)
    }
  } finally {
    clearTimeout(timer)
    reply.raw.off('close', onClose)
    // 早退路径也必须归还上游流,否则 undici 的连接一直被判"在用"
    await reader?.cancel().catch(() => undefined)
    reply.raw.end()
  }
}

/**
 * 机读出口(§22c):deadline 与客户端中止这两格由 tests/chat-models-sse-lifecycle.test.ts
 * 直接驱动本函数,不在测试里重抄一份判据。
 */
export const __test__ = { streamSSE }

/** 同步 JSON 代理:POST 上游并返回 JSON。失败时发送错误响应并返回 null。 */
async function proxyJSON(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  reply: FastifyReply,
  timeoutMs = 30_000,
): Promise<unknown | null> {
  try {
    const resp = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      },
      timeoutMs,
    )
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
      reply
        .status(502)
        .send(error(502, `upstream ${resp.status}: ${JSON.stringify(data).slice(0, 500)}`))
      return null
    }
    // OpenAI 兼容代理在 200 + 内部 error 时返回 data.error
    if (typeof data === 'object' && data !== null && 'error' in data) {
      const err = (data as Record<string, unknown>).error
      const msg =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as Record<string, unknown>).message)
          : String(err)
      reply.status(502).send(error(502, `上游返回错误: ${msg.slice(0, 200)}`))
      return null
    }
    return data
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
    reply.status(502).send(error(502, `调用异常: ${msg}`))
    return null
  }
}

/** GET JSON 代理:GET 上游并返回 JSON。 */
async function proxyGetJSON(
  url: string,
  headers: Record<string, string>,
  reply: FastifyReply,
  timeoutMs = 15_000,
): Promise<unknown | null> {
  try {
    const resp = await fetchWithTimeout(url, { method: 'GET', headers }, timeoutMs)
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) {
      reply
        .status(502)
        .send(error(502, `upstream ${resp.status}: ${JSON.stringify(data).slice(0, 500)}`))
      return null
    }
    return data
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
    reply.status(502).send(error(502, `调用异常: ${msg}`))
    return null
  }
}

/** 合并 query + body,兼容旧前端 query 传参与新前端 body 传参。 */
function mergeQueryBody(request: FastifyRequest): Record<string, unknown> {
  return {
    ...(request.query as Record<string, unknown>),
    ...((request.body as Record<string, unknown> | null) ?? {}),
  }
}

// ============================================================================
// Kling JWT 辅助
// ============================================================================

async function klingJWT(reply: FastifyReply): Promise<string | null> {
  const ak = process.env.KLING_ACCESS_KEY
  const sk = process.env.KLING_SECRET_KEY
  if (!ak || !sk) {
    reply.status(503).send(error(503, 'KLING_ACCESS_KEY/KLING_SECRET_KEY not configured'))
    return null
  }
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256', kid: ak })
    .setIssuer(ak)
    .setExpirationTime(now + 1800)
    .setNotBefore(now - 5)
    .sign(new TextEncoder().encode(sk))
}

async function klingHeaders(reply: FastifyReply): Promise<Record<string, string> | null> {
  try {
    const token = await klingJWT(reply)
    if (!token) return null
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  } catch {
    reply.status(503).send(error(503, 'Kling 服务未配置'))
    return null
  }
}

/** Kling API 调用:检查 code===0,返回 data 字段。 */
async function klingCall(
  url: string,
  body: unknown,
  reply: FastifyReply,
  method: 'GET' | 'POST' = 'POST',
  timeoutMs = 60_000,
): Promise<unknown | null> {
  const headers = await klingHeaders(reply)
  if (!headers) return null
  try {
    const resp = await fetchWithTimeout(
      url,
      {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(body) : undefined,
      },
      timeoutMs,
    )
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
    if (!resp.ok || data.code !== 0) {
      const msg =
        typeof data.message === 'string' ? data.message : `Kling API error: ${resp.status}`
      reply.status(502).send(error(502, msg))
      return null
    }
    return data.data ?? {}
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
    reply.status(502).send(error(502, `Kling 调用异常: ${msg}`))
    return null
  }
}

// ============================================================================
// Multi vendor 配置
// ============================================================================

interface VendorCfg {
  base: string
  chatPath: string
  keyEnv: string
  serviceName: string
  authHeader: (key: string) => Record<string, string>
  buildPayload: (model: string, message: string) => unknown
  streamable: boolean
}

const VENDOR_CONFIGS: Record<string, VendorCfg> = {
  zhipu: {
    base: 'https://open.bigmodel.cn/api/paas/v4',
    chatPath: '/chat/completions',
    keyEnv: 'ZHIPU_API_KEY',
    serviceName: 'Zhipu',
    authHeader: (key) => ({ Authorization: `Bearer ${key}` }),
    buildPayload: (model, message) => ({ model, messages: [{ role: 'user', content: message }] }),
    streamable: true,
  },
  openrouter: {
    base: 'https://openrouter.ai/api/v1',
    chatPath: '/chat/completions',
    keyEnv: 'OPENROUTER_API_KEY',
    serviceName: 'OpenRouter',
    authHeader: (key) => ({ Authorization: `Bearer ${key}` }),
    buildPayload: (model, message) => ({ model, messages: [{ role: 'user', content: message }] }),
    streamable: true,
  },
  bailian: {
    base: 'https://dashscope.aliyuncs.com/api/v1',
    chatPath: '/services/aigc/text-generation/generation',
    keyEnv: 'DASHSCOPE_API_KEY',
    serviceName: 'Bailian',
    authHeader: (key) => ({ Authorization: `Bearer ${key}` }),
    buildPayload: (model, message) => ({
      model,
      input: { messages: [{ role: 'user', content: message }] },
      parameters: { result_format: 'message' },
    }),
    streamable: false,
  },
  agent_workflow: {
    base: process.env.AGENT_API_BASE ?? UPSTREAM_API_BASE,
    chatPath: '/v1/workflow/run',
    keyEnv: 'AGENT_API_KEY',
    serviceName: 'Agent Workflow',
    authHeader: (key) => ({ Authorization: `Bearer ${key}` }),
    buildPayload: (model, message) => ({ workflow_id: model, parameters: { query: message } }),
    streamable: false,
  },
  langchain: {
    base: process.env.LANGCHAIN_BASE_URL ?? '',
    chatPath: '/chat',
    keyEnv: 'LANGCHAIN_API_KEY',
    serviceName: 'LangChain',
    authHeader: (key) => ({ Authorization: `Bearer ${key}` }),
    buildPayload: (model, message) => ({ model, input: message }),
    streamable: false,
  },
}

// ============================================================================
// History 内存存储（增强版：支持 mark 文本搜索）
// ============================================================================

interface HistoryRecord {
  id: number
  userId: string
  modelName: string
  mark: string | null
  createTime: number
}

const historyStore = new Map<number, HistoryRecord>()
let historyIdCounter = 0

/**
 * F-475:进程内历史表容量上限(内存 DoS 防护)。
 * 单用户上限按 userId 计数,全局上限防多账号合计撑爆进程内存;超出均淘汰最旧记录。
 */
export const MAX_HISTORY_PER_USER = 100
const MAX_HISTORY_TOTAL = 2000

/** F-475:同一毫秒创建时用自增 id 兜底,保证淘汰顺序确定。 */
function byOldestFirst(a: HistoryRecord, b: HistoryRecord): number {
  return a.createTime - b.createTime || a.id - b.id
}

/** F-475:先按单用户上限淘汰该用户最旧记录,再按全表上限淘汰全局最旧记录。 */
function evictHistoryOverflow(userId: string): void {
  const owned = Array.from(historyStore.values()).filter((r) => r.userId === userId)
  if (owned.length > MAX_HISTORY_PER_USER) {
    owned.sort(byOldestFirst)
    for (const r of owned.slice(0, owned.length - MAX_HISTORY_PER_USER)) historyStore.delete(r.id)
  }
  if (historyStore.size > MAX_HISTORY_TOTAL) {
    const all = Array.from(historyStore.values()).sort(byOldestFirst)
    for (const r of all.slice(0, historyStore.size - MAX_HISTORY_TOTAL)) historyStore.delete(r.id)
  }
}

// ============================================================================
// Zod schemas
// ============================================================================

const chatQuerySchema = z.object({
  model: z.string().max(64).optional(),
  message: z.string().min(1, 'message is required'),
})

// F-192(2026-11-08):vendors 是逗号分隔的厂商清单 —— 限制总长度 + 条数,防止单请求
// 被放大成数百次上游调用(现有 VENDOR_CONFIGS 仅 7 个已支持厂商)。
const MAX_MULTI_VENDORS = 10
const MAX_VENDOR_ID_LENGTH = 32
const MAX_VENDORS_STRING_LENGTH = 255

const multiChatSchema = z.object({
  vendors: z.string().min(1).max(MAX_VENDORS_STRING_LENGTH),
  model: z.string().max(64).optional(),
  message: z.string().min(1),
})

/** F-192:多厂商编排单请求最多 8 个厂商(去重后),防止一次请求放大成 N 次平台 Key 调用。 */
export const MULTI_VENDOR_LIMIT = 8

/** 解析 vendors 逗号串:trim → 去空 → 去重 → 限流。 */
export function parseVendorList(
  raw: string,
): { ok: true; list: string[] } | { ok: false; error: string } {
  const list = Array.from(
    new Set(
      raw
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  )
  if (list.length === 0) return { ok: false, error: 'vendors 不能为空' }
  // F-192:条数/单个 id 长度超限在发起任何上游调用前直接拒绝。
  if (list.length > MULTI_VENDOR_LIMIT || list.length > MAX_MULTI_VENDORS) {
    return { ok: false, error: `最多支持 ${MULTI_VENDOR_LIMIT} 个厂商` }
  }
  if (list.some((v) => v.length > MAX_VENDOR_ID_LENGTH)) {
    return {
      ok: false,
      error: `单个厂商名不超过 ${MAX_VENDOR_ID_LENGTH} 字符`,
    }
  }
  return { ok: true, list }
}

const agentMessageSchema = z.object({
  bot_id: z.string().min(1),
  message: z.string().min(1),
  conversation_id: z.string().optional(),
})

const klingVideoSchema = z.object({
  prompt: z.string().min(1),
  model_name: z.string().optional(),
  duration: z.string().optional(),
  mode: z.string().optional(),
  aspect_ratio: z.string().optional(),
  cfg_scale: z.number().optional(),
  negative_prompt: z.string().optional(),
  camera_control: z.record(z.string(), z.unknown()).optional(),
})

const klingI2VSchema = z.object({
  image: z.string().min(1),
  model_name: z.string().optional(),
  prompt: z.string().optional(),
  negative_prompt: z.string().optional(),
  duration: z.string().optional(),
  mode: z.string().optional(),
  cfg_scale: z.number().optional(),
})

const klingImageSchema = z.object({
  prompt: z.string().min(1),
  model_name: z.string().optional(),
  n: z.number().int().min(1).max(10).optional(),
  aspect_ratio: z.string().optional(),
  negative_prompt: z.string().optional(),
})

/** F-475:model_name 上限 128 字符,并拒绝控制字符,防止超长/畸形字符串入库与回显。 */
const MAX_HISTORY_MODEL_NAME_LENGTH = 128
const HISTORY_MODEL_NAME_CONTROL_RE = /[\u0000-\u001f\u007f]/

const historyCreateSchema = z.object({
  model_name: z
    .string()
    .trim()
    .min(1, 'model_name is required')
    .max(MAX_HISTORY_MODEL_NAME_LENGTH, `model_name 不超过 ${MAX_HISTORY_MODEL_NAME_LENGTH} 字符`)
    .refine((v) => !HISTORY_MODEL_NAME_CONTROL_RE.test(v), 'model_name 含非法控制字符'),
  mark: z.string().max(500).optional(),
})

const historyQuerySchema = z.object({
  model_name: z.string().optional(),
  search: z.string().max(255).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

const historyMarkSchema = z.object({
  mark: z.string().max(500),
})

const agentWorkflowSchema = z.object({
  workflow_id: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).default({}),
})

const agentWorkflowResumeSchema = z.object({
  workflow_id: z.string().min(1),
  event_id: z.string().min(1),
  resume_data: z.record(z.string(), z.unknown()).default({}),
  interrupt_type: z.string().min(1),
})

const agentWorkflowHistorySchema = z.object({
  workflow_id: z.string().min(1),
  execute_id: z.string().min(1),
})

const agentConversationListSchema = z.object({
  bot_id: z.string().min(1),
  user_id: z.string().min(1),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
})

const agentMessageListSchema = z.object({
  conversation_id: z.string().min(1),
  bot_id: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  size: z.coerce.number().int().min(1).max(100).default(20),
})

const agentFeedbackSchema = z.object({
  message_id: z.string().min(1),
  conversation_id: z.string().min(1),
  feedback_type: z.string().min(1),
  content: z.string().optional(),
})

// ============================================================================
// 常量
// ============================================================================

const DEEPSEEK_URL = `${process.env.DEEPSEEK_API_BASE ?? 'https://api.deepseek.com'}/chat/completions`
const QWEN_URL = `${process.env.DASHSCOPE_BASE ?? 'https://dashscope.aliyuncs.com/api/v1'}/services/aigc/text-generation/generation`
const KLING_T2V = 'https://api.klingai.com/v1/videos/text2video'
const KLING_I2V = 'https://api.klingai.com/v1/videos/image2video'
const KLING_T2I = 'https://api.klingai.com/v1/images/generations'
import { UPSTREAM_API_BASE } from '../lib/upstream-config.js'

const AGENT_BASE = () => process.env.AGENT_API_BASE ?? UPSTREAM_API_BASE
const AGENT_KEY = () => process.env.AGENT_API_KEY ?? process.env.AGENT_PRIVATE_KEY ?? ''
const QWEN_KEY = () => process.env.DASHSCOPE_API_KEY ?? process.env.QWEN_API_KEY ?? ''
const DOUBAO_KEY = () => process.env.DOUBAO_API_KEY ?? ''

// ============================================================================
// 路由
// ============================================================================

export const chatModelRoutes: FastifyPluginAsync = async (server) => {
  // 本文件内 DeepSeek/Qwen/Zhipu/Agent/Multi 等直连端点均使用平台 Key 且无按量计费，
  // 统一收归管理员调试面；可灵三条生成路由保留普通用户使用，由下方 media-billing 计费。
  server.addHook('preHandler', async (request, reply) => {
    const url = request.routeOptions?.url ?? ''
    if (url.startsWith('/kling/') || url.includes('/api/chat/kling/')) return
    await requireAdmin(request, reply)
  })
  // 付费模型统一授权门：这些直连端点也走平台 Key，必须命中管理员白名单或本次同意短票。
  server.addHook('preHandler', async (request, reply) => {
    const target = resolveVendorRoutePaidTarget(request)
    if (!target) return
    if (!request.userId) {
      if (!(await checkAuth(request, reply))) return
    }
    const allowed = await isPaidChannelRequestAllowed(request, target.providerCode, target.modelId)
    if (!allowed) {
      return reply
        .status(403)
        .send(paidChannelDeniedResponse(target.providerCode, target.modelId))
    }
  })
  const taskIdParam = z.object({ taskId: z.string() })
  const vendorParam = z.object({ vendor: z.string() })
  const chatIdParam = z.object({ chatId: z.coerce.number().int() })
  const taskTypeQuery = z.object({ task_type: z.string().optional().default('video') })
  const agentCreateBody = z.object({ bot_id: z.string() })
  const agentRetrieveBody = z.object({ conversation_id: z.string() })
  // ==========================================================================
  // 1. DeepSeek — POST /deepseek/chat, POST /deepseek/chat/stream
  // ==========================================================================

  server.post(
    '/deepseek/chat',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = chatQuerySchema.safeParse(mergeQueryBody(request))
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const key = requireKey('DEEPSEEK_API_KEY', 'DeepSeek', reply)
      if (!key) return
      const { model = 'deepseek-chat', message } = parsed.data
      const data = await degradedMode(
        () =>
          getBulkhead('ai-call', AI_CALL_BULKHEAD_MAX, 50).execute(() =>
            proxyJSON(
              DEEPSEEK_URL,
              { Authorization: `Bearer ${key}` },
              {
                model,
                messages: [{ role: 'user', content: message }],
                stream: false,
              },
              reply,
            ),
          ),
        null,
        () => reply.send(success({ degraded: true, message: 'AI 服务暂时不可用,请稍后重试' })),
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post(
    '/deepseek/chat/stream',
    {
      config: {
        rateLimit: { max: 20, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = chatQuerySchema.safeParse(mergeQueryBody(request))
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const key = requireKey('DEEPSEEK_API_KEY', 'DeepSeek', reply)
      if (!key) return
      const { model = 'deepseek-chat', message } = parsed.data
      return streamSSE(
        reply,
        DEEPSEEK_URL,
        { Authorization: `Bearer ${key}` },
        {
          model,
          messages: [{ role: 'user', content: message }],
          stream: true,
        },
      )
    },
  )

  // ==========================================================================
  // 2. DeepSeek WebSocket — GET /ws/deepseek
  //    客户端 WS → DeepSeek HTTP SSE 逐行转发
  // ==========================================================================

  server.get(
    '/ws/deepseek',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    (socket, request) => {
      const { token, model: qModel, api_key } = (request.query as Record<string, string>) ?? {}
      const model = qModel || 'deepseek-chat'
      const key = api_key || process.env.DEEPSEEK_API_KEY

      ;(async () => {
        if (!key) {
          socket.close(4001, 'Missing DEEPSEEK_API_KEY')
          return
        }
        const userId = await wsAuth(token, (c, r) => socket.close(c, r))
        if (!userId) return

        socket.on('message', async (data: Buffer) => {
          const raw = data.toString()
          let body: Record<string, unknown>
          try {
            const msg = JSON.parse(raw) as Record<string, unknown>
            if (msg.messages) {
              body = { ...msg, model: msg.model ?? model, stream: true }
            } else {
              body = {
                model,
                messages: [{ role: 'user', content: msg.content ?? raw }],
                stream: true,
              }
            }
          } catch {
            body = { model, messages: [{ role: 'user', content: raw }], stream: true }
          }

          // 只有平台 Key 才受付费授权门约束；调用方自带 api_key 是 BYOK，不花平台的钱。
          if (!api_key) {
            const targetModel = typeof body.model === 'string' ? body.model.trim() : model
            const allowed = await isPaidChannelRequestAllowed(
              wsPaidConsentRequest(request, userId),
              'deepseek',
              targetModel,
            )
            if (!allowed) {
              socket.send(
                JSON.stringify({
                  type: 'error',
                  error: paidChannelDeniedResponse('deepseek', targetModel),
                  data: paidChannelDeniedResponse('deepseek', targetModel),
                }),
              )
              return
            }
          }

          // WS 这一腿此前**完全没有期限也没有中止**:裸 fetch + socket.on('close') 只记一个
          // 断连指标 ⇒ 客户端早已离开的会话仍在逐块读上游(既继续烧 token,也占着连接)。
          // 与 streamSSE 同一纪律:deadline + 连接关闭中止 + finally 归还 reader。
          const wsController = new AbortController()
          let wsReader: ReadableStreamDefaultReader<Uint8Array> | null = null
          const WS_DEADLINE_MS = 60_000
          const wsTimer = setTimeout(() => wsController.abort(), WS_DEADLINE_MS)
          const abortOnClose = (): void => wsController.abort()
          socket.on('close', abortOnClose)
          try {
            const resp = await fetch(DEEPSEEK_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
              body: JSON.stringify(body),
              signal: wsController.signal,
            })
            if (!resp.ok || !resp.body) {
              const errText = await resp.text().catch(() => '')
              socket.send(
                JSON.stringify({
                  type: 'error',
                  data: {
                    message: `DeepSeek API error: ${resp.status}`,
                    detail: errText.slice(0, 200),
                  },
                }),
              )
              return
            }
            wsReader = resp.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''
            for (;;) {
              const { done, value } = await wsReader.read()
              if (done) break
              buffer += decoder.decode(value, { stream: true })
              const lines = buffer.split('\n')
              buffer = lines.pop() ?? ''
              for (const line of lines) {
                if (line.trim()) socket.send(line)
              }
            }
            if (buffer.trim()) socket.send(buffer)
          } catch (e) {
            // 客户端先走 ⇒ 不再往已关的 socket 写,也不再把它记成一次故障
            if (!wsController.signal.aborted) {
              socket.send(
                JSON.stringify({ type: 'error', data: { message: (e as Error).message } }),
              )
            }
          } finally {
            clearTimeout(wsTimer)
            socket.off('close', abortOnClose)
            await wsReader?.cancel().catch(() => undefined)
          }
        })
        socket.on('close', () => {
          server.recordWsDisconnect()
        })
      })()
    },
  )

  // ==========================================================================
  // 3. Kling — POST /kling/video/generate, /kling/video/image-to-video,
  //            POST /kling/image/generate, GET /kling/task/:taskId
  // ==========================================================================

  server.post(
    '/kling/video/generate',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = klingVideoSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const {
        prompt,
        model_name = 'kling-v3',
        duration = '5',
        mode = 'std',
        aspect_ratio = '16:9',
        cfg_scale = 0.5,
        negative_prompt,
        camera_control,
      } = parsed.data
      const payload: Record<string, unknown> = {
        model_name,
        prompt,
        duration,
        mode,
        aspect_ratio,
        cfg_scale,
      }
      if (negative_prompt) payload.negative_prompt = negative_prompt
      if (camera_control) payload.camera_control = camera_control
      const units = Math.max(1, Number(duration) || 5)
      if (!(await ensureMediaPointsBalance(request, reply, model_name, 'video', units))) return
      const data = await klingCall(KLING_T2V, payload, reply)
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      await chargeMediaPoints(request, model_name, 'video', units, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/kling/video/image-to-video',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = klingI2VSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const {
        image,
        model_name = 'kling-v3',
        prompt,
        negative_prompt,
        duration = '5',
        mode = 'std',
        cfg_scale = 0.5,
      } = parsed.data
      const payload: Record<string, unknown> = { model_name, image, duration, mode, cfg_scale }
      if (prompt) payload.prompt = prompt
      if (negative_prompt) payload.negative_prompt = negative_prompt
      const units = Math.max(1, Number(duration) || 5)
      if (!(await ensureMediaPointsBalance(request, reply, model_name, 'video', units))) return
      const data = await klingCall(KLING_I2V, payload, reply)
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      await chargeMediaPoints(request, model_name, 'video', units, request.id)
      return reply.send(success(data))
    },
  )

  server.post(
    '/kling/image/generate',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = klingImageSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const {
        prompt,
        model_name = 'kling-v3',
        n = 1,
        aspect_ratio = '1:1',
        negative_prompt,
      } = parsed.data
      const payload: Record<string, unknown> = { model_name, prompt, n, aspect_ratio }
      if (negative_prompt) payload.negative_prompt = negative_prompt
      if (!(await ensureMediaPointsBalance(request, reply, model_name, 'image', n))) return
      const data = await klingCall(KLING_T2I, payload, reply)
      if (data === null) {
        await releaseMediaPointsHold(request)
        return
      }
      await chargeMediaPoints(request, model_name, 'image', n, request.id)
      return reply.send(success(data))
    },
  )

  server.get('/kling/task/:taskId', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { taskId } = taskIdParam.parse(request.params)
    const { task_type: taskType } = taskTypeQuery.parse(request.query)
    const base = taskType === 'image' ? KLING_T2I : KLING_T2V
    const data = await klingCall(`${base}/${taskId}`, undefined, reply, 'GET', 30_000)
    if (data === null) return
    return reply.send(success(data))
  })

  // ==========================================================================
  // 4. Multi — GET /multi/vendors, POST /multi/:vendor/chat,
  //            POST /multi/:vendor/chat/stream, POST /multi/multi
  // ==========================================================================

  server.get('/multi/vendors', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    return reply.send(success({ vendors: Object.keys(VENDOR_CONFIGS) }))
  })

  server.post(
    '/multi/:vendor/chat',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const { vendor } = vendorParam.parse(request.params)
      const parsed = multiChatSchema.omit({ vendors: true }).safeParse(mergeQueryBody(request))
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const cfg = VENDOR_CONFIGS[vendor]
      if (!cfg) return reply.status(400).send(error(400, `不支持的厂商: ${vendor}`))
      if (!cfg.base) return reply.status(503).send(error(503, `${cfg.serviceName} 服务未配置`))
      const key = process.env[cfg.keyEnv] ?? ''
      if (!key) {
        return reply.status(503).send(error(503, `${cfg.serviceName} 服务未配置`))
      }
      const { model = 'gpt-3.5-turbo', message } = parsed.data
      const url = `${cfg.base}${cfg.chatPath}`
      const headers = { ...cfg.authHeader(key) }
      const data = await proxyJSON(url, headers, cfg.buildPayload(model, message), reply)
      if (data === null) return
      return reply.send(success(data))
    },
  )

  server.post('/multi/:vendor/chat/stream', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { vendor } = vendorParam.parse(request.params)
    const parsed = multiChatSchema.omit({ vendors: true }).safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const cfg = VENDOR_CONFIGS[vendor]
    if (!cfg) return reply.status(400).send(error(400, `不支持的厂商: ${vendor}`))
    if (!cfg.streamable) return reply.status(400).send(error(400, `${cfg.serviceName} 不支持流式`))
    if (!cfg.base) return reply.status(503).send(error(503, `${cfg.serviceName} 服务未配置`))
    const key = process.env[cfg.keyEnv] ?? ''
    if (!key) {
      return reply.status(503).send(error(503, `${cfg.serviceName} 服务未配置`))
    }
    const { model = 'gpt-3.5-turbo', message } = parsed.data
    const url = `${cfg.base}${cfg.chatPath}`
    const headers = { ...cfg.authHeader(key) }
    const body = cfg.buildPayload(model, message) as Record<string, unknown>
    body.stream = true
    return streamSSE(reply, url, headers, body)
  })

  server.post('/multi/multi', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = multiChatSchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { vendors, model = 'gpt-3.5-turbo', message } = parsed.data
    // F-192:去重 + 上限 8,避免 vendors 列表被放大成 N 次计费上游调用。
    const normalized = parseVendorList(vendors)
    if (!normalized.ok) {
      return reply.status(400).send(error(400, normalized.error))
    }
    const vendorList = normalized.list

    const results: Array<Record<string, unknown>> = []
    for (const v of vendorList) {
      const cfg = VENDOR_CONFIGS[v]
      if (!cfg || !cfg.base) {
        results.push({ vendor: v, ok: false, error: 'unsupported or not configured' })
        continue
      }
      const key = process.env[cfg.keyEnv] ?? ''
      if (!key) {
        results.push({ vendor: v, ok: false, error: 'not configured' })
        continue
      }
      try {
        const resp = await fetchWithTimeout(
          `${cfg.base}${cfg.chatPath}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...cfg.authHeader(key) },
            body: JSON.stringify(cfg.buildPayload(model, message)),
          },
          30_000,
        )
        const payload = await resp.json().catch(() => ({}))
        if (typeof payload === 'object' && payload !== null && 'error' in payload) {
          const err = (payload as Record<string, unknown>).error
          const msg =
            typeof err === 'object' && err !== null && 'message' in err
              ? String((err as Record<string, unknown>).message)
              : String(err)
          results.push({ vendor: v, ok: false, error: `upstream:${msg.slice(0, 200)}` })
        } else {
          results.push({ vendor: v, ok: true, data: payload })
        }
      } catch (e) {
        results.push({ vendor: v, ok: false, error: (e as Error).message })
      }
    }
    return reply.send(success({ results }))
  })

  // ==========================================================================
  // 5. Qwen — POST /qwen/chat, POST /qwen/chat/stream
  // ==========================================================================

  server.post('/qwen/chat', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = chatQuerySchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const key = requireKey('DASHSCOPE_API_KEY', 'Qwen', reply)
    if (!key) return
    const { model = 'qwen-turbo', message } = parsed.data
    const data = await degradedMode(
      () =>
        getBulkhead('ai-call', AI_CALL_BULKHEAD_MAX, 50).execute(() =>
          proxyJSON(
            QWEN_URL,
            { Authorization: `Bearer ${key}` },
            {
              model,
              input: { messages: [{ role: 'user', content: message }] },
              parameters: { result_format: 'message' },
            },
            reply,
          ),
        ),
      null,
      () => reply.send(success({ degraded: true, message: 'AI 服务暂时不可用,请稍后重试' })),
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/qwen/chat/stream', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = chatQuerySchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const key = requireKey('DASHSCOPE_API_KEY', 'Qwen', reply)
    if (!key) return
    const { model = 'qwen-turbo', message } = parsed.data
    return streamSSE(
      reply,
      QWEN_URL,
      { Authorization: `Bearer ${key}` },
      {
        model,
        input: { messages: [{ role: 'user', content: message }] },
        parameters: { result_format: 'message', incremental_output: true },
      },
    )
  })

  // ==========================================================================
  // 6. Qwen Omni WebSocket — GET /ws/qwen-omni
  //    双向 WS 转发:客户端 ↔ DashScope Omni realtime WS
  // ==========================================================================

  server.get(
    '/ws/qwen-omni',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    (socket, request) => {
      const { token, model: qModel, api_key } = (request.query as Record<string, string>) ?? {}
      const model = qModel || 'qwen-omni'
      const key = api_key || QWEN_KEY()

      ;(async () => {
        if (!key) {
          socket.close(4001, 'Missing DASHSCOPE_API_KEY')
          return
        }
        const userId = await wsAuth(token, (c, r) => socket.close(c, r))
        if (!userId) return
        if (!api_key) {
          const allowed = await isPaidChannelRequestAllowed(
            wsPaidConsentRequest(request, userId),
            'dashscope',
            model,
          )
          if (!allowed) {
            socket.send(
              JSON.stringify({
                type: 'error',
                error: paidChannelDeniedResponse('dashscope', model),
              }),
            )
            socket.close(4403, 'paid channel not authorized')
            return
          }
        }

        const wsUrl = `wss://dashscope.aliyuncs.com/api-ws/v1/realtime/?model=${encodeURIComponent(model)}`
        const upstream = new WebSocket(wsUrl, { headers: { Authorization: `Bearer ${key}` } })
        upstream.binaryType = 'arraybuffer'

        upstream.onopen = () => {
          upstream.send(
            JSON.stringify({
              header: { action: 'session.updated' },
              payload: {
                session_configuration: {
                  modalities: ['text', 'audio'],
                  voice: 'longxiaochun',
                },
              },
            }),
          )
          socket.on('message', (data: Buffer) => {
            try {
              upstream.send(data)
            } catch {
              /* upstream closed */
            }
          })
        }

        upstream.onmessage = (event) => {
          if (typeof event.data === 'string') {
            socket.send(event.data)
          } else if (event.data instanceof ArrayBuffer) {
            socket.send(Buffer.from(event.data))
          }
        }

        upstream.onerror = () => {
          try {
            socket.close(4002, 'upstream error')
          } catch {
            /* already closed */
          }
        }

        upstream.onclose = () => {
          try {
            socket.close()
          } catch {
            /* already closed */
          }
        }

        server.recordWsConnect()
        socket.on('message', () => {
          server.recordWsMessageReceived()
        })
        const origSend = socket.send.bind(socket)
        socket.send = ((data: unknown, ...rest: unknown[]) => {
          server.recordWsMessageSent()
          return (origSend as (...args: unknown[]) => unknown)(data, ...rest)
        }) as typeof socket.send
        socket.on('close', () => {
          server.recordWsDisconnect()
          try {
            upstream.close()
          } catch {
            /* already closed */
          }
        })
      })()
    },
  )

  // ==========================================================================
  // 6.1 Doubao(豆包/火山方舟)WebSocket — GET /ws/doubao
  //    双向 WS 转发:客户端 ↔ 火山方舟 Realtime WS
  //    注:火山方舟 Realtime 协议与 DashScope 不同,先实现纯透传版,
  //    客户端需自行发送 session.update 初始化;后续可按官方协议补写 onopen 内 session 配置。
  // ==========================================================================

  server.get(
    '/ws/doubao',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    (socket, request) => {
      const { token, model: qModel, api_key } = (request.query as Record<string, string>) ?? {}
      const model = qModel || 'doubao-1.5-pro-32k'
      const key = api_key || DOUBAO_KEY()

      ;(async () => {
        if (!key) {
          socket.close(4001, 'Missing DOUBAO_API_KEY')
          return
        }
        const userId = await wsAuth(token, (c, r) => socket.close(c, r))
        if (!userId) return
        if (!api_key) {
          const allowed = await isPaidChannelRequestAllowed(
            wsPaidConsentRequest(request, userId),
            'doubao',
            model,
          )
          if (!allowed) {
            socket.send(
              JSON.stringify({
                type: 'error',
                error: paidChannelDeniedResponse('doubao', model),
              }),
            )
            socket.close(4403, 'paid channel not authorized')
            return
          }
        }

        const wsUrl = `wss://ark.cn-beijing.volces.com/api/v3/realtime?model=${encodeURIComponent(model)}`
        const upstream = new WebSocket(wsUrl, { headers: { Authorization: `Bearer ${key}` } })
        upstream.binaryType = 'arraybuffer'

        upstream.onopen = () => {
          socket.on('message', (data: Buffer) => {
            try {
              upstream.send(data)
            } catch {
              /* upstream closed */
            }
          })
        }

        upstream.onmessage = (event) => {
          if (typeof event.data === 'string') {
            socket.send(event.data)
          } else if (event.data instanceof ArrayBuffer) {
            socket.send(Buffer.from(event.data))
          }
        }

        upstream.onerror = () => {
          try {
            socket.close(4002, 'upstream error')
          } catch {
            /* already closed */
          }
        }

        upstream.onclose = () => {
          try {
            socket.close()
          } catch {
            /* already closed */
          }
        }

        server.recordWsConnect()
        socket.on('message', () => {
          server.recordWsMessageReceived()
        })
        const origSend = socket.send.bind(socket)
        socket.send = ((data: unknown, ...rest: unknown[]) => {
          server.recordWsMessageSent()
          return (origSend as (...args: unknown[]) => unknown)(data, ...rest)
        }) as typeof socket.send
        socket.on('close', () => {
          server.recordWsDisconnect()
          try {
            upstream.close()
          } catch {
            /* already closed */
          }
        })
      })()
    },
  )

  // ==========================================================================
  // 7. Zhipu WebSocket — GET /ws/zhipu
  //    双向 WS 转发:客户端 ↔ 智谱 GLM WS
  // ==========================================================================

  server.get(
    '/ws/zhipu',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    (socket, request) => {
      const { token, model: qModel, api_key } = (request.query as Record<string, string>) ?? {}
      const model = qModel || 'glm-4'
      const key = api_key || process.env.ZHIPU_API_KEY

      ;(async () => {
        if (!key) {
          socket.close(4001, 'Missing ZHIPU_API_KEY')
          return
        }
        const userId = await wsAuth(token, (c, r) => socket.close(c, r))
        if (!userId) return
        if (!api_key) {
          const allowed = await isPaidChannelRequestAllowed(
            wsPaidConsentRequest(request, userId),
            'zhipu',
            model,
          )
          if (!allowed) {
            socket.send(
              JSON.stringify({
                type: 'error',
                error: paidChannelDeniedResponse('zhipu', model),
              }),
            )
            socket.close(4403, 'paid channel not authorized')
            return
          }
        }

        const wsUrl = 'wss://open.bigmodel.cn/api/paas/v4/chat/completions'
        const upstream = new WebSocket(wsUrl, {
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        })

        upstream.onopen = () => {
          upstream.send(JSON.stringify({ model, stream: true }))
          socket.on('message', (data: Buffer) => {
            const raw = data.toString()
            try {
              const msg = JSON.parse(raw) as Record<string, unknown>
              if (!msg.messages) {
                msg.messages = [{ role: 'user', content: msg.content ?? raw }]
              }
              msg.model = model
              msg.stream = true
              upstream.send(JSON.stringify(msg))
            } catch {
              upstream.send(
                JSON.stringify({ model, messages: [{ role: 'user', content: raw }], stream: true }),
              )
            }
          })
        }

        upstream.onmessage = (event) => {
          socket.send(typeof event.data === 'string' ? event.data : String(event.data))
        }

        upstream.onerror = () => {
          try {
            socket.close(4002, 'upstream error')
          } catch {
            /* already closed */
          }
        }

        upstream.onclose = () => {
          try {
            socket.close()
          } catch {
            /* already closed */
          }
        }

        server.recordWsConnect()
        socket.on('message', () => {
          server.recordWsMessageReceived()
        })
        const origSend = socket.send.bind(socket)
        socket.send = ((data: unknown, ...rest: unknown[]) => {
          server.recordWsMessageSent()
          return (origSend as (...args: unknown[]) => unknown)(data, ...rest)
        }) as typeof socket.send
        socket.on('close', () => {
          server.recordWsDisconnect()
          try {
            upstream.close()
          } catch {
            /* already closed */
          }
        })
      })()
    },
  )

  // ==========================================================================
  // 7.1 Zhipu health — GET /zhipu/health
  //    返回智谱服务探活状态(与其他 health 端点风格一致, 不依赖上游, 不需要鉴权)
  // ==========================================================================

  server.get('/zhipu/health', async (_request, reply) => {
    return reply.send({ status: 'ok', provider: 'zhipu', timestamp: Date.now() })
  })

  // ==========================================================================
  // 8. History — POST /history/create, POST /history/query,
  //              PUT /history/:chatId/mark, DELETE /history/:chatId
  //    增强版:支持 mark 文本搜索
  // ==========================================================================

  server.post('/history/create', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = historyCreateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const id = ++historyIdCounter
    const record: HistoryRecord = {
      id,
      userId: request.userId!,
      modelName: parsed.data.model_name,
      mark: parsed.data.mark ?? null,
      createTime: Date.now(),
    }
    historyStore.set(id, record)
    // F-475:写入后维持单用户/全表容量上限,其余记录顺序与字段不变。
    evictHistoryOverflow(record.userId)
    return reply.status(201).send(
      success({
        id: record.id,
        user_uuid: record.userId,
        model_name: record.modelName,
        mark: record.mark,
        create_time: new Date(record.createTime).toISOString(),
      }),
    )
  })

  server.post('/history/query', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = historyQuerySchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { model_name, search, page, limit } = parsed.data
    let items = Array.from(historyStore.values()).filter((r) => r.userId === request.userId)
    if (model_name) items = items.filter((r) => r.modelName === model_name)
    if (search) items = items.filter((r) => r.mark?.includes(search))
    items.sort((a, b) => b.createTime - a.createTime)
    const total = items.length
    const paged = items.slice((page - 1) * limit, page * limit)
    const list = paged.map((r) => ({
      id: r.id,
      user_uuid: r.userId,
      model_name: r.modelName,
      mark: r.mark,
      create_time: new Date(r.createTime).toISOString(),
    }))
    return reply.send(success({ list, total, page, pageSize: limit }))
  })

  server.put('/history/:chatId/mark', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsedParams = chatIdParam.safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, 'chatId must be integer'))
    }
    const chatId = parsedParams.data.chatId
    const parsed = historyMarkSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const record = historyStore.get(chatId)
    if (!record || record.userId !== request.userId) {
      return reply.status(404).send(error(404, 'Chat record not found'))
    }
    record.mark = parsed.data.mark
    return reply.send(
      success({
        id: record.id,
        user_uuid: record.userId,
        model_name: record.modelName,
        mark: record.mark,
        create_time: new Date(record.createTime).toISOString(),
      }),
    )
  })

  server.delete('/history/:chatId', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsedParams = chatIdParam.safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, 'chatId must be integer'))
    }
    const chatId = parsedParams.data.chatId
    const record = historyStore.get(chatId)
    if (!record || record.userId !== request.userId) {
      return reply.status(404).send(error(404, 'Chat record not found'))
    }
    historyStore.delete(chatId)
    return reply.send(success({ deleted: chatId }))
  })

  // ==========================================================================
  // 9. Agent — 聊天直连 / 工作流 / 对话管理
  // ==========================================================================

  server.post('/agent/message', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentMessageSchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const { bot_id, message, conversation_id } = parsed.data
    const body: Record<string, unknown> = {
      bot_id,
      user_id: request.userId,
      additional_messages: [{ role: 'user', content: message, content_type: 'text' }],
    }
    if (conversation_id) body.conversation_id = conversation_id
    const data = await degradedMode(
      () =>
        getBulkhead('ai-call', AI_CALL_BULKHEAD_MAX, 50).execute(() =>
          proxyJSON(
            `${AGENT_BASE()}/v3/chat`,
            { Authorization: `Bearer ${AGENT_KEY()}` },
            body,
            reply,
          ),
        ),
      null,
      () => reply.send(success({ degraded: true, message: 'AI 服务暂时不可用,请稍后重试' })),
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/message/stream', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentMessageSchema.safeParse(mergeQueryBody(request))
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const { bot_id, message, conversation_id } = parsed.data
    const body: Record<string, unknown> = {
      bot_id,
      user_id: request.userId,
      additional_messages: [{ role: 'user', content: message, content_type: 'text' }],
      stream: true,
    }
    if (conversation_id) body.conversation_id = conversation_id
    return streamSSE(
      reply,
      `${AGENT_BASE()}/v3/chat`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      body,
      60_000,
    )
  })

  server.post('/agent/conversation/create', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsedBody = agentCreateBody.safeParse(request.body)
    if (!parsedBody.success) return reply.status(400).send(error(400, 'bot_id is required'))
    const { bot_id } = parsedBody.data
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const data = await proxyJSON(
      `${AGENT_BASE()}/v1/conversation/create`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      {
        bot_id,
        user_id: request.userId,
      },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/workflow/run', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentWorkflowSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const data = await proxyJSON(
      `${AGENT_BASE()}/v1/workflow/run`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      { workflow_id: parsed.data.workflow_id, parameters: parsed.data.parameters },
      reply,
      60_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/workflow/run/stream', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentWorkflowSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    return streamSSE(
      reply,
      `${AGENT_BASE()}/v1/workflow/run`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      { workflow_id: parsed.data.workflow_id, parameters: parsed.data.parameters },
      120_000,
    )
  })

  server.post('/agent/workflow/run/resume', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentWorkflowResumeSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const data = await proxyJSON(
      `${AGENT_BASE()}/v1/workflow/run/resume`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      {
        workflow_id: parsed.data.workflow_id,
        event_id: parsed.data.event_id,
        resume_data: parsed.data.resume_data,
        interrupt_type: parsed.data.interrupt_type,
      },
      reply,
      120_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/workflow/run/resume/stream', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentWorkflowResumeSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    return streamSSE(
      reply,
      `${AGENT_BASE()}/v1/workflow/run/resume`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      {
        workflow_id: parsed.data.workflow_id,
        event_id: parsed.data.event_id,
        resume_data: parsed.data.resume_data,
        interrupt_type: parsed.data.interrupt_type,
      },
      120_000,
    )
  })

  server.post('/agent/workflow/run/history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentWorkflowHistorySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const qs = new URLSearchParams({
      workflow_id: parsed.data.workflow_id,
      execute_id: parsed.data.execute_id,
    }).toString()
    const data = await proxyGetJSON(
      `${AGENT_BASE()}/v1/workflow/run/history?${qs}`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/conversations/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentConversationListSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const qs = new URLSearchParams({
      bot_id: parsed.data.bot_id,
      user_id: parsed.data.user_id,
      page_index: String(parsed.data.page),
      page_size: String(parsed.data.size),
    }).toString()
    const data = await proxyGetJSON(
      `${AGENT_BASE()}/v1/conversation/list?${qs}`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/conversations/retrieve', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsedBody = agentRetrieveBody.safeParse(request.body)
    if (!parsedBody.success)
      return reply.status(400).send(error(400, 'conversation_id is required'))
    const { conversation_id } = parsedBody.data
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const data = await proxyGetJSON(
      `${AGENT_BASE()}/v1/conversation/retrieve?conversation_id=${encodeURIComponent(conversation_id)}`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/messages/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentMessageListSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const params: Record<string, string> = {
      conversation_id: parsed.data.conversation_id,
      page_index: String(parsed.data.page),
      page_size: String(parsed.data.size),
    }
    if (parsed.data.bot_id) params.bot_id = parsed.data.bot_id
    const qs = new URLSearchParams(params).toString()
    const data = await proxyGetJSON(
      `${AGENT_BASE()}/v1/conversation/message/list?${qs}`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })

  server.post('/agent/messages/feedback', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = agentFeedbackSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!AGENT_KEY()) return reply.status(503).send(error(503, 'Agent 服务未配置'))
    const data = await proxyJSON(
      `${AGENT_BASE()}/v1/conversation/message/feedback`,
      { Authorization: `Bearer ${AGENT_KEY()}` },
      {
        message_id: parsed.data.message_id,
        conversation_id: parsed.data.conversation_id,
        feedback_type: parsed.data.feedback_type,
        content: parsed.data.content ?? '',
      },
      reply,
      15_000,
    )
    if (data === null) return
    return reply.send(success(data))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠