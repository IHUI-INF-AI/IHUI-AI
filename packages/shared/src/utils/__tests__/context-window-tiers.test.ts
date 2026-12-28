import { describe, expect, it } from 'vitest'

import {
  CONTEXT_WINDOW_TIERS,
  contextWindowTiersForCapacity,
  normalizeContextLimitOverride,
  resolveEffectiveContextLimit,
} from '../context-window-tiers'

describe('上下文窗口档位单一真相源', () => {
  it('按模型容量筛选可选档位且保持升序', () => {
    expect(contextWindowTiersForCapacity(128_000)).toEqual([8_000, 16_000, 32_000, 64_000, 128_000])
    expect(contextWindowTiersForCapacity(1_048_576)).toEqual([
      8_000, 16_000, 32_000, 64_000, 128_000, 200_000, 256_000, 512_000, 1_000_000,
    ])
    expect(contextWindowTiersForCapacity(0)).toEqual([...CONTEXT_WINDOW_TIERS])
  })

  it('非法值或超过模型容量的旧档位一律回落自动', () => {
    expect(normalizeContextLimitOverride(undefined, 128_000)).toBeUndefined()
    expect(normalizeContextLimitOverride(-1, 128_000)).toBeUndefined()
    expect(normalizeContextLimitOverride(64_000, 32_000)).toBeUndefined()
    expect(normalizeContextLimitOverride(64_000, 128_000)).toBe(64_000)
  })

  it('有效档位优先,否则按模型容量解析实际下发值', () => {
    expect(resolveEffectiveContextLimit(64_000, 128_000)).toBe(64_000)
    expect(resolveEffectiveContextLimit(undefined, 128_000)).toBe(128_000)
    expect(resolveEffectiveContextLimit(512_000, 128_000)).toBe(128_000)
    expect(resolveEffectiveContextLimit(undefined, 0)).toBe(0)
  })
})
