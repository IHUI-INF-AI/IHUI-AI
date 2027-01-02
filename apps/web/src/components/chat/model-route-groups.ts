// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型选择器的「一个模型一行」聚合(2026-12-03 立)
 *
 * 原先是「一个接入端口一个模型名」:trae/gpt-5.4、workbuddy/gpt-5.4 各一行,
 * 名字一模一样却各走各的端口。这里按 modelKey(裸名+区)把同名路线聚成一行:
 * - 行内 routes 保留真实接入通道(平台 / 本人号池 / 运营池);
 * - 发送时仍用真实句柄;只有同一归属档下挂了多个号池端口时,才改用裸模型名,
 *   让服务端按目录快照跨端口选号。
 *
 * 纯函数,不依赖 React / i18n,便于单测。
 */
import type { ModelOption, ModelRouteOption } from './model-tier-utils'

export type ModelPoolScope = 'personal' | 'ops'

export const POOL_SCOPE_GROUP_VENDOR = {
  personal: 'pool_personal',
  ops: 'pool_ops',
} as const

function routeOf(opt: ModelOption): ModelRouteOption {
  return {
    id: opt.value,
    channel: opt.channel ?? 'platform',
    ...(opt.poolScope ? { poolScope: opt.poolScope } : {}),
    provider: opt.provider ?? opt.vendor ?? '',
    ...(opt.bareModel ? { bareModel: opt.bareModel } : {}),
    ...(opt.accountCount !== undefined ? { accountCount: opt.accountCount } : {}),
    ...(opt.pointsMultiplier !== undefined ? { pointsMultiplier: opt.pointsMultiplier } : {}),
    ...(opt.inputPricePerMillion !== undefined
      ? { inputPricePerMillion: opt.inputPricePerMillion }
      : {}),
    ...(opt.outputPricePerMillion !== undefined
      ? { outputPricePerMillion: opt.outputPricePerMillion }
      : {}),
    ...(opt.billingMode ? { billingMode: opt.billingMode } : {}),
    ...(opt.perUnitPrice !== undefined ? { perUnitPrice: opt.perUnitPrice } : {}),
    ...(opt.videoUnit !== undefined ? { videoUnit: opt.videoUnit } : {}),
  }
}

/**
 * 当前切换键下可见的路线:我的号池只看 personal;平台+运营池看 platform + ops。
 * 管理员（isAdmin）的全部模型都归本人调度：切换键不再裁掉任何通道，个人/平台运维两档均见全量。
 */
export function filterRoutesByScope(
  options: ModelOption[],
  scope: ModelPoolScope,
  includeAllRoutes = false,
): ModelOption[] {
  if (includeAllRoutes) return options
  return options.filter((opt) => {
    if (opt.channel !== 'pool') return scope === 'ops'
    return opt.poolScope === scope
  })
}

function routeRank(
  route: ModelRouteOption,
  scope: ModelPoolScope,
  includeAllRoutes: boolean,
): number {
  // 管理员在「个人」档保留全量通道可见，但同名模型优先展示本人号池路线，
  // 避免聚合行仍挂在平台 SwiftAPI 上继续消耗平台额度。
  if (includeAllRoutes && scope === 'personal') {
    if (route.channel === 'pool' && route.poolScope === 'personal') return 0
    if (route.channel === 'platform') return 1
    return 2
  }
  if (route.channel === 'platform') return scope === 'ops' || includeAllRoutes ? 0 : 10
  return route.poolScope === 'personal' ? 1 : 2
}

/** 点了必失败的健康结论;rate_limit/未知不算,避免一次抖动就把整行锁死 */
const BLOCKING_HEALTH_REASONS = new Set(['quota', 'auth', 'model_missing'])

function isRouteUsable(opt: ModelOption): boolean {
  const reason = (opt.healthReason ?? '').trim()
  return !reason || !BLOCKING_HEALTH_REASONS.has(reason)
}

