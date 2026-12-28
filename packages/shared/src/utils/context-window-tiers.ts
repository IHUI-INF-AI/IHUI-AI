// 上下文窗口档位(跨端共享单一真相源)
//
// 聊天页「模型选择列表」里的上下文档位选择条与请求里的 contextLimit 用同一张表:
// - 档位按常用窗口梯度给出,实际可选范围只到当前模型容量(不诱导用户选超过模型上限的值);
// - 未选档(undefined) = 自动跟随模型实际容量;
// - 选过档但换到更小窗口模型时,旧值超过容量按自动处理,避免把错误上限下发给后端。

/** 可选上下文窗口梯度(token)。只增不改语义;新增档位两端与测试同批生效。 */
export const CONTEXT_WINDOW_TIERS = [
  8_000, 16_000, 32_000, 64_000, 128_000, 200_000, 256_000, 512_000, 1_000_000, 2_000_000,
] as const

/** 当前模型容量内可选的档位(升序)。容量未知时给完整梯度。 */
export function contextWindowTiersForCapacity(capacity: number | null | undefined): number[] {
  if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity <= 0) {
    return [...CONTEXT_WINDOW_TIERS]
  }
  return CONTEXT_WINDOW_TIERS.filter((tier) => tier <= capacity)
}

/** 归一化用户选择:非法值或超过当前模型容量的旧值一律视为未选(自动)。 */
export function normalizeContextLimitOverride(
  value: number | null | undefined,
  capacity?: number | null,
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  const tokens = Math.trunc(value)
  if (
    typeof capacity === 'number' &&
    Number.isFinite(capacity) &&
    capacity > 0 &&
    tokens > capacity
  ) {
    return undefined
  }
  return tokens
}

/** 本轮实际下发给后端的上下文上限:有效用户档位优先,否则用模型容量。 */
export function resolveEffectiveContextLimit(
  override: number | null | undefined,
  capacity: number,
): number {
  const normalized = normalizeContextLimitOverride(override, capacity)
  if (normalized !== undefined) return normalized
  return typeof capacity === 'number' && Number.isFinite(capacity) && capacity > 0
    ? Math.trunc(capacity)
    : 0
}
