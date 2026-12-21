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
 * 对外展示倍率刻度（2026-12-21 立）。
 *
 * 数据层 `points_multiplier` 仍是实际扣费倍率（1x = 1 智汇值/千 token = 10 元/百万 token），
 * 扣费公式与利润一分不改；只在面向用户与后台的读写边界把数字按 1/30 展示：
 * 展示 1x = 30 智汇值/千 token = 300 元/百万 token。
 * 这样同一档成本不变，但界面倍率落在与 WorkBuddy / Trae 同量级的 0.001x~1.2x 区间，
 * 不会出现 34.56x 这种把用户吓跑的展示；后台按展示值修改时会原样乘回存储口径。
 */
export const POINTS_MULTIPLIER_DISPLAY_DIVISOR = 30

/** 实际扣费倍率 → 对外展示倍率（保留 4 位小数，后台往返保存可精确还原两位小数实际值）。 */
export function toDisplayPointsMultiplier(actual: number): number {
  if (!Number.isFinite(actual) || actual <= 0) return actual
  return Number((actual / POINTS_MULTIPLIER_DISPLAY_DIVISOR).toFixed(4))
}

/** 对外展示倍率 → 实际扣费倍率（后台改价写库前换算，保留两位小数匹配 numeric(5,2)）。 */
export function fromDisplayPointsMultiplier(display: number): number {
  if (!Number.isFinite(display) || display <= 0) return display
  return Number((display * POINTS_MULTIPLIER_DISPLAY_DIVISOR).toFixed(2))
}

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
  /** 是否公开在架；同组有公开行时只按公开行取基准，非公开/停用旧行不参与抬价。 */
  isRelayPublic?: boolean | null
}

/** 逻辑模型归一:忽略大小写、空格、连字符与点号,保留中文,便于跨通道对齐同一模型。 */
function compactPointsModelKey(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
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

function buildOverrideGraph(rows: readonly PointsMultiplierOverrideRow[]): {
  validRows: Array<{ row: PointsMultiplierOverrideRow; value: number; keys: string[] }>
  find: (key: string) => string
} {
  const validRows: Array<{ row: PointsMultiplierOverrideRow; value: number; keys: string[] }> = []
  for (const row of rows) {
    const value = parsePointsMultiplierOverride(row.pointsMultiplier)
    if (value === null) continue
    const keys = pointsMultiplierRowKeys(row)
    if (keys.length === 0) continue
    validRows.push({ row, value, keys })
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
  return { validRows, find }
}

/** 查找与目标行同属一个逻辑模型组的全部行（后台改一个模型倍率时全渠道联动）。 */
export function findPointsMultiplierGroupMembers<T extends PointsMultiplierOverrideRow>(
  rows: readonly T[],
  target: PointsMultiplierOverrideRow,
): T[] {
  const withTarget = rows.includes(target as T) ? rows : [...rows, target as T]
  const { validRows, find } = buildOverrideGraph(withTarget)
  const targetKeys = pointsMultiplierRowKeys(target)
  if (targetKeys.length === 0) return rows.includes(target as T) ? [target as T] : []
  const root = find(targetKeys[0]!)
  return validRows.filter((item) => find(item.keys[0]!) === root).map((item) => item.row as T)
}

/**
 * 由 DB 行构造覆盖表。
 *
 * 2026-12-21 立:同一个逻辑模型在不同通道(平台/号池/不同上游端口)必须同倍率。
 * 做法是先按模型 id、去前缀裸名与展示名把同一模型的行并成一组,再为整组选唯一基准:
 *   · 取组内最高倍率作为统一基准(就高不就低),避免 1x 号池通道把已按成本校准的
 *     平台模型重新拉回亏本 1x;同组所有别名都写同一个基准值,展示与扣费自然同源;
 *   · 同倍率时按模型名升序稳定选一个,保证结果确定。
 */
export function buildPointsMultiplierOverrideMap(
  rows: readonly PointsMultiplierOverrideRow[],
): Map<string, number> {
  const { validRows, find } = buildOverrideGraph(rows)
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
    // 同组只要存在公开在架行，就只从公开行里选最高倍率；非公开行（上游内部/已下架但
    // 未清 flag 的遗留 1x）仅继承此基准，不能反过来把公开模型抬回 1x。整组都没有
    // 公开行时（如 pollinations 这类平台直连行）才用整组最高值兜底。
    const publicRows = list.filter((item) => item.row.isRelayPublic === true)
    const candidates = publicRows.length > 0 ? publicRows : list
    const chosen = [...candidates].sort((a, b) => {
      if (a.value !== b.value) return b.value - a.value
      return normalizePointsModelId(a.row.modelId).localeCompare(
        normalizePointsModelId(b.row.modelId),
      )
    })[0]!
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

/**
 * 根据 model_id 推断积分消耗倍数(5 档梯度:0x 免费 / 1x 经济 / 3x 标准 / 10x 高级 / 30x 旗舰)。
 * 委托共享规则源 `inferPointsMultiplierFromRules`,判定顺序与档位与原本地判定体一致。
 */
export function inferPointsMultiplier(modelId: string): number {
  return inferPointsMultiplierFromRules(modelId)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
