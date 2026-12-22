// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型选择器 —— 类型与共享纯函数转出(2026-08-29 立,2026-12-23 收口共享层)
 *
 * 纯函数本体已下沉 `@ihui/shared/chat/model-picker`,Web 与 RN 共用同一份
 * 展示名整理 / 代次筛选 / 用途分类逻辑;本文件只保留 Web 行选项的 TypeScript 类型与
 * Web 专属的 `modelIconVendorOf`,并转出共享函数供现有调用方零改动继续引用。
 */

import {
  formatContextWindow,
  type ModelCapabilities,
  type ModelCapabilityKey,
  type ModelTier,
  type ModelUsageCategory,
} from '@ihui/shared'
import { resolveModelVendor } from '@ihui/shared/model-vendor'

export {
  filterByCapabilities,
  formatModelDisplayLabel,
  groupByCategory,
  idProbeKeys,
  sameModelId,
  sortByCategoryOrder,
  splitByTier,
} from '@ihui/shared/chat/model-picker'

export interface ModelRouteOption {
  id: string
  channel: 'platform' | 'pool'
  poolScope?: 'personal' | 'ops'
  provider: string
  bareModel?: string
  accountCount?: number
  pointsMultiplier?: number
  basePointsMultiplier?: number
  points_multiplier?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billingMode?: 'token' | 'per_image' | 'per_video' | 'per_call'
  perUnitPrice?: number
  basePerUnitPrice?: number
  videoUnit?: 'call' | 'second' | null
  health_status?: string
  health_reason?: string
  health_error?: string
}

export interface ModelOption {
  value: string
  label: string
  modelKey?: string
  poolScope?: 'personal' | 'ops'
  provider?: string
  publicBrand?: boolean
  bareModel?: string
  routes?: ModelRouteOption[]
  routeCount?: number
  accountCount?: number
  channel?: 'platform' | 'pool'
  id?: string
  descriptionKey?: string
  vendor?: string
  iconUrl?: string
  pointsMultiplier?: number
  basePointsMultiplier?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billingMode?: 'token' | 'per_image' | 'per_video' | 'per_call'
  perUnitPrice?: number
  basePerUnitPrice?: number
  videoUnit?: 'call' | 'second' | null
  contextLength?: number
  isOfficial?: boolean
  subsidy?: boolean
  locked?: boolean
  category?: ModelUsageCategory
  tier?: ModelTier
  family?: string
  classifyReason?: string
  capabilities?: ModelCapabilities
  verified?: boolean
  verifiedAt?: number
  healthError?: string
  healthReason?: string
  capsVerified?: CapsVerified
  promotion?: {
    id: string
    name: string
    discountMultiplier: number
    discountLabel: string
    startsAt: string
    endsAt: string
  }
}

export interface CapsVerified {
  stream: boolean | null
  tools: boolean | null
  context: { ok: boolean | null; tokens: number }
}

/** tokens → 上下文规模标签(唯一实现已下沉 @ihui/shared 的 formatContextWindow) */
export const formatContextTokens = formatContextWindow

export type { ModelTier, ModelUsageCategory, ModelCapabilities, ModelCapabilityKey }

/**
 * 模型行/触发器图标取哪个厂商（2026-12-14 收口）。
 *
 * `publicBrand` 只表示“对普通用户隐藏接入平台”，绝不能因此把模型品牌也抹掉——
 * 那样每行都会落到项目兜底 logo，用户看到的就是“所有模型图标都一样”。
 * 模型品牌始终先从模型名推断；只有管理员视图认不出品牌时才回落到平台图标。
 */
export function modelIconVendorOf(
  opt: Pick<ModelOption, 'value' | 'bareModel' | 'label' | 'provider' | 'vendor'>,
  platformFallback: boolean,
): string | undefined {
  return (
    resolveModelVendor({
      id: opt.value,
      name: opt.label,
      provider: opt.provider,
      bareModel: opt.bareModel,
    }) ?? (platformFallback ? (opt.provider ?? opt.vendor) : undefined)
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
