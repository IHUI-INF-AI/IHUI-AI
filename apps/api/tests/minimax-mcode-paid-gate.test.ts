// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 付费通道硬闸：MiniMax Code 号池媒体生成默认拒绝。
 * 未获管理员白名单或本次同意短票时，必须在取号/调用上游之前 403，零积分消耗。
 */
import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const {
  mockCheckAuth,
  mockPaidAllowed,
  mockPaidDenied,
  mockSynthesizeImage,
  mockSubmitVideo,
  mockQueryVideo,
  mockGetCredits,
  mockResolveGroupId,
} = vi.hoisted(() => ({
  mockCheckAuth: vi.fn(async (request: { userId?: string }) => {
    request.userId = '00000000-0000-4000-8000-000000000001'
    return true
  }),
  mockPaidAllowed: vi.fn(async () => false),
  mockPaidDenied: vi.fn((providerCode: string, modelId: string) => ({
    code: 403,
    message: `平台付费模型「${modelId}」尚未获得管理员授权，已拦截`,
    errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
    providerCode,
    modelId,
  })),
  mockSynthesizeImage: vi.fn(),
  mockSubmitVideo: vi.fn(),
  mockQueryVideo: vi.fn(),
  mockGetCredits: vi.fn(),
  mockResolveGroupId: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({
  checkAuthOrInternalService: mockCheckAuth,
}))

vi.mock('../src/services/ai-paid-channel-policy.js', () => ({
  isPaidChannelRequestAllowed: mockPaidAllowed,
  paidChannelDeniedResponse: mockPaidDenied,
}))

vi.mock('../src/services/upstream-adapters/minimax-mcode-media.js', () => ({
  mcodeSynthesizeImage: mockSynthesizeImage,
  mcodeSubmitVideo: mockSubmitVideo,
  mcodeQueryVideo: mockQueryVideo,
  mcodeGetCredits: mockGetCredits,
  mcodeResolveGroupId: mockResolveGroupId,
  MCODE_IMAGE_MODEL: 'MiniMax-Image-01',
  MCODE_VIDEO_MODEL_LEGACY: 'MiniMax-Hailuo-2.3',
}))

vi.mock('../src/services/mcode-media-task.js', () => ({
  enqueueMcodeVideoTask: vi.fn(),
  getMcodeTask: vi.fn(),
  resumePendingMcodeVideoTasks: vi.fn(async () => ({ scanned: 0, resumed: 0, dropped: 0 })),
}))

vi.mock('../src/utils/media-persist.js', () => ({
  persistRemoteMedia: vi.fn(),
}))

vi.mock('../src/services/relay-account-pool-service.js', () => ({
  decryptAccountCredentials: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({
  db: { select: vi.fn() },
}))

import minimaxMcodeMediaRoutes from '../src/routes/minimax-mcode-media.js'

const PREFIX = '/api/minimax-mcode'

describe('minimax-mcode paid channel hard gate', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(minimaxMcodeMediaRoutes, { prefix: PREFIX })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    mockPaidAllowed.mockReset()
    mockPaidAllowed.mockResolvedValue(false)
    mockPaidDenied.mockClear()
    mockSynthesizeImage.mockClear()
    mockSubmitVideo.mockClear()
  })

  it('POST /images 未授权 → 403 且不调用上游生图', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/images`,
      payload: { prompt: '一只猫' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'minimax',
      modelId: 'MiniMax-Image-01',
    })
    expect(mockPaidAllowed).toHaveBeenCalledWith(expect.anything(), 'minimax', 'MiniMax-Image-01')
    expect(mockSynthesizeImage).not.toHaveBeenCalled()
  })

  it('POST /videos 未授权 → 403 且不提交付费视频任务', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/videos`,
      payload: { prompt: '一段视频' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'minimax',
      modelId: 'MiniMax-Hailuo-2.3',
    })
    expect(mockPaidAllowed).toHaveBeenCalledWith(expect.anything(), 'minimax', 'MiniMax-Hailuo-2.3')
    expect(mockSubmitVideo).not.toHaveBeenCalled()
  })

  it('POST /upstream/videos 未授权 → 同样 403，不能绕过普通提交入口', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/upstream/videos`,
      payload: { prompt: '一段视频', model: 'MiniMax-Hailuo-2.3' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({ errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED' })
    expect(mockSubmitVideo).not.toHaveBeenCalled()
  })
})