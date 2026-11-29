// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具类子路由:Agent(9 端点)+ Bailian(2)+ JiMeng4(1)+ N8N(5)+ Kling(3)。
 */
import { z } from 'zod'
import { wsUpgradeRequiresCredential } from '../../plugins/ws-helpers.js'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { SignJWT } from 'jose'
import { sql } from 'drizzle-orm'
import { success, error } from '../../utils/response.js'
import { buildSchema } from '../../utils/swagger.js'
import { verifyAccessToken } from '@ihui/auth'
import { generateCompactId } from '../../utils/crypto-random.js'
// issue #71:n8n **基址**的 env 读取只有一个出口。本子路由历史上读 N8N_BASE_URL,
// 故以它为主名、N8N_DOMAIN 只作别名兜底(主名优先 ⇒ 主名在位时现网指向不变,详见
// utils/n8n-env.ts 顶部三条不可漂的写法)。
// 禁止在本文件再直接写 process.env.N8N_DOMAIN / N8N_BASE_URL。
import { readN8nBaseUrl, n8nBaseHint } from '../../utils/n8n-env.js'
// F-117:webhookPath 只允许站内相对路径;构造与复核住在唯一出口,禁止本文件再拼基址。
import { buildN8nWebhookUrl, isSafeN8nWebhookPath } from '../../utils/n8n-webhook-url.js'
import { db } from '../../db/index.js'
import { resolveAiCost, recordAiCost } from '../../plugins/ai-cost.js'
import { resolveDefaultChatModel } from '../../utils/retired-providers.js'
import {
  ensureLlmPointsBalance,
  settleLlmPointsUsage,
  DEFAULT_MAX_COMPLETION_TOKENS,
} from '../../services/ai-points-billing.js'
import {
  createVideoTask,
  findVideoTasksByUser,
  findVideoTaskById,
  updateVideoTask,
} from '../../db/video-task-queries.js'
import {
  requireAuth,
  callVendor,
  recordUsage,
  createTask,
  requireVendorKey,
  requireVendorKeys,
  fetchWithTimeout,
  volcengineSign,
  pollVolcengineTask,
  pageSizeQuery,
  botIdParam,
  tokenQuery,
  jimengBody,
  taskIdParam,
  n8nAgentStore,
  genId,
} from './_shared.js'
import { MEDIA_BASE64_BODY_LIMIT } from '../../config/body-limits.js'
import { chargeMediaPoints, ensureMediaPointsBalance } from '../../services/media-billing.js'
import { upstreamApiUrl } from '../../lib/upstream-config.js'

// 即梦视频官方参数(火山引擎 CVSync2AsyncSubmitTask:req_key/seed/video_quality/duration/aspect_ratio/i2v_align 等)
const jimengVideoBody = z.object({
  prompt: z.string().min(1),
  model: z.string().default('jimeng_t2v_l30'),
  seed: z.number().int().min(-1).max(2147483647).nullable().optional(),
  video_quality: z.string().optional(),
  duration: z.number().int().optional(),
  aspect_ratio: z.string().optional(),
  framespersecond: z.number().int().optional(),
  watermark: z.boolean().nullable().optional(),
  i2v_align: z.string().optional(),
  image_urls: z.array(z.string()).optional(),
  use_pre_llm: z.boolean().optional(),
  camera_fixed: z.boolean().optional(),
  return_url: z.boolean().optional(),
})

const videoTasksQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

// Agent v1/chat 官方参数:bot_id/user_id/additional_messages/conversation_id/auto_save_history/stream/custom_variables/parameters/extra_params
const agentChatBody = z.object({
  botId: z.string().optional(),
  user: z.string().optional(),
  messages: z.array(z.unknown()).max(100).optional(),
  additionalMessages: z.array(z.unknown()).max(100).optional(),
  conversationId: z.string().optional(),
  autoSaveHistory: z.boolean().optional(),
  stream: z.boolean().optional(),
  customVariables: z.record(z.string(), z.string()).optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
  extraParams: z.record(z.string(), z.unknown()).optional(),
})

// Agent v1/workflow/run 官方参数:workflow_id/parameters/app_id/ext(JSON字符串)/is_async/bypass_skill
const agentWorkflowRunBody = z.object({
  workflowId: z.string().optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
  appId: z.string().optional(),
  ext: z.record(z.string(), z.unknown()).optional(),
  isAsync: z.boolean().optional(),
  bypassSkill: z.boolean().optional(),
})

// 百炼应用(DashScope text-generation)官方参数:input(prompt/session_id/messages/memory/biz_params)+parameters(temperature/top_p/top_k/seed/max_tokens/stop/has_thoughts 等)
const bailianChatBody = z.object({
  prompt: z.string().optional(),
  appId: z.string().optional(),
  sessionId: z.string().optional(),
  stream: z.boolean().optional(),
  temperature: z.number().optional(),
  topP: z.number().optional(),
  topK: z.number().optional(),
  maxTokens: z.number().int().optional(),
  seed: z.number().int().optional(),
  repetitionPenalty: z.number().optional(),
  presencePenalty: z.number().optional(),
  stop: z.union([z.string(), z.array(z.string())]).optional(),
  hasThoughts: z.boolean().optional(),
  incrementalOutput: z.boolean().optional(),
  resultFormat: z.string().optional(),
  enableThinking: z.boolean().optional(),
  messages: z.array(z.unknown()).optional(),
  memory: z.record(z.string(), z.unknown()).optional(),
  bizParams: z.record(z.string(), z.unknown()).optional(),
})

/** 本子路由的 n8n 基址主名(历史名,保持其优先权;另一名字只作别名,见 utils/n8n-env.ts)。 */
const N8N_ENV_PRIMARY = 'N8N_BASE_URL' as const

const n8nWorkflowRunBody = z.object({
  workflowId: z.string().optional(),
  webhookPath: z
    .string()
    .max(2048)
    .refine(isSafeN8nWebhookPath, 'webhookPath 必须是以 / 开头的站内相对路径')
    .optional(),
  inputData: z.record(z.string(), z.unknown()).optional(),
})

