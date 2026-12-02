// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池模型的 SSE 执行腿(2026-12-02 立)。
 *
 * 统一入口 `/api/ai/chat/stream` 只做一次服务端分流:
 * - 平台模型 → 原有 ai-service 链路(完整保留预算/计费/压缩/回调);
 * - 号池模型 → 本文件直接走 relay 转发器,按 OpenAI 兼容 SSE 原样回吐。
 *
 * 工具回路也收在服务端(旧版是前端 `pool-tool-loop` 通过 WebSocket 自跑):
 * 上游回 tool_calls → 本文件调 ai-service `/api/mcp/tools/call`(权限判据仍由 ai-service
 * 的 RBAC 执行,不在 API 层另开白名单)→ 把结果作为一条 user 反馈喂回上游继续生成。
 * 这样客户端只剩一条 `streamChat`,不需要知道当前是哪个通道,也不需要自己执行工具。
 *
 * 计费口径与旧号池 WS 腿保持一致(本轮不新增平台积分扣减);平台腿的预算/积分逻辑完全不变。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config/index.js'
import { buildSseCorsHeaders } from '../plugins/cors-origin.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { forwardToChannel, pipeChannelStream } from './relay-upstream-forwarder.js'

export interface PoolChatInput {
  model: string
  messages: Array<{ role: string; content?: unknown }>
  systemPrompt?: string
  tools?: unknown[]
  toolChoice?: unknown
  agentTools?: string[]
  temperature?: number
  topP?: number
  maxTokens?: number
  reasoningEffort?: string | number
  conversationId?: string
}

interface ToolCatalogEntry {
  name: string
  description?: string
  inputSchema?: Record<string, unknown>
}

interface AccumulatedToolCall {
  id?: string
  name?: string
  args: string
}

const TOOL_CACHE_TTL_MS = 10 * 60_000
let toolCatalogCache: { at: number; tools: ToolCatalogEntry[] } | null = null

function writeSse(reply: FastifyReply, event: Record<string, unknown> | string): void {
  try {
    const payload = typeof event === 'string' ? event : JSON.stringify(event)
    reply.raw.write(`data: ${payload}\n\n`)
  } catch {
    /* 客户端已断开:写失败不再影响服务端流程 */
  }
}

function parseSsePayload(line: string): Record<string, unknown> | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith(':')) return null
  const data = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
  if (!data || data === '[DONE]') return null
  try {
    const json = JSON.parse(data) as unknown
    return typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function loadToolCatalog(request: FastifyRequest): Promise<ToolCatalogEntry[]> {
  const now = Date.now()
  if (toolCatalogCache && now - toolCatalogCache.at < TOOL_CACHE_TTL_MS) {
    return toolCatalogCache.tools
  }
  const auth = request.headers.authorization
  const res = await aiServiceFetch(request, '/api/mcp/tools', {
    method: 'GET',
    headers: auth ? { Authorization: auth } : {},
    timeoutMs: 20_000,
  })
  if (!res.ok) return toolCatalogCache?.tools ?? []
  const json = (await res.json()) as { tools?: unknown }
  const tools = Array.isArray(json.tools)
    ? json.tools
        .map((raw): ToolCatalogEntry | null => {
          if (typeof raw !== 'object' || raw === null) return null
          const obj = raw as Record<string, unknown>
          const name = typeof obj.name === 'string' ? obj.name : ''
          if (!name) return null
          const inputSchema =
            typeof obj.inputSchema === 'object' && obj.inputSchema !== null
              ? (obj.inputSchema as Record<string, unknown>)
              : typeof obj.input_schema === 'object' && obj.input_schema !== null
                ? (obj.input_schema as Record<string, unknown>)
                : undefined
          return {
            name,
            description: typeof obj.description === 'string' ? obj.description : undefined,
            inputSchema,
          }
        })
        .filter((t): t is ToolCatalogEntry => Boolean(t))
    : []
  toolCatalogCache = { at: now, tools }
  return tools
}

function buildToolsFromNames(catalog: ToolCatalogEntry[], names: string[] | undefined): unknown[] {
  const wanted = new Set((names ?? []).map((n) => n.trim()).filter(Boolean))
  if (wanted.size === 0) return []
  return catalog
    .filter((t) => wanted.has(t.name))
    .map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description ?? '',
        parameters: t.inputSchema ?? { type: 'object', properties: {} },
      },
    }))
}

