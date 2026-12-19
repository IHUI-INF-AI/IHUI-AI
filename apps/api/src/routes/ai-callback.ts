// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../utils/response.js'
// G-165:助手消息权限档盖章 —— 只读流式入口在**绑定时刻**落下的服务端事实(F-300),
// 不再在回调时刻查档位、也不读会话级 workspacePath。
import { findConversationById } from '../db/chat-queries.js'
import {
  authorizeInternalSecretCall,
  ticketSubjectAllows,
} from '../plugins/internal-secret-auth.js'
import {
  permissionStamp,
  readMessagePermissionStamp,
} from '../services/message-permission-stamp.js'

/**
 * AI 回调端点。
 *
 * 由 AI service 在 LLM 推理完成后 POST 调用(见 apps/ai-service/app/routers/llm.py)。
 * 接收完整推理结果 + metadata,入队 aiCallback 队列由 Worker 异步处理:
 * - 持久化 assistant 消息(关联 conversationId/messageId)
 * - 记录 token 用量
 * - WebSocket 实时推送(多端同步)
 *
 * 端点设计:
 * - POST /api/ai/callback — 接收回调,入队,立即返回 202 Accepted
 * - 内部服务间调用,无需 JWT 鉴权(由网络隔离 + 后续可加 shared secret)
 */
// D24(2026-09-19 立):工具调用/终端任务持久化 —— 回调 body 可选数组 schema。
// looseObject:ai-service 侧字段会随协议演进增加,这里只校验关键字段,
// 其余透传落库(恢复/回放时前端按 BaseToolCall/TerminalTask 消费)。
const persistedToolCallSchema = z.looseObject({
  id: z.string(),
  toolName: z.string(),
  status: z.string().optional(),
  isError: z.boolean().optional(),
  iteration: z.number().optional(),
  durationMs: z.number().optional(),
})

const persistedTerminalTaskSchema = z.looseObject({
  id: z.string(),
  command: z.string(),
  status: z.string().optional(),
  output: z.string().optional(),
  startedAt: z.string().optional(),
  endedAt: z.string().optional(),
  durationMs: z.number().optional(),
  exitCode: z.number().optional(),
})

// planSteps(2026-09-21 立,零 schema 迁移):ai-service 侧与 SSE plan_updated
// 事件同源的权威计划快照( packages/types/src/ai.ts 的 PlanStep[])。
// 只校验关键字段,其余(startedAt/endedAt/toolCallIds/error/durationMs…)透传落库,
// 回放时前端按 PlanStep 消费 —— 与 toolCalls 通道保持一致的 loose 策略。
const persistedPlanStepSchema = z.looseObject({
  id: z.string(),
  step: z.string(),
  status: z.string(),
})

// G-166(2026-09-22 立)交代帧持久化:citations / injections 与各自 SSE 帧同源
// (ai-service 侧同一个 _collect_citations / 同一份 injection_frames 列表)。
// 结构与 packages/types/src/chat.ts 的 ChatMessage.citations / .injections 对齐,
// 其余字段(url / count / fullText…)按 loose 透传落库,回放时前端直接消费。
const persistedCitationSchema = z.looseObject({
  source: z.string(),
  label: z.string(),
})

const persistedInjectionSchema = z.looseObject({
  kind: z.string(),
  collapsed: z.string(),
})

// compaction(G-166 第②步):与 SSE compaction 帧同一载荷(_compaction_payload 单一真相源)。
// 只锁"能判定这轮压缩过/撞过上限"的两个字段,token 统计与 trigger 按 loose 透传。
const persistedCompactionSchema = z
  .looseObject({
    triggered: z.boolean(),
    trigger: z.string(),
  })
  .refine((v) => v.triggered === true, { message: 'compaction.triggered 必须为 true 才留痕' })

// retryNotice(G-166 第⑥步):网关换 key / 退避重试的最终一条记账,四字段全部由契约钉死
// (apps/ai-service/app/core/sse_contract.py 的 retry_scheduled)。attempt 必须 ≥ 1 ——
// "重试了 0 次"不是一种交代,而是一种噪声,不该占 metadata。
const persistedRetryNoticeSchema = z.looseObject({
  attempt: z.number().int().min(1),
  maxRetries: z.number().int().min(1),
  retryInMs: z.number().int().min(0),
  httpStatus: z.number().int().optional(),
})

// D33(2026-09-23 立):usageDetail / fallback / memoryUpdates 过程性信息持久化。
// 与 citations / compaction 同一套 loose 透传语义:只锁关键字段,其余按 loose 落库,
// 回放时前端直接消费;空值不写 key(worker 浅合并不覆盖既有 key)。
// usageDetail:与 event: usage 同源的用量明细(token 分项 + 计时 + 成本 + 模型),
// 子字段类型宽松(部分 provider 不给 reasoningTokens / 成本),全部透传落库。
const persistedUsageDetailSchema = z.looseObject({
  promptTokens: z.unknown().optional(),
  completionTokens: z.unknown().optional(),
  totalTokens: z.unknown().optional(),
  reasoningTokens: z.unknown().optional(),
  firstTokenMs: z.unknown().optional(),
  durationMs: z.unknown().optional(),
  model: z.string().nullable().optional(),
  costUsd: z.unknown().optional(),
  // 2026-12-05:落库时按当时生效价目算的人民币展示快照;不是平台采购成本。
  costCny: z.unknown().optional(),
  pricingEffectiveAt: z.unknown().optional(),
  costSource: z.unknown().optional(),
})

// fallback:主模型失败切换备用模型的交代,与 SSE fallback 帧同源(primary_model/backup_model/reason)。
// 三个字段全部由契约钉死(SSE 事件必带),缺一不落库(降级提示渲染不出可辨认的一行就别出现)。
const persistedFallbackSchema = z.looseObject({
  primary_model: z.string(),
  backup_model: z.string(),
  reason: z.string(),
})

// memoryUpdates:本轮对话同步提炼出的长期记忆条目摘要数组(done.memoryUpdates 同源),
// 每项一条字符串摘要;其余按 loose 透传。
const persistedMemoryUpdatesSchema = z.array(z.string())

// steerApplied(D33 剩余类,2026-09-24 立):中途引导注入记录,与 SSE steer(phase=injected)
// 帧同一 drain 循环产出。text 由契约钉死(注入 messages 的原文),timestamp loose 透传。
const persistedSteerAppliedSchema = z.array(
  z.looseObject({
    text: z.string(),
  }),
)

// queueItems(D33① 下半段,2026-09-26 接):"排队中的消息"当轮快照。
// 形状唯一真相源 = apps/ai-service/app/core/queue_items.py(QUEUE_ITEM_FIELDS = id / text /
// createdAt 三键,createdAt 为 epoch 毫秒,与 apps/web/src/stores/chat.ts 的 SideQueueItem 同形)。
// 与 toolCalls / steerApplied 的 looseObject **刻意相反**用 strictObject:队列项装的是用户原文,
// 未知字段透传进去就等于把上游附件正文/凭据灌进 chat_messages.metadata(§5「显式列举」)。
const persistedQueueItemSchema = z.strictObject({
  id: z.string().min(1),
  text: z.string(),
  createdAt: z.number().int().nonnegative(),
})

type PersistedQueueItem = z.infer<typeof persistedQueueItemSchema>

// 体积护栏两档(取值与 Python 侧 MAX_QUEUE_ITEMS / TEXT_SUMMARY_LIMIT 同档;截断标注与
// llm.py `_truncate_persist_value` 同形 `...[truncated N chars]`,读回侧只认一种退化形态)。
// 超限一律**截断而非判红**:一条超长的排队项不得把整轮回调拒掉(拒回调 = 助手消息不落库),
// 而队首恰是"下一个要跑的那批" ⇒ 保队首、丢队尾。
const QUEUE_ITEMS_MAX = 8
const QUEUE_ITEM_TEXT_MAX_CHARS = 2000

function capQueueItems(items: readonly PersistedQueueItem[]): PersistedQueueItem[] {
  return items.slice(0, QUEUE_ITEMS_MAX).map((item) =>
    item.text.length <= QUEUE_ITEM_TEXT_MAX_CHARS
      ? item
      : {
          ...item,
          text: `${item.text.slice(0, QUEUE_ITEM_TEXT_MAX_CHARS)}...[truncated ${item.text.length - QUEUE_ITEM_TEXT_MAX_CHARS} chars]`,
        },
  )
}

// D33(2026-09-23 立):单条 metadata 序列化体积护栏。
// 任一结构化值(JSON)超过 64KB 即降级为标注文本 { truncated: true, originalBytes },
// 不丢字段(键保留)、不整条丢弃 —— 超大 citations/toolCalls/usageDetail 等仍能落库,
// 只是超大那一项变成可识别占位,避免一条巨消息撑爆 jsonb 行。
const METADATA_VALUE_MAX_BYTES = 64 * 1024
function capMetadataObject(meta: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(meta)) {
    if (value === null || typeof value !== 'object') {
      out[key] = value
      continue
    }
    const serialized = JSON.stringify(value)
    out[key] =
      serialized.length <= METADATA_VALUE_MAX_BYTES
        ? value
        : { truncated: true, originalBytes: serialized.length }
  }
  return out
}

const callbackSchema = z.object({
  content: z.string(),
  reasoning: z.string().optional(),
  model: z.string().nullable().optional(),
  provider: z.string().optional(),
  usage: z.unknown().optional(),
  stub: z.boolean().optional(),
  // D24(2026-09-19 立):工具调用与终端任务持久化通道(无工具调用时不携带)
  toolCalls: z.array(persistedToolCallSchema).optional(),
  terminalTasks: z.array(persistedTerminalTaskSchema).optional(),
  // planSteps(2026-09-21 立):计划快照持久化通道(本轮无计划工具调用时不携带)
  planSteps: z.array(persistedPlanStepSchema).optional(),
  // G-166:引用溯源 + 上下文注入交代持久化通道(本轮没有时不携带)
  citations: z.array(persistedCitationSchema).optional(),
  injections: z.array(persistedInjectionSchema).optional(),
  compaction: persistedCompactionSchema.optional(),
  retryNotice: persistedRetryNoticeSchema.optional(),
  // D33(2026-09-23 立):用量明细 / 模型降级 / 记忆提炼过程性信息持久化通道
  usageDetail: persistedUsageDetailSchema.optional(),
  fallback: persistedFallbackSchema.optional(),
  memoryUpdates: persistedMemoryUpdatesSchema.optional(),
  // D33 剩余类(2026-09-24 立):中途引导注入记录通道(本轮无引导时不携带)
  steerApplied: persistedSteerAppliedSchema.optional(),
  // D33①(2026-09-26 接):排队消息快照通道。与其余八通道不同,**空数组也合法**
  // (ai-service 侧 attach_queue_items 无条件写键),故只 optional、不设 .min(1)。
  queueItems: z.array(persistedQueueItemSchema).optional(),
  // G-94(2026-10-18 立):用户按停止时"已到达本进程的半截回答"补发的中断标注。
  // 显式列举(§5"鉴权面公开化必须显式列举"同一纪律):新通道一律由 schema 逐字段校验后
  // 再进 metadata,不走 metadata 那个 looseObject 的透传口 —— 透传等于把上游任意字段灌进
  // chat_messages.metadata(审计面)。两键都是标量且不含正文,故不占体积护栏。
  // interruptReason 只认这一档取值:标注形态一旦放开,读回侧就得按"任何字符串"渲染。
  interrupted: z.boolean().optional(),
  interruptReason: z.enum(['user_cancelled']).optional(),
  metadata: z
    .looseObject({
      conversationId: z.string().optional(),
      messageId: z.string().optional(),
      userId: z.string().optional(),
      // 票59(消息级版本切换 3/3,2026-10-22):regenerate 新回复的版本族坐标。
      // 显式列举(G-94 纪律):这两键不是内容通道,是 chat_messages 两列的写入值,
      // 从回调 metadata 提出后走 job 顶层,绝不落进 metadata jsonb(审计面零污染)。
      // uuid 形态由 worker 侧 createMessage 的列类型兜底;此处只挡明显脏值。
      parentMessageId: z.string().min(1).optional(),
      siblingIndex: z.number().int().nonnegative().optional(),
      // 2026-11-27(A4 顺序倒置根治):本轮用户消息 id,从回调 metadata 提出后走 job
      // 顶层,worker 用它钉 turn;绝不落进 chat_messages.metadata(审计面零污染)。
      userMessageId: z.string().uuid().optional(),
    })
    .optional(),
})