const n8nAddAgentBody = z.object({
  agentName: z.string().optional(),
  agentDescription: z.string().optional(),
  connectorUserId: z.string().optional(),
  agentVariables: z.record(z.string(), z.unknown()).optional(),
  agentModel: z.string().optional(),
  agentAvatar: z.string().optional(),
})

const agentWorkflowChatBody = z.object({
  text: z.string().min(1),
  sessionId: z.string().optional(),
  projectId: z.number().optional(),
  chatId: z.string().optional(),
})

const klingIdentifyBody = z.object({
  videoId: z.string().optional(),
  videoUrl: z.string().optional(),
  callbackUrl: z.string().optional(),
})

const klingTaskCreateBody = z.object({
  sessionId: z.string().min(1),
  faceChoose: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
  externalTaskId: z.string().optional(),
  callbackUrl: z.string().optional(),
  voiceId: z.string().optional(),
  voiceSpeed: z.number().optional(),
  voiceVolume: z.number().optional(),
  voiceLanguage: z.string().optional(),
})

const n8nAddAgentDbBody = z.object({
  agentName: z.string().min(1),
  agentDescription: z.string().min(1),
  connectorUserId: z.string().min(1),
  agentVariables: z.record(z.string(), z.unknown()).optional(),
  agentModel: z.string().min(1),
  agentAvatar: z.string().optional(),
})

