// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 的模型出口（POC 第八轮）
 *
 * 设计口径：
 *  - **服务端不持有 spec 协议**：提示词由 web 的 ai-contract 组装后整段发来，这里只负责鉴权、限长、调模型、回原文。
 *    好处是协议/校验只有一份真相源（apps/web/src/gen-ui/spec/schema.ts），改协议不用动 API。
 *  - 只给管理员：requireAdmin（JWT + TOTP 闸）。
 *  - 不记积分：这是内部工具调用，失败/重试不该扣管理员积分；若将来要给普通用户开放，必须改成按 userId 计费。
 *  - 不做自动重试：修复轮由前端按 ai-contract 的 buildRepairPrompt 驱动，服务端保持无状态。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import { callRealLlm } from '../services/crew-llm-adapter.js'
import { aiServiceFetchStream } from '../utils/ai-service-fetch.js'
import { error, success } from '../utils/response.js'
import { pipeLlmStreamToGenUiSse } from './gen-ui-stream-core.js'
import {
  defaultGenUiModelPlan,
  openGenUiStream,
  type GenUiModelAttempt,
} from './gen-ui-model-plan.js'
import { probeGenUiStream } from './gen-ui-stream-probe.js'

/** 提示词上限：正常合同提示词 ~1.5k 字符，留 12k 足够容纳表结构 + 额外约束 */
const MAX_PROMPT_CHARS = 12_000
const MIN_PROMPT_CHARS = 20
/** spec JSON 一般 1~3k tokens；4096 留余量，也避免一次生成拖太久 */
const MAX_COMPLETION_TOKENS_FOR_SPEC = 8192

const bodySchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(MIN_PROMPT_CHARS, '提示词太短')
    .max(MAX_PROMPT_CHARS, `提示词超过 ${MAX_PROMPT_CHARS} 字符上限`),
  /** 可选的显式模型；仍会按计划继续降级，不会只试这一个 */
  model: z
    .string()
    .trim()
    .max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,79}$/, '模型 id 格式不合法')
    .optional(),
})

