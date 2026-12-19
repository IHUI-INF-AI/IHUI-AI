// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Batch Worker — BullMQ 消费者(2026-08-01 立)。
 *
 * 消费 batch-queue 队列任务,逐请求调用 ai-service /api/llm/complete,
 * 收集结果写入 Redis,每条调用 recordCall 按 50% 折扣计费。
 *
 * 处理流程:
 *   1. 从 Redis 读取任务(幂等:终态任务跳过)
 *   2. 更新状态 validating → in_progress
 *   3. OpenAI: 读取 input JSONL(batch:input:<fileId>)→ 逐行调用 LLM → 写 output JSONL
 *      Anthropic: 读取 _requests → 逐请求调用 LLM → 写 results
 *   4. 每条调用 recordCall(metadata { batch: true, discount: 0.5, batchId })
 *   5. 更新状态 finalizing → completed(含 request_counts + output)
 *   6. 失败时仅在最后一次 attempt 更新状态 failed + _errorMessage(F-88),
 *      否则回写 in_progress 后 rethrow,让 BullMQ 的重试真正生效
 *   7. F-495:每条拿到上游结果即落逐条断点(`batch:item:<taskId>:<index>`);
 *      崩溃重跑按断点跳过已完成条目,不再重复消耗上游额度(断点在终态落库后清理)
 *
 * 与 registry-sync-worker / relay-health-check-worker 同模式:
 * - server.redisForQueue 作为 BullMQ 连接
 * - server.redis 作为任务数据存储
 * - onClose 优雅关闭
 */
import { errorMessage as sharedErrorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import { Worker } from 'bullmq'
import { randomUUID } from 'node:crypto'
import {
  BATCH_QUEUE_NAME,
  type BatchJobData,
  type BatchTaskStatus,
  type OpenAIBatchTask,
  type AnthropicBatchTask,
  type AnthropicBatchRequestItem,
  type AnthropicBatchResultItem,
  type BatchTaskPatch,
  getTask,
  updateBatchTaskStatus,
  getBatchInput,
  getBatchItemCheckpoint,
  saveBatchItemCheckpoint,
  clearBatchItemCheckpoints,
} from '../queue/batch-queue.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { recordCall, modelToProviderCode } from '../services/relay-billing-service.js'
import { logger } from '../utils/logger.js'

/** 终态状态(已终态任务不再处理,幂等) */
const TERMINAL_STATUSES: BatchTaskStatus[] = ['completed', 'failed', 'cancelled', 'expired']

/**
 * F-88:判断当前失败是否已到最后一次 attempt(只有最后一次才允许写终态 failed)。
 *
 * BullMQ 在处理器执行期间不递增 attemptsMade(第 1 次为 0,第 N 次为 N-1),
 * 该字段只在 moveToFinished / retryJob 里 +1,故 `attemptsMade + 1 >= maxAttempts`
 * 即「没有下一次重试」。maxAttempts 缺失时按 1 处理(保持原有一失败即终态的语义)。
 */
export function shouldMarkTerminalFailed(
  attemptsMade: number | undefined | null,
  maxAttempts: number | undefined | null,
): boolean {
  const max =
    typeof maxAttempts === 'number' && Number.isFinite(maxAttempts) && maxAttempts >= 1
      ? Math.floor(maxAttempts)
      : 1
  const made =
    typeof attemptsMade === 'number' && Number.isFinite(attemptsMade) && attemptsMade > 0
      ? Math.floor(attemptsMade)
      : 0
  return made + 1 >= max
}

// F-494(2026-11-13):计费幂等 + 先扣费后落账。
// 原实现先 SET NX 占去重键、再 fire-and-forget 扣费:扣费失败会被去重键永久吞掉(漏收),
// 重试也因键已存在而跳过。现改为「先 await 扣费成功 → 再写带 settled 标记的去重键」,
// 扣费失败直接抛错,去重键不会残留,BullMQ 可重试;已结算的行由去重键短路,不重复扣。
// 幂等键沿用 taskId + 行标识(BullMQ 重试时 taskId 不变),并透传给 recordCall 的 metadata。
const BILLING_DEDUP_PREFIX = 'batch:billing:dedup:'
const BILLING_DEDUP_TTL_SEC = 7 * 24 * 3600
const BILLING_SETTLED = 'settled'

function billingDedupKey(taskId: string, lineKey: string): string {
  return `${BILLING_DEDUP_PREFIX}${taskId}:${lineKey}`
}

/** 该行是否已结算(扣费已落账)。Redis 异常 fail-open:宁可重扣也不漏收。 */
async function isBillingSettled(redis: Redis, taskId: string, lineKey: string): Promise<boolean> {
  try {
    return (await redis.get(billingDedupKey(taskId, lineKey))) === BILLING_SETTLED
  } catch {
    return false
  }
}

/** 扣费成功后落去重键。标记失败仅告警:钱已扣,不能因此回退主流程。 */
async function markBillingSettled(redis: Redis, taskId: string, lineKey: string): Promise<void> {
  try {
    await redis.set(billingDedupKey(taskId, lineKey), BILLING_SETTLED, 'EX', BILLING_DEDUP_TTL_SEC)
  } catch (err) {
    logger.warn('batch billing dedup mark failed', { taskId, lineKey, err })
  }
}

/**
 * 单行计费:先扣费(await)成功,再落去重键。
 * @returns true=本次完成扣费;false=该行已结算,跳过重复扣费。
 * 扣费失败会抛错(含 recordCall 吞异常后返回空 logId 的情况),由 BullMQ 重试。
 */
async function chargeBatchLineOnce(
  redis: Redis,
  taskId: string,
  lineKey: string,
  charge: () => Promise<void>,
): Promise<boolean> {
  if (await isBillingSettled(redis, taskId, lineKey)) return false
  await charge()
  await markBillingSettled(redis, taskId, lineKey)
  return true
}

// =============================================================================
// LLM 调用 + 计费辅助
// =============================================================================

/** ai-service /api/llm/complete 响应(简化结构) */
interface LlmCompleteResponse {
  content?: string
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
  }
  stub?: boolean
  error?: boolean
  error_message?: string
}

/** LLM 调用结果(成功/失败联合类型) */
type LlmResult =
  | {
      content: string
      usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number }
    }
  | { error: string }

/**
 * F-495:单条断点 = 「上游已返回的结果 + 本次延迟」。
 *
 * 为什么要存结果而不是只存游标:计费去重(F-494)只防"重复扣费",防不了
 * "重复消耗上游额度"。只有把上游返回值落成断点,重跑才能既不重复调用、
 * 也不丢该条的响应(计费仍照旧走 F-494 的去重键,补记漏结算的那一条)。
 */
interface BatchItemCheckpoint {
  result: LlmResult
  latencyMs: number
}

/** 断点形状校验:旧版本/半写/被外力改坏的值一律视为"未处理"(宁可重跑,不可错认)。 */
function isBatchItemCheckpoint(value: unknown): value is BatchItemCheckpoint {
  if (typeof value !== 'object' || value === null) return false
  const box = value as { result?: unknown; latencyMs?: unknown }
  if (typeof box.latencyMs !== 'number' || !Number.isFinite(box.latencyMs)) return false
  if (typeof box.result !== 'object' || box.result === null) return false
  const result = box.result as { content?: unknown; error?: unknown; usage?: unknown }
  if (typeof result.content !== 'string') {
    return typeof result.error === 'string'
  }
  const usage = result.usage as
    { prompt_tokens?: unknown; completion_tokens?: unknown; total_tokens?: unknown } | undefined
  return (
    typeof usage === 'object' &&
    usage !== null &&
    typeof usage.prompt_tokens === 'number' &&
    typeof usage.completion_tokens === 'number' &&
    typeof usage.total_tokens === 'number'
  )
}

/** 读取该条断点;不存在或不可信都返回 null(由调用方重新调用上游并重写断点)。 */
async function loadItemResult(
  redis: Redis,
  taskId: string,
  index: number,
): Promise<BatchItemCheckpoint | null> {
  const raw = await getBatchItemCheckpoint<unknown>(redis, taskId, index)
  return isBatchItemCheckpoint(raw) ? raw : null
}

/**
 * 调用 ai-service /api/llm/complete(非流式,120s 超时)。
 * @param body OpenAI 格式请求体({ model, messages, max_tokens?, ... })
 */