/**
 * 行首选通道的排序:先可用,再按当前归属档偏好。
 * - 平台+运营池(含管理员默认档):平台 > 号池；
 * - 管理员「个人」档:本人号池 > 平台 > 运营池（本人号池无可用腿时平台兜底）；
 * 平台腿被判额度/密钥/下线时,同行的号池腿应顶上 —— 否则聚合行会被平台腿拖死,
 * 用户明明有号也点不了。
 */
function selectionRank(opt: ModelOption, scope: ModelPoolScope, includeAllRoutes: boolean): number {
  if (includeAllRoutes && scope === 'personal') {
    if (opt.channel === 'pool' && opt.poolScope === 'personal') {
      return isRouteUsable(opt) ? 0 : 5
    }
    if (opt.channel === 'platform') return isRouteUsable(opt) ? 1 : 6
    return isRouteUsable(opt) ? 2 : 7
  }
  if (opt.channel === 'platform') {
    if (scope !== 'ops' && !includeAllRoutes) return 10
    return isRouteUsable(opt) ? 0 : 4
  }
  return opt.poolScope === 'personal' ? 1 : 2
}

/**
 * 同名路线聚合。输入应是已经按当前 scope 过滤过的路线。
 * `value` 的选取:
 * - 平台+运营池:优先平台句柄(官方链路优先,平台没有才走运营池);
 * - 我的号池（含管理员个人档全量视图）:优先本人号池句柄;同档多端口时用裸名,
 *   服务端跨端口选号。
 */