export async function genUiGenerateRoutes(server: FastifyInstance) {
  server.post('/generate-spec', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .code(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
    }

    const startedAt = Date.now()
    const plan = defaultGenUiModelPlan(parsed.data.model)
    const attempts: GenUiModelAttempt[] = []
    let stubFallback:
      { content: string; modelUsed: string; stub: boolean; usage: unknown } | undefined
    let lastError = '未知错误'

    for (const model of plan) {
      try {
        const result = await callRealLlm({
          modelId: model,
          messages: [{ role: 'user', content: parsed.data.prompt }],
          temperature: 0.2,
          maxTokens: MAX_COMPLETION_TOKENS_FOR_SPEC,
        })

        // stub = 上游没有可用模型，返回的是占位文本；继续试下一档，真模型都挂时才回退到它
        if (result.stub) {
          stubFallback ??= result
          attempts.push({
            model,
            usedModel: result.modelUsed,
            ok: false,
            stub: true,
            error: '模型未配置（stub）',
          })
          lastError = '模型未配置（stub）'
          continue
        }

        if (!result.content.trim()) {
          attempts.push({
            model,
            usedModel: result.modelUsed,
            ok: false,
            chars: 0,
            error: '模型返回空内容',
          })
          lastError = '模型返回空内容'
          continue
        }

        attempts.push({
          model,
          usedModel: result.modelUsed,
          ok: true,
          stub: false,
          chars: result.content.length,
        })
        request.log.info(
          {
            model: result.modelUsed,
            requested: model,
            stub: result.stub,
            elapsed: Date.now() - startedAt,
            chars: result.content.length,
            skipped: attempts.filter((attempt) => !attempt.ok).map((attempt) => attempt.model),
          },
          '[gen-ui] spec 生成完成',
        )

        return reply.send(
          success({
            text: result.content,
            model: result.modelUsed,
            stub: result.stub,
            usage: result.usage,
            attempts,
          }),
        )
      } catch (err) {
        const message = errorMessage(err)
        attempts.push({ model, ok: false, error: message.slice(0, 300) })
        lastError = message
      }
    }

    // 所有真模型都没成，但上游至少给了 stub：保持原语义返回 200，让前端按 stub 提示
    if (stubFallback) {
      request.log.warn({ attempts }, '[gen-ui] 全部模型降级为 stub')
      return reply.send(
        success({
          text: stubFallback.content,
          model: stubFallback.modelUsed,
          stub: true,
          usage: stubFallback.usage,
          attempts,
        }),
      )
    }

    request.log.warn({ attempts }, '[gen-ui] spec 生成失败（全模型）')
    return reply
      .code(502)
      .send(error(502, `生成失败（已尝试 ${plan.length} 个模型）：${lastError.slice(0, 300)}`))
  })

  /**
   * 流式版：同样的入参，逐 token 回 `delta` 帧。
   *
   * 为什么不用 callRealLlm：它是一次性 JSON 通道（等完整响应才返回），
   * 流式必须直连 ai-service 的 /api/llm/complete/stream；鉴权走系统票，
   * 与后台任务同口径（管理员闸门已由 requireAdmin 把住，页面日志仍有操作人 IP/UA）。
   */
  server.post('/generate-spec/stream', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply
        .code(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
    }

    const plan = defaultGenUiModelPlan(parsed.data.model)
    const abort = new AbortController()
    let ended = false
    request.raw.on('close', () => {
      if (!ended) abort.abort()
    })

    // 只在「建连阶段」降级：一旦开始写流，就不能偷偷换模型（前半段是 A 生成的，后半段是 B，语义会串）
    const opened = await openGenUiStream(
      plan,
      (model, signal) =>
        aiServiceFetchStream(null, '/api/llm/complete/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: parsed.data.prompt }],
            model,
            temperature: 0.2,
            max_tokens: MAX_COMPLETION_TOKENS_FOR_SPEC,
          }),
          signal,
        }),
      abort.signal,
      (response) => probeGenUiStream(response.body!, { signal: abort.signal }),
    )
    const attempts = opened.attempts
    const upstreamBody = opened.body

    if (!upstreamBody) {
      request.log.warn({ attempts }, '[gen-ui] 流式生成建连失败（全模型）')
      return reply
        .code(502)
        .send(error(502, `生成失败（已尝试 ${plan.length} 个模型）：${opened.error.slice(0, 300)}`))
    }

    const pickedModel = opened.model

    reply.hijack()
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    // 客户端中途关页时 write 可能撞上 EPIPE；不吞掉会让未捕获 error 冒到进程
    reply.raw.on('error', () => undefined)

    const skipped = attempts.filter((attempt) => !attempt.ok)
    reply.raw.write(
      `data: ${JSON.stringify({ type: 'start', model: pickedModel, attempts: skipped })}\n\n`,
    )

    const startedAt = Date.now()
    try {
      const result = await pipeLlmStreamToGenUiSse(upstreamBody, {
        write: (chunk) => {
          if (!reply.raw.writableEnded && !reply.raw.destroyed) reply.raw.write(chunk)
        },
      })
      if (!result.done && !result.error && !reply.raw.destroyed) {
        reply.raw.write(`data: ${JSON.stringify({ type: 'error', message: '上游流意外结束' })}\n\n`)
      }
      request.log.info(
        {
          model: pickedModel,
          skipped: skipped.map((attempt) => attempt.model),
          elapsed: Date.now() - startedAt,
          chars: result.text.length,
          done: result.done,
          aborted: abort.signal.aborted,
        },
        '[gen-ui] 流式生成完成',
      )
    } catch (err) {
      if (!abort.signal.aborted) {
        const message = errorMessage(err)
        request.log.warn({ err }, '[gen-ui] 流式生成中断')
        if (!reply.raw.writableEnded && !reply.raw.destroyed) {
          reply.raw.write(
            `data: ${JSON.stringify({ type: 'error', message: message.slice(0, 300) })}\n\n`,
          )
        }
      }
    } finally {
      ended = true
      if (!reply.raw.writableEnded) reply.raw.end()
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
