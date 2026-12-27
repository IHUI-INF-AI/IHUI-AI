// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach } from 'vitest'
import {
  clearPaidConsentToken,
  openPaidConsentFromError,
  storePaidConsentToken,
  takePaidConsentToken,
  useAiPaidConsentDialogStore,
} from '../ai-paid-consent-dialog'

describe('ai-paid-consent-dialog store', () => {
  beforeEach(() => {
    useAiPaidConsentDialogStore.getState().close()
    clearPaidConsentToken()
  })

  it('只认付费通道未授权错误码，其他错误不弹窗', () => {
    expect(openPaidConsentFromError('MODEL_NOT_CONFIGURED', undefined, 'x', 'm1')).toBe(false)
    expect(useAiPaidConsentDialogStore.getState().request).toBeNull()
  })

  it('命中错误码时记录渠道、模型与被拦截消息，供弹窗预选与重试', () => {
    expect(
      openPaidConsentFromError(
        'PAID_CHANNEL_NOT_AUTHORIZED',
        { providerCode: 'swiftapi', modelId: 'glm-5.4' },
        '平台付费模型「glm-5.4」尚未获得管理员授权，已拦截',
        'msg-1',
      ),
    ).toBe(true)
    expect(useAiPaidConsentDialogStore.getState().request).toEqual({
      providerCode: 'swiftapi',
      modelId: 'glm-5.4',
      messageId: 'msg-1',
    })
  })

  it('多模型联合授权上下文原样进入弹窗请求', () => {
    const requiredModels = [
      { providerCode: 'dashscope', modelId: 'qwen-plus' },
      { providerCode: 'dashscope', modelId: 'wanx-v1' },
      { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
    ]
    openPaidConsentFromError(
      'PAID_CHANNEL_NOT_AUTHORIZED',
      { providerCode: 'dashscope', modelId: 'qwen-plus', requiredModels },
      '平台付费模型「qwen-plus」尚未获得管理员授权，已拦截',
    )
    expect(useAiPaidConsentDialogStore.getState().request?.requiredModels).toEqual(requiredModels)
  })

  it('结构化字段缺失时从错误文案兜底识别模型名', () => {
    openPaidConsentFromError(
      'PAID_CHANNEL_NOT_AUTHORIZED',
      {},
      '平台付费模型「glm-5.4」尚未获得管理员授权，已拦截',
      'msg-2',
    )
    expect(useAiPaidConsentDialogStore.getState().request?.modelId).toBe('glm-5.4')
  })

  it('单次同意票只给票面模型且用一次即销毁', () => {
    storePaidConsentToken('short-ticket', 120, [{ providerCode: 'swiftapi', modelId: 'glm-5.4' }])
    expect(takePaidConsentToken('other-model')).toBeUndefined()
    expect(takePaidConsentToken('glm-5.4')).toBe('short-ticket')
    expect(takePaidConsentToken('glm-5.4')).toBeUndefined()
  })

  it('自动路由可取走票，具体模型与带前缀模型名都能匹配', () => {
    storePaidConsentToken('auto-ticket', 120, [{ providerCode: 'swiftapi', modelId: 'glm-5.4' }])
    expect(takePaidConsentToken('auto')).toBe('auto-ticket')

    storePaidConsentToken('prefixed-ticket', 120, [
      { providerCode: 'swiftapi', modelId: 'glm-5.4' },
    ])
    expect(takePaidConsentToken('swiftapi/glm-5.4')).toBe('prefixed-ticket')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
