// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 积分消耗倍数:api 侧纯接线层(2026-11-23 收敛到共享单一规则源)。
 *
 * 规则表与关键词推断解释器住在 `@ihui/shared` 的 `points-multiplier-rules`
 * (JSON 单一真相源);本文件只保留 DB 覆盖值解析/合并的纯函数,推断委托共享规则,
 * 调用方 import 路径不变。语义边界不变:DB 覆盖优先,null=没配,0=显式免费。
 */
import { inferPointsMultiplierFromRules } from '@ihui/shared'

/**
 * 把 DB 的 numeric(5,2) 覆盖值解析成有限非负数;空值/坏值返回 null。
 * 单独抽出来是为了让"后台配置值"与"关键词推断"有明确边界:
 * null = 没配,继续走 inferPointsMultiplier;0 = 显式免费,不要被当成没配。
 */
export function parsePointsMultiplierOverride(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 覆盖值优先;未配置/坏值回落到关键词推断。纯函数,零 IO。 */
export function resolvePointsMultiplierWithOverride(
  modelId: string,
  override?: number | null,
): number {
  const parsed = parsePointsMultiplierOverride(override)
  return parsed === null ? inferPointsMultiplier(modelId) : parsed
}

/** 模型名归一:小写、去首尾空白、去号池后缀 ` [provider]`。 */
export function normalizePointsModelId(modelId: string): string {
  return (modelId || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\[[^\]]*\]\s*$/, '')
}

/**
 * 按渠道隔离倍率（2026-12-25 李总定规）：
 * 同名模型跨渠道价格由各渠道真实采购成本决定，任何带 providerCode 的查询都只认
 * 该渠道自己的配置行；未指定渠道时才查全局，且同名多渠道冲突时留空不跨渠道取最高。
 */
export function isProviderScopedPointsMultiplierProvider(providerCode?: string | null): boolean {
  return Boolean((providerCode || '').trim())
}

function providerRowKey(providerCode: string, modelId: string): string {
  return `scope:${providerCode.trim().toLowerCase()}|raw:${normalizePointsModelId(modelId)}`
}

interface PointsMultiplierOverrideRow {
  modelId: string
  displayName?: string | null
  providerCode?: string | null
  pointsMultiplier: string | number | null
  /** 是否公开在架；同组有公开行时只按公开行取基准，非公开/停用旧行不参与抬价。 */
  isRelayPublic?: boolean | null
}

/**
 * 逻辑模型归一:忽略大小写、空格、连字符与点号,保留中文,便于跨通道对齐同一模型。
 * 加号必须先转成 `plus` 再剥离符号:否则 `Command R+` / `Command A+` 的背景名
 * 会被归一成 `Command R` / `Command A`,把不同型号并进同一倍率组(实测 1.3x 被抬到 21.6x)。
 */
function compactPointsModelKey(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
}

/** 个人号池历史别名（person-xxx-261111）剥掉前缀与日期后缀后按同一逻辑模型归组。 */
function compactPersonalAliasKey(normalized: string): string {
  const alias = normalized.replace(/^person-/, '').replace(/-\d{6}$/, '')
  return alias === normalized ? '' : compactPointsModelKey(alias)
}

/**
 * 已核实为同一模型、但各渠道 model_id 写法不同的别名组（2026-12-21 立）。
 * 只登记确认等价的发布名，不做通用日期裁剪，避免把不同快照版本（如 0731 与最新版）误合并。
 */
const LOGICAL_MODEL_ALIAS_COMPACT: Readonly<Record<string, string>> = {
  deepseekv41flash: 'deepseekv41flash',
  deepseekv41flash1017: 'deepseekv41flash',
}

function logicalAliasKeys(normalized: string): string[] {
  const lastSegment = normalized.split('/').pop() || ''
  const targets = new Set<string>()
  for (const candidate of [normalized, lastSegment]) {
    const stripped = candidate
      .replace(/^sn-/, '')
      .replace(/^person-/, '')
      .replace(/-\d{6}$/, '')
      .replace(/-\d{4}$/, '')
    const compact = compactPointsModelKey(stripped)
    const target = LOGICAL_MODEL_ALIAS_COMPACT[compact]
    if (target) targets.add(target)
  }
  return [...targets].map((compact) => `alias:${compact}`)
}

