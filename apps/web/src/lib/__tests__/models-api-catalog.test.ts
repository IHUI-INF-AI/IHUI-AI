import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('../api', () => ({ fetchApi: h.fetchApi }))
vi.mock('../logger', () => ({ logger: { warn: h.warn, info: vi.fn(), error: vi.fn() } }))
vi.mock('@ihui/api-client', () => ({
  fetchAiServiceJson: vi.fn(),
  fetchProvidersHealthLite: vi.fn(),
  fetchProvidersHealth: vi.fn(),
  fetchProvidersAvailability: vi.fn(),
}))

async function loadCatalogModule() {
  vi.resetModules()
  return import('../models-api')
}

describe('fetchChatModelCatalog 缓存与强制刷新', () => {
  beforeEach(() => {
    h.fetchApi.mockReset()
    h.warn.mockReset()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('force 跳过 30s 缓存并请求 force=1,成功空目录覆盖旧快照', async () => {
    const { fetchChatModelCatalog } = await loadCatalogModule()
    h.fetchApi.mockResolvedValueOnce({
      success: true,
      data: { models: [{ id: 'openai/gpt', name: 'GPT', provider: 'openai' }], unavailable: [] },
    })
    const first = await fetchChatModelCatalog()
    expect(first.ok).toBe(true)
    expect(first.models.map((m) => m.id)).toEqual(['openai/gpt'])
    expect(h.fetchApi).toHaveBeenCalledWith('/api/chat/models', { method: 'GET' })

    h.fetchApi.mockResolvedValueOnce({
      success: true,
      data: { models: [], unavailable: [] },
    })
    const forced = await fetchChatModelCatalog(true)
    expect(forced).toEqual({ models: [], unavailable: [], ok: true })
    expect(h.fetchApi).toHaveBeenLastCalledWith('/api/chat/models?force=1', { method: 'GET' })

    // 成功空目录也写入缓存:后续普通请求不再打上游,保持为空而不是旧模型。
    const after = await fetchChatModelCatalog()
    expect(after).toEqual({ models: [], unavailable: [], ok: true })
    expect(h.fetchApi).toHaveBeenCalledTimes(2)
  })

  it('请求失败返回 ok=false 且不写缓存,下次请求重新拉取', async () => {
    const { fetchChatModelCatalog } = await loadCatalogModule()
    h.fetchApi.mockResolvedValueOnce({ success: false, error: { code: 500, message: 'boom' } })
    const failed = await fetchChatModelCatalog()
    expect(failed).toEqual({ models: [], unavailable: [], ok: false })

    h.fetchApi.mockResolvedValueOnce({
      success: true,
      data: { models: [{ id: 'swiftapi/ok', name: 'OK', provider: 'swiftapi' }], unavailable: [] },
    })
    const ok = await fetchChatModelCatalog()
    expect(ok.ok).toBe(true)
    expect(ok.models.map((m) => m.id)).toEqual(['swiftapi/ok'])
    expect(h.fetchApi).toHaveBeenCalledTimes(2)
  })
})
