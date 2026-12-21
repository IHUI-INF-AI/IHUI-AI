import { afterEach, describe, expect, it, vi } from 'vitest'

describe('Trae 每号并发上限环境覆写', () => {
  afterEach(() => {
    delete process.env.IHUI_TRAE_MAX_INFLIGHT_PER_ACCOUNT
    vi.resetModules()
  })

  it('未设置时保持上游硬限 2', async () => {
    vi.resetModules()
    const mod = await import('../src/services/upstream-adapters/trae-adapter')
    expect(mod.traeAdapter.maxInflightPerAccount).toBe(2)
  })

  it('设为 1 时单号串行，避免账号级 409 锁雪崩', async () => {
    process.env.IHUI_TRAE_MAX_INFLIGHT_PER_ACCOUNT = '1'
    vi.resetModules()
    const mod = await import('../src/services/upstream-adapters/trae-adapter')
    expect(mod.traeAdapter.maxInflightPerAccount).toBe(1)
  })

  it('非法值回落 2，不放大到上游硬限之上', async () => {
    process.env.IHUI_TRAE_MAX_INFLIGHT_PER_ACCOUNT = '99x'
    vi.resetModules()
    const mod = await import('../src/services/upstream-adapters/trae-adapter')
    expect(mod.traeAdapter.maxInflightPerAccount).toBe(2)
  })
})