// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一模型目录(/chat/models)→ RN 模型选择条目。
 *
 * 与 Web `buildOptionsFromApi` / `groupByCategory` 同一套共享内核
 * (`@ihui/shared/chat/model-picker`):展开 routes、按归属档过滤、整理展示名、
 * 去重、裁掉不可选/旧代模型,再按用途分类。首页、对话页、智能体创建页
 * 的模型选择都必须走这里,禁止再各自 map 一份。
 */
import type { LlmModel } from '@ihui/api-client'
import {
  buildModelPickerOptions,
  sameModelId,
  type ModelPickerCatalogModel,
  type ModelPoolScope,
} from '@ihui/shared/chat/model-picker'
import { resolveModelVendorAsset } from '@ihui/shared/model-vendor'
import type { ModelListItem } from '../components/ModelList'

export function buildRnModelPickerItems(
  catalog: ReadonlyArray<LlmModel>,
  scope: ModelPoolScope,
  includeAllRoutes = false,
): ModelListItem[] {
  const options = buildModelPickerOptions(
    catalog as ReadonlyArray<ModelPickerCatalogModel>,
    scope,
    includeAllRoutes,
  )
  return options.map((opt) => ({
    id: opt.id,
    name: opt.label,
    description: '',
    icon: 'M',
    isFree: (opt.pointsMultiplier ?? 1) === 0,
    hideRank: true,
    category: opt.category,
    modelTier: opt.tier,
    vendor:
      resolveModelVendorAsset({
        id: opt.id,
        name: opt.label,
        provider: opt.provider,
        bareModel: opt.bareModel,
      }) ?? 'platform',
    pointsMultiplier: opt.pointsMultiplier,
    basePointsMultiplier: opt.basePointsMultiplier,
    promotion: opt.promotion,
    billingMode: opt.billingMode,
    perUnitPrice: opt.perUnitPrice,
    basePerUnitPrice: opt.basePerUnitPrice,
    videoUnit: opt.videoUnit,
    capsVerified: opt.capsVerified,
    matchIds: opt.matchIds,
    channel: opt.channel,
    poolScope: opt.poolScope,
    locked: opt.locked,
    routeCount: opt.routeCount,
    accountCount: opt.accountCount,
    provider: opt.provider,
    capabilities: opt.capabilities,
    contextLength: opt.contextLength,
    inputPricePerMillion: opt.inputPricePerMillion,
    outputPricePerMillion: opt.outputPricePerMillion,
    verifiedAt: opt.verifiedAt,
    healthReason: opt.healthReason,
    healthError: opt.healthError,
  }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 选默认聊天模型（2026-12-24 修「问 AI 自动发送落到 OpenAI Fast 报 key 未配置」）。
 *
 * - 候选只取 buildRnModelPickerItems 已过滤后的可选项（隐藏档/判死档/legacy/中间件都不进）；
 * - preferredIds 按顺序命中，允许服务端默认值与目录 id 存在厂商前缀别名（如
 *   doubao/person-xxx 对 person-xxx），用共享层 sameModelId 同一套等价判据；
 * - 没有可用默认值时优先最新对话档，绝不再回落到原始 modelsRaw[0]。
 */
export function pickDefaultRnChatModel(
  catalog: ReadonlyArray<LlmModel>,
  scope: ModelPoolScope,
  preferredIds?: ReadonlyArray<string | null | undefined>,
): ModelListItem | null {
  const items = buildRnModelPickerItems(catalog, scope).filter(
    (item) => item.category === 'chat' || item.category === 'vision',
  )
  if (items.length === 0) return null
  // 2026-12-24:目录自带 known-good 的 default 行(展示名「自动」)优先于服务端
  // preferred/default 值(那可能指向会拒答的好模型);普通用户打开对话页即走稳定通道。
  const knownGood = items.find(
    (item) => item.id === 'default' || (item.matchIds ?? []).includes('default'),
  )
  if (knownGood) return knownGood
  for (const raw of preferredIds ?? []) {
    const preferred = (raw ?? '').trim()
    if (!preferred) continue
    const hit = items.find(
      (item) =>
        item.id === preferred ||
        (item.matchIds ?? []).some((id) => id === preferred || sameModelId(id, preferred)),
    )
    if (hit) return hit
  }
  return items.find((item) => item.modelTier === 'latest') ?? items[0] ?? null
}
