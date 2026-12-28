/** 灰度阶段顺序与百分比（唯一真相源：canary-service / tour-gray-release / admin-gray-release 共用）。 */
export const CANARY_STAGE_ORDER = [
  'off',
  'canary_1pct',
  'canary_5pct',
  'canary_25pct',
  'full',
] as const

export type CanaryStage = (typeof CANARY_STAGE_ORDER)[number]

export const CANARY_STAGE_PERCENT: Record<CanaryStage, number> = {
  off: 0,
  canary_1pct: 1,
  canary_5pct: 5,
  canary_25pct: 25,
  full: 100,
}

/** 后台创建灰度规则时，把百分比映射到最近阶段。 */
export function canaryStageForPercentage(percentage: number): CanaryStage {
  if (percentage >= 100) return 'full'
  if (percentage >= 25) return 'canary_25pct'
  if (percentage >= 5) return 'canary_5pct'
  return 'canary_1pct'
}