export const toolsVendorRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers.upgrade === 'websocket') return
    if (!(await requireAuth(request, reply))) return
  })

  // ==========================================================================
  // 7. Agent(智能体)— 8 端点
  // ==========================================================================

  // POST /agent/chat
  server.post(
    '/agent/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Agent 对话',
        description: '代理调用 Agent v1/chat 接口进行智能体对话',
        tags: ['AI', 'Agent'],
        body: agentChatBody,
      }),
    },
    async (request, reply) => {
      const body = agentChatBody.parse(request.body)
      // camelCase → Agent 官方 snake_case 组装
      const payload: Record<string, unknown> = {}
      if (body.botId) payload.bot_id = body.botId
      if (body.user) payload.user_id = body.user
      const msgs = body.additionalMessages ?? body.messages
      if (msgs) payload.additional_messages = msgs
      if (body.conversationId) payload.conversation_id = body.conversationId
      if (body.autoSaveHistory !== undefined) payload.auto_save_history = body.autoSaveHistory
      if (body.stream !== undefined) payload.stream = body.stream
      if (body.customVariables) payload.custom_variables = body.customVariables
      if (body.parameters) payload.parameters = body.parameters
      if (body.extraParams) payload.extra_params = body.extraParams
      const data = await callVendor('agent', upstreamApiUrl('/v1/chat'), reply, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // POST /agent/bot/create
  server.post(
    '/agent/bot/create',
    {
      schema: buildSchema({
        summary: 'Agent 创建智能体',
        description: '代理调用 Agent v1/bot/create 接口创建智能体(透传请求体)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const data = await callVendor('agent', upstreamApiUrl('/v1/bot/create'), reply, {
        method: 'POST',
        body: JSON.stringify(request.body),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // POST /agent/bot/update
  server.post(
    '/agent/bot/update',
    {
      schema: buildSchema({
        summary: 'Agent 更新智能体',
        description: '代理调用 Agent v1/bot/update 接口更新智能体(透传请求体)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const data = await callVendor('agent', upstreamApiUrl('/v1/bot/update'), reply, {
        method: 'POST',
        body: JSON.stringify(request.body),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // POST /agent/bot/delete
  server.post(
    '/agent/bot/delete',
    {
      schema: buildSchema({
        summary: 'Agent 删除智能体',
        description: '代理调用 Agent v1/bot/delete 接口删除智能体(透传请求体)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const data = await callVendor('agent', upstreamApiUrl('/v1/bot/delete'), reply, {
        method: 'POST',
        body: JSON.stringify(request.body),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // GET /agent/bots
  server.get(
    '/agent/bots',
    {
      schema: buildSchema({
        summary: 'Agent 智能体列表',
        description: '代理调用 Agent v1/bots/list 接口获取智能体列表(支持 page_size)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const query = pageSizeQuery.parse(request.query)
      const data = await callVendor(
        'agent',
        upstreamApiUrl(`/v1/bots/list?${new URLSearchParams({ page_size: query.page_size ?? '20' })}`),
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  // GET /agent/bots/:botId
  server.get(
    '/agent/bots/:botId',
    {
      schema: buildSchema({
        summary: 'Agent 智能体详情',
        description: '代理调用 Agent v1/bot/get_online_info 接口获取智能体在线信息',
        tags: ['AI', 'Agent'],
        params: botIdParam,
      }),
    },
    async (request, reply) => {
      const { botId } = botIdParam.parse(request.params)
      const data = await callVendor(
        'agent',
        upstreamApiUrl(`/v1/bot/get_online_info?bot_id=${encodeURIComponent(botId)}`),
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  // POST /agent/workflow/run
  server.post(
    '/agent/workflow/run',
    {
      schema: buildSchema({
        summary: 'Agent 工作流运行',
        description: '代理调用 Agent v1/workflow/run 接口运行指定工作流',
        tags: ['AI', 'Agent'],
        body: agentWorkflowRunBody,
      }),
    },
    async (request, reply) => {
      const body = agentWorkflowRunBody.parse(request.body)
      const payload: Record<string, unknown> = {
        workflow_id: body.workflowId,
        parameters: body.parameters,
      }
      if (body.appId) payload.app_id = body.appId
      if (body.ext) payload.ext = JSON.stringify(body.ext)
      if (body.isAsync !== undefined) payload.is_async = body.isAsync
      if (body.bypassSkill !== undefined) payload.bypass_skill = body.bypassSkill
      const data = await callVendor('agent', upstreamApiUrl('/v1/workflow/run'), reply, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // GET /agent/workflows
  server.get(
    '/agent/workflows',
    {
      schema: buildSchema({
        summary: 'Agent 工作流列表',
        description: '代理调用 Agent v1/workflows/list 接口获取工作流列表',
        tags: ['AI', 'Agent'],
      }),
    },
    async (_request, reply) => {
      const data = await callVendor('agent', upstreamApiUrl('/v1/workflows/list'), reply, {
        method: 'GET',
      })
      if (data === null) return
      return reply.send(success(data))
    },
  )

  // POST /agent/knowledge/upload
  server.post(
    '/agent/knowledge/upload',
    {
      schema: buildSchema({
        summary: 'Agent 知识库文档上传',
        description: '代理调用 Agent v1/knowledge/document/create 接口上传知识库文档(透传请求体)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const data = await callVendor(
        'agent',
        upstreamApiUrl('/v1/knowledge/document/create'),
        reply,
        { method: 'POST', body: JSON.stringify(request.body) },
      )
      if (data === null) return
      recordUsage(request.userId!, 'agent')
      return reply.send(success(data))
    },
  )

  // GET /agent/knowledge/list
  server.get(
    '/agent/knowledge/list',
    {
      schema: buildSchema({
        summary: 'Agent 知识库列表',
        description: '代理调用 Agent v1/knowledge/list 接口获取知识库列表(支持 page_size)',
        tags: ['AI', 'Agent'],
      }),
    },
    async (request, reply) => {
      const query = pageSizeQuery.parse(request.query)
      const data = await callVendor(
        'agent',
        upstreamApiUrl(`/v1/knowledge/list?${new URLSearchParams({ page_size: query.page_size ?? '20' })}`),
        reply,
        { method: 'GET' },
      )
      if (data === null) return
      return reply.send(success(data))
    },
  )

  // ==========================================================================
  // 8. Bailian(百炼/阿里云)— 2 端点
  // ==========================================================================

  // POST /bailian/chat — 百炼应用对话(支持流式收集)
  server.post(
    '/bailian/chat',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: '百炼应用对话',
        description: '代理调用百炼 text-generation/generation 接口进行应用对话(支持流式收集)',
        tags: ['AI', 'Bailian'],
        body: bailianChatBody,
      }),
    },
    async (request, reply) => {
      const body = bailianChatBody.parse(request.body)
      if (!body.prompt) return reply.status(400).send(error(400, 'prompt 为必填'))
      const key = requireVendorKey('bailian', reply)
      if (!key) return
      const appId = body.appId ?? process.env.BAILIAN_APP_ID
      if (!appId) return reply.status(400).send(error(400, '百炼应用ID 未配置(BAILIAN_APP_ID)'))
      const input: Record<string, unknown> = { prompt: body.prompt }
      if (body.sessionId) input.session_id = body.sessionId
      if (body.messages) input.messages = body.messages
      if (body.memory) input.memory = body.memory
      if (body.bizParams) input.biz_params = body.bizParams
      const parameters: Record<string, unknown> = {}
      if (body.temperature !== undefined) parameters.temperature = body.temperature
      if (body.topP !== undefined) parameters.top_p = body.topP
      if (body.topK !== undefined) parameters.top_k = body.topK
      if (body.maxTokens !== undefined) parameters.max_tokens = body.maxTokens
      if (body.seed !== undefined) parameters.seed = body.seed
      if (body.repetitionPenalty !== undefined)
        parameters.repetition_penalty = body.repetitionPenalty
      if (body.presencePenalty !== undefined) parameters.presence_penalty = body.presencePenalty
      if (body.stop !== undefined) parameters.stop = body.stop
      if (body.hasThoughts !== undefined) parameters.has_thoughts = body.hasThoughts
      if (body.resultFormat) parameters.result_format = body.resultFormat
      if (body.enableThinking !== undefined) parameters.enable_thinking = body.enableThinking
      if (body.stream) parameters.incremental_output = body.incrementalOutput ?? true
      else if (body.incrementalOutput !== undefined)
        parameters.incremental_output = body.incrementalOutput
      const payload: Record<string, unknown> = {
        model: appId,
        input,
        parameters,
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      }
      if (body.stream) {
        headers['X-DashScope-SSE'] = 'enable'
        payload.stream = true
      }
      try {
        const resp = await fetchWithTimeout(
          'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
          { method: 'POST', headers, body: JSON.stringify(payload) },
          120_000,
        )
        if (!resp.ok) {
          const errData = await resp.json().catch(() => ({}))
          return reply
            .status(502)
            .send(
              error(502, `百炼调用失败: ${resp.status} ${JSON.stringify(errData).slice(0, 500)}`),
            )
        }
        if (body.stream && resp.headers.get('content-type')?.includes('text/event-stream')) {
          const text = await resp.text()
          const chunks: string[] = []
          for (const line of text.split('\n')) {
            if (!line.startsWith('data:')) continue
            try {
              const chunk = JSON.parse(line.slice(5).trim())?.output?.text ?? ''
              if (chunk) chunks.push(chunk)
            } catch {
              /* skip */
            }
          }
          recordUsage(request.userId!, 'bailian')
          return reply.send(success({ reply: chunks.join(''), chunks, appId }))
        }
        const data = (await resp.json()) as Record<string, unknown>
        const output = data.output as Record<string, unknown> | undefined
        recordUsage(request.userId!, 'bailian')
        return reply.send(
          success({
            reply: output?.text ?? '',
            sessionId: output?.session_id ?? body.sessionId,
            appId,
            usage: data.usage ?? {},
          }),
        )
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `百炼调用异常: ${msg}`))
      }
    },
  )

  // WS /bailian/ws — 百炼应用流式对话(WebSocket)
  server.get(
    '/bailian/ws',
    {
      websocket: true,
      preValidation: wsUpgradeRequiresCredential(),
      schema: buildSchema({
        summary: '百炼流式对话(WebSocket)',
        description: 'WebSocket 流式对话,通过 query token 自行校验,推送 chunk/completed/error 事件',
        tags: ['AI', 'Bailian'],
        querystring: tokenQuery,
        auth: false,
      }),
    },
    (socket, request) => {
      const { token } = tokenQuery.parse(request.query)
      if (!token) {
        socket.close(4001, '缺少 token')
        return
      }
      void (async () => {
        let userId: string
        try {
          userId = (await verifyAccessToken(token)).userId
        } catch {
          socket.close(4003, 'token 无效')
          return
        }
        socket.on('message', async (data: Buffer) => {
          try {
            const req = JSON.parse(data.toString()) as {
              app_id?: string
              prompt?: string
              session_id?: string
            }
            const appId = req.app_id ?? process.env.BAILIAN_APP_ID
            if (!appId) {
              socket.send(JSON.stringify({ event: 'error', message: '缺少 app_id' }))
              return
            }
            if (!req.prompt) {
              socket.send(JSON.stringify({ event: 'error', message: '缺少 prompt' }))
              return
            }
            const key = process.env.BAILIAN_API_KEY ?? process.env.DASHSCOPE_API_KEY
            if (!key) {
              socket.send(JSON.stringify({ event: 'error', message: 'API Key 未配置' }))
              return
            }
            const input: Record<string, unknown> = { prompt: req.prompt }
            if (req.session_id) input.session_id = req.session_id
            const resp = await fetchWithTimeout(
              'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${key}`,
                  'X-DashScope-SSE': 'enable',
                },
                body: JSON.stringify({
                  model: appId,
                  input,
                  parameters: { incremental_output: true },
                  stream: true,
                }),
              },
              120_000,
            )
            if (!resp.ok) {
              socket.send(
                JSON.stringify({ event: 'error', message: `百炼调用失败: ${resp.status}` }),
              )
              return
            }
            const text = await resp.text()
            let fullText = ''
            let sessionId = req.session_id
            for (const line of text.split('\n')) {
              if (!line.startsWith('data:')) continue
              try {
                const obj = JSON.parse(line.slice(5).trim())
                const chunk = obj?.output?.text ?? ''
                if (chunk) {
                  fullText += chunk
                  socket.send(JSON.stringify({ event: 'chunk', data: chunk }))
                }
                if (obj?.output?.session_id) sessionId = obj.output.session_id
              } catch {
                /* skip */
              }
            }
            recordUsage(userId, 'bailian')
            socket.send(
              JSON.stringify({ event: 'completed', full_text: fullText, session_id: sessionId }),
            )
          } catch (e) {
            socket.send(JSON.stringify({ event: 'error', message: (e as Error).message }))
          }
        })
      })()
    },
  )

  // ==========================================================================
  // 9. JiMeng4(即梦/字节AI绘画)— 1 端点
  // ==========================================================================

  // POST /jimeng4/image — 即梦4.0 文生图(异步提交+轮询)
  server.post(
    '/jimeng4/image',
    {
      schema: buildSchema({
        summary: '即梦 4.0 文生图',
        description: '代理调用火山引擎 CVSync2AsyncSubmitTask 提交即梦 v40 文生图任务并轮询结果',
        tags: ['AI', 'JiMeng4'],
        body: jimengBody,
      }),
    },
    async (request, reply) => {
      const body = jimengBody.parse(request.body)
      if (!body.prompt) return reply.status(400).send(error(400, 'prompt 为必填'))
      const keys = requireVendorKeys('jimeng4', reply)
      if (!keys) return
      if (!(await ensureMediaPointsBalance(request, reply, 'jimeng4', 'image', 1))) return
      const submitBody: Record<string, unknown> = {
        req_key: 'jimeng_t2i_v40',
        prompt: body.prompt,
        return_url: true,
      }
      if (body.width) submitBody.width = body.width
      if (body.height) submitBody.height = body.height
      if (body.seed !== null && body.seed !== undefined) submitBody.seed = body.seed
      try {
        const signed = volcengineSign(
          { Action: 'CVSync2AsyncSubmitTask', Version: '2022-08-31' },
          submitBody,
          keys.key,
          keys.secret,
        )
        const resp = await fetchWithTimeout(
          signed.url,
          { method: 'POST', headers: signed.headers, body: signed.body },
          120_000,
        )
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
        if (!resp.ok)
          return reply
            .status(502)
            .send(error(502, `即梦调用失败: ${resp.status} ${JSON.stringify(data).slice(0, 500)}`))
        const dataBlock = data.data as Record<string, unknown> | undefined
        const taskId = dataBlock?.task_id as string | undefined
        if (!taskId) return reply.status(502).send(error(502, '即梦未返回 task_id'))
        const final = await pollVolcengineTask(
          keys.key,
          keys.secret,
          'jimeng_t2i_v40',
          taskId,
          reply,
        )
        if (!final) return
        const finalData = final.data as Record<string, unknown> | undefined
        const imageUrls: string[] = Array.isArray(finalData?.image_urls)
          ? (finalData!.image_urls as string[])
          : []
        recordUsage(request.userId!, 'jimeng4')
        await chargeMediaPoints(request, 'jimeng4', 'image', 1, `jimeng4-image:${request.id}`)
        return reply.send(success({ image_urls: imageUrls, request_id: data.request_id }))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `即梦调用异常: ${msg}`))
      }
    },
  )

  // POST /jimeng4/video — 即梦文生视频(异步提交,落库 videoGenerationTasks)
  server.post(
    '/jimeng4/video',
    {
      schema: buildSchema({
        summary: '即梦文生视频',
        description: '代理调用火山引擎 CVSync2AsyncSubmitTask 提交即梦 t2v 文生视频任务并落库',
        tags: ['AI', 'JiMeng4'],
        body: jimengVideoBody,
      }),
    },
    async (request, reply) => {
      const body = jimengVideoBody.parse(request.body)
      const keys = requireVendorKeys('jimeng4', reply)
      if (!keys) return
      const billingUnits = Math.max(1, body.duration ?? 5)
      if (!(await ensureMediaPointsBalance(request, reply, body.model, 'video', billingUnits)))
        return
      const submitBody: Record<string, unknown> = {
        req_key: body.model,
        prompt: body.prompt,
        return_url: body.return_url ?? true,
      }
      if (body.seed !== null && body.seed !== undefined) submitBody.seed = body.seed
      if (body.video_quality) submitBody.video_quality = body.video_quality
      if (body.duration !== undefined) submitBody.duration = body.duration
      if (body.aspect_ratio) submitBody.aspect_ratio = body.aspect_ratio
      if (body.framespersecond !== undefined) submitBody.framespersecond = body.framespersecond
      if (body.watermark !== null && body.watermark !== undefined)
        submitBody.watermark = body.watermark
      if (body.i2v_align) submitBody.i2v_align = body.i2v_align
      if (body.image_urls?.length) submitBody.image_urls = body.image_urls
      if (body.use_pre_llm !== undefined) submitBody.use_pre_llm = body.use_pre_llm
      if (body.camera_fixed !== undefined) submitBody.camera_fixed = body.camera_fixed
      try {
        const signed = volcengineSign(
          { Action: 'CVSync2AsyncSubmitTask', Version: '2022-08-31' },
          submitBody,
          keys.key,
          keys.secret,
        )
        const resp = await fetchWithTimeout(
          signed.url,
          { method: 'POST', headers: signed.headers, body: signed.body },
          120_000,
        )
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
        if (!resp.ok)
          return reply
            .status(502)
            .send(
              error(502, `即梦视频调用失败: ${resp.status} ${JSON.stringify(data).slice(0, 500)}`),
            )
        const dataBlock = data.data as Record<string, unknown> | undefined
        const volcTaskId = dataBlock?.task_id as string | undefined
        if (!volcTaskId) return reply.status(502).send(error(502, '即梦视频未返回 task_id'))
        const row = await createVideoTask({
          taskId: volcTaskId,
          userUuid: request.userId!,
          status: 'accepted',
          message: body.prompt,
          result: JSON.stringify({ req_key: body.model }),
        })
        recordUsage(request.userId!, 'jimeng4')
        await chargeMediaPoints(
          request,
          body.model,
          'video',
          billingUnits,
          `jimeng4-video:${request.id}`,
        )
        return reply.send(success({ taskId: row.id, status: 'accepted' }))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `即梦视频调用异常: ${msg}`))
      }
    },
  )

  // GET /jimeng4/video/tasks — 当前用户视频任务列表
  server.get(
    '/jimeng4/video/tasks',
    {
      schema: buildSchema({
        summary: '即梦视频任务列表',
        description: '返回当前用户的视频生成任务(分页,按创建时间倒序)',
        tags: ['AI', 'JiMeng4'],
        querystring: videoTasksQuery,
      }),
    },
    async (request, reply) => {
      const query = videoTasksQuery.parse(request.query)
      const { list, total } = await findVideoTasksByUser(request.userId!, {
        page: query.page,
        pageSize: query.pageSize,
      })
      return reply.send(success({ list, total, page: query.page, pageSize: query.pageSize }))
    },
  )

  // GET /jimeng4/video/tasks/:taskId — 任务详情(主动同步火山引擎状态)
  server.get(
    '/jimeng4/video/tasks/:taskId',
    {
      schema: buildSchema({
        summary: '即梦视频任务详情',
        description: '按 id 查询任务,若未完成则单次查询火山引擎最新状态并更新 DB',
        tags: ['AI', 'JiMeng4'],
        params: taskIdParam,
      }),
    },
    async (request, reply) => {
      const { taskId } = taskIdParam.parse(request.params)
      const task = await findVideoTaskById(taskId, request.userId!)
      if (!task) return reply.status(404).send(error(404, '任务不存在'))
      if (task.status !== 'success' && task.status !== 'failed') {
        const keys = requireVendorKeys('jimeng4', reply)
        if (keys) {
          // 轮询 req_key 必须与提交时一致:优先读取落库的 req_key,缺省 jimeng_t2v_l30
          let pollReqKey = 'jimeng_t2v_l30'
          try {
            const stored = task.result ? (JSON.parse(task.result) as { req_key?: string }) : null
            if (stored?.req_key) pollReqKey = stored.req_key
          } catch {
            /* result 非 JSON 时用默认 */
          }
          try {
            const signed = volcengineSign(
              { Action: 'CVSync2AsyncGetResult', Version: '2022-08-31' },
              { req_key: pollReqKey, task_id: task.taskId },
              keys.key,
              keys.secret,
            )
            const resp = await fetchWithTimeout(
              signed.url,
              { method: 'POST', headers: signed.headers, body: signed.body },
              60_000,
            )
            const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
            const dataBlock = data.data as Record<string, unknown> | undefined
            const remoteStatus = dataBlock?.status as string | undefined
            if (remoteStatus === 'done') {
              const videoUrls: string[] = Array.isArray(dataBlock?.video_urls)
                ? (dataBlock!.video_urls as string[])
                : Array.isArray(dataBlock?.resp_data)
                  ? (dataBlock!.resp_data as string[])
                  : []
              const updated = await updateVideoTask(task.id.toString(), {
                status: 'success',
                result: JSON.stringify({ video_urls: videoUrls, raw: dataBlock ?? {} }),
              })
              return reply.send(success({ task: updated }))
            }
            if (remoteStatus === 'not_found' || (data.code && Number(data.code) !== 0)) {
              const updated = await updateVideoTask(task.id.toString(), {
                status: 'failed',
                message: (data.message as string) || '火山引擎任务异常',
              })
              return reply.send(success({ task: updated }))
            }
            const updated = await updateVideoTask(task.id.toString(), {
              status: 'running',
              message: remoteStatus || 'processing',
            })
            return reply.send(success({ task: updated }))
          } catch (e) {
            return reply.send(success({ task, warning: `状态同步失败: ${(e as Error).message}` }))
          }
        }
      }
      return reply.send(success({ task }))
    },
  )

  // ==========================================================================
  // 10. N8N(工作流平台)— 2 端点(workflows 列表/创建已迁 n8n-proxy,2026-10-02)
  // ==========================================================================

  // POST /n8n/workflow/run — 运行N8N工作流
  server.post(
    '/n8n/workflow/run',
    {
      schema: buildSchema({
        summary: 'N8N 工作流运行',
        description: '按 workflowId 激活或按 webhookPath 触发 N8N 工作流运行',
        tags: ['AI', 'N8N'],
        body: n8nWorkflowRunBody,
      }),
    },
    async (request, reply) => {
      const body = n8nWorkflowRunBody.parse(request.body)
      // issue #71:基址经唯一出口读两个名字(N8N_BASE_URL 主名 / N8N_DOMAIN 别名)。
      // 这一条的 key 走 requireVendorKey(厂商配置),不是 N8N_API_KEY,所以文案只提基址。
      const base = readN8nBaseUrl(N8N_ENV_PRIMARY)
      if (!base) return reply.status(503).send(error(503, `${n8nBaseHint(N8N_ENV_PRIMARY)} 未配置`))
      // origin 已在唯一出口里去过尾斜杠并补好 scheme,这里不得再各自 replace。
      const key = requireVendorKey('n8n', reply)
      if (!key) return
      let url: string
      try {
        url = body.workflowId
          ? `${base.origin}/api/v1/workflows/${encodeURIComponent(body.workflowId)}/activate`
          : buildN8nWebhookUrl(base.origin, body.webhookPath)
      } catch (e) {
        return reply.status(400).send(error(400, (e as Error).message))
      }
      try {
        const resp = await fetchWithTimeout(
          url,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-N8N-API-KEY': key },
            body: JSON.stringify(body.inputData ?? {}),
          },
          120_000,
        )
        const data = (await resp.json().catch(() => ({ raw_response: '' }))) as unknown
        if (!resp.ok) return reply.status(502).send(error(502, `N8N 调用失败: ${resp.status}`))
        recordUsage(request.userId!, 'n8n')
        return reply.send(success(data))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `N8N 调用异常: ${msg}`))
      }
    },
  )

  // POST /n8n/addAgent — 通过N8N新增智能体(内存存储)
  server.post(
    '/n8n/addAgent',
    {
      schema: buildSchema({
        summary: 'N8N 新增智能体(内存)',
        description: '通过 N8N 接口新增智能体并写入内存存储,返回 agent_id',
        tags: ['AI', 'N8N'],
        body: n8nAddAgentBody,
      }),
    },
    async (request, reply) => {
      const body = n8nAddAgentBody.parse(request.body)
      if (!body.agentName || !body.connectorUserId)
        return reply.status(400).send(error(400, 'agentName 和 connectorUserId 为必填'))
      // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成 n8n agentId
      // 风险:Math.random 可预测 → 攻击者可枚举其他用户/工作流 agent ID → 越权访问
      const agentId = generateCompactId('n8n')
      n8nAgentStore.set(agentId, {
        agentId,
        agentName: body.agentName,
        agentDescription: body.agentDescription ?? '',
        connectorUserId: body.connectorUserId,
        agentVariables: body.agentVariables ?? {},
        agentModel: body.agentModel ?? '',
        agentAvatar: body.agentAvatar ?? '',
        source: 'n8n',
        publishStatus: 'pending',
        createdAt: Date.now(),
      })
      recordUsage(request.userId!, 'n8n')
      return reply.send(success({ agent_id: agentId }))
    },
  )

  // ==========================================================================
  // 11. Agent workflow + WebSocket 推送 + AI 积分计费
  // ==========================================================================

  // POST /agent/workflow/chat
  server.post(
    '/agent/workflow/chat',
    {
      schema: buildSchema({
        summary: 'Agent 工作流对话',
        description: '通过 Agent workflow 进行对话,推送通知 + 写入历史 + AI 积分计费',
        tags: ['AI', 'Agent'],
        body: agentWorkflowChatBody,
      }),
    },
    async (request, reply) => {
      const body = agentWorkflowChatBody.parse(request.body)
      const userId = request.userId!
      const agentWorkflowUrl = process.env.AGENT_WORKFLOW_URL
      const agentWorkflowToken = process.env.AGENT_WORKFLOW_TOKEN
      if (!agentWorkflowUrl || !agentWorkflowToken)
        return reply
          .status(503)
          .send(error(503, 'Agent workflow 未配置(AGENT_WORKFLOW_URL/AGENT_WORKFLOW_TOKEN)'))
      const chatId = body.chatId ?? genId('agent')
      const sessionId = body.sessionId ?? genId('session')
      const projectId = body.projectId ?? 0
      // Agent 的定价模型只用于积分/成本换算;上游工作流本身不变。
      const pricingModel = process.env.AGENT_PRICING_MODEL?.trim() || resolveDefaultChatModel()
      const promptEstimate = Math.ceil(body.text.length / 4)
      const agentBillingReference = `agent:${request.id ?? chatId}`
      if (
        !(await ensureLlmPointsBalance(
          request,
          reply,
          pricingModel,
          promptEstimate,
          DEFAULT_MAX_COMPLETION_TOKENS,
          { source: 'agent_workflow_chat', referenceId: agentBillingReference },
        ))
      )
        return
      try {
        server.pushNotification(userId, {
          type: 'agent_workflow',
          event: 'user',
          chatId,
          status: 'run',
          message: [{ type: 'text', text: body.text, role: 'user' }],
        })
      } catch {
        /* 推送失败不阻塞 */
      }
      let answerContent = ''
      try {
        const resp = await fetchWithTimeout(
          agentWorkflowUrl,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${agentWorkflowToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              content: { query: { prompt: [{ type: 'text', content: { text: body.text } }] } },
              type: 'query',
              session_id: sessionId,
              project_id: projectId,
            }),
          },
          120_000,
        )
        if (!resp.ok) {
          const errText = await resp.text().catch(() => '')
          return reply
            .status(502)
            .send(error(502, `Agent workflow 失败: ${resp.status} ${errText.slice(0, 200)}`))
        }
        const text = await resp.text()
        for (const line of text.split('\n')) {
          if (!line.trim()) continue
          try {
            const data = JSON.parse(line) as Record<string, unknown>
            const content = data.content as Record<string, unknown> | undefined
            if (content && typeof content.answer === 'string') answerContent += content.answer
          } catch {
            answerContent += line
          }
        }
        try {
          server.pushNotification(userId, {
            type: 'agent_workflow',
            event: 'chat_result',
            chatId,
            status: 'stop',
            message: [{ type: 'text', text: answerContent }],
          })
        } catch {
          /* ignore */
        }
        // 2026-11-26: 用户积分按倍率扣,平台成本单独记 ai_cost_records。
        const promptTokens = Math.ceil(body.text.length / 4)
        const completionTokens = Math.ceil(answerContent.length / 4)
        try {
          const actual = await resolveAiCost({
            model: pricingModel,
            promptTokens,
            completionTokens,
          })
          await recordAiCost({
            userId,
            model: pricingModel,
            provider: pricingModel.includes('/') ? pricingModel.split('/')[0]! : 'unknown',
            promptTokens,
            completionTokens,
            totalTokens: promptTokens + completionTokens,
            requestType: 'agent_workflow_chat',
            // 同一 Agent 计费引用只落一条成本;重试/重放不双记。
            idempotencyKey: `llm_cost:${agentBillingReference}`,
            cost: Math.ceil(actual.cost),
            currency: actual.currency,
          })
        } catch {
          /* 成本记账失败不阻塞 */
        }
        try {
          const settlement = await settleLlmPointsUsage({
            userId,
            modelId: pricingModel,
            promptTokens,
            completionTokens,
            source: 'agent_workflow_chat',
            description: 'Agent 工作流对话',
            referenceId: agentBillingReference,
            holdReferenceId: agentBillingReference,
          })
          if (settlement.shortfall > 0) {
            request.log.warn(
              { userId, chatId, points: settlement.quote.points, deducted: settlement.deducted },
              'Agent workflow 积分不足,已部分扣费',
            )
          }
        } catch {
          /* 积分结算失败不阻塞 */
        }
        try {
          await db.execute(sql`
          INSERT INTO agent_chat_history (uuid, bot_id, conversation_id, problem, answer, chat_id, created_at)
          VALUES (${userId}, 'agent_workflow', ${sessionId}, ${body.text}, ${answerContent}, ${chatId}, now())
          ON CONFLICT DO NOTHING
        `)
        } catch {
          /* 表不存在时忽略 */
        }
        recordUsage(userId, 'agent')
        return reply.send(success({ answer: answerContent, chatId, sessionId }))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `Agent workflow 异常: ${msg}`))
      }
    },
  )

  // ==========================================================================
  // 12. Kling AI 视频代理
  // ==========================================================================

  const KLING_BASE_URL = 'https://api-beijing.klingai.com'

  // F-119:Kling 任务归属 + 按任务幂等扣费(与 taskStore 同进程生命周期)。
  const klingTaskOwners = new Map<string, { userId: string; createdAt: number; charged: boolean }>()
  const KLING_TASK_TTL_MS = 24 * 60 * 60_000
  const KLING_TASK_MAX = 2_000

  function rememberKlingTask(taskId: string, userId: string): void {
    const now = Date.now()
    for (const [id, rec] of klingTaskOwners) {
      if (now - rec.createdAt > KLING_TASK_TTL_MS) klingTaskOwners.delete(id)
    }
    if (klingTaskOwners.size >= KLING_TASK_MAX) {
      const oldest = [...klingTaskOwners.entries()].sort(
        (a, b) => a[1].createdAt - b[1].createdAt,
      )[0]
      if (oldest) klingTaskOwners.delete(oldest[0])
    }
    klingTaskOwners.set(taskId, { userId, createdAt: now, charged: false })
  }

  async function klingJwt(): Promise<string | null> {
    const ak = process.env.KLING_ACCESS_KEY
    const sk = process.env.KLING_SECRET_KEY
    if (!ak || !sk) return null
    const now = Math.floor(Date.now() / 1000)
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', kid: ak })
      .setIssuer(ak)
      .setExpirationTime(now + 1800)
      .setNotBefore(now - 5)
      .sign(new TextEncoder().encode(sk))
  }

  // POST /kling/identify
  server.post(
    '/kling/identify',
    {
      bodyLimit: MEDIA_BASE64_BODY_LIMIT,
      schema: buildSchema({
        summary: 'Kling 人脸识别',
        description:
          '代理调用 Kling v1/videos/identify-face 接口进行视频人脸识别(videoId/videoUrl 二选一)',
        tags: ['AI', 'Kling'],
        body: klingIdentifyBody,
      }),
    },
    async (request, reply) => {
      const body = klingIdentifyBody
        .refine((d) => Boolean(d.videoId) !== Boolean(d.videoUrl), {
          message: 'videoId 和 videoUrl 必须二选一',
        })
        .parse(request.body)
      const jwt = await klingJwt()
      if (!jwt)
        return reply
          .status(503)
          .send(error(503, 'Kling 服务未配置(KLING_ACCESS_KEY/KLING_SECRET_KEY)'))
      if (!(await ensureMediaPointsBalance(request, reply, 'kling-identify', 'video', 1))) return
      const reqBody: Record<string, unknown> = body.videoId
        ? { video_id: body.videoId }
        : { video_url: body.videoUrl }
      if (body.callbackUrl) reqBody.callback_url = body.callbackUrl
      try {
        const resp = await fetchWithTimeout(
          `${KLING_BASE_URL}/v1/videos/identify-face`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody),
          },
          120_000,
        )
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
        if (!resp.ok || data.code !== 0)
          return reply
            .status(502)
            .send(error(502, `Kling 人脸识别失败: ${data.message ?? resp.status}`))
        recordUsage(request.userId!, 'kling')
        await chargeMediaPoints(
          request,
          'kling-identify',
          'video',
          1,
          `kling-identify:${request.id}`,
        )
        return reply.send(success(data.data ?? {}))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `Kling 调用异常: ${msg}`))
      }
    },
  )

  // POST /kling/task/create
  server.post(
    '/kling/task/create',
    {
      schema: buildSchema({
        summary: 'Kling 任务创建',
        description: '代理调用 Kling v1/videos/advanced-lip-sync 接口创建对口型任务',
        tags: ['AI', 'Kling'],
        body: klingTaskCreateBody,
      }),
    },
    async (request, reply) => {
      const body = klingTaskCreateBody.parse(request.body)
      const jwt = await klingJwt()
      if (!jwt) return reply.status(503).send(error(503, 'Kling 服务未配置'))
      if (!(await ensureMediaPointsBalance(request, reply, 'kling-lip-sync', 'video', 5))) return
      const createBody: Record<string, unknown> = {
        session_id: body.sessionId,
        face_choose: body.faceChoose,
      }
      if (body.externalTaskId) createBody.external_task_id = body.externalTaskId
      if (body.callbackUrl) createBody.callback_url = body.callbackUrl
      if (body.voiceId) createBody.voice_id = body.voiceId
      if (body.voiceSpeed !== undefined) createBody.voice_speed = body.voiceSpeed
      if (body.voiceVolume !== undefined) createBody.voice_volume = body.voiceVolume
      if (body.voiceLanguage) createBody.voice_language = body.voiceLanguage
      try {
        const resp = await fetchWithTimeout(
          `${KLING_BASE_URL}/v1/videos/advanced-lip-sync`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(createBody),
          },
          120_000,
        )
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
        if (!resp.ok || data.code !== 0)
          return reply
            .status(502)
            .send(error(502, `Kling 任务创建失败: ${data.message ?? resp.status}`))
        const taskData = (data.data as Record<string, unknown> | undefined) ?? {}
        const taskId = taskData.task_id as string | undefined
        if (!taskId) return reply.status(502).send(error(502, 'Kling 未返回 task_id'))
        const task = createTask(request.userId!, 'kling', 'lip-sync', { taskId })
        rememberKlingTask(taskId, request.userId!)
        recordUsage(request.userId!, 'kling')
        return reply.send(success({ taskId, internalTaskId: task.taskId, status: 'pending' }))
      } catch (e) {
        const msg = (e as Error).name === 'AbortError' ? '请求超时' : (e as Error).message
        return reply.status(502).send(error(502, `Kling 调用异常: ${msg}`))
      }
    },
  )

  // GET /kling/task/query/:taskId
  server.get(
    '/kling/task/query/:taskId',
    {
      schema: buildSchema({
        summary: 'Kling 任务查询',
        description: '按 taskId 查询 Kling 对口型任务状态,成功时扣除 token',
        tags: ['AI', 'Kling'],
        params: taskIdParam,
      }),
    },
    async (request, reply) => {
      const { taskId } = taskIdParam.parse(request.params)
      const owner = klingTaskOwners.get(taskId)
      if (!owner || owner.userId !== request.userId) {
        return reply.status(404).send(error(404, '任务不存在或不属于当前用户'))
      }
      const jwt = await klingJwt()
      if (!jwt) return reply.status(503).send(error(503, 'Kling 服务未配置'))
      try {
        const resp = await fetchWithTimeout(
          `${KLING_BASE_URL}/v1/videos/advanced-lip-sync/${encodeURIComponent(taskId)}`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
          },
          60_000,
        )
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>
        if (!resp.ok) return reply.status(502).send(error(502, `Kling 查询失败: ${resp.status}`))
        const taskData = (data.data as Record<string, unknown> | undefined) ?? {}
        const status = String(taskData.task_status ?? '').toLowerCase()
        if (status === 'succeed') {
          const videos =
            ((taskData.task_result as Record<string, unknown> | undefined)?.videos as
              Array<Record<string, unknown>> | undefined) ?? []
          const videoUrl = videos[0]?.url as string | undefined
          if (videoUrl && !owner.charged) {
            owner.charged = true // 先占位,避免并发轮询重复扣费
            await chargeMediaPoints(
              request,
              'kling-lip-sync',
              'video',
              5,
              `kling-lip-sync:${taskId}`,
            )
          }
        }
        recordUsage(request.userId!, 'kling')
        return reply.send(success(taskData))
      } catch (e) {
        return reply.status(502).send(error(502, `Kling 查询异常: ${(e as Error).message}`))
      }
    },
  )

  // ==========================================================================
  // 13. N8N 增强(数据库双表插入;list 已迁 n8n-proxy,2026-10-02)
  // ==========================================================================

  // POST /n8n/addAgent/db(agents + zhs_agent_examine 双表插入)
  server.post(
    '/n8n/addAgent/db',
    {
      schema: buildSchema({
        summary: 'N8N 新增智能体(数据库双表)',
        description: '通过 N8N 接口新增智能体并写入 agents + zhs_agent_examine 双表,等待审核',
        tags: ['AI', 'N8N'],
        body: n8nAddAgentDbBody,
      }),
    },
    async (request, reply) => {
      const body = n8nAddAgentDbBody.parse(request.body)
      // 2026-07-21 安全审计加固:用 CSPRNG 替换 Math.random 生成 n8n agentId
      // 风险:DB 持久化的 agentId 可被枚举 → 越权访问其他用户工作流
      const agentId = generateCompactId('n8n')
      const avatar = body.agentAvatar ?? ''
      const agentVariablesJson = JSON.stringify(body.agentVariables ?? {})
      try {
        await db.execute(sql`
        INSERT INTO agents (agent_id, name, description, bot_id, agent_variables, avatar, status, publish_status, agent_model, created_at, updated_at)
        VALUES (${agentId}, ${body.agentName}, ${body.agentDescription}, ${agentId}, ${agentVariablesJson}, ${avatar}, 'pending', 'pending', ${body.agentModel}, now(), now())
        ON CONFLICT DO NOTHING
      `)
        let startName = ''
        try {
          const userRows = await db.execute(
            sql`SELECT nickname FROM users WHERE uuid = ${body.connectorUserId} LIMIT 1`,
          )
          const userRow = userRows[0] as { nickname?: string } | undefined
          if (userRow?.nickname) startName = userRow.nickname
        } catch {
          /* users 表结构可能不同,忽略 */
        }
        await db.execute(sql`
        INSERT INTO zhs_agent_examine (agent_id, agent_name, agent_avatar, prologue, status, start_time, start_user, start_name, "desc", follow)
        VALUES (${agentId}, ${body.agentName}, ${avatar}, ${body.agentDescription}, 0, now(), ${body.connectorUserId}, ${startName}, '智能体新增，等待审核', ${`[${new Date().toISOString()}] 智能体通过n8n接口创建，等待审核`})
        ON CONFLICT DO NOTHING
      `)
        recordUsage(request.userId!, 'n8n')
        return reply.send(success({ agentId }))
      } catch (e) {
        // 2026-10-31 安全强化第 15 批:DB 异常原文含表/列/约束名,不再回传客户端
        request.log.error(e)
        return reply.status(500).send(error(500, '数据库写入失败,请稍后重试'))
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