/** 一行可用于逻辑模型归组/查找的全部键（build 与 lookup 必须同源）。 */
function pointsMultiplierRowKeys(row: PointsMultiplierOverrideRow): string[] {
  const raw = normalizePointsModelId(row.modelId)
  if (!raw) return []
  const keys: string[] = [`raw:${raw}`]
  const provider = (row.providerCode || '').trim().toLowerCase()
  if (provider) keys.push(`provider:${provider}/${raw}`)
  const lastSegment = raw.split('/').pop()
  if (lastSegment) keys.push(`last:${lastSegment}`)
  const compactId = compactPointsModelKey(raw)
  if (compactId) keys.push(`cid:${compactId}`)
  const aliasCompactId = compactPersonalAliasKey(raw)
  if (aliasCompactId && aliasCompactId !== compactId) keys.push(`cid:${aliasCompactId}`)
  keys.push(...logicalAliasKeys(raw))
  const compactName = compactPointsModelKey(row.displayName || '')
  if (compactName) keys.push(`dn:${compactName}`)
  return [...new Set(keys)]
}

/**
 * 查找与目标行同属一个逻辑模型组的全部行（2026-12-25 起仅同渠道联动）。
 */
export function findPointsMultiplierGroupMembers<T extends PointsMultiplierOverrideRow>(
  rows: readonly T[],
  target: PointsMultiplierOverrideRow,
): T[] {
  const targetKeys = new Set(pointsMultiplierRowKeys(target))
  if (targetKeys.size === 0) return rows.includes(target as T) ? [target as T] : []
  const targetProvider = (target.providerCode || '').trim().toLowerCase()
  const all = rows.includes(target as T) ? rows : [...rows, target as T]
  return all.filter((row) => {
    const provider = (row.providerCode || '').trim().toLowerCase()
    if (targetProvider && provider && provider !== targetProvider) return false
    return pointsMultiplierRowKeys(row).some((key) => targetKeys.has(key))
  })
}

/**
 * 由 DB 行构造覆盖表（2026-12-25 改为渠道隔离，不再跨渠道取最高）。
 * - 渠道作用域键 `scope:<provider>|<rowKey>`：每个渠道只写自己的倍率，同渠道冲突取更低值；
 * - 全局键：只有同一逻辑键在所有渠道取值完全一致时才登记，冲突留空不串价。
 */
export function buildPointsMultiplierOverrideMap(
  rows: readonly PointsMultiplierOverrideRow[],
): Map<string, number> {
  const map = new Map<string, number>()
  const globalValues = new Map<string, Set<number>>()
  for (const row of rows) {
    const value = parsePointsMultiplierOverride(row.pointsMultiplier)
    if (value === null) continue
    const keys = pointsMultiplierRowKeys(row)
    if (keys.length === 0) continue
    const provider = (row.providerCode || '').trim().toLowerCase()
    if (provider) {
      for (const key of keys) {
        const scopedKey = `scope:${provider}|${key}`
        const existing = map.get(scopedKey)
        if (existing === undefined || value < existing) map.set(scopedKey, value)
      }
      const legacyKey = providerRowKey(provider, row.modelId)
      const existingLegacy = map.get(legacyKey)
      if (existingLegacy === undefined || value < existingLegacy) map.set(legacyKey, value)
    }
    for (const key of keys) {
      const set = globalValues.get(key) ?? new Set<number>()
      set.add(value)
      globalValues.set(key, set)
    }
  }
  for (const [key, values] of globalValues) {
    if (values.size === 1) map.set(key, [...values][0]!)
  }
  return map
}

/** 某模型可用于逻辑归组/活动匹配的全部键（与覆盖表 build 端同源）。 */
export function pointsMultiplierLookupKeys(modelId: string, displayName?: string | null): string[] {
  return pointsMultiplierRowKeys({ modelId, displayName, pointsMultiplier: 0 })
}

/** 按模型名查全局覆盖值（仅当跨渠道取值一致时才存在）。 */
export function lookupPointsMultiplierOverride(
  map: ReadonlyMap<string, number>,
  modelId: string,
  displayName?: string | null,
): number | undefined {
  const normalized = normalizePointsModelId(modelId)
  if (!normalized) return undefined
  const candidates = [`raw:${normalized}`]
  const lastSegment = normalized.split('/').pop()
  if (lastSegment) candidates.push(`last:${lastSegment}`)
  const compactId = compactPointsModelKey(normalized)
  if (compactId) candidates.push(`cid:${compactId}`)
  const aliasCompactId = compactPersonalAliasKey(normalized)
  if (aliasCompactId && aliasCompactId !== compactId) candidates.push(`cid:${aliasCompactId}`)
  candidates.push(...logicalAliasKeys(normalized))
  const compactName = compactPointsModelKey(displayName || '')
  if (compactName) candidates.push(`dn:${compactName}`)
  for (const key of candidates) {
    const hit = map.get(key)
    if (hit !== undefined) return hit
  }
  return undefined
}

