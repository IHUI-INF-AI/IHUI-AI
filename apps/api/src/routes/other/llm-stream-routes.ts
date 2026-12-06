// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 流式补全(从 frontend-stub-other-routes.ts 拆分)。
 * POST /llm/complete/stream — 代理到 AI-service /api/llm/complete/stream(SSE 透传),done/error 时异步落库 llm_call_logs
 */
import type { FastifyPluginAsync } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { error } from '../../utils/response.js'
import { db } from '../../db/index.js'
import { llmCallLogs } from '@ihui/database'
import { aiServiceFetchStream } from '../../utils/ai-service-fetch.js'
// D172(2026-09-29 立):trace id 只能取自本仓那一份 traceparent 解析实现(utils/trace-context.ts),
// 不得在本文件再 split('-') 一次 —— 两处算同一件事必漂移。
import { traceIdFromRequest } from '../../utils/trace-context.js'

const llmStreamSchema = z.object({
  messages: z
    .array(
      z
        .object({
          // 2026-12-06:tool 角色是 agent 多轮的合法消息 —— ai-service 的 LLMMessage
          // (app/types/api_client.py) 本来就写 Literal["user","assistant","system","tool"]。
          // 这里只放三种 ⇒ CLI 一旦带上工具结果就 400,文案正是台账里那条
          // `Invalid option: expected one of "user"|"assistant"|"system"`。
          // 转发面必须原样透传(assistant.tool_calls / tool_call_id 丢一个上游就不认),
          // 故补 'tool' 并 passthrough 未列字段,不在此处做语义裁剪。
          role: z.enum(['user', 'assistant', 'system', 'tool']),
          content: z.string().min(1).max(32000),
        })
        .passthrough(),
    )
    .min(1)
    .max(50),
  model: z.string().max(100).optional(),
  conversationId: z.string().max(100).optional(),
})

export const llmStreamRoutes: FastifyPluginAsync = async (server) => {
  server.post('/llm/complete/stream', async (request, reply) => {
    const parsed = llmStreamSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { messages: reqMessages, model: reqModel, conversationId } = parsed.data

    const startTime = Date.now()
    const logId = randomUUID()
    let accumulatedContent = ''
    let usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } = {}
    let resolvedModel = reqModel ?? 'gpt-4o-mini'
    let errorMessage: string | null = null
    let upstreamStatus: number | null = null

    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })

    const controller = new AbortController()
    const onClose = () => controller.abort()
    request.raw.on('close', onClose)

    try {
      const resp = await aiServiceFetchStream(request, '/api/llm/complete/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: request.headers.authorization ?? '',
        },
        body: JSON.stringify({
          messages: reqMessages,
          model: reqModel,
          metadata: { userId: request.userId, conversationId },
        }),
        signal: controller.signal,
      })

      upstreamStatus = resp.status
      if (!resp.ok || !resp.body) {
        const errText = await resp.text().catch(() => '')
        errorMessage = `upstream ${resp.status}`
        raw.write(
          `data: ${JSON.stringify({ error: `${errorMessage}: ${errText.slice(0, 200)}` })}\n\n`,
        )
        return
      }

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        raw.write(value)
        const text = decoder.decode(value, { stream: true })
        buffer += text
        // 解析 SSE 事件累加 content/usage/model(简易解析,容忍格式不全)
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (line.startsWith('data:')) {
            try {
              const ev = JSON.parse(line.slice(5).trim()) as Record<string, unknown>
              if (ev.type === 'chunk' && typeof ev.content === 'string') {
                accumulatedContent += ev.content
              } else if (ev.type === 'done') {
                if (typeof ev.model === 'string') resolvedModel = ev.model
                if (ev.usage && typeof ev.usage === 'object') {
                  usage = ev.usage as typeof usage
                }
              } else if (ev.type === 'error' && typeof ev.message === 'string') {
                errorMessage = ev.message
              }
            } catch {
              /* 忽略非 JSON 行(心跳/空行) */
            }
          }
        }
      }
    } catch (e) {
      const msg = (e as Error).name === 'AbortError' ? '客户端断开' : (e as Error).message
      errorMessage = msg
      raw.write(`data: ${JSON.stringify({ error: msg })}\n\n`)
    } finally {
      request.raw.off('close', onClose)
      raw.end()

      // 异步落库 llm_call_logs(失败仅 warn,不阻塞响应)
      try {
        const latencyMs = Date.now() - startTime
        const status = errorMessage ? 'error' : 'success'
        const promptText = reqMessages
          .map((m) => `${m.role}:${m.content}`)
          .join('\n')
          .slice(0, 4000)
        await db.insert(llmCallLogs).values({
          id: logId,
          userId: request.userId!,
          model: resolvedModel,
          prompt: promptText,
          response: accumulatedContent ? accumulatedContent.slice(0, 4000) : null,
          promptTokens: usage.prompt_tokens ?? 0,
          completionTokens: usage.completion_tokens ?? 0,
          totalTokens: usage.total_tokens ?? 0,
          latencyMs,
          status,
          errorMessage,
          conversationId: conversationId ?? null,
          // D172:与本轮响应头 X-Trace-Id 同一个 id(同一份 traceparent 投影,不另算)。
          traceId: traceIdFromRequest(request),
        })
      } catch (e) {
        request.log.warn(
          { err: (e as Error).message, upstreamStatus },
          'llm_call_logs insert failed',
        )
      }
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
