// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管模型档位的唯一选项表（2026-12-18 上收共享层）：
 * Web 的 MasterTierPicker / 人格设置 与 RN 的输入卡档位选择器读同一份，
 * 改一处两端同时变；禁止在端内再抄第二份标签表。
 */
export type MasterModelTier = 'auto' | 'fast' | 'strong'

export interface MasterModelTierOption {
  value: MasterModelTier
  label: string
  hint: string
}

export const MODEL_TIER_OPTIONS: MasterModelTierOption[] = [
  { value: 'auto', label: '自动', hint: '按部署默认走，不额外指定' },
  { value: 'strong', label: '强档', hint: '压最强的那条腿，慢一点但稳' },
  { value: 'fast', label: '快档', hint: '压最快的那条腿，先出结果再细修' },
]

/** 档位面板顶部说明（Web 与 RN 的输入卡档位面板共用一句文案）。 */
export const MODEL_TIER_PANEL_HINT =
  '模型档位 · 总管和它派出去的智能体都按这一档跑；每个档位可单独指定模型，未指定时按部署默认'

/** 三个档位各自指定的模型；null = 不单独指定，跟随部署默认。 */
export type MasterTierModelMap = Record<MasterModelTier, string | null>

export const EMPTY_MASTER_TIER_MODEL_MAP: MasterTierModelMap = {
  auto: null,
  fast: null,
  strong: null,
}

function cleanTierModelId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || text.length > 200) return null
  if (/[\r\n\t\u0000-\u001f]/.test(text)) return null
  return text
}

/** 把接口/本地状态归一到三个档位的模型表；乱七八糟的值一律回 null（跟随默认）。 */
export function normalizeMasterTierModelMap(value: unknown): MasterTierModelMap {
  const record =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    auto: cleanTierModelId(record.auto),
    fast: cleanTierModelId(record.fast),
    strong: cleanTierModelId(record.strong),
  }
}

export type MasterPersonaStyle = 'brief' | 'detailed'
export type MasterPersonaProactivity = 'proactive' | 'passive'

export interface MasterPersonaSnapshot {
  style: MasterPersonaStyle | null
  proactivity: MasterPersonaProactivity | null
  preferredName: string | null
  modelTier: MasterModelTier | null
  modelTierModels?: MasterTierModelMap
}

export interface MasterPersonaPatch {
  style?: MasterPersonaStyle | null
  proactivity?: MasterPersonaProactivity | null
  preferredName?: string | null
  modelTier?: MasterModelTier | null
  modelTierModels?: Partial<MasterTierModelMap>
}

/**
 * 只提交真正发生变化的字段（2026-12-28）。
 *
 * 偏好接口是局部更新语义；如果偏好尚未成功拉回就整包提交本地默认值，
 * 会把服务端原有的风格、称呼和档位模型一起冲掉。这里按字段差异生成补丁，
 * 档位模型也按档位逐个比较，只提交变动的那一档。
 */
export function buildMasterPersonaPatch(
  current: MasterPersonaSnapshot,
  next: MasterPersonaSnapshot,
): MasterPersonaPatch {
  const patch: MasterPersonaPatch = {}
  if (next.style !== current.style) patch.style = next.style
  if (next.proactivity !== current.proactivity) patch.proactivity = next.proactivity
  if ((next.preferredName ?? null) !== (current.preferredName ?? null)) {
    patch.preferredName = next.preferredName ?? null
  }
  if (next.modelTier !== current.modelTier) patch.modelTier = next.modelTier
  if (next.modelTierModels !== undefined) {
    const before = normalizeMasterTierModelMap(current.modelTierModels)
    const after = normalizeMasterTierModelMap(next.modelTierModels)
    const changed: Partial<MasterTierModelMap> = {}
    for (const tier of ['auto', 'fast', 'strong'] as const) {
      if (after[tier] !== before[tier]) changed[tier] = after[tier]
    }
    if (Object.keys(changed).length > 0) patch.modelTierModels = changed
  }
  return patch
}

/** null / undefined 都归到「自动」。 */
export function normalizeModelTier(value: MasterModelTier | null | undefined): MasterModelTier {
  return value === 'fast' || value === 'strong' ? value : 'auto'
}

/** 触发按钮上的短标签：自动 → 自动档，快档/强档原样。 */
export function modelTierLabel(value: MasterModelTier | null | undefined): string {
  const tier = normalizeModelTier(value)
  if (tier === 'auto') return '自动档'
  return MODEL_TIER_OPTIONS.find((item) => item.value === tier)?.label ?? tier
}

/** 说明文案：当前档位对应的一句人话。 */
export function modelTierHint(value: MasterModelTier | null | undefined): string {
  const tier = normalizeModelTier(value)
  return MODEL_TIER_OPTIONS.find((item) => item.value === tier)?.hint ?? ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
