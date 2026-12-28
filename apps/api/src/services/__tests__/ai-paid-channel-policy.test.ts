// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  defaultPaidChannelPolicy,
  isAutomationFreeModel,
  isModelInPaidAllowlist,
  isNonPaidProviderCode,
  isPaidChannelCandidateAllowed,
  paidChannelDeniedResponse,
  parsePaidChannelPolicy,
  resolveVendorRoutePaidTarget,
} from '../ai-paid-channel-policy.js'
import {
  mintPaidChannelConsentToken,
  verifyPaidChannelConsentToken,
} from '../ai-paid-channel-consent-token.js'

describe('ai paid channel policy', () => {
  it('缺失或损坏配置时一律默认拒绝', () => {
    for (const raw of [null, undefined, '', 'not-json', '[]', '{}']) {
      const p = parsePaidChannelPolicy(raw)
      expect(p).toEqual(defaultPaidChannelPolicy())
      expect(p.allowPaidChannels).toBe(false)
    }
  })

  it('解析并去重白名单，只放行管理员指定的渠道+模型', () => {
    const p = parsePaidChannelPolicy({
      allowPaidChannels: true,
      allowedModels: [
        { providerCode: 'SWIFTAPI', modelId: 'glm-5.4' },
        { providerCode: 'swiftapi', modelId: 'GLM-5.4' },
        { providerCode: '', modelId: 'x' },
      ],
      note: '只测一个',
    })
    expect(p.allowedModels).toEqual([{ providerCode: 'swiftapi', modelId: 'glm-5.4' }])
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'glm-5.4')).toBe(true)
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'swiftapi/glm-5.4')).toBe(true)
    expect(isModelInPaidAllowlist(p, 'zhipu', 'glm-5.4')).toBe(false)
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'glm-5.3')).toBe(false)
  })

  it('总开关关闭时即使白名单有模型也一律拦截', () => {
    const p = parsePaidChannelPolicy({
      allowPaidChannels: false,
      allowedModels: [{ providerCode: 'swiftapi', modelId: 'glm-5.4' }],
    })
    expect(isPaidChannelCandidateAllowed(p, 'swiftapi', 'glm-5.4')).toBe(false)
  })

  it('免费/本地 provider 不受付费授权门影响', () => {
    const p = defaultPaidChannelPolicy()
    expect(isNonPaidProviderCode('pollinations')).toBe(true)
    expect(isNonPaidProviderCode('ollama')).toBe(true)
    expect(isNonPaidProviderCode('anything', 'llm7/model')).toBe(true)
    expect(isNonPaidProviderCode('ihui_relay', 'ihui_relay/DeepSeek-V4.1-Flash')).toBe(true)
    expect(isNonPaidProviderCode('workbuddy', 'workbuddy/deepseek-v4-flash')).toBe(true)
    expect(isPaidChannelCandidateAllowed(p, 'pollinations', 'pollinations/openai')).toBe(true)
    expect(isPaidChannelCandidateAllowed(p, 'swiftapi', 'glm-5.4')).toBe(false)
  })

  it('评测自动化只允许免费模型和账号池句柄', () => {
    expect(isAutomationFreeModel('doubao/seed-lite-7b')).toBe(true)
    expect(isAutomationFreeModel('pollinations/openai')).toBe(true)
    expect(isAutomationFreeModel('workbuddy/deepseek-v3')).toBe(true)
    expect(isAutomationFreeModel('glm-5.4')).toBe(false)
    expect(isAutomationFreeModel('swiftapi/glm-5.4')).toBe(false)
  })

  it('厂商代理生成路由能解析到渠道与模型，读接口与查询接口不误拦', () => {
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/tencent/hunyuan3d/submit',
        body: { Prompt: 'x' },
      }),
    ).toEqual({ providerCode: 'tencent', modelId: 'hunyuan3d' })
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/dashscope/chat',
        body: { model: 'qwen3-max' },
      }),
    ).toEqual({ providerCode: 'dashscope', modelId: 'qwen3-max' })
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/chat/kling/video/generate',
        body: { prompt: 'x' },
      }),
    ).toEqual({ providerCode: 'kling', modelId: 'kling-v3' })
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/leonardo/generate',
        body: { prompt: 'x' },
      }),
    ).toEqual({ providerCode: 'leonardo', modelId: 'leonardo' })
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/dashscope/tts',
        body: { text: 'x' },
      }),
    ).toEqual({ providerCode: 'dashscope', modelId: 'cosyvoice-v1' })
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/tencent/hunyuan3d/query',
        body: { JobId: 'j' },
      }),
    ).toBeNull()
    expect(
      resolveVendorRoutePaidTarget({
        method: 'GET',
        url: '/api/ai/dashscope/models',
      }),
    ).toBeNull()
    expect(
      resolveVendorRoutePaidTarget({
        method: 'POST',
        url: '/api/ai/swiftapi/image',
        body: { model: 'gpt-image-2' },
      }),
    ).toBeNull()
  })

  it('付费拦截响应带结构化渠道与模型，供弹窗预选', () => {
    expect(paidChannelDeniedResponse('tencent', 'hunyuan3d')).toMatchObject({
      code: 403,
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'tencent',
      modelId: 'hunyuan3d',
    })
    expect(
      paidChannelDeniedResponse('dashscope', 'qwen-plus', undefined, [
        { providerCode: 'dashscope', modelId: 'qwen-plus' },
        { providerCode: 'dashscope', modelId: 'wanx-v1' },
        { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
      ]),
    ).toMatchObject({
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      modelId: 'qwen-plus',
      requiredModels: [
        { providerCode: 'dashscope', modelId: 'qwen-plus' },
        { providerCode: 'dashscope', modelId: 'wanx-v1' },
        { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
      ],
    })
  })

  it('视频编排付费拦截一次带齐三个必需模型', () => {
    const src = readFileSync(new URL('../../routes/ai-video-compose.ts', import.meta.url), 'utf8')
    expect(src).toContain('const requiredModels = needed.map')
    expect(src).toContain(
      "paidChannelDeniedResponse('dashscope', model, undefined, requiredModels)",
    )
  })

  it('AI 家教代理复用统一出站帮助器并保留付费拦截结构', () => {
    const src = readFileSync(new URL('../../routes/ai-tutor-routes.ts', import.meta.url), 'utf8')
    expect(src).toContain('aiServiceFetch(request, pathWithPrefix')
    expect(src).not.toMatch(/await fetch\(/)
    expect(src).toContain("payloadObj?.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED'")
    expect(src).toContain('paidChannelDeniedResponse(')
  })
})

describe('paid channel runtime consent token', () => {
  it('只对签发的用户、渠道与模型生效', async () => {
    const { token, expiresIn } = await mintPaidChannelConsentToken({
      userId: 'user-a',
      allowedModels: [{ providerCode: 'swiftapi_image', modelId: 'gpt-image-2' }],
    })
    expect(expiresIn).toBe(120)
    expect(
      await verifyPaidChannelConsentToken(token, 'user-a', 'swiftapi_image', 'gpt-image-2'),
    ).toBe(true)
    expect(
      await verifyPaidChannelConsentToken(
        token,
        'user-a',
        'swiftapi_image',
        'swiftapi_image/gpt-image-2',
      ),
    ).toBe(true)
    expect(
      await verifyPaidChannelConsentToken(token, 'user-b', 'swiftapi_image', 'gpt-image-2'),
    ).toBe(false)
    expect(await verifyPaidChannelConsentToken(token, 'user-a', 'swiftapi', 'gpt-image-2')).toBe(
      false,
    )
    expect(
      await verifyPaidChannelConsentToken(token, 'user-a', 'swiftapi_image', 'gpt-image-2.5'),
    ).toBe(false)
    expect(
      await verifyPaidChannelConsentToken(undefined, 'user-a', 'swiftapi_image', 'gpt-image-2'),
    ).toBe(false)
    expect(
      await verifyPaidChannelConsentToken(`${token}x`, 'user-a', 'swiftapi_image', 'gpt-image-2'),
    ).toBe(false)
  })

  it('至少选择一个模型才签发', async () => {
    await expect(
      mintPaidChannelConsentToken({ userId: 'user-a', allowedModels: [] }),
    ).rejects.toThrow('至少选择一个允许使用的付费模型')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