/** 查指定渠道自己的倍率；只读 `scope:<provider>|...` 作用域键，不拿其他渠道兜底。 */
export function lookupProviderPointsMultiplierOverride(
  map: ReadonlyMap<string, number>,
  providerCode: string | null | undefined,
  modelId: string,
  displayName?: string | null,
): number | undefined {
  const provider = (providerCode || '').trim().toLowerCase()
  const normalized = normalizePointsModelId(modelId)
  if (!provider || !normalized) return undefined
  const keys = pointsMultiplierRowKeys({ modelId, displayName, pointsMultiplier: 0 })
  for (const key of keys) {
    const hit = map.get(`scope:${provider}|${key}`)
    if (hit !== undefined) return hit
  }
  return map.get(providerRowKey(provider, normalized))
}

/**
 * 展示/计费统一入口：带 providerCode 时一律先取该渠道自己的行；
 * 渠道无独立覆盖时才回落全局一致值（冲突全局键不存在，不会串价）。
 */
export function lookupPointsMultiplierForProvider(
  map: ReadonlyMap<string, number>,
  providerCode: string | null | undefined,
  modelId: string,
  displayName?: string | null,
): number | undefined {
  if (isProviderScopedPointsMultiplierProvider(providerCode)) {
    const scoped = lookupProviderPointsMultiplierOverride(map, providerCode, modelId, displayName)
    if (scoped !== undefined) return scoped
  }
  return lookupPointsMultiplierOverride(map, modelId, displayName)
}

/**
 * 根据 model_id 推断积分消耗倍数(5 档梯度:0x 免费 / 1x 经济 / 3x 标准 / 10x 高级 / 30x 旗舰)。
 * 委托共享规则源 `inferPointsMultiplierFromRules`,判定顺序与档位与原本地判定体一致。
 */
export function inferPointsMultiplier(modelId: string): number {
  return inferPointsMultiplierFromRules(modelId)
}
/** 成本表键：完整模型 id 与最后一段裸名都登记，便于号池/平台前缀不同时命中同一模型。 */
function tokenCostModelKeys(modelId: string): string[] {
  const normalized = normalizePointsModelId(modelId)
  if (!normalized) return []
  const bare = normalized.split('/').pop() || ''
  return bare && bare !== normalized ? [normalized, bare] : [normalized]
}

export interface TokenCostPer1kRow {
  providerCode?: string | null
  modelId: string
  costInput: unknown
  costOutput: unknown
}

/**
 * 构造模型采购成本表（分/千 token）。
 * 同时登记渠道作用域键（p:<provider>|<模型键>）与全局兜底键；渠道作用域内同名模型各自取自己的
 * 输入/输出较高一侧，绝不跨渠道取最高，避免某一家高价把另一家活动折扣的保底抬高。
 */
export function buildTokenCostPer1kMap(rows: ReadonlyArray<TokenCostPer1kRow>): Map<string, number> {
  const map = new Map<string, number>()
  const putMax = (key: string, cost: number): void => {
    const prev = map.get(key) ?? 0
    if (cost > prev) map.set(key, cost)
  }
  for (const row of rows) {
    const input = Number(row.costInput)
    const output = Number(row.costOutput)
    if (!Number.isFinite(input) || !Number.isFinite(output)) continue
    const cost = Math.max(input, output)
    if (cost <= 0) continue
    const provider = (row.providerCode || '').trim().toLowerCase()
    for (const key of tokenCostModelKeys(row.modelId)) {
      if (provider) putMax(`p:${provider}|${key}`, cost)
      putMax(key, cost)
    }
  }
  return map
}

/**
 * 查活动保底用的采购成本（分/千 token）。
 * 传了渠道就只认该渠道自己的成本行；该渠道缺成本时返回 null，不借别家成本压自己的折扣。
 * 未传渠道（无渠道上下文的历史调用）才走全局兜底。
 */
export function lookupTokenCostPer1kFromMap(
  map: ReadonlyMap<string, number>,
  modelId: string,
  displayName?: string | null,
  providerCode?: string | null,
): number | null {
  const candidates = [...tokenCostModelKeys(modelId)]
  if (displayName) candidates.push(...tokenCostModelKeys(displayName))
  const provider = (providerCode || '').trim().toLowerCase()
  if (provider) {
    for (const key of candidates) {
      const hit = map.get(`p:${provider}|${key}`)
      if (hit !== undefined && hit > 0) return hit
    }
    return null
  }
  for (const key of candidates) {
    const hit = map.get(key)
    if (hit !== undefined && hit > 0) return hit
  }
  return null
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
