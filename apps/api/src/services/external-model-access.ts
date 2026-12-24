/**
 * 外部 API 模型准入（2026-12-24 李总确认）：
 * 非公开的零价模型别名（如 workbuddy/auto、qoder/auto、default、balanced-model 等）
 * 只服务管理员/内部链路，禁止外部 API Key 调用，避免把内部路由别名当免费模型使用。
 *
 * 判定口径：
 * - 精确命中公开配置行（isRelayPublic=true）→ 放行（含公开零价免费模型，如 zhipu glm-4-flash）；
 * - 精确命中非公开且零价（输入/输出价均 <= 0）的全局配置行 → 拦截；
 * - 请求带 provider/ 前缀、裸模型名命中该 provider 下的非公开零价行 → 拦截；
 * - 非公开但有正价的模型不在此规则内（由既有计费链路收费）。
 */
import { eq } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { logger } from '../utils/logger.js'

export interface ExternalModelAccessRow {
  modelId: string
  providerCode: string | null
  isRelayPublic: boolean | null
  inputPricePer1k: number | string | null
  outputPricePer1k: number | string | null
}

const CATALOG_TTL_MS = 60_000
let cache: { rows: ExternalModelAccessRow[]; expiresAt: number } | null = null

export function clearExternalModelAccessCache(): void {
  cache = null
}

function isZeroPriceRow(row: ExternalModelAccessRow): boolean {
  return (
    Math.max(0, Number(row.inputPricePer1k ?? 0) || 0) <= 0 &&
    Math.max(0, Number(row.outputPricePer1k ?? 0) || 0) <= 0
  )
}

/** 纯函数：给定全局模型配置行，判断请求模型是否属于“非公开零价别名”。 */
export function isNonPublicZeroPriceModelRequest(
  model: string,
  rows: ExternalModelAccessRow[],
): boolean {
  const normalized = model.trim().toLowerCase()
  if (!normalized) return false

  const exact = rows.filter((row) => row.modelId.trim().toLowerCase() === normalized)
  if (exact.some((row) => row.isRelayPublic === true)) return false
  if (exact.length > 0) {
    return exact.some(isZeroPriceRow) && !exact.some((row) => !isZeroPriceRow(row))
  }

  const slash = normalized.indexOf('/')
  if (slash > 0) {
    const provider = normalized.slice(0, slash)
    const suffix = normalized.slice(slash + 1)
    const providerRows = rows.filter(
      (row) =>
        (row.providerCode ?? '').trim().toLowerCase() === provider &&
        row.modelId.trim().toLowerCase() === suffix,
    )
    if (providerRows.some((row) => row.isRelayPublic === true)) return false
    if (providerRows.length > 0) {
      return providerRows.some(isZeroPriceRow) && !providerRows.some((row) => !isZeroPriceRow(row))
    }
  }
  return false
}

async function loadCatalog(): Promise<ExternalModelAccessRow[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.rows
  const rows = (await dbRead
    .select({
      modelId: aiModelConfigModels.modelId,
      providerCode: aiModelConfig.providerCode,
      isRelayPublic: aiModelConfigModels.isRelayPublic,
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(eq(aiModelConfigModels.enabled, true))) as ExternalModelAccessRow[]
  cache = { rows, expiresAt: Date.now() + CATALOG_TTL_MS }
  return rows
}

/** 请求模型是否应被外部 API 拦截（仅非公开零价别名返回 true）。 */
export async function isBlockedExternalModelAlias(model: string): Promise<boolean> {
  try {
    const rows = await loadCatalog()
    return isNonPublicZeroPriceModelRequest(model, rows)
  } catch (err) {
    // 配置目录读不到不扩大拦截面；真实计费仍由 fail-closed 定价闸兜底。
    logger.warn('[external-model-access] 模型目录读取失败，跳过非公开别名拦截', {
      model,
      err: String(err),
    })
    return false
  }
}