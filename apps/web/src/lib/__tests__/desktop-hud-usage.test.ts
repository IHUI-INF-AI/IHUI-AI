// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { invokeMock, isTauriMock } = vi.hoisted(() => ({
  invokeMock: vi.fn().mockResolvedValue({ ok: true }),
  isTauriMock: vi.fn(),
}))

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }))
vi.mock('@/lib/api-base-url', () => ({ isTauriRuntime: isTauriMock }))

import { reportDesktopModelUsage } from '@/lib/desktop-hud-usage'

describe('真实模型用量 → 桌面统计看板桥', () => {
  beforeEach(() => {
    invokeMock.mockReset().mockResolvedValue({ ok: true })
    isTauriMock.mockReset().mockReturnValue(true)
  })

  it('原样转发真实 usage 数值与可选成本(null 保持 null)', async () => {
    await reportDesktopModelUsage({
      promptTokens: 1200,
      completionTokens: 80,
      totalTokens: 1280,
      reasoningTokens: 16,
      timing: { firstTokenMs: 240, durationMs: 1800 },
      costUsd: 0.0012,
      model: 'deepseek-v4-flash',
    })
    await reportDesktopModelUsage({
      promptTokens: 10,
      completionTokens: 5,
      totalTokens: 15,
      timing: null,
      costUsd: null,
      model: null,
    })
    expect(invokeMock).toHaveBeenNthCalledWith(1, 'desktop_hud_model_usage_update', {
      prompt: 1200,
      completion: 80,
      total: 1280,
      reasoning: 16,
      duration: 1800,
      first: 240,
      cost: 0.0012,
      model: 'deepseek-v4-flash',
    })
    expect(invokeMock).toHaveBeenNthCalledWith(2, 'desktop_hud_model_usage_update', {
      prompt: 10,
      completion: 5,
      total: 15,
      reasoning: null,
      duration: null,
      first: null,
      cost: null,
      model: '',
    })
  })

  it('缺少有效 token 数时不发送,避免写入假数据', async () => {
    await reportDesktopModelUsage({ promptTokens: Number.NaN, completionTokens: 5 })
    expect(invokeMock).not.toHaveBeenCalled()
  })
})