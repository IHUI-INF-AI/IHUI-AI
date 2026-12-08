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

export interface PoolModelIdentity {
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