function stringifyToolResult(raw: unknown): string {
  try {
    if (typeof raw === 'string') return raw
    return JSON.stringify(raw, null, 2) ?? ''
  } catch {
    return String(raw)
  }
}

function readToolCallDeltas(json: Record<string, unknown>): Array<{
  index: number
  id?: string
  name?: string
  argumentsDelta?: string
}> {
  const choices = Array.isArray(json.choices) ? json.choices : []
  const out: Array<{ index: number; id?: string; name?: string; argumentsDelta?: string }> = []
  for (const choice of choices) {
    if (typeof choice !== 'object' || choice === null) continue
    const delta = (choice as Record<string, unknown>).delta
    if (typeof delta !== 'object' || delta === null) continue
    const calls = (delta as Record<string, unknown>).tool_calls
    if (!Array.isArray(calls)) continue
    for (const call of calls) {
      if (typeof call !== 'object' || call === null) continue
      const obj = call as Record<string, unknown>
      const fn =
        typeof obj.function === 'object' && obj.function !== null
          ? (obj.function as Record<string, unknown>)
          : undefined
      const index = typeof obj.index === 'number' ? obj.index : 0
      out.push({
        index,
        id: typeof obj.id === 'string' ? obj.id : undefined,
        name: typeof fn?.name === 'string' ? fn.name : undefined,
        argumentsDelta: typeof fn?.arguments === 'string' ? fn.arguments : undefined,
      })
    }
  }
  return out
}

async function callMcpTool(
  request: FastifyRequest,
  name: string,
  args: Record<string, unknown>,
): Promise<{ result: unknown; isError: boolean }> {
  const auth = request.headers.authorization
  const res = await aiServiceFetch(request, '/api/mcp/tools/call', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: auth } : {}),
    },
    body: JSON.stringify({ name, arguments: args }),
    timeoutMs: 90_000,
  })
  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok) {
    return {
      result: { error: `工具调用失败(HTTP ${res.status})` },
      isError: true,
    }
  }
  const flag =
    payload && (payload.isError === true || payload.ok === false || payload.success === false)
  return { result: payload, isError: Boolean(flag) }
}

function extractToolCalls(acc: Map<number, AccumulatedToolCall>): AccumulatedToolCall[] {
  return [...acc.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, call]) => call)
    .filter((call) => Boolean(call.name))
}

/**
 * 主入口:已完成鉴权,由 `/api/ai/chat/stream` 在服务端通道判定为 pool 后调用。
 * 返回 true 表示已接管响应(调用方不得再写 reply)。
 */
