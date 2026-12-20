// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { z as zod } from 'zod'

// ===========================================================================
// b76-13 票2(2026-09-30 立):帧的字段级 schema + 装饰载荷的降级隔离
// ===========================================================================
//
// 机制(照上游 zcode wire-assembler/transport 的尺子改写到我方词汇):
//   · 进/出帧过**字段级 schema**:`.strict()`(枚举闭合、未知字段不静默收)+
//     `superRefine`(**跨字段结构不变量**:必填对、跨字段等值);校验失败 ⇒
//     typed fault(SCHEMA_MISMATCH),不是丢弃或放行 —— 丢是静默的,放行是把
//     畸形当事实;
//   · **装饰性**载荷显式标成一档(`.optional().catch(undefined)`):展示数据坏了
//     只让那张卡退化成纯文本,**不决定 row/帧/订阅的生死**。
//
// 为什么需要:我方 SSE 消费面此前没有字段级 schema(agent-events 的 parseXxx
// 是"显式挑字段"收窄,畸形即整格丢),出站侧 tool-approval 载荷形状甚至只住在
// 注释里;而既有守门(check-agent-event-parity / check-sse-dispatch-parity)判的
// 全是**事件名集合**,字段级对错无人看守。
//
// 本段只登记**有跨字段不变量或枚举闭合可判**的帧(子集,逐票扩);表外事件名
// 在 parseSseFrameSchema 里判"不在射程",交由既有解析层,不冒充判过。
// 生产侧同表实现:apps/ai-service/app/core/sse_contract.py::sse_frame_schema_fault
// (两份清单由本段注释与两侧测试钉住,先例:D174 traceId 判例表)。

/** 装饰性字段登记(**点号路径** `frame.field`):坏了只降级展示,不杀帧。 */
export const SSE_DECORATIVE_FIELDS: readonly string[] = [
  'terminal_end.output',
  'terminal_end.totalChars',
  'injection_applied.collapsed',
  'injection_applied.fullText',
  'tool-approval.args_preview',
]

/**
 * 控制面对象 schema 的**唯一**构造入口:恒 `.strict()`(未知字段不静默剥)。
 *
 * 立因(门 182 棘轮):逐处手写 `zod.object({…}).strict()` 时,"漏写 strict" Structurally
 * 不会报错,只会让边界静默变松;收进一个恒 strict 的工厂后,新增 schema 不可能漏。
 */
const strictObj = <T extends zod.ZodRawShape>(shape: T) => zod.object(shape).strict()

/** form_response 的成对判据(与 FormResponseWireBody 注释逐字同族):approve 带 values 无理由, reject 带理由无 values。 */
const formResponseSchema = strictObj({
    request_id: zod.string().min(1),
    kind: zod.string().min(1),
    action: zod.enum(['approve', 'reject']),
    values: zod.record(zod.string(), zod.unknown()).optional().catch(undefined),
    reject_reason: zod.string().optional().catch(undefined),
    message_id: zod.string().optional().catch(undefined),
  })
  .superRefine((v, ctx) => {
    if (v.action === 'approve') {
      if (v.values === undefined) {
        ctx.addIssue({
          code: 'custom',
          message: 'action=approve 必须带 values(拒绝零副作用不适用)',
        })
      }
      if (v.reject_reason !== undefined) {
        ctx.addIssue({ code: 'custom', message: 'action=approve 不得带 reject_reason' })
      }
    } else {
      if (v.reject_reason === undefined) {
        ctx.addIssue({
          code: 'custom',
          message: 'action=reject 必须带 reject_reason(空理由则整字段省略是生产侧纪律)',
        })
      }
      if (v.values !== undefined) {
        ctx.addIssue({ code: 'custom', message: 'action=reject 不得带 values(拒绝零副作用)' })
      }
    }
  })

