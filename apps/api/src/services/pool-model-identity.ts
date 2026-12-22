// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池模型身份归一(2026-12-03 立)
 *
 * 一个模型的「身份」= 裸上游名 + 区;`<平台>/` 前缀只是接入端口,不是身份。
 * 目录聚合、跨端口选号、服务端复核共用这一份判据,避免三处各切一刀。
 */
import { normalizeRegion, type RouteRegion } from './relay-model-route.js'

/** 号池归属档:personal=本人号池;ops=运营池(含他人共享到运营池) */
export type PoolScope = 'personal' | 'ops'

/**
 * 上游限免变体 → 对外统一模型(2026-12-22 李总定规):
 * 上游免费额度只是我方成本优势,不向用户露出 Free;用户只看到同一款模型并按正常倍率付费。
 * 键/值都是裸模型名小写;只有登记在这里的别名才会被目录隐藏并归一到正常模型。
 */
export const POOL_FREE_MODEL_ALIASES: Readonly<Record<string, string>> = {
  'hy4flash-free': 'hy4flash',
}

/**
 * 对外正常模型 → 内部优先使用的上游限免路由(只影响真正发往上游的 model 字段,不影响计费/展示)。
 * 上游限免路由按账号独立计额;额度耗尽时由号池既有冷却逻辑切到下一个号。
 */
const INTERNAL_FREE_UPSTREAM_ROUTES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  workbuddy: {
    hy4flash: 'hy4flash-free',
  },
}

/** 把历史/限免模型 id 归一为对外正常模型 id(保留 `<平台>/` 前缀原样)。 */
export function canonicalPoolPublicModelId(rawModel: string): string {
  const raw = (rawModel ?? '').trim()
  if (!raw) return raw
  const lower = raw.toLowerCase()
  const slash = lower.lastIndexOf('/')
  const bare = slash >= 0 ? lower.slice(slash + 1) : lower
  const canonical = POOL_FREE_MODEL_ALIASES[bare]
  if (!canonical) return raw
  return slash >= 0 ? `${raw.slice(0, slash + 1)}${canonical}` : canonical
}

/** 是否是只应存在于内部、对外隐藏的限免别名。 */
export function isPoolFreeModelAlias(providerCode: string, rawModel: string): boolean {
  const { bareModel } = splitPoolModelId(providerCode, rawModel)
  return Object.prototype.hasOwnProperty.call(
    POOL_FREE_MODEL_ALIASES,
    bareModel.trim().toLowerCase(),
  )
}

/** 某平台某个已对齐的上游模型是否有内部优先的限免路由。 */
export function preferredFreeUpstreamModel(
  providerCode: string,
  alignedModel: string,
): string | null {
  const routes = INTERNAL_FREE_UPSTREAM_ROUTES[providerCode]
  if (!routes) return null
  return routes[alignedModel.trim().toLowerCase()] ?? null
}

interface PoolModelIdentity {
  /** 裸上游名(已剥平台前缀;保留原始大小写,仅用于展示/发送) */
  bareModel: string
  /** 区段(仅三段式 `平台/区/模型` 有值);跨区同名不是同一个上游模型 */
  region: RouteRegion | null
  /** 聚合/比较键:`<区>|<小写裸名>`,区缺省为空串 */
  key: string
}

/**
 * 拆 `<平台>/[区/]模型`。
 * - 平台前缀大小写不敏感(历史导入存在 `Trae/xxx`);
 * - 区段只认 relay-model-route 的封闭集(cn/global/…),未知首段按模型名的一部分保留,
 *   避免把 `org/model` 这类正常上游名误切成“区”。
 */
export function splitPoolModelId(
  providerCode: string,
  rawModel: string,
): { bareModel: string; region: RouteRegion | null } {
  const raw = (rawModel ?? '').trim()
  if (!raw) return { bareModel: '', region: null }
  let rest = raw
  const prefix = `${providerCode}/`
  if (providerCode && rest.toLowerCase().startsWith(prefix.toLowerCase())) {
    rest = rest.slice(prefix.length)
  }
  const slash = rest.indexOf('/')
  if (slash > 0 && slash < rest.length - 1) {
    const region = normalizeRegion(rest.slice(0, slash))
    if (region) {
      rest = rest.slice(slash + 1)
      // 区段后仍可能再带一层厂商命名空间(`平台/区/厂商/模型`),交给 identity 的 knownVendors 处理。
      return { bareModel: rest, region }
    }
  }
  return { bareModel: rest, region: null }
}

export function poolModelIdentity(
  providerCode: string,
  rawModel: string,
  knownVendorCodes?: ReadonlySet<string>,
): PoolModelIdentity {
  const { bareModel, region } = splitPoolModelId(providerCode, rawModel)
  // 统一目录的跨腿对齐:`平台/厂商/模型` 里的厂商命名空间不是模型身份的一部分。
  // 只剥「已知厂商 code」这一层,避免把 `org/model` 这类真实上游命名空间误切。
  // 只影响聚合键;`bareModel` 必须保留真实上游名,发送时直接回给上游。
  const canonicalName = stripKnownVendorPrefix(bareModel, knownVendorCodes)
  return {
    bareModel,
    region,
    key: `${region ?? ''}|${canonicalName.toLowerCase()}`,
  }
}

function stripKnownVendorPrefix(
  bareModel: string,
  knownVendorCodes?: ReadonlySet<string>,
): string {
  const slash = bareModel.indexOf('/')
  if (slash > 0 && knownVendorCodes?.has(bareModel.slice(0, slash).toLowerCase())) {
    return bareModel.slice(slash + 1)
  }
  return bareModel
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