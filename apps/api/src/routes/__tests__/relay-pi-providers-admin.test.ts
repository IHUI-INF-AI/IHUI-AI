// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async () => {},
}))

import adminRelayPiProvidersRoutes from '../admin/relay-pi-providers.js'
import { clearPiPluginCache } from '../../services/relay-pi-plugin-service.js'

const originalPluginDir = process.env['RELAY_PLUGIN_DIR']
const originalAuthConfig = process.env['RELAY_PI_AUTH_CONFIG']
const tempRoots: string[] = []

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

describe('admin pi Provider 运行时路由', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminRelayPiProvidersRoutes, { prefix: '/api' })
    await app.ready()
  })

  beforeEach(() => {
    const root = tempDir('ihui-pi-route-plugins-')
    const pkgDir = path.join(root, 'route-pi-pkg')
    mkdirSync(path.join(pkgDir, 'extensions'), { recursive: true })
    writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({
        name: 'route-pi-pkg',
        keywords: ['pi-package'],
        pi: { extensions: ['./extensions/plugin.mjs'] },
      }),
    )
    writeFileSync(
      path.join(pkgDir, 'extensions', 'plugin.mjs'),
      `export default function (pi) {
  pi.registerProvider("route-pi", {
    name: "Route Pi",
    baseUrl: "https://route.test/v1",
    api: "openai-completions",
    models: [{ id: "rm-1", name: "Route Model" }],
    oauth: {
      name: "Route Login",
      async login(cb) {
        const key = await cb.onPrompt({ message: "输入 Key" })
        return { access: key }
      },
      getApiKey(cred) { return cred.access },
    },
  })
}
`,
    )
    process.env['RELAY_PLUGIN_DIR'] = root
    process.env['RELAY_PI_AUTH_CONFIG'] = path.join(tempDir('ihui-pi-route-auth-'), 'auth.json')
    clearPiPluginCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearPiPluginCache()
    if (originalPluginDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
    else process.env['RELAY_PLUGIN_DIR'] = originalPluginDir
    if (originalAuthConfig === undefined) delete process.env['RELAY_PI_AUTH_CONFIG']
    else process.env['RELAY_PI_AUTH_CONFIG'] = originalAuthConfig
  })

  afterAll(async () => {
    await app.close()
    for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true })
  })

  it('列表 → 登录问答 → 列表已登录不泄密 → 测试请求 → 退出登录', async () => {
    const listed = await app.inject({ method: 'GET', url: '/api/admin/relay/pi-providers' })
    expect(listed.statusCode).toBe(200)
    expect(listed.json().data.providers[0]).toMatchObject({
      id: 'route-pi',
      name: 'Route Pi',
      modelCount: 1,
      signedIn: false,
    })

    const started = await app.inject({ method: 'POST', url: '/api/admin/relay/pi-providers/route-pi/login/start' })
    expect(started.statusCode).toBe(200)
    expect(started.json().data).toMatchObject({ status: 'prompt', prompt: { message: '输入 Key' } })

    const answered = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/pi-providers/route-pi/login/answer',
      payload: { value: 'sk-route-123' },
    })
    expect(answered.statusCode).toBe(200)
    expect(answered.json().data.status).toBe('done')

    const status = await app.inject({ method: 'GET', url: '/api/admin/relay/pi-providers/route-pi/login/status' })
    expect(status.json().data.snapshot.status).toBe('done')

    const afterLogin = await app.inject({ method: 'GET', url: '/api/admin/relay/pi-providers' })
    expect(afterLogin.json().data.providers[0]).toMatchObject({ signedIn: true, authMethod: 'stored' })
    expect(JSON.stringify(afterLogin.json())).not.toContain('sk-route-123')

    let forwardedUrl = ''
    let forwardedAuth = ''
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        forwardedUrl = String(input)
        forwardedAuth = ((init?.headers ?? {}) as Record<string, string>)['authorization'] ?? ''
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ choices: [{ message: { content: 'pong' } }] }),
        }
      }),
    )
    const tested = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/pi-providers/route-pi/test',
      payload: { prompt: 'ping' },
    })
    expect(tested.statusCode).toBe(200)
    expect(forwardedUrl).toBe('https://route.test/v1/chat/completions')
    expect(forwardedAuth).toBe('Bearer sk-route-123')
    expect(tested.json().data.body).toEqual({ choices: [{ message: { content: 'pong' } }] })

    const loggedOut = await app.inject({ method: 'POST', url: '/api/admin/relay/pi-providers/route-pi/logout' })
    expect(loggedOut.json().data).toEqual({ removed: true })
    const finalList = await app.inject({ method: 'GET', url: '/api/admin/relay/pi-providers' })
    expect(finalList.json().data.providers[0].signedIn).toBe(false)
  })

  it('未知 Provider 调用返回 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/pi-providers/not-exist/models/refresh',
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain('未找到 pi Provider')
  })
})