const aiCallbackPlugin: FastifyPluginAsync = async (server) => {
  server.post(
    '/api/ai/callback',
    {
      // 2026-08-06 修复:AI 回调内容为 LLM 生成的自由文本,天然含 "#/引号/分号"等字符
      // (如 markdown 标题 "## 步骤"、编号 "#1")。sqli-guard 强特征正则把 "#" 当 SQL
      // 注释符拦截 → AI 回复永远无法写库(生产故障:对话只有 user 消息、AI 不回复)。
      // 本端点为 ai-service(localhost:8803)服务间回调,内容不可预测且非用户输入,
      // 完全豁免 SQLi 检测;认证由共享密钥(X-Internal-Secret)保证。
      config: { sqliGuard: { enabled: false } },
    },
    async (request, reply) => {
      // 2026-11-06:改走 X-Internal-Secret 族统一出口 —— 默认只认短期票
      // (scope=ai-callback);旧共享密钥仅在显式 dual/legacy 兼容档下有效。
      // 未配置凭据时仍然 fail-closed(401),端点绝不裸奔。
      const auth = await authorizeInternalSecretCall(request, { scope: 'ai-callback' })
      if (!auth.ok) {
        request.log.warn({ reason: auth.reason }, 'ai callback internal credential rejected')
        return reply
          .status(401)
          .send(
            error(
              401,
              auth.reason === 'secret_not_configured'
                ? 'AI callback secret not configured'
                : 'unauthorized',
            ),
          )
      }

      const parsed = callbackSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      // 过程性元数据必须随入队 payload 下发:D24(toolCalls/terminalTasks)、2026-09-21
      // (planSteps)、G-166(citations/injections/compaction/retryNotice)在 callbackSchema
      // 逐字段校验(400 行为不变)之后,并入下方 metadata 构造点落库。
      const {
        content,
        reasoning,
        model,
        provider,
        usage,
        stub,
        toolCalls,
        terminalTasks,
        planSteps,
        citations,
        injections,
        compaction,
        retryNotice,
        usageDetail,
        fallback,
        memoryUpdates,
        steerApplied,
        queueItems,
        interrupted,
        interruptReason,
        metadata,
      } = parsed.data
      const conversationId = metadata?.conversationId
      const messageId = metadata?.messageId
      const userId = metadata?.userId
      // 票59(3/3):版本族坐标与关联键同源提出,进 job 顶层(见 AICallbackJobData 注释);
      // 缺省不写键 ⇒ worker 走普通 createMessage,存量回调形态零变化。
      const parentMessageId = metadata?.parentMessageId
      const siblingIndex = metadata?.siblingIndex
      const userMessageId = metadata?.userMessageId

      if (!conversationId || !userId) {
        // 缺少关联键,无法处理,但仍返回 202 避免阻塞 AI service
        request.log.warn({ metadata }, 'ai callback missing conversationId/userId')
        return reply
          .status(202)
          .send(success({ accepted: true, warning: 'missing association keys' }))
      }

      // 票主体绑定:真人票只能替票面本人写回调,防止"一张泄露票 + 任意 userId"跨用户投毒。
      if (auth.via === 'ticket' && !ticketSubjectAllows(auth.subject, userId)) {
        request.log.warn({ endpoint: request.url }, 'ai callback ticket subject mismatch')
        return reply.status(401).send(error(401, 'Subject mismatch'))
      }

      // 入队 aiCallback,Worker 异步处理持久化 + 推送
      try {
        const aiCallbackQueue = (
          server as unknown as {
            aiCallbackQueue?: { add: (name: string, data: unknown) => Promise<{ id?: string }> }
          }
        ).aiCallbackQueue

        if (aiCallbackQueue) {
          const usageObj = usage as
            | {
                total_tokens?: number
                prompt_tokens?: number
                completion_tokens?: number
              }
            | undefined
          const tokens = usageObj?.total_tokens
          // 2026-12-05:号池/网关只回 total_tokens(或只回部分分项)时,AI 侧
          // usageDetail 可能缺席;若原样丢弃,落库后刷新就只剩 tokens,费用消失。
          // 这里在写面用同一份 upstream usage 补一份最小明细:分项缺失标记 estimated,
          // 权威 total 原样保留。已有 usageDetail 的旧链路零变化。
          const effectiveUsageDetail =
            usageDetail ??
            (typeof usageObj?.total_tokens === 'number' && usageObj.total_tokens > 0
              ? {
                  promptTokens: usageObj.prompt_tokens ?? null,
                  completionTokens:
                    usageObj.completion_tokens ??
                    (typeof usageObj.prompt_tokens === 'number'
                      ? Math.max(0, usageObj.total_tokens - usageObj.prompt_tokens)
                      : null),
                  totalTokens: usageObj.total_tokens,
                  reasoningTokens:
                    (usage as { reasoning_tokens?: number } | undefined)?.reasoning_tokens ?? null,
                  model: model ?? null,
                  estimated:
                    usageObj.prompt_tokens === null ||
                    usageObj.prompt_tokens === undefined ||
                    usageObj.completion_tokens === null ||
                    usageObj.completion_tokens === undefined,
                  costUsd: null,
                }
              : undefined)
          // F-300:给助手消息盖**绑定时刻落下的**权限档事实,按 messageId 取。
          // 回调请求体里的任何 workspacePath / permissionMode 都不参与 —— 客户端
          // 伪造路径拿不到更宽的徽章;取不到本 messageId 的章 → 不写 key(与"确实
          // 处于 default 档"是两回事)。
          let permissionMeta: Record<string, string> = {}
          try {
            const conv = await findConversationById(conversationId)
            const stamp = readMessagePermissionStamp(conv?.metadata, messageId)
            permissionMeta = permissionStamp(stamp?.mode)
          } catch (e) {
            request.log.warn(
              { err: errorMessage(e), conversationId },
              '[permission-stamp] 档位盖章失败(不影响消息落库)',
            )
          }
          await aiCallbackQueue.add('complete', {
            conversationId,
            userId,
            messageId: messageId ?? '',
            content,
            reasoning,
            tokens,
            // G3: 透传 LLM 扣费链路所需结构化字段
            model: model ?? undefined,
            provider,
            promptTokens: usageObj?.prompt_tokens,
            completionTokens: usageObj?.completion_tokens,
            // 幂等键:同一消息重试只扣一次(防 BullMQ 重试重复扣费)
            idempotencyKey: `${conversationId}:${messageId ?? ''}`,
            // 票59(3/3):regenerate 新回复的版本族坐标(worker 侧交 createMessage 落两列)
            ...(parentMessageId ? { parentMessageId } : {}),
            ...(siblingIndex !== undefined ? { siblingIndex } : {}),
            ...(userMessageId ? { userMessageId } : {}),
            // D24(2026-09-19 立):工具调用/终端任务随 metadata 落库
            // (chat_messages.metadata jsonb 列),恢复会话/回放/审计时还原工具卡与终端区。
            // 空数组不写 key:与"无工具调用"语义区分,避免 metadata 冗余。
            // D33(2026-09-23 立):体积护栏 —— 入队前对 metadata 各值做 64KB 上限降级,
            // 超限项变 { truncated: true, originalBytes } 占位(键保留,不丢字段不整条丢)。
            // 构造形状即 D24/G-166 既定形态:标量(model/usage/stub)恒写,
            // 结构化通道"无内容不写 key",空数组一律不写 —— worker 侧是浅合并
            // ({ ...prevMeta, ...metadata }),不写 key 才不会把已落库字段抹掉。
            metadata: capMetadataObject({
              model,
              usage,
              stub,
              ...(toolCalls && toolCalls.length > 0 ? { toolCalls } : {}),
              ...(terminalTasks && terminalTasks.length > 0 ? { terminalTasks } : {}),
              // planSteps(2026-09-21 立):空数组不写 key —— 与"本轮无计划"语义区分。
              ...(planSteps && planSteps.length > 0 ? { planSteps } : {}),
              // G-166:交代帧同规则 —— 空数组不写 key("本轮无引用/无注入")。
              ...(citations && citations.length > 0 ? { citations } : {}),
              ...(injections && injections.length > 0 ? { injections } : {}),
              ...(compaction ? { compaction } : {}),
              ...(retryNotice ? { retryNotice } : {}),
              // D33(2026-09-23 立):usageDetail / fallback / memoryUpdates 接线 ——
              // llm.py 发送端与 web 读回端(readUsageDetailFromMetadata 等)均已存在,
              // 此前仅校验不落库导致三通道断链(2026-09-24 实测修复)。空值不写 key。
              ...(effectiveUsageDetail ? { usageDetail: effectiveUsageDetail } : {}),
              ...(fallback ? { fallback } : {}),
              ...(memoryUpdates && memoryUpdates.length > 0 ? { memoryUpdates } : {}),
              // D33 剩余类(2026-09-24 立):中途引导注入记录(空数组不写 key)
              ...(steerApplied && steerApplied.length > 0 ? { steerApplied } : {}),
              // D33①(2026-09-26 接):排队消息快照。判据是 `!== undefined` 而不是 `length > 0`,
              // 与上面八通道**刻意相反**且不可"顺手对齐":空数组 = "这轮确实没有排队消息",缺键 =
              // "这版后端没有这个字段",读回侧要靠这一区分决定"抹掉上轮残留"还是"沿用未知"。
              // worker 侧是浅合并({ ...prevMeta, ...metadata })—— 只有真写出 [] 才能把上一轮
              // 落库的非空队列覆盖掉;不写 key 则残留会一直显示到该会话被新格式覆盖为止。
              ...(queueItems !== undefined ? { queueItems: capQueueItems(queueItems) } : {}),
              // G-94(2026-10-18 立):用户按停止时补发的半截回答带中断标注。键名与
              // conversation.py 取消支路写进会话记忆的那一对**逐字相同**
              // (metadata.interrupted / metadata.interrupt_reason)—— 读回侧
              // apps/web/src/hooks/use-chat/history-message.ts 与 MessageItem 的"已中断"行
              // 只认这两个键,后端两族各起一名就等于前端要写两份判据。
              // reason 缺省时**不写 reason 键**:前端据此走通用话术(有 reason = 用户取消专属话术),
              // 拿 'user_cancelled' 顶包就是把"没采到原因"冒充成"确认过原因"。
              // 非中断时不写键:worker 侧是浅合并,写 interrupted:false 会把已落库的真标注盖掉。
              ...(interrupted
                ? {
                    interrupted: true,
                    ...(interruptReason ? { interrupt_reason: interruptReason } : {}),
                  }
                : {}),
              // G-165:权限档同理"无记录即不写 key",前端据此区分"未盖章"与"default 档"。
              // 消费方 apps/web/src/hooks/use-chat/history-message.ts 读 meta.permissionMode
              // 渲染档位徽章 —— 章不入 payload 则该链路恒空(G-165 名存实亡)。
              ...permissionMeta,
            }),
          })
          return reply.status(202).send(success({ accepted: true, queued: true }))
        }

        // 队列不可用时降级:直接返回,AI service 会重试或放弃(由其策略决定)
        request.log.warn('aiCallbackQueue not available, callback dropped')
        return reply
          .status(202)
          .send(success({ accepted: true, queued: false, warning: 'queue unavailable' }))
      } catch (e) {
        request.log.error({ err: e }, 'ai callback enqueue failed')
        return reply.status(502).send(error(502, 'callback enqueue failed'))
      }
    },
  )
}

export default aiCallbackPlugin
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