async function callLlmComplete(body: Record<string, unknown>): Promise<LlmResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120_000)
  try {
    const res = await aiServiceFetch(null, '/api/llm/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      return { error: `upstream ${res.status}: ${errText.slice(0, 200)}` }
    }
    const json = (await res.json()) as LlmCompleteResponse
    if (json.error) {
      return { error: json.error_message ?? 'LLM error' }
    }
    if (json.stub) {
      return { error: 'LLM stub mode (no real API key configured)' }
    }
    return {
      content: json.content ?? '',
      usage: {
        prompt_tokens: json.usage?.prompt_tokens ?? 0,
        completion_tokens: json.usage?.completion_tokens ?? 0,
        total_tokens: json.usage?.total_tokens ?? 0,
      },
    }
  } catch (e) {
    return {
      error:
        e instanceof Error && e.name === 'AbortError'
          ? 'request timeout (120s)'
          : ((e as Error)?.message ?? String(e)),
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 记录批量调用计费(50% 折扣),并等待扣费完成。
 * metadata.batch=true 标记批量调用,metadata.discount=0.5 标记折扣比例。
 * metadata.idempotencyKey 透传 taskId+行标识,供计费侧对账去重(F-494)。
 * recordCall 顶层会吞异常并返回空 logId,批量场景必须把该情况判为失败并抛出,
 * 否则任务会被记成 completed 但费用没收(漏收)。
 */
async function recordBatchCall(
  apiKeyId: string,
  userId: string,
  model: string,
  prompt: string,
  response: string,
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number },
  latencyMs: number,
  status: 'success' | 'error',
  errorMessage: string | null,
  batchId: string,
  idempotencyKey: string,
): Promise<void> {
  const result = await recordCall({
    apiKeyId,
    userId,
    model,
    prompt: prompt.slice(0, 5000),
    response: response.slice(0, 5000),
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
    latencyMs,
    status,
    errorMessage,
    providerCode: modelToProviderCode(model),
    clientIp: '',
    metadata: { batch: true, discount: 0.5, batchId, idempotencyKey },
  })
  if (!result || !result.logId) {
    throw new Error(`batch billing failed: ${idempotencyKey}`)
  }
}

// =============================================================================
// OpenAI Batch 输入解析
// =============================================================================

/** OpenAI Batch JSONL 输入行结构 */
interface OpenAIBatchInputLine {
  custom_id: string
  method: string
  url: string
  body: {
    model: string
    messages: unknown[]
    [k: string]: unknown
  }
}

/** 类型守卫:验证 OpenAI Batch 输入行结构 */
function isOpenAIBatchInputLine(obj: unknown): obj is OpenAIBatchInputLine {
  if (typeof obj !== 'object' || obj === null) return false
  const o = obj as Record<string, unknown>
  if (typeof o.custom_id !== 'string') return false
  if (typeof o.body !== 'object' || o.body === null) return false
  const body = o.body as Record<string, unknown>
  return typeof body.model === 'string' && Array.isArray(body.messages)
}

// =============================================================================
// Anthropic → OpenAI 格式转换
// =============================================================================

/**
 * Anthropic system 字段转 string(支持 string 和 content block 数组)。
 * Anthropic system 可以是 "text" 或 [{"type":"text","text":"..."}]
 */
function anthropicSystemToString(system: string | Record<string, unknown>[]): string {
  if (typeof system === 'string') return system
  return system
    .map((block) => {
      if (typeof block === 'object' && block !== null && 'text' in block) {
        return String((block as Record<string, unknown>).text)
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

/**
 * Anthropic Batch 请求参数转 OpenAI /api/llm/complete 请求体。
 * - system 字段 → prepend 为 system message
 * - messages / model / max_tokens / temperature 等直接透传(ai-service 兼容)
 */
function anthropicToOpenAIBody(
  params: AnthropicBatchRequestItem['params'],
): Record<string, unknown> {
  const messages: Record<string, unknown>[] = []
  // system → system message(OpenAI 格式)
  if (params.system !== undefined) {
    messages.push({ role: 'system', content: anthropicSystemToString(params.system) })
  }
  // 追加原始 messages(Anthropic 格式与 OpenAI 格式兼容)
  for (const msg of params.messages) {
    messages.push({ role: msg.role, content: msg.content })
  }
  const body: Record<string, unknown> = { model: params.model, messages }
  if (params.max_tokens !== undefined) body.max_tokens = params.max_tokens
  if (params.temperature !== undefined) body.temperature = params.temperature
  if (params.top_p !== undefined) body.top_p = params.top_p
  if (params.stop_sequences !== undefined) body.stop = params.stop_sequences
  return body
}

// =============================================================================
// OpenAI Batch 处理
// =============================================================================

async function processOpenAIBatch(
  redis: Redis,
  taskId: string,
  server: FastifyInstance,
): Promise<void> {
  // 1. 读取任务 + 幂等检查
  const task = await getTask<OpenAIBatchTask>(redis, taskId)
  if (!task) {
    server.log.warn({ taskId }, 'batch-worker[openai]: 任务不存在(可能已过期)')
    return
  }
  if (TERMINAL_STATUSES.includes(task.status)) {
    server.log.info({ taskId, status: task.status }, 'batch-worker[openai]: 任务已终态,跳过')
    return
  }

  // 2. 更新状态 → in_progress
  await updateBatchTaskStatus(redis, taskId, 'in_progress')

  // 3. 读取输入 JSONL
  const inputContent = await getBatchInput(redis, task._apiKeyId, task.input_file_id)
  if (!inputContent) {
    const errMsg = `Input file not found: ${task.input_file_id}`
    await updateBatchTaskStatus(redis, taskId, 'failed', { _errorMessage: errMsg })
    server.log.error(
      { taskId, input_file_id: task.input_file_id },
      'batch-worker[openai]: 输入文件未找到(需先通过文件上传端点存储)',
    )
    return
  }

  // 4. 解析 JSONL + 逐条处理
  const lines = inputContent.split('\n').filter((line) => line.trim())
  const total = lines.length
  let completed = 0
  let failed = 0
  /** F-495:本次重跑命中断点(未再消耗上游)的条数 */
  let resumed = 0
  const outputLines: string[] = []

  for (const [index, line] of lines.entries()) {
    // 取消检查
    const current = await getTask<OpenAIBatchTask>(redis, taskId)
    if (current?.status === 'cancelled') {
      server.log.info({ taskId }, 'batch-worker[openai]: 任务已取消,停止处理')
      return
    }

    // 解析行
    let customId = `request-${completed + failed + 1}`
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      failed++
      outputLines.push(
        JSON.stringify({
          id: `batch_req_${randomUUID()}`,
          custom_id: customId,
          response: null,
          error: { message: 'JSON 格式错误' },
        }),
      )
      continue
    }

    if (!isOpenAIBatchInputLine(parsed)) {
      failed++
      outputLines.push(
        JSON.stringify({
          id: `batch_req_${randomUUID()}`,
          custom_id: 'unknown',
          response: null,
          error: {
            message: '批处理输入格式无效(缺少 custom_id 或 body.model/messages)',
          },
        }),
      )
      continue
    }

    customId = parsed.custom_id
    const { body } = parsed
    const model = body.model
    const promptText = JSON.stringify(body.messages).slice(0, 5000)

    // F-495:先查该条断点。命中 ⇒ 跳过上游(崩溃重跑不再重复消耗额度);
    // 未命中 ⇒ 调用上游后立刻落断点,再进入计费。
    const checkpoint = await loadItemResult(redis, taskId, index)
    let result: LlmResult
    let latencyMs: number
    if (checkpoint) {
      result = checkpoint.result
      latencyMs = checkpoint.latencyMs
      resumed++
    } else {
      const startTime = Date.now()
      result = await callLlmComplete(body as Record<string, unknown>)
      latencyMs = Date.now() - startTime
      await saveBatchItemCheckpoint(redis, taskId, index, { result, latencyMs })
    }

    if ('error' in result) {
      failed++
      outputLines.push(
        JSON.stringify({
          id: `batch_req_${randomUUID()}`,
          custom_id: customId,
          response: null,
          error: { message: result.error },
        }),
      )
      // F-494:先扣费成功再落去重键;扣费失败抛错 → BullMQ 重试,键不残留
      const charged = await chargeBatchLineOnce(redis, taskId, customId, () =>
        recordBatchCall(
          task._apiKeyId,
          task._userId,
          model,
          promptText,
          '',
          { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
          latencyMs,
          'error',
          result.error,
          taskId,
          `${taskId}:${customId}`,
        ),
      )
      if (!charged) {
        server.log.info({ taskId, customId }, 'batch-worker[openai]: 该行已结算,跳过重复扣费')
      }
      continue
    }

    // 成功:构造 OpenAI 兼容输出
    completed++
    outputLines.push(
      JSON.stringify({
        id: `batch_req_${randomUUID()}`,
        custom_id: customId,
        response: {
          status_code: 200,
          body: {
            id: `chatcmpl-${randomUUID()}`,
            object: 'chat.completion',
            model,
            choices: [
              {
                index: 0,
                message: { role: 'assistant', content: result.content },
                finish_reason: 'stop',
              },
            ],
            usage: result.usage,
          },
        },
        error: null,
      }),
    )
    // F-494:先扣费成功再落去重键;扣费失败抛错 → BullMQ 重试,键不残留
    const charged = await chargeBatchLineOnce(redis, taskId, customId, () =>
      recordBatchCall(
        task._apiKeyId,
        task._userId,
        model,
        promptText,
        result.content,
        result.usage,
        latencyMs,
        'success',
        null,
        taskId,
        `${taskId}:${customId}`,
      ),
    )
    if (!charged) {
      server.log.info({ taskId, customId }, 'batch-worker[openai]: 该行已结算,跳过重复扣费')
    }
  }

  // 5. 更新状态 finalizing → completed
  await updateBatchTaskStatus(redis, taskId, 'finalizing')
  const patch: BatchTaskPatch = {
    request_counts: { total, completed, failed },
    _outputContent: outputLines.join('\n'),
  }
  await updateBatchTaskStatus(redis, taskId, 'completed', patch)
  // 终态已落库 ⇒ 断点使命结束(先落终态再清,清早于落库会在重跑时丢结果)
  await clearBatchItemCheckpoints(redis, taskId, total)

  server.log.info(
    { taskId, total, completed, failed, resumed },
    'batch-worker[openai]: 批量任务完成',
  )
}

// =============================================================================
// Anthropic Batch 处理
// =============================================================================

async function processAnthropicBatch(
  redis: Redis,
  taskId: string,
  server: FastifyInstance,
): Promise<void> {
  // 1. 读取任务 + 幂等检查
  const task = await getTask<AnthropicBatchTask>(redis, taskId)
  if (!task) {
    server.log.warn({ taskId }, 'batch-worker[anthropic]: 任务不存在(可能已过期)')
    return
  }
  if (TERMINAL_STATUSES.includes(task.status)) {
    server.log.info({ taskId, status: task.status }, 'batch-worker[anthropic]: 任务已终态,跳过')
    return
  }

  // 2. 更新状态 → in_progress
  await updateBatchTaskStatus(redis, taskId, 'in_progress')

  // 3. 逐请求处理
  const total = task._requests.length
  let succeeded = 0
  let errored = 0
  /** F-495:本次重跑命中断点(未再消耗上游)的条数 */
  let resumed = 0
  const results: AnthropicBatchResultItem[] = []

  for (const [index, req] of task._requests.entries()) {
    // 取消检查
    const current = await getTask<AnthropicBatchTask>(redis, taskId)
    if (current?.status === 'cancelled') {
      server.log.info({ taskId }, 'batch-worker[anthropic]: 任务已取消,停止处理')
      return
    }

    const { custom_id, params } = req
    const model = params.model
    const body = anthropicToOpenAIBody(params)
    const promptText = JSON.stringify(params.messages).slice(0, 5000)

    // F-495:先查该条断点。命中 ⇒ 跳过上游;未命中 ⇒ 调用后立刻落断点,再进入计费。
    const checkpoint = await loadItemResult(redis, taskId, index)
    let result: LlmResult
    let latencyMs: number
    if (checkpoint) {
      result = checkpoint.result
      latencyMs = checkpoint.latencyMs
      resumed++
    } else {
      const startTime = Date.now()
      result = await callLlmComplete(body)
      latencyMs = Date.now() - startTime
      await saveBatchItemCheckpoint(redis, taskId, index, { result, latencyMs })
    }

    if ('error' in result) {
      errored++
      results.push({
        custom_id,
        result: {
          type: 'errored',
          error: { type: 'error', message: result.error },
        },
      })
      // F-494:先扣费成功再落去重键;扣费失败抛错 → BullMQ 重试,键不残留
      const charged = await chargeBatchLineOnce(redis, taskId, custom_id, () =>
        recordBatchCall(
          task._apiKeyId,
          task._userId,
          model,
          promptText,
          '',
          { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
          latencyMs,
          'error',
          result.error,
          taskId,
          `${taskId}:${custom_id}`,
        ),
      )
      if (!charged) {
        server.log.info({ taskId, custom_id }, 'batch-worker[anthropic]: 该行已结算,跳过重复扣费')
      }
      continue
    }

    // 成功:构造 Anthropic 兼容结果
    succeeded++
    results.push({
      custom_id,
      result: {
        type: 'succeeded',
        message: {
          id: `msg_${randomUUID()}`,
          type: 'message',
          role: 'assistant',
          model,
          content: [{ type: 'text', text: result.content }],
          stop_reason: 'end_turn',
          usage: {
            input_tokens: result.usage.prompt_tokens,
            output_tokens: result.usage.completion_tokens,
          },
        },
      },
    })
    // F-494:先扣费成功再落去重键;扣费失败抛错 → BullMQ 重试,键不残留
    const charged = await chargeBatchLineOnce(redis, taskId, custom_id, () =>
      recordBatchCall(
        task._apiKeyId,
        task._userId,
        model,
        promptText,
        result.content,
        result.usage,
        latencyMs,
        'success',
        null,
        taskId,
        `${taskId}:${custom_id}`,
      ),
    )
    if (!charged) {
      server.log.info({ taskId, custom_id }, 'batch-worker[anthropic]: 该行已结算,跳过重复扣费')
    }
  }

  // 4. 更新状态 finalizing → completed
  await updateBatchTaskStatus(redis, taskId, 'finalizing')
  const patch: BatchTaskPatch = {
    request_counts: {
      processing: 0,
      succeeded,
      errored,
      canceled: 0,
      expired: 0,
    },
    results,
  }
  await updateBatchTaskStatus(redis, taskId, 'completed', patch)
  // 终态已落库 ⇒ 断点使命结束(先落终态再清,清早于落库会在重跑时丢结果)
  await clearBatchItemCheckpoints(redis, taskId, total)

  server.log.info(
    { taskId, total, succeeded, errored, resumed },
    'batch-worker[anthropic]: 批量任务完成',
  )
}

// =============================================================================
// Worker 启动
// =============================================================================

/**
 * 启动 Batch Worker(消费 batch-queue 队列)。
 * 与 startRegistrySyncWorker / startRelayHealthCheckWorker 同模式。
 */
export function startBatchWorker(server: FastifyInstance): Worker {
  const connection = server.redisForQueue
  if (!connection) {
    server.log.warn('batch-worker: Redis 不适用,Worker 未启动')
    return {} as Worker
  }

  const redis = server.redis

  const worker = new Worker<BatchJobData>(
    BATCH_QUEUE_NAME,
    async (job) => {
      const { taskId, type } = job.data
      server.log.info({ jobId: job.id, taskId, type }, 'batch-worker: 开始处理批量任务')

      try {
        if (type === 'openai') {
          await processOpenAIBatch(redis, taskId, server)
        } else {
          await processAnthropicBatch(redis, taskId, server)
        }
      } catch (err) {
        // 未预期的异常(处理函数内部的错误已在内部 catch)
        const errMsg = sharedErrorMessage(err)
        server.log.error({ jobId: job.id, taskId, err: errMsg }, 'batch-worker: 批量任务处理异常')
        // F-88:仅在最后一次 attempt 写终态 failed;还有重试时回写进行态后 rethrow,
        // 否则第 2/3 次重试一进 process* 就被 TERMINAL_STATUSES 短路(stuck failed)。
        if (shouldMarkTerminalFailed(job.attemptsMade, job.opts.attempts)) {
          await updateBatchTaskStatus(redis, taskId, 'failed', {
            _errorMessage: errMsg,
          }).catch(() => {})
        } else {
          // 已被取消/完成的任务不回退(避免重试把终态覆盖成 in_progress)
          const current = await getTask(redis, taskId).catch(() => null)
          if (current && !TERMINAL_STATUSES.includes(current.status)) {
            await updateBatchTaskStatus(redis, taskId, 'in_progress').catch(() => {})
          }
        }
        throw err
      }
    },
    {
      connection,
      concurrency: 1,
      lockDuration: 300_000, // 5 min,批量任务可能很长
    },
  )

  worker.on('completed', (job) => {
    server.log.info({ jobId: job?.id, taskId: job?.data?.taskId }, 'batch-worker: 批量任务完成')
  })
  worker.on('failed', (job, err) => {
    server.log.error(
      { jobId: job?.id, taskId: job?.data?.taskId, err: err.message },
      'batch-worker: 批量任务失败',
    )
  })

  // 优雅关闭
  server.addHook('onClose', async () => {
    try {
      await worker.close()
    } catch {
      /* ignore */
    }
  })

  server.log.info({ queue: BATCH_QUEUE_NAME }, 'batch-worker started')

  return worker
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
