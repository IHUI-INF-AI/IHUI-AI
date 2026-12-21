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
import { IHUI_POINTS_MAP, inferPointsMultiplierFromRules } from '@ihui/shared'

export { IHUI_POINTS_MAP }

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

export interface PointsMultiplierOverrideRow {
  modelId: string
  displayName?: string | null
  providerCode?: string | null
  pointsMultiplier: string | number | null
  updatedAt?: Date | string | null
}

/** 逻辑模型归一:忽略大小写、空格、连字符与点号,保留中文,便于跨通道对齐同一模型。 */
function compactPointsModelKey(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
}

function pointsRowTimeMs(value: Date | string | null | undefined): number {
  if (value === null || value === undefined) return 0
  const t = value instanceof Date ? value.getTime() : Date.parse(String(value))
  return Number.isFinite(t) ? t : 0
}

/**
 * 由 DB 行构造覆盖表。
 *
 * 2026-12-21 立:同一个逻辑模型在不同通道(平台/号池/不同上游端口)必须同倍率。
 * 做法是先按模型 id、去前缀裸名与展示名把同一模型的行并成一组,再为整组选唯一基准:
 *   · 有 WorkBuddy 行 → 以 WorkBuddy 为统一基准(它按上游 credits 给出精确倍率);
 *   · 没有 WorkBuddy 行 → 沿用调用方给出的优先顺序第一条(公开优先、最近更新)。
 * 组内所有别名都写同一个基准值,展示与扣费自然同源。
 */
export function buildPointsMultiplierOverrideMap(
  rows: readonly PointsMultiplierOverrideRow[],
): Map<string, number> {
  const validRows: Array<{ row: PointsMultiplierOverrideRow; value: number; keys: string[] }> = []
  for (const row of rows) {
    const value = parsePointsMultiplierOverride(row.pointsMultiplier)
    if (value === null) continue
    const raw = normalizePointsModelId(row.modelId)
    if (!raw) continue
    const keys: string[] = [`raw:${raw}`]
    const provider = (row.providerCode || '').trim().toLowerCase()
    if (provider) keys.push(`provider:${provider}/${raw}`)
    const lastSegment = raw.split('/').pop()
    if (lastSegment) keys.push(`last:${lastSegment}`)
    const compactId = compactPointsModelKey(raw)
    if (compactId) keys.push(`cid:${compactId}`)
    const compactName = compactPointsModelKey(row.displayName || '')
    if (compactName) keys.push(`dn:${compactName}`)
    validRows.push({ row, value, keys: [...new Set(keys)] })
  }

  const parent = new Map<string, string>()
  const find = (key: string): string => {
    let root = key
    while (parent.has(root) && parent.get(root) !== root) root = parent.get(root)!
    let cur = key
    while (parent.has(cur) && parent.get(cur) !== root) {
      const next = parent.get(cur)!
      parent.set(cur, root)
      cur = next
    }
    return root
  }
  const union = (a: string, b: string): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }
  for (const item of validRows) {
    for (const key of item.keys) {
      if (!parent.has(key)) parent.set(key, key)
    }
    for (let i = 1; i < item.keys.length; i++) union(item.keys[0]!, item.keys[i]!)
  }

  const componentRows = new Map<
    string,
    Array<{ row: PointsMultiplierOverrideRow; value: number }>
  >()
  for (const item of validRows) {
    const root = find(item.keys[0]!)
    const list = componentRows.get(root) ?? []
    list.push({ row: item.row, value: item.value })
    componentRows.set(root, list)
  }

  const canonicalByRoot = new Map<string, number>()
  for (const [root, list] of componentRows) {
    const workbuddy = list.filter(
      (item) => (item.row.providerCode || '').trim().toLowerCase() === 'workbuddy',
    )
    const chosen =
      workbuddy.length > 0
        ? [...workbuddy].sort((a, b) => {
            const ta = pointsRowTimeMs(a.row.updatedAt)
            const tb = pointsRowTimeMs(b.row.updatedAt)
            if (tb !== ta) return tb - ta
            return normalizePointsModelId(a.row.modelId).localeCompare(
              normalizePointsModelId(b.row.modelId),
            )
          })[0]!
        : list[0]!
    canonicalByRoot.set(root, chosen.value)
  }

  const map = new Map<string, number>()
  for (const item of validRows) {
    const canonical = canonicalByRoot.get(find(item.keys[0]!))
    if (canonical === undefined) continue
    for (const key of item.keys) {
      if (!map.has(key)) map.set(key, canonical)
    }
  }
  return map
}

/** 按模型名查覆盖值;依次试完整名、最后一段、紧凑逻辑模型名与展示名。 */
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
  const compactName = compactPointsModelKey(displayName || '')
  if (compactName) candidates.push(`dn:${compactName}`)
  for (const key of candidates) {
    const hit = map.get(key)
    if (hit !== undefined) return hit
  }
  return undefined
}

/**
 * 根据 model_id 推断积分消耗倍数(5 档梯度:0x 免费 / 1x 经济 / 3x 标准 / 10x 高级 / 30x 旗舰)。
 * 委托共享规则源 `inferPointsMultiplierFromRules`,判定顺序与档位与原本地判定体一致。
 */
export function inferPointsMultiplier(modelId: string): number {
  return inferPointsMultiplierFromRules(modelId)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
