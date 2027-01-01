// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RECON-NOTE@2026-11-11 被测模块由 9db63619 入主线;52991b53 旧底稿同步误删本件且无替代引用面。本行为还原处置留痕。
/**
 * relay-pool-model-health 单测(2026-11-11):号池模型级健康状态机。
 * 纯内存模块,零 mock:覆盖 2 连击才 down、成功清除、到期进入复测队列且不再 fail-open、归一函数。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  isModelDown,
  isModelNotFoundSignal,
  listDueDownPoolModelEntries,
  markDownModelRecheckAttempt,
  normalizePoolUpstreamModelId,
  POOL_MODEL_DOWN_RECHECK_AFTER_MS,
  recordModelNotFound,
  recordModelSuccess,
  resetPoolModelHealthForTest,
} from '../src/services/relay-pool-model-health.js'

beforeEach(() => {
  resetPoolModelHealthForTest()
})

describe('normalizePoolUpstreamModelId(交集与状态键共用的归一判据)', () => {
  it('剥本平台前缀 + 小写 + trim', () => {
    expect(normalizePoolUpstreamModelId('trae', 'trae/GLM-4')).toBe('glm-4')
    expect(normalizePoolUpstreamModelId('trae', '  Doubao-Seed-2.1-Turbo  ')).toBe(
      'doubao-seed-2.1-turbo',
    )
  })

  it('裸名原样归一;他平台前缀不是前缀,保留', () => {
    expect(normalizePoolUpstreamModelId('trae', 'glm-4')).toBe('glm-4')
    expect(normalizePoolUpstreamModelId('trae', 'qoder/kmodel')).toBe('qoder/kmodel')
  })

  it('按 `/` 边界判定,不做字符串截断', () => {
    expect(normalizePoolUpstreamModelId('trae', 'traeX/Foo')).toBe('traex/foo')
  })
})

describe('recordModelNotFound / isModelDown 状态机', () => {
  it('单次 404 不 down,连续 2 次才 down(防抖动误杀)', () => {
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('trae', 'glm-4')).toBe(false)
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('trae', 'glm-4')).toBe(true)
  })

  it('前缀形态与裸名同键:两种上报混打也计入连击', () => {
    recordModelNotFound('trae', 'trae/GLM-4')
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('trae', 'trae/glm-4')).toBe(true)
  })

  it('调用成功清除结论,且连击计数一并作废', () => {
    recordModelNotFound('trae', 'glm-4')
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('trae', 'glm-4')).toBe(true)
    recordModelSuccess('trae', 'trae/GLM-4')
    expect(isModelDown('trae', 'glm-4')).toBe(false)
    // 计数已清零:再来一次 404 不该直接 down
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('trae', 'glm-4')).toBe(false)
  })

  it('键含平台:同名模型跨平台互不干扰', () => {
    recordModelNotFound('trae', 'glm-4')
    recordModelNotFound('trae', 'glm-4')
    expect(isModelDown('workbuddy', 'glm-4')).toBe(false)
  })

  it('down 不再按 TTL 自动放行:到期只进入复测队列,没拿到成功证据仍保持 down', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2027-01-01T00:00:00.000Z'))
      recordModelNotFound('trae', 'trae/GLM-4')
      recordModelNotFound('trae', 'GLM-4')
      expect(isModelDown('trae', 'glm-4')).toBe(true)
      expect(listDueDownPoolModelEntries()).toHaveLength(0)

      // 20min 到期:不再删除结论/放回选择器,而是进入到期复测队列
      vi.advanceTimersByTime(POOL_MODEL_DOWN_RECHECK_AFTER_MS - 1)
      expect(listDueDownPoolModelEntries()).toHaveLength(0)
      vi.advanceTimersByTime(1)
      expect(isModelDown('trae', 'glm-4')).toBe(true)
      const due = listDueDownPoolModelEntries()
      expect(due).toHaveLength(1)
      expect(due[0]).toMatchObject({
        providerCode: 'trae',
        modelId: 'glm-4',
        probeModel: 'GLM-4',
      })

      // 复测失败:mark 重新计时,仍保持 down,再过 20min 才会再次到期
      markDownModelRecheckAttempt('trae', 'GLM-4')
      expect(isModelDown('trae', 'glm-4')).toBe(true)
      expect(listDueDownPoolModelEntries()).toHaveLength(0)
      vi.advanceTimersByTime(POOL_MODEL_DOWN_RECHECK_AFTER_MS)
      expect(listDueDownPoolModelEntries()).toHaveLength(1)

      // 成功证据(主动复测或真实流量)才清除
      recordModelSuccess('trae', 'trae/GLM-4')
      expect(isModelDown('trae', 'glm-4')).toBe(false)
      expect(listDueDownPoolModelEntries()).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('isModelNotFoundSignal(HTTP 200 错误帧里的模型不存在判据)', () => {
  it('识别常见上游模型不存在/不支持文本与业务码', () => {
    for (const text of [
      'model_not_found',
      'Model not found: gpt-x',
      'Model gpt-x not found',
      'The model `gpt-x` does not exist',
      'model [MiniMax-M3] service info not found',
      'no such model: glm-5',
      'unknown model deepseek-v9',
      '模型不存在',
      '模型 glm-5 未找到',
      '模型暂不支持',
      '找不到模型 glm-5',
      '{"type":"not_found_error","message":"model: claude-3-5-sonnet"}',
      'model: claude-3-5-sonnet not found',
      'models/gemini-2.5-pro is not found for API version v1beta',
      'The model gpt-x is not found',
      'invalid model name: gpt-x',
    ]) {
      expect(isModelNotFoundSignal(text), text).toBe(true)
    }
  })

  it('不把额度/鉴权/限流/普通请求错误误判为模型不存在', () => {
    for (const text of [
      'quota exceeded',
      'unauthorized',
      'rate limit exceeded',
      'invalid parameter: temperature',
      'model is busy, please retry',
      'service temporarily unavailable',
      'model gateway endpoint not found',
      'model service token not found',
    ]) {
      expect(isModelNotFoundSignal(text), text).toBe(false)
    }
  })
})

afterEach(() => {
  vi.useRealTimers()
})
