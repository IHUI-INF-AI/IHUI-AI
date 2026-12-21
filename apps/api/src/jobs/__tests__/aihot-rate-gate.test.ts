// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, beforeEach } from 'vitest'
import {
  AIHOT_DEFAULT_COOLDOWN_MS,
  AIHOT_MAX_COOLDOWN_MS,
  aihotCooldownRemainingMs,
  aihotCooldownState,
  assertAihotNotCoolingDown,
  evaluateAihotResponse,
  isAihotCoolingDown,
  noteAihotRateLimitStatus,
  resetAihotCooldownForTests,
} from '../aihot-rate-gate'

describe('aihot-rate-gate 限流判定', () => {
  beforeEach(() => {
    resetAihotCooldownForTests()
  })

  it('正常状态码不触发冷却，429/503/566/567 视为限流', () => {
    expect(evaluateAihotResponse(200, null)).toEqual({ limited: false, cooldownMs: 0 })
    expect(evaluateAihotResponse(404, null)).toEqual({ limited: false, cooldownMs: 0 })
    for (const status of [429, 503, 566, 567]) {
      const decision = evaluateAihotResponse(status, null)
      expect(decision.limited).toBe(true)
      expect(decision.cooldownMs).toBe(AIHOT_DEFAULT_COOLDOWN_MS)
    }
  })

  it('尊重 Retry-After（秒），异常值回落默认值并封顶 2 小时', () => {
    expect(evaluateAihotResponse(567, '120').cooldownMs).toBe(120_000)
    expect(evaluateAihotResponse(567, '0').cooldownMs).toBe(AIHOT_DEFAULT_COOLDOWN_MS)
    expect(evaluateAihotResponse(567, 'abc').cooldownMs).toBe(AIHOT_DEFAULT_COOLDOWN_MS)
    expect(evaluateAihotResponse(567, '999999').cooldownMs).toBe(AIHOT_MAX_COOLDOWN_MS)
  })

  it('共享冷却状态：登记后全进程停发请求，到期自动恢复', () => {
    const t0 = 1_000_000
    expect(isAihotCoolingDown(t0)).toBe(false)
    expect(noteAihotRateLimitStatus(567, null, '/hot-topics', t0)).toBe(true)
    expect(noteAihotRateLimitStatus(200, null, '/hot-topics', t0)).toBe(false)
    expect(isAihotCoolingDown(t0 + 10_000)).toBe(true)
    expect(aihotCooldownRemainingMs(t0 + 10_000)).toBe(AIHOT_DEFAULT_COOLDOWN_MS - 10_000)
    expect(aihotCooldownState(t0 + 10_000).reason).toContain('HTTP 567')
    expect(() => assertAihotNotCoolingDown(t0 + 10_000)).toThrow(/限流冷却中/)
    expect(isAihotCoolingDown(t0 + AIHOT_DEFAULT_COOLDOWN_MS + 1)).toBe(false)
    expect(() => assertAihotNotCoolingDown(t0 + AIHOT_DEFAULT_COOLDOWN_MS + 1)).not.toThrow()
  })
})