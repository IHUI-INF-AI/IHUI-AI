// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SwiftAPI(x5m5x)GPT Image 生图通道(2026-12-14 接通)。
 *
 * 只有 `gpt-image-*` 家族走这里;Agnes 仍走原 callVendor('agnes') 分支。
 * 密钥与网关地址从 ai_model_config 的 swiftapi_image 行现读,管理员轮换 key 后
 * 不需要改代码。上游是 OpenAI images 协议:POST /v1/images/generations。
 */

import { and, eq, isNull } from 'drizzle-orm'
import { aiModelConfig } from '@ihui/database'
import { db } from '../db/index.js'
import { decryptCredential } from '../utils/crypto.js'
import {
  isPaidChannelCandidateAllowed,
  loadPaidChannelPolicy,
  PaidChannelNotAuthorizedError,
} from './ai-paid-channel-policy.js'
import { verifyPaidChannelConsentToken } from './ai-paid-channel-consent-token.js'

export function isSwiftApiImageModel(bareModel: string): boolean {
  return bareModel.trim().toLowerCase().startsWith('gpt-image-')
}

/** 上游只接受 1024x1024 / 1536x1024 / 1024x1536;把比例与档位折成这三档。 */
function swiftApiImageSize(size?: string, ratio?: string): string {
  const r = (ratio ?? '').trim()
  if (r === '16:9' || r === '4:3' || r === '3:2' || r === '21:9') return '1536x1024'
  if (r === '9:16' || r === '3:4' || r === '2:3') return '1024x1536'
  if (r === '1:1') return '1024x1024'
  const s = (size ?? '').trim().toLowerCase()
  if (s === '1536x1024' || s === '1024x1536' || s === '1024x1024') return s
  return '1024x1024'
}

interface SwiftApiImageInput {
  model: string
  prompt: string
  size?: string
  ratio?: string
  n?: number
  /** 当前登录用户 ID，用于校验运行时单次同意短票归属。 */
  userId?: string
  /** 管理员在确认弹窗同意后签发的一次性短票。 */
  consentToken?: string
}

/**
 * 真调 SwiftAPI 生图。失败抛 Error(调用方转 502),成功返回上游原始 JSON
 * (data[0].url 或 data[0].b64_json,两种都已被 pickGeneratedImageUrl 兼容)。
 * 2.6 档实测单张 20-30s,超时给 180s,避免慢图被误判失败。
 */
export async function generateSwiftApiImage(input: SwiftApiImageInput): Promise<unknown> {
  const [cfg] = await db
    .select({
      baseUrl: aiModelConfig.baseUrl,
      apiKeyEnc: aiModelConfig.apiKeyEnc,
      enabled: aiModelConfig.enabled,
    })
    .from(aiModelConfig)
    .where(and(eq(aiModelConfig.providerCode, 'swiftapi_image'), isNull(aiModelConfig.ownerUuid)))
    .orderBy(aiModelConfig.id)
    .limit(1)
  if (!cfg?.enabled || !cfg.baseUrl || !cfg.apiKeyEnc) {
    throw new Error('智汇AI 生图通道未配置(swiftapi_image)')
  }
  const policy = await loadPaidChannelPolicy()
  let allowed = isPaidChannelCandidateAllowed(policy, 'swiftapi_image', input.model)
  if (!allowed && input.userId) {
    allowed = await verifyPaidChannelConsentToken(
      input.consentToken,
      input.userId,
      'swiftapi_image',
      input.model,
    )
  }
  if (!allowed) {
    throw new PaidChannelNotAuthorizedError(
      `平台付费生图模型「${input.model}」尚未获得管理员授权，已拦截`,
      'swiftapi_image',
      input.model,
    )
  }
  const apiKey = decryptCredential(cfg.apiKeyEnc)
  const body = {
    model: input.model,
    prompt: input.prompt,
    n: Math.min(4, Math.max(1, Math.floor(input.n ?? 1))),
    size: swiftApiImageSize(input.size, input.ratio),
  }
  const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  })
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  if (!res.ok) {
    const errVal = (json as { error?: { message?: string } | string } | null)?.error
    const msg =
      typeof errVal === 'string'
        ? errVal
        : (errVal?.message ?? (text.trim() ? text.slice(0, 300) : `HTTP ${res.status}`))
    throw new Error(`智汇AI 生图失败(${res.status}): ${msg}`)
  }
  return json
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
