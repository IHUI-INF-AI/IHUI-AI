// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const mocks = vi.hoisted(() => ({
  catalog: vi.fn(),
  chatCore: vi.fn(),
}))

vi.mock('../src/services/account-pool-gateway.js', () => ({
  acceptAccountPoolServiceTicket: async () => {},
}))

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: { headers: Record<string, string>; apiKey?: unknown }) => {
    const raw = request.headers['x-test-allowed']
    request.apiKey = {
      id: 'key-1',
      userId: 'user-1',
      allowedModels: raw ? raw.split(',').map((v) => v.trim()) : null,
    }
  },
  requireApiKeyQuota: () => async () => {},
  checkAllowedModels: (allowed: string[] | null, model: string | undefined) => {
    if (!allowed || allowed.length === 0 || model === undefined) return { ok: true }
    return allowed.includes(model) ? { ok: true } : { ok: false, reason: '模型不在白名单' }
  },
}))

vi.mock('../src/utils/capability-guard.js', () => ({
  requireCapability: () => async () => {},
}))

vi.mock('../src/routes/v1-public.js', () => ({
  chatCompletionSchema: {
    safeParse: (value: unknown) => ({ success: true, data: value }),
  },
  fetchV1GatewayModelCatalog: (...args: unknown[]) => mocks.catalog(...args),
  getV1ChatCore: () => mocks.chatCore,
}))

import v1MagpieOllamaRoutes from '../src/routes/v1-magpie-ollama.js'

describe('Magpie Ollama 端点发现（/ollama）', () => {
  const api = Fastify({ logger: false })

  beforeAll(async () => {
    await api.register(v1MagpieOllamaRoutes, { prefix: '/ollama' })
    await api.ready()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(() => {
    mocks.catalog.mockReset().mockResolvedValue({
      source: 'db',
      body: {
        object: 'list',
        data: [
          {
            id: 'openai/gpt-4o',
            capabilities: ['vision', 'tools', 'reasoning'],
            context_window: 128000,
          },
          {
            id: 'deepseek/deepseek-chat',
            capabilities: ['tools'],
            thinking: { supported: true },
          },
          { id: 'bare-model', capabilities: [] },
        ],
      },
    })
    mocks.chatCore.mockReset().mockImplementation(async (_req, reply, body) => {
      return reply.send({ ok: true, echo: body })
    })
  })

  it('/ollama/api/version 返回 Ollama 版本号', async () => {
    const res = await api.inject({ method: 'GET', url: '/ollama/api/version' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ version: '0.12.6' })
  })

  it('/ollama/api/tags 列出模型、能力、窗口与稳定摘要，并按 Key 白名单过滤', async () => {
    const res = await api.inject({ method: 'GET', url: '/ollama/api/tags' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.models).toHaveLength(3)
    const gpt = body.models[0]
    expect(gpt).toMatchObject({
      name: 'openai/gpt-4o',
      model: 'openai/gpt-4o',
      modified_at: '2025-01-01T00:00:00Z',
      size: 0,
      capabilities: ['completion', 'tools', 'vision', 'thinking'],
      details: { family: 'magpie', families: ['magpie'], context_length: 128000 },
    })
    expect(gpt.digest).toMatch(/^[a-f0-9]{64}$/)
    expect(body.models[1].capabilities).toEqual(['completion', 'tools', 'thinking'])
    expect(body.models[1].details.context_length).toBeUndefined()
    expect(body.models[2].capabilities).toEqual(['completion', 'tools'])

    const filtered = await api.inject({
      method: 'GET',
      url: '/ollama/api/tags',
      headers: { 'x-test-allowed': 'openai/gpt-4o' },
    })
    expect(filtered.statusCode).toBe(200)
    expect(filtered.json().models.map((m: { model: string }) => m.model)).toEqual(['openai/gpt-4o'])
  })

  it('/ollama/api/show 返回模型能力与窗口，支持 :latest 与 name 字段，未知模型 404', async () => {
    const res = await api.inject({
      method: 'POST',
      url: '/ollama/api/show',
      payload: { model: 'openai/gpt-4o' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      modelfile: '',
      details: { family: 'magpie', context_length: 128000 },
      capabilities: ['completion', 'tools', 'vision', 'thinking'],
      model_info: {
        'general.architecture': 'magpie',
        'general.basename': 'gpt-4o',
        'general.parameter_count': 0,
        'magpie.embedding_length': 0,
        'magpie.context_length': 128000,
      },
    })

    const latest = await api.inject({
      method: 'POST',
      url: '/ollama/api/show',
      payload: { name: 'bare-model:latest' },
    })
    expect(latest.statusCode).toBe(200)
    expect(latest.json().model_info['magpie.context_length']).toBeUndefined()
    expect(latest.json().model_info['general.basename']).toBe('bare-model')

    const missing = await api.inject({
      method: 'POST',
      url: '/ollama/api/show',
      payload: {},
    })
    expect(missing.statusCode).toBe(400)
    expect(missing.json().error).toContain('model is required')

    const notFound = await api.inject({
      method: 'POST',
      url: '/ollama/api/show',
      payload: { model: 'nope' },
    })
    expect(notFound.statusCode).toBe(404)
    expect(notFound.json().error).toContain("model 'nope' not found")
  })

  it('/ollama/api/show 对非法 JSON 回 Ollama 形状 400', async () => {
    const res = await api.inject({
      method: 'POST',
      url: '/ollama/api/show',
      headers: { 'content-type': 'application/json' },
      payload: '{"model":',
    })
    expect(res.statusCode).toBe(400)
    expect(typeof res.json().error).toBe('string')
  })

  it('/ollama/v1/chat/completions 复用现有 chat 处理核', async () => {
    const payload = { model: 'openai/gpt-4o', messages: [{ role: 'user', content: 'hi' }] }
    const res = await api.inject({
      method: 'POST',
      url: '/ollama/v1/chat/completions',
      payload,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ ok: true, echo: payload })
    expect(mocks.chatCore).toHaveBeenCalledTimes(1)
    const args = mocks.chatCore.mock.calls[0] as unknown[]
    expect(args[2]).toEqual(payload)
    expect(args[3]).toBe('chat')
  })
})
