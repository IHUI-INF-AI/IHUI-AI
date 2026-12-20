// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * models.dev 元数据服务（2026-12-20 立，对标 Magpie 的模型目录元数据来源）。
 *
 * 从 https://models.dev/api.json 拉公开模型元数据（名称、描述、上下文/输出上限、
 * reasoning / tool_call 能力、成本…），按模型名归一化匹配后：
 * - `lookupModelsDevMeta(modelId)`：查单模型元数据（6h 进程内缓存，失败回上次快照）
 * - `syncModelsDevMetadata({ dryRun })`：给 ai_model_config_models 里**空白**的
 *   contextLength / maxOutputTokens / description / supportsToolCall 回填，
 *   已有值一律不覆盖（绝不拿外部元数据改已人工确认的值）。
 */
import { eq } from 'drizzle-orm'
import { aiModelConfigModels } from '@ihui/database'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import {
  fetchModelsDevRaw,
  type RawModelsDevProvider,
} from './models-dev-catalog.js'

const CATALOG_TTL_MS = 6 * 3600 * 1000

export interface ModelsDevModelMeta {
  id: string
  name: string
  description: string | null
  reasoning: boolean
  toolCall: boolean
  contextLimit: number | null
  outputLimit: number | null
  costInput: number | null
  costOutput: number | null
}

function finiteNum(v: unknown): number | null {
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** 模型名归一：小写、点/下划线→连字符、去 8 位日期尾缀（如 -20250929）。导出供单测。 */
export function normalizeModelId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[_.]/g, '-')
    .replace(/(-\d{8})$/, '')
}

function addIndexKey(map: Map<string, ModelsDevModelMeta>, key: string, meta: ModelsDevModelMeta): void {
  const k = normalizeModelId(key)
  if (k && !map.has(k)) map.set(k, meta)
}

/**
 * 把 models.dev api.json 的原始对象折成「归一化模型名 → 元数据」索引（纯函数，导出供单测）。
 * 同时登记全名（如 anthropic/claude-sonnet-4-5）与去供应商前缀的尾名（claude-sonnet-4-5）。
 */
export function buildModelsDevIndex(
  raw: Record<string, RawModelsDevProvider>,
): Map<string, ModelsDevModelMeta> {
  const map = new Map<string, ModelsDevModelMeta>()
  for (const [providerKey, provider] of Object.entries(raw ?? {})) {
    const models = provider?.models ?? {}
    for (const [modelKey, m] of Object.entries(models)) {
      if (!m || typeof m !== 'object') continue
      const id = String(m.id ?? modelKey)
      const meta: ModelsDevModelMeta = {
        id,
        name: String(m.name ?? id),
        description: typeof m.description === 'string' ? m.description : null,
        reasoning: Boolean(m.reasoning),
        toolCall: Boolean(m.tool_call),
        contextLimit: finiteNum(m.limit?.context),
        outputLimit: finiteNum(m.limit?.output),
        costInput: finiteNum(m.cost?.input),
        costOutput: finiteNum(m.cost?.output),
      }
      addIndexKey(map, id, meta)
      addIndexKey(map, modelKey, meta)
      if (id.includes('/')) addIndexKey(map, id.slice(id.lastIndexOf('/') + 1), meta)
      if (!id.includes('/') && providerKey) addIndexKey(map, `${providerKey}/${id}`, meta)
    }
  }
  return map
}

let catalogCache: { value: Map<string, ModelsDevModelMeta>; expiresAt: number } | null = null
let inflight: Promise<Map<string, ModelsDevModelMeta>> | null = null

/** 拉 models.dev 全量目录（6h 缓存；失败回上次快照，无快照则抛错）。 */
export async function getModelsDevCatalog(): Promise<Map<string, ModelsDevModelMeta>> {
  const now = Date.now()
  if (catalogCache && catalogCache.expiresAt > now) return catalogCache.value
  if (inflight) return inflight
  inflight = (async () => {
    try {
      const raw = await fetchModelsDevRaw({ timeoutMs: 20_000 })
      const index = buildModelsDevIndex(raw)
      if (index.size === 0) throw new Error('models.dev 返回空目录')
      catalogCache = { value: index, expiresAt: Date.now() + CATALOG_TTL_MS }
      return index
    } catch (e) {
      logger.warn('[models-dev] 目录拉取失败', {
        error: e instanceof Error ? e.message : String(e),
      })
      if (catalogCache) return catalogCache.value
      throw e
    } finally {
      inflight = null
    }
  })()
  return inflight
}

