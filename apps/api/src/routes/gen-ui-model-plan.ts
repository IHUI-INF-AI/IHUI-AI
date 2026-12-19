// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 的模型计划（POC 第十轮）
 *
 * 为什么要单独一层：
 *  - 生成页面是「一次请求、整份 JSON」的强格式任务，单模型抖动就会让用户看到 502；
 *  - 仓内已有唯一模型解析入口 `resolveDefaultChatModel()` 与末位兜底链，
 *    但它是「选一个」，这里是「排一个有序计划」，按序尝试、失败换下一个。
 *
 * 顺序口径：显式指定 → `GEN_UI_MODEL_CHAIN`（可选，逗号分隔）→ LITELLM_MODEL → 末位兜底链。
 * 任何一档都过退役守卫；同一模型只出现一次；最多 3 档（再多只是拖长失败路径）。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { env } from 'node:process'
import {
  LAST_RESORT_MODEL_CHAIN,
  isRetiredModel,
  resolveDefaultChatModel,
} from '../utils/retired-providers.js'

/** 一次生成最多尝试几个模型：覆盖「主 + 备 + 末位」，再多只是拖长失败耗时 */
export const MAX_GEN_UI_MODELS = 3

/** 单次尝试的留痕：成功也记，便于前端/日志说明「到底是谁出的结果」 */
export interface GenUiModelAttempt {
  /** 请求的模型 id（带 provider 前缀） */
  model: string
  /** 上游实际回的模型名（可能不带前缀或被网关改写） */
  usedModel?: string
  ok: boolean
  stub?: boolean
  /** 上游 HTTP 状态（仅失败时） */
  status?: number
  /** 成功时的正文字符数 */
  chars?: number
  /** 失败原因（截断后的短文案） */
  error?: string
}

/** 逗号分隔的模型链；空项丢弃 */
export function splitModelChain(raw: string | undefined | null): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * 纯函数：把候选排成有序计划。
 * 不读 env，方便单测；运行时入口见 `defaultGenUiModelPlan`。
 */
export function buildGenUiModelPlan(input: {
  requested?: string | null
  chain: readonly string[]
  max?: number
}): string[] {
  const max = Math.max(1, Math.min(input.max ?? MAX_GEN_UI_MODELS, 5))
  const plan: string[] = []
  for (const candidate of [input.requested ?? '', ...input.chain]) {
    const model = candidate.trim()
    if (!model || isRetiredModel(model) || plan.includes(model)) continue
    plan.push(model)
    if (plan.length >= max) break
  }
  return plan
}

/**
 * 运行时计划：显式 → 可配置链 → 默认模型 → 末位兜底。
 * 配置链只影响「先试谁」，末位链永远垫底，保证上游全挂时仍有最后一条腿。
 */
export function defaultGenUiModelPlan(requested?: string | null): string[] {
  const configured = splitModelChain(env.GEN_UI_MODEL_CHAIN)
  const chain =
    configured.length > 0
      ? [...configured, ...LAST_RESORT_MODEL_CHAIN]
      : [resolveDefaultChatModel(), ...LAST_RESORT_MODEL_CHAIN]
  return buildGenUiModelPlan({ requested, chain })
}

export interface OpenGenUiStreamResult {
  /** 建连成功且 body 可读时才有（探针模式下 response.body 已被消费，读 body 字段） */
  response?: Response
  /** 可交给下游消费的流：探针成功时是「已读字节 + 剩余流」的回放 */
  body?: ReadableStream<Uint8Array>
  /** 实际选中的模型 */
  model: string
  /** 失败档位的留痕（成功的档不在这里） */
  attempts: GenUiModelAttempt[]
  /** 全失败时的最后原因 */
  error: string
}

/** 首帧探针结果：ok 时 body 可消费；firstType 仅用于测试/日志 */
export interface GenUiStreamProbe {
  ok: boolean
  body?: ReadableStream<Uint8Array>
  error?: string
  firstType?: 'content' | 'done' | 'timeout'
}

/** 探针注入：路由传入真实实现，单测可传假实现 */
export type GenUiStreamInspector = (
  response: Response,
  signal: AbortSignal,
) => Promise<GenUiStreamProbe>

/**
 * 流式建连的降级决策：按计划逐档尝试，拿到 2xx + 可读 body 即返回。
 *
 * 为什么抽成注入式函数：换档规则（哪些算失败、要不要继续）是纯逻辑，
 * 不该为了测它去起 Fastify 或真连模型；路由只负责把 fetch 包进来。
 *
 * 注意：这里只管「建连」。一旦开始消费 body，就不能再换模型——
 * 否则前半段 A、后半段 B，输出语义会串。
 */
export async function openGenUiStream(
  plan: readonly string[],
  fetchStream: (model: string, signal: AbortSignal) => Promise<Response>,
  signal: AbortSignal,
  inspect?: GenUiStreamInspector,
): Promise<OpenGenUiStreamResult> {
  const attempts: GenUiModelAttempt[] = []
  let lastError = '未知错误'

  for (const model of plan) {
    if (signal.aborted) {
      return { model: '', attempts, error: '客户端已取消' }
    }
    try {
      const response = await fetchStream(model, signal)
      if (response.ok && response.body) {
        if (!inspect) {
          return { response, body: response.body, model, attempts, error: '' }
        }

        const probe = await inspect(response, signal)
        if (signal.aborted) {
          await probe.body?.cancel().catch(() => undefined)
          return { model: '', attempts, error: '客户端已取消' }
        }
        if (probe.ok && probe.body) {
          return { response, body: probe.body, model, attempts, error: '' }
        }

        attempts.push({
          model,
          ok: false,
          status: response.status,
          error: (probe.error ?? '首帧不可用').slice(0, 300),
        })
        lastError = probe.error ?? '首帧不可用'
        continue
      }

      const text = await response.text().catch(() => '')
      attempts.push({
        model,
        ok: false,
        status: response.status,
        error: text.slice(0, 200) || `上游 HTTP ${response.status}`,
      })
      lastError = `上游 HTTP ${response.status}${text ? `：${text.slice(0, 200)}` : ''}`
    } catch (err) {
      if (signal.aborted) {
        return { model: '', attempts, error: '客户端已取消' }
      }
      const message = errorMessage(err)
      attempts.push({ model, ok: false, error: message.slice(0, 200) })
      lastError = message
    }
  }

  return { model: '', attempts, error: lastError }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
