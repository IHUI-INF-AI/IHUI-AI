// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent API 端点(跨端共享)— 直连 Agent 官方 API(PAT 鉴权),不走项目后端。
 * 各端通过 createAgentClient(config) 创建客户端,config 由各端自行持久化。
 */
import type {
  AgentConfig,
  UpstreamChatMessage,
  AgentCreateChatOptions,
  AgentChatCreated,
  AgentChatStatus,
  AgentChatMessageItem,
  AgentWorkflowRunResult,
  AgentStreamChatHandlers,
  AgentBotConfig,
  AgentBotOnlineInfoData,
  AgentBotListResult,
} from '@ihui/types'

const envBaseUrl =
  typeof process !== 'undefined'
    ? (process.env.AGENT_PLATFORM_BASE_URL ?? process.env.AGENT_API_BASE ?? '')
    : ''

export const AGENT_DEFAULT_BASE_URL = envBaseUrl
export const AGENT_DEFAULT_TIMEOUT = 30000

/** Agent API 错误(含业务码 + 详情) */
export class AgentApiError extends Error {
  code: number
  detail: string
  constructor(message: string, code: number, detail: string) {
    super(message)
    this.name = 'AgentApiError'
    this.code = code
    this.detail = detail
  }
}

/** Agent 客户端接口(所有方法均使用 createAgentClient 传入的 config) */
export interface AgentClient {
  createChat(opts: AgentCreateChatOptions): Promise<AgentChatCreated>
  retrieveChat(conversationId: string, chatId: string): Promise<AgentChatStatus>
  listChatMessages(
    conversationId: string,
    chatId: string,
  ): Promise<{ data: AgentChatMessageItem[] }>
  pollChatComplete(
    conversationId: string,
    chatId: string,
    opts?: { intervalMs?: number; maxWaitMs?: number },
  ): Promise<{ status: AgentChatStatus; messages: AgentChatMessageItem[] }>
  createConversation(meta?: Record<string, unknown>): Promise<{ id: string; created_at: number }>
  retrieveConversation(
    id: string,
  ): Promise<{ id: string; created_at: number; meta_data?: Record<string, unknown> }>
  runWorkflow(opts: {
    workflow_id: string
    parameters: Record<string, unknown>
    is_async?: boolean
    timeoutMs?: number
  }): Promise<AgentWorkflowRunResult>
  getWorkflowHistory(workflowId: string, executeId: string): Promise<unknown>
  /**
   * 查看指定空间智能体列表。
   * 官方：GET /v1/bots?workspace_id=&publish_status=&connector_id=&page_num=&page_size=
   * 旧实现误用 `/v1/bot/list` 且只传 workspace_id，导致分页/发布状态/渠道参数全部丢失。
   */
  listBots(
    workspaceId: string,
    opts?: {
      publishStatus?: 'all' | 'published_online' | 'published_draft' | 'unpublished_draft'
      connectorId?: string
      pageNum?: number
      pageSize?: number
    },
  ): Promise<AgentBotListResult>
  /** 查看智能体完整配置（已发布版/草稿版），官方 GET /v1/bots/:bot_id */
  getBotConfig(botId: string, isPublished?: boolean): Promise<AgentBotConfig>
  /** 查看已发布智能体在线信息（兼容旧端点），官方 GET /v1/bot/get_online_info?bot_id= */
  getBotOnlineInfo(botId: string): Promise<AgentBotOnlineInfoData>
  listDatasets(workspaceId: string, pageSize?: number, pageIndex?: number): Promise<unknown>
  createDataset(name: string, workspaceId: string): Promise<{ dataset_id: string }>
  deleteDataset(datasetId: string): Promise<unknown>
  testConnection(): Promise<{ ok: boolean; message: string }>
  streamChat(
    opts: AgentCreateChatOptions,
    handlers: AgentStreamChatHandlers,
    timeoutMs?: number,
  ): Promise<void>
}

interface AgentResponse<T> {
  code: number
  msg: string
  data: T
}

function buildUrl(
  baseUrl: string,
  path: string,
  params?: Record<string, string | undefined>,
): string {
  const url = `${baseUrl.replace(/\/$/, '')}${path}`
  if (!params) return url
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, v)
  }
  const s = qs.toString()
  return s ? `${url}?${s}` : url
}

/** 旧命名兼容：Coze 页面与测试仍按 createCozeClient 调用，实际走 Agent 官方 API。 */
export const createCozeClient = (config: AgentConfig): AgentClient => createAgentClient(config)
export type CozeClient = AgentClient

/** 创建 Agent 客户端(config.token 必填,其余字段缺省时使用默认值) */
export function createAgentClient(config: AgentConfig): AgentClient {
  const baseUrl = config.baseUrl || AGENT_DEFAULT_BASE_URL
  const timeout = config.timeout || AGENT_DEFAULT_TIMEOUT

  async function agentRequest<T>(
    path: string,
    opts: {
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
      body?: unknown
      params?: Record<string, string | undefined>
      timeoutMs?: number
    } = {},
  ): Promise<T> {
    if (!config.token) throw new AgentApiError('Agent token 未配置,请先到 API 设置页填写', -1, '')
    const url = buildUrl(baseUrl, path, opts.params)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? timeout)
    try {
      const res = await fetch(url, {
        method: opts.method ?? 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal,
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new AgentApiError(`HTTP ${res.status}`, res.status, text)
      }
      const json = (await res.json()) as AgentResponse<T>
      if (json.code !== 0)
        throw new AgentApiError(
          json.msg || `业务错误 code=${json.code}`,
          json.code,
          JSON.stringify(json),
        )
      return json.data
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    createChat(opts: AgentCreateChatOptions): Promise<AgentChatCreated> {
      return agentRequest<AgentChatCreated>('/v3/chat', {
        method: 'POST',
        body: {
          bot_id: opts.bot_id,
          user_id: opts.user_id,
          stream: false,
          auto_save_history: opts.auto_save_history ?? true,
          additional_messages: opts.additional_messages?.map((m: UpstreamChatMessage) => ({
            role: m.role,
            type: m.type ?? 'question',
            content: m.content,
            content_type: m.content_type ?? 'text',
            meta_data: m.meta_data,
          })),
          ...(opts.conversation_id ? { conversation_id: opts.conversation_id } : {}),
          ...(opts.custom_variables ? { custom_variables: opts.custom_variables } : {}),
          ...(opts.parameters ? { parameters: opts.parameters } : {}),
        },
      })
    },
    retrieveChat(conversationId: string, chatId: string): Promise<AgentChatStatus> {
      return agentRequest<AgentChatStatus>('/v3/chat/retrieve', {
        params: { conversation_id: conversationId, chat_id: chatId },
      })
    },
    listChatMessages(
      conversationId: string,
      chatId: string,
    ): Promise<{ data: AgentChatMessageItem[] }> {
      return agentRequest<{ data: AgentChatMessageItem[] }>('/v3/chat/message/list', {
        params: { conversation_id: conversationId, chat_id: chatId },
      })
    },
    async pollChatComplete(
      conversationId: string,
      chatId: string,
      opts: { intervalMs?: number; maxWaitMs?: number } = {},
    ): Promise<{ status: AgentChatStatus; messages: AgentChatMessageItem[] }> {
      const interval = opts.intervalMs ?? 1500
      const maxWait = opts.maxWaitMs ?? 120000
      const start = Date.now()
      for (;;) {
        const status = await this.retrieveChat(conversationId, chatId)
        if (['completed', 'failed', 'canceled'].includes(status.status)) {
          return {
            status,
            messages: (await this.listChatMessages(conversationId, chatId)).data ?? [],
          }
        }
        if (Date.now() - start > maxWait)
          throw new AgentApiError('轮询超时', -1, `wait > ${maxWait}ms`)
        await new Promise((r) => setTimeout(r, interval))
      }
    },
    createConversation(
      meta?: Record<string, unknown>,
    ): Promise<{ id: string; created_at: number }> {
      return agentRequest<{ id: string; created_at: number }>('/v3/conversation/create', {
        method: 'POST',
        body: meta ?? {},
      })
    },
    retrieveConversation(
      id: string,
    ): Promise<{ id: string; created_at: number; meta_data?: Record<string, unknown> }> {
      return agentRequest('/v3/conversation/retrieve', { params: { conversation_id: id } })
    },
    runWorkflow(opts: {
      workflow_id: string
      parameters: Record<string, unknown>
      is_async?: boolean
      timeoutMs?: number
    }): Promise<AgentWorkflowRunResult> {
      return agentRequest<AgentWorkflowRunResult>('/v1/workflow/run', {
        method: 'POST',
        body: {
          workflow_id: opts.workflow_id,
          parameters: opts.parameters,
          is_async: opts.is_async ?? false,
        },
        timeoutMs: opts.timeoutMs,
      })
    },
    getWorkflowHistory(workflowId: string, executeId: string): Promise<unknown> {
      return agentRequest(`/v1/workflows/${workflowId}/run_histories/${executeId}`)
    },
    listBots(
      workspaceId: string,
      opts: {
        publishStatus?: 'all' | 'published_online' | 'published_draft' | 'unpublished_draft'
        connectorId?: string
        pageNum?: number
        pageSize?: number
      } = {},
    ): Promise<AgentBotListResult> {
      return agentRequest<AgentBotListResult>('/v1/bots', {
        params: {
          workspace_id: workspaceId,
          publish_status: opts.publishStatus ?? 'all',
          connector_id: opts.connectorId,
          page_num: String(opts.pageNum ?? 1),
          page_size: String(opts.pageSize ?? 20),
        },
      })
    },
    getBotConfig(botId: string, isPublished = true): Promise<AgentBotConfig> {
      return agentRequest<AgentBotConfig>(`/v1/bots/${encodeURIComponent(botId)}`, {
        params: { is_published: String(isPublished) },
      })
    },
    getBotOnlineInfo(botId: string): Promise<AgentBotOnlineInfoData> {
      return agentRequest<AgentBotOnlineInfoData>('/v1/bot/get_online_info', {
        params: { bot_id: botId },
      })
    },
    listDatasets(workspaceId: string, pageSize = 20, pageIndex = 1): Promise<unknown> {
      return agentRequest('/v1/datasets', {
        params: {
          workspace_id: workspaceId,
          page_size: String(pageSize),
          page_index: String(pageIndex),
        },
      })
    },
    createDataset(name: string, workspaceId: string): Promise<{ dataset_id: string }> {
      return agentRequest<{ dataset_id: string }>('/v1/datasets', {
        method: 'POST',
        body: { name, workspace_id: workspaceId, capacity: 1 },
      })
    },
    deleteDataset(datasetId: string): Promise<unknown> {
      return agentRequest(`/v1/datasets/${datasetId}`, { method: 'DELETE' })
    },
    async testConnection(): Promise<{ ok: boolean; message: string }> {
      if (!config.token) return { ok: false, message: '未填写 API 令牌' }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeout)
      try {
        const res = await fetch(buildUrl(baseUrl, '/v3/conversation/create', {}), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
          body: JSON.stringify({}),
          signal: controller.signal,
        })
        if (res.status === 401) return { ok: false, message: 'API 令牌无效(401)' }
        if (res.status === 404) return { ok: false, message: 'Base URL 不可达(404)' }
        if (!res.ok) return { ok: false, message: `HTTP ${res.status}` }
        return { ok: true, message: '连接成功' }
      } catch (e) {
        return { ok: false, message: e instanceof Error ? e.message : '网络异常' }
      } finally {
        clearTimeout(timer)
      }
    },
    async streamChat(
      opts: AgentCreateChatOptions,
      handlers: AgentStreamChatHandlers,
      timeoutMs?: number,
    ): Promise<void> {
      if (!config.token) throw new AgentApiError('Agent token 未配置', -1, '')
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs ?? timeout)
      try {
        const res = await fetch(buildUrl(baseUrl, '/v3/chat', {}), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
          body: JSON.stringify({ ...opts, stream: true }),
          signal: controller.signal,
        })
        if (!res.ok || !res.body) {
          throw new AgentApiError(
            `HTTP ${res.status}`,
            res.status,
            await res.text().catch(() => ''),
          )
        }
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let nl: number
          while ((nl = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, nl).replace(/\r$/, '')
            buffer = buffer.slice(nl + 1)
            if (!line || line.startsWith(':') || !line.startsWith('data:')) continue
            const data = line.slice(5).trim()
            if (data === '[DONE]') continue
            try {
              const json = JSON.parse(data) as {
                code?: number
                msg?: string
                delta?: string
                content?: string
                data?: { content?: string }
              }
              if (json?.code && json.code !== 0)
                throw new AgentApiError(json.msg || `code=${json.code}`, json.code, data)
              const delta = json?.delta ?? json?.content ?? json?.data?.content
              if (typeof delta === 'string' && delta) handlers.onDelta?.(delta)
            } catch (e) {
              if (e instanceof AgentApiError) throw e
            }
          }
        }
        handlers.onDone?.()
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          handlers.onError?.(new Error('请求超时或被取消'))
          return
        }
        handlers.onError?.(err instanceof Error ? err : new Error(String(err)))
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