export function groupModelRoutes(
  options: ModelOption[],
  scope: ModelPoolScope,
  includeAllRoutes = false,
): ModelOption[] {
  const groups = new Map<string, ModelOption[]>()
  for (const opt of options) {
    const key = opt.modelKey ?? `${opt.channel ?? 'platform'}|${opt.value.toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push(opt)
    groups.set(key, list)
  }

  const out: ModelOption[] = []
  for (const [key, list] of groups) {
    const routes = list
      .map(routeOf)
      .sort((a, b) => routeRank(a, scope, includeAllRoutes) - routeRank(b, scope, includeAllRoutes))
    const preferred = [...list].sort(
      (a, b) =>
        selectionRank(a, scope, includeAllRoutes) - selectionRank(b, scope, includeAllRoutes),
    )[0]!
    const poolRoutes = list.filter((opt) => opt.channel === 'pool')
    // 跨端口发送的前提:各端口的上游真实名必须指向同一个模型。大小写差异
    // (`GLM-5.3-Flash` vs `glm-5.3-flash`)是同一模型的两种拼法,不能因此判成
    // 「名字不一致」而放弃跨端口;每个端口各自的真实大小写由服务端快照回查。
    const bareModels = new Map<string, string>()
    for (const opt of poolRoutes) {
      if (!opt.bareModel) continue
      const key = opt.bareModel.trim().toLowerCase()
      if (!key || bareModels.has(key)) continue
      bareModels.set(key, opt.bareModel)
    }
    const sharedBareModel = bareModels.size === 1 ? [...bareModels.values()][0] : undefined
    const multiPoolPort =
      preferred.channel === 'pool' && poolRoutes.length > 1 && Boolean(sharedBareModel)
    const accountCount = poolRoutes.reduce((sum, opt) => sum + (opt.accountCount ?? 0), 0)

    out.push({
      ...preferred,
      // 服务端跨端口选号的请求值:各端口一致的真实上游名(不带 <平台>/ 前缀),
      // 由目录快照回查端口;名称不一致时退回首选句柄,宁可不跨端口也不猜错名。
      value: multiPoolPort ? sharedBareModel! : preferred.value,
      channel: preferred.channel,
      poolScope: preferred.channel === 'pool' ? (preferred.poolScope ?? scope) : undefined,
      modelKey: key,
      provider: preferred.provider ?? preferred.vendor,
      accountCount: poolRoutes.length > 0 ? accountCount : undefined,
      routes,
      routeCount: routes.length,
      // 行归属:平台保持厂商分组;号池独有归到「我的号池 / 运营池」两组,避免与平台组混排
      vendor:
        preferred.channel === 'platform'
          ? (preferred.vendor ?? preferred.provider)
          : POOL_SCOPE_GROUP_VENDOR[preferred.poolScope ?? scope],
    })
  }
  return out
}

/** 当前目录里是否存在「我的号池」通道(切换键在无个人号时置灰) */
export function hasPersonalPoolRoutes(options: ModelOption[]): boolean {
  return options.some((opt) => opt.channel === 'pool' && opt.poolScope === 'personal')
}

/** 2027-01-03:该路线在当前归属档下是否真的可发送(号池路线必须归属档一致,平台路线不限) */
function routeMatchesScope(opt: ModelOption, scope: ModelPoolScope): boolean {
  return opt.channel !== 'pool' || (opt.poolScope ?? 'ops') === scope
}

/**
 * 2027-01-03 立:发送前可用性自检 —— 当前选中值在「当前归属档」下是否真有可发送路线。
 * 例:codearts/glm-5.4 只挂在个人档,用户当前是运营档 ⇒ 返回 false(旧逻辑只看
 * optionListContainsValue 会被另一档的同名路线骗过,界面显示 GLM 5.4 却在发送时 409)。
 */
export function isModelValueSendable(
  options: ModelOption[],
  value: string,
  scope: ModelPoolScope,
): boolean {
  const requested = (value ?? '').trim()
  if (!requested || requested === 'auto') return true
  const lower = requested.toLowerCase()
  const hasNamespace = lower.includes('/')
  const bare = hasNamespace ? lower.slice(lower.lastIndexOf('/') + 1) : lower
  for (const opt of options) {
    const optValue = (opt.value ?? '').toLowerCase()
    const optBare = (opt.bareModel ?? '').trim().toLowerCase()
    // 带平台前缀的精确句柄只认同名句柄;裸名才允许按 bareModel 匹配同额模型。
    const matched = optValue === lower || (!hasNamespace && optBare === bare)
    if (!matched) continue
    if (routeMatchesScope(opt, scope)) return true
  }
  for (const opt of options) {
    for (const route of opt.routes ?? []) {
      const rid = (route.id ?? '').toLowerCase()
      const rbare = (route.bareModel ?? '').toLowerCase()
      const matched = rid === lower || (!hasNamespace && rbare === bare)
      if (!matched) continue
      if (route.channel !== 'pool' || (route.poolScope ?? 'ops') === scope) return true
    }
  }
  return false
}

/**
 * 2027-01-03 立:选中值在当前档不可发送时的替代选项 —— 先找同款模型在当前档仍可用的
 * 真实路线(如 codearts/glm-5.4 → 裸名 glm-5.4),找不到返回 null(调用方回自动选择)。
 */
export function resolveSendableReplacement(
  options: ModelOption[],
  value: string,
  scope: ModelPoolScope,
): { value: string; channel: 'platform' | 'pool'; poolScope?: ModelPoolScope } | null {
  const requested = (value ?? '').trim()
  if (!requested) return null
  const lower = requested.toLowerCase()
  const bare = lower.includes('/') ? lower.slice(lower.lastIndexOf('/') + 1) : lower
  const candidates = options.filter((opt) => routeMatchesScope(opt, scope))
  const match =
    candidates.find((opt) => (opt.value ?? '').toLowerCase() === lower) ??
    candidates.find((opt) => {
      const optBare = (opt.bareModel ?? '').trim().toLowerCase()
      const optValue = (opt.value ?? '').toLowerCase()
      return optBare === bare || optValue === bare || optValue.endsWith(`/${bare}`)
    })
  if (!match) return null
  const channel = match.channel ?? 'platform'
  return {
    value: match.value,
    channel,
    ...(channel === 'pool' ? { poolScope: match.poolScope ?? scope } : {}),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
