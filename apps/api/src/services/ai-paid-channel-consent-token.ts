// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { SignJWT, jwtVerify } from 'jose'
import { config } from '../config/index.js'

/** 运行时单次付费模型同意票：短时效、绑定用户、限定模型集合，不改全局授权策略。 */
const PAID_CONSENT_AUDIENCE = 'ihui-paid-channel-consent'
const PAID_CONSENT_TYPE = 'paid-channel-consent'
const PAID_CONSENT_TTL_SECONDS = 120
const MAX_ALLOWED_MODELS = 64

interface PaidConsentModelEntry {
  providerCode: string
  modelId: string
}

export async function mintPaidChannelConsentToken(input: {
  userId: string
  allowedModels: PaidConsentModelEntry[]
  ttlSeconds?: number
}): Promise<{ token: string; expiresIn: number }> {
  const seen = new Set<string>()
  const allowedModels: PaidConsentModelEntry[] = []
  for (const entry of input.allowedModels) {
    const providerCode = entry.providerCode.trim().toLowerCase()
    const modelId = entry.modelId.trim()
    if (!providerCode || !modelId) continue
    if (providerCode.length > 80 || modelId.length > 160) continue
    const key = `${providerCode}\u0000${modelId.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    allowedModels.push({ providerCode, modelId })
    if (allowedModels.length >= MAX_ALLOWED_MODELS) break
  }
  if (allowedModels.length === 0) {
    throw new Error('至少选择一个允许使用的付费模型')
  }
  const rawTtl = input.ttlSeconds ?? PAID_CONSENT_TTL_SECONDS
  const ttl = Math.max(30, Math.min(Math.floor(rawTtl), 180))
  const token = await new SignJWT({
    type: PAID_CONSENT_TYPE,
    allowedModels,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(input.userId)
    .setAudience(PAID_CONSENT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(new TextEncoder().encode(config.JWT_SECRET))
  return { token, expiresIn: ttl }
}

function modelNames(model: string): Set<string> {
  const raw = model.trim().toLowerCase()
  const names = new Set<string>()
  if (!raw) return names
  names.add(raw)
  if (raw.includes('/')) names.add(raw.slice(raw.lastIndexOf('/') + 1))
  return names
}

/**
 * 校验运行时单次同意短票是否由当前管理员签发、未过期且覆盖指定渠道 + 模型。
 * 仅用于不经过 ai-service 的 API 侧付费通道（如 SwiftAPI 生图）。
 */
export async function verifyPaidChannelConsentToken(
  token: string | undefined,
  userId: string,
  providerCode: string,
  model: string,
): Promise<boolean> {
  const raw = (token ?? '').trim()
  const uid = userId.trim()
  const provider = providerCode.trim().toLowerCase()
  if (!raw || !uid || !provider) return false
  try {
    const { payload } = await jwtVerify(raw, new TextEncoder().encode(config.JWT_SECRET), {
      audience: PAID_CONSENT_AUDIENCE,
    })
    if (payload.type !== PAID_CONSENT_TYPE) return false
    if (payload.sub !== uid) return false
    const allowed = Array.isArray(payload.allowedModels) ? payload.allowedModels : []
    const wanted = modelNames(model)
    return allowed.some((item) => {
      if (!item || typeof item !== 'object') return false
      const entry = item as { providerCode?: unknown; modelId?: unknown }
      if (String(entry.providerCode ?? '').trim().toLowerCase() !== provider) return false
      const permitted = modelNames(String(entry.modelId ?? ''))
      for (const name of wanted) if (permitted.has(name)) return true
      return false
    })
  } catch {
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
