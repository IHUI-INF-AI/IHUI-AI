import { readFileSync } from 'node:fs'
import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => {},
}))

const { listMagpieProvidersState, handleMagpieProviderAction } = vi.hoisted(() => ({
  listMagpieProvidersState: vi.fn(),
  handleMagpieProviderAction: vi.fn(),
}))
vi.mock('../src/services/relay-magpie-admin-providers.js', () => ({
  listMagpieProvidersState,
  handleMagpieProviderAction,
}))

import adminRelayMagpieProvidersRoutes, {
  providerSearchView,
} from '../src/routes/admin/relay-magpie-providers.js'

const provider = {
  id: 'deepseek',
  name: 'DeepSeek',
  icon: '',
  preset: 'deepseek',
  host: 'api.deepseek.com',
  off: false,
  search: false,
  models: [{ id: 'deepseek-chat' }, { id: 'deepseek-reasoner' }],
  keyList: [{ key: 'secret-prefix' }],
  accounts: [{ cookie: 'secret-cookie' }],
}

async function buildApp() {
  const app = Fastify()
  await app.register(adminRelayMagpieProvidersRoutes, { prefix: '/api/admin' })
  return app
}

beforeEach(() => {
  vi.clearAllMocks()
  listMagpieProvidersState.mockResolvedValue({ providers: [provider] })
  handleMagpieProviderAction.mockResolvedValue({
    providers: [{ ...provider, search: true }],
  })
})

describe('admin magpie provider search routes', () => {
  it('keeps only console-safe provider fields', () => {
    expect(providerSearchView(provider as never)).toEqual({
      id: 'deepseek',
      name: 'DeepSeek',
      icon: '',
      preset: 'deepseek',
      host: 'api.deepseek.com',
      off: false,
      search: false,
      modelCount: 2,
    })
    expect(JSON.stringify(providerSearchView(provider as never))).not.toContain('secret')
  })

  it('lists providers and updates a search switch', async () => {
    const app = await buildApp()
    const list = await app.inject({ method: 'GET', url: '/api/admin/relay/magpie-providers' })
    expect(list.statusCode).toBe(200)
    expect(list.json()).toMatchObject({
      data: { providers: [{ id: 'deepseek', search: false, modelCount: 2 }] },
    })
    expect(list.body).not.toContain('secret')

    const post = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-providers/deepseek/search',
      payload: { search: true },
    })
    expect(post.statusCode).toBe(200)
    expect(handleMagpieProviderAction).toHaveBeenCalledWith('search', {
      id: 'deepseek',
      search: true,
    })
    expect(post.json()).toMatchObject({
      data: { provider: { id: 'deepseek', search: true } },
    })
    await app.close()
  })

  it('rejects invalid switch payloads', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-providers/deepseek/search',
      payload: { search: 'yes' },
    })
    expect(res.statusCode).toBe(400)
    expect(handleMagpieProviderAction).not.toHaveBeenCalled()
    await app.close()
  })

  it('registers the API route and mounts the Web panel', () => {
    const apiIndex = readFileSync(new URL('../src/routes/index.ts', import.meta.url), 'utf8')
    expect(apiIndex).toContain(
      "import adminRelayMagpieProvidersRoutes from './admin/relay-magpie-providers.js'",
    )
    expect(apiIndex).toContain(
      "server.register(adminRelayMagpieProvidersRoutes, { prefix: '/api/admin' })",
    )
    const page = readFileSync(
      new URL('../../web/app/(main)/admin/relay/insights/page.tsx', import.meta.url),
      'utf8',
    )
    expect(page).toContain(
      "import { MagpieProvidersPanel } from './components/magpie-providers-panel'",
    )
    expect(page).toContain('<MagpieProvidersPanel />')
  })
})
