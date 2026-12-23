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
  type ModelPickerCatalogModel,
  type ModelPoolScope,
} from '@ihui/shared/chat/model-picker'
import { resolveModelVendorAsset } from '@ihui/shared/model-vendor'
import type { ModelListItem } from '../components/ModelList'

export function buildRnModelPickerItems(
  catalog: ReadonlyArray<LlmModel>,
  scope: ModelPoolScope,
): ModelListItem[] {
  const options = buildModelPickerOptions(catalog as ReadonlyArray<ModelPickerCatalogModel>, scope)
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