export async function streamPoolChat(
  request: FastifyRequest,
  reply: FastifyReply,
  input: PoolChatInput,
): Promise<void> {
  const origin = typeof request.headers.origin === 'string' ? request.headers.origin : undefined
  const headers: Record<string, string> = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  }
  if (origin) {
    Object.assign(headers, buildSseCorsHeaders(origin, config.CORS_ORIGIN, config.EXTENSION_IDS))
  }

  reply.hijack()
  reply.raw.writeHead(200, headers)
  reply.raw.write(': ping\n\n')

  const controller = new AbortController()
  const onClose = () => controller.abort()
  reply.raw.on('close', onClose)

  const messages: Array<{ role: string; content?: unknown }> = []
  if (input.systemPrompt?.trim()) {
    messages.push({ role: 'system', content: input.systemPrompt.trim() })
  }
  messages.push(...input.messages)

  let tools: unknown[] = Array.isArray(input.tools) ? input.tools : []
  if (tools.length === 0 && input.agentTools?.length) {
    try {
      const catalog = await loadToolCatalog(request)
      tools = buildToolsFromNames(catalog, input.agentTools)
    } catch (e) {
      request.log.warn(e, '[pool-chat] 工具清单加载失败,本轮按无工具继续')
    }
  }

  const startedAt = Date.now()
  let firstTokenAt: number | null = null
  const maxRounds = 4

  try {
    for (let round = 0; round < maxRounds; round += 1) {
      const result = await forwardToChannel({
        model: input.model,
        messages: messages as Array<{ role: string; content?: unknown; [key: string]: unknown }>,
        stream: true,
        userId: request.userId,
        affinityKey: input.conversationId,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        topP: input.topP,
        reasoningEffort: input.reasoningEffort,
        tools: tools.length ? tools : undefined,
        toolChoice: tools.length ? input.toolChoice : undefined,
        signal: controller.signal,
      })

      if (!result) {
        writeSse(reply, {
          type: 'error',
          message: '当前号池没有可用账号承接这个模型,请切换到平台模型或稍后重试',
          code: 'POOL_NO_CAPACITY',
        })
        return
      }
      if (!result.ok) {
        writeSse(reply, {
          type: 'error',
          message: `号池上游失败:${result.reason}`,
          code: 'POOL_UPSTREAM_FAILED',
        })
        return
      }

      if (result.accountSwitch) {
        writeSse(reply, {
          type: 'fallback',
          primary_model: result.accountSwitch.fromName,
          backup_model: result.accountSwitch.toName,
          reason: result.accountSwitch.reason,
        })
      }

      const toolCalls = new Map<number, AccumulatedToolCall>()
      const stats = await pipeChannelStream(result.response, {
        writeLine: (line) => {
          if (firstTokenAt === null && line.trim().startsWith('data:')) {
            const json = parseSsePayload(line)
            if (json && (Array.isArray(json.choices) || json.usage !== undefined)) {
              firstTokenAt = Date.now()
            }
          }
          const json = parseSsePayload(line)
          if (json) {
            for (const delta of readToolCallDeltas(json)) {
              const current = toolCalls.get(delta.index) ?? { args: '' }
              if (delta.id) current.id = delta.id
              if (delta.name) current.name = delta.name
              if (delta.argumentsDelta) current.args += delta.argumentsDelta
              toolCalls.set(delta.index, current)
            }
          }
          reply.raw.write(line)
        },
        signal: controller.signal,
        promptText: JSON.stringify(messages),
      })

      if (stats.streamError && stats.writtenFrames === 0) {
        writeSse(reply, {
          type: 'error',
          message: `号池上游流异常:${stats.streamError}`,
          code: 'POOL_STREAM_FAILED',
        })
        return
      }

      const calls = extractToolCalls(toolCalls)
      if (calls.length === 0) {
        writeSse(reply, '[DONE]')
        return
      }

      // 工具轮:逐条执行 → 把结果塞回对话继续下一轮。
      const assistantText = stats.responseText.trim()
      messages.push({
        role: 'assistant',
        content: assistantText,
      })
      const feedbackParts: string[] = []
      for (const call of calls) {
        let args: Record<string, unknown> = {}
        try {
          const parsed = JSON.parse(call.args || '{}') as unknown
          if (typeof parsed === 'object' && parsed !== null) {
            args = parsed as Record<string, unknown>
          }
        } catch {
          args = {}
        }
        writeSse(reply, {
          type: 'tool-call-start',
          toolCallId: call.id ?? '',
          toolName: call.name ?? '',
          args,
          serverSource: 'mcp',
        })
        const { result, isError } = await callMcpTool(request, call.name ?? '', args)
        writeSse(reply, {
          type: 'tool-result',
          toolCallId: call.id ?? '',
          toolName: call.name ?? '',
          args,
          result,
          isError,
        })
        feedbackParts.push(
          [
            `工具名:${call.name ?? ''}`,
            `参数:${call.args || '{}'}`,
            `结果:${stringifyToolResult(result).slice(0, 8000)}`,
            isError ? '状态:失败' : '状态:成功',
          ].join('\n'),
        )
      }
      messages.push({
        role: 'user',
        content: [
          '以下是刚执行完的工具结果,请继续完成任务;不要再重复调用已经成功的工具。',
          ...feedbackParts,
        ].join('\n\n'),
      })
    }

    writeSse(reply, {
      type: 'error',
      message: '工具调用轮次已达上限(4 轮),请拆分任务后重试',
      code: 'POOL_TOOL_ROUND_LIMIT',
    })
  } catch (e) {
    request.log.error(e, '[pool-chat] 号池流式执行失败')
    if (!controller.signal.aborted) {
      writeSse(reply, {
        type: 'error',
        message: '号池通道执行失败,请稍后重试或切换平台模型',
        code: 'POOL_CHAT_FAILED',
      })
    }
  } finally {
    reply.raw.off('close', onClose)
    try {
      reply.raw.end()
    } catch {
      /* 已断开 */
    }
    request.log.info(
      {
        model: input.model,
        durationMs: Date.now() - startedAt,
        ttftMs: firstTokenAt === null ? null : firstTokenAt - startedAt,
      },
      '[pool-chat] 完成',
    )
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