/** terminal_end:status 枚举闭合;truncated=true 而 totalChars 缺席 ⇒ "截断却不知道截掉多少"的假话帧。 */
const terminalEndSchema = strictObj({
    terminalId: zod.string().min(1),
    status: zod.enum(['completed', 'failed']),
    // 装饰档:output 坏了 ⇒ 整字段按缺省处理(卡片退化成纯文本),不杀帧
    output: zod.string().optional().catch(undefined),
    totalChars: zod.number().int().nonnegative().optional().catch(undefined),
    truncated: zod.boolean().optional(),
    exitCode: zod.number().int().optional().catch(undefined),
    durationMs: zod.number().nonnegative().optional(),
    endedAt: zod.string().optional(),
    interactionCount: zod.number().int().nonnegative().optional().catch(undefined),
    messageId: zod.string().optional().catch(undefined),
  })
  .superRefine((v, ctx) => {
    if (v.truncated === true && v.totalChars === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'truncated=true 必须携带 totalChars(截断前的原始字符数)',
      })
    }
  })

/** retry_scheduled:三计数字段闭合(负 attempt/退避 ⇒ 假话帧)。 */
const retryScheduledSchema = strictObj({
    attempt: zod.number().int().nonnegative(),
    maxRetries: zod.number().int().nonnegative(),
    retryInMs: zod.number().nonnegative(),
    httpStatus: zod.number().int().optional().catch(undefined),
  })

/** tool-delta:toolCallId 必需;truncated 缺席表示未截断(结构不变量:不能 truncated 而无 seq)。 */
const toolDeltaSchema = strictObj({
    toolCallId: zod.string().min(1),
    seq: zod.number().int().nonnegative(),
    partialText: zod.string(),
    truncated: zod.boolean().optional(),
  })

/** form_request:动作必须成对(恒含 approve 与 reject),字段集非空。 */
const formRequestSchema = zod
  .object({
    requestId: zod.string().min(1),
    sessionId: zod.string().optional().catch(undefined),
    kind: zod.string().min(1),
    fields: zod
      .array(zod.object({ key: zod.string(), type: zod.string(), required: zod.boolean() }))
      .min(1),
    actions: zod.array(zod.string()),
    messageId: zod.string().optional().catch(undefined),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (!(v.actions.includes('approve') && v.actions.includes('reject'))) {
      ctx.addIssue({
        code: 'custom',
        message: 'actions 必须成对(恒含 approve 与 reject),缺一条整帧不可用',
      })
    }
  })

/** 帧名 → 字段级 schema(**唯一登记处**;新帧带跨字段不变量时同票在此登记)。 */
export const SSE_FRAME_SCHEMAS: Record<string, zod.ZodTypeAny> = {
  form_response: formResponseSchema,
  terminal_end: terminalEndSchema,
  retry_scheduled: retryScheduledSchema,
  'tool-delta': toolDeltaSchema,
  form_request: formRequestSchema,
}

/** 字段级校验失败的 typed fault(不是静默丢弃,也不是放行)。 */
export interface SseFrameSchemaFault {
  code: 'SCHEMA_MISMATCH'
  event: string
  issues: readonly string[]
}

export type SseFrameSchemaResult =
  { ok: true; data: unknown } | { ok: false; fault: SseFrameSchemaFault }

/**
 * 帧级字段校验唯一出口:登记表内的帧过 schema(strict + superRefine);
 * 表外事件名 ⇒ ok(不在本尺子射程,交由既有解析层,不冒充判过)。
 */
export function parseSseFrameSchema(event: string, payload: unknown): SseFrameSchemaResult {
  const schema = SSE_FRAME_SCHEMAS[event]
  if (!schema) return { ok: true, data: payload }
  const parsed = schema.safeParse(payload)
  if (parsed.success) return { ok: true, data: parsed.data }
  return {
    ok: false,
    fault: {
      code: 'SCHEMA_MISMATCH',
      event,
      issues: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    },
  }
}
// ⁠​‌​​
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