/** 查单个模型的 models.dev 元数据；无匹配返回 null。 */
export async function lookupModelsDevMeta(modelId: string): Promise<ModelsDevModelMeta | null> {
  const catalog = await getModelsDevCatalog()
  return catalog.get(normalizeModelId(modelId)) ?? null
}

/** 公开 /v1/models 附加字段的稳定形态(snake_case;无一手出处的字段整键省略)。 */
export interface ModelsDevWireMeta {
  name: string
  description?: string
  reasoning: boolean
  tool_call: boolean
  context_limit?: number
  output_limit?: number
  cost_input?: number
  cost_output?: number
}

/** 元数据 → 公开接口线上字段(纯函数,导出供单测)。空元数据返回 null。 */
export function modelsDevMetaToWire(meta: ModelsDevModelMeta | null | undefined): ModelsDevWireMeta | null {
  if (!meta) return null
  return {
    name: meta.name,
    ...(meta.description ? { description: meta.description } : {}),
    reasoning: meta.reasoning,
    tool_call: meta.toolCall,
    ...(meta.contextLimit !== null ? { context_limit: meta.contextLimit } : {}),
    ...(meta.outputLimit !== null ? { output_limit: meta.outputLimit } : {}),
    ...(meta.costInput !== null ? { cost_input: meta.costInput } : {}),
    ...(meta.costOutput !== null ? { cost_output: meta.costOutput } : {}),
  }
}

/**
 * 限时查元数据：公开 /v1/models 不允许被 models.dev 的冷拉取拖慢/失败。
 * 超时不取消底层拉取(共享 inflight 完成后会写缓存),本次只是不附带元数据。
 */
export async function lookupModelsDevMetaWithin(
  modelId: string,
  timeoutMs = 1200,
): Promise<ModelsDevWireMeta | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const meta = await Promise.race([
      lookupModelsDevMeta(modelId).catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs)
        timer.unref?.()
      }),
    ])
    return modelsDevMetaToWire(meta)
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export interface ModelsDevSyncSample {
  id: number
  modelId: string
  changes: Record<string, string | number | boolean>
}

export interface ModelsDevSyncResult {
  dryRun: boolean
  totalRows: number
  matchedRows: number
  updatedRows: number
  samples: ModelsDevSyncSample[]
}

/**
 * 把 models.dev 元数据回填进 ai_model_config_models 的**空白**字段。
 * 只补 null / 空串，已有值不覆盖；dryRun=true 只报计划不写库。
 */
export async function syncModelsDevMetadata(
  opts: { dryRun?: boolean } = {},
): Promise<ModelsDevSyncResult> {
  const dryRun = opts.dryRun === true
  const catalog = await getModelsDevCatalog()
  const rows = await db
    .select({
      id: aiModelConfigModels.id,
      modelId: aiModelConfigModels.modelId,
      contextLength: aiModelConfigModels.contextLength,
      maxOutputTokens: aiModelConfigModels.maxOutputTokens,
      description: aiModelConfigModels.description,
      supportsToolCall: aiModelConfigModels.supportsToolCall,
    })
    .from(aiModelConfigModels)

  let matchedRows = 0
  let updatedRows = 0
  const samples: ModelsDevSyncSample[] = []

  for (const row of rows) {
    const meta = catalog.get(normalizeModelId(row.modelId))
    if (!meta) continue
    matchedRows++
    const patch: {
      contextLength?: number
      maxOutputTokens?: number
      description?: string
      supportsToolCall?: boolean
    } = {}
    if (row.contextLength === null && meta.contextLimit !== null) patch.contextLength = meta.contextLimit
    if (row.maxOutputTokens === null && meta.outputLimit !== null)
      patch.maxOutputTokens = meta.outputLimit
    if ((row.description === null || row.description === '') && meta.description) {
      patch.description = meta.description
    }
    if (row.supportsToolCall === null && meta.toolCall) patch.supportsToolCall = true
    const keys = Object.keys(patch)
    if (keys.length === 0) continue
    if (samples.length < 20) samples.push({ id: row.id, modelId: row.modelId, changes: patch })
    if (!dryRun) {
      await db
        .update(aiModelConfigModels)
        .set(patch)
        .where(eq(aiModelConfigModels.id, row.id))
    }
    updatedRows++
  }

  return { dryRun, totalRows: rows.length, matchedRows, updatedRows, samples }
}