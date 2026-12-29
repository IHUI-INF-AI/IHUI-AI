// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async () => {},
}))

import adminRelayPluginInstallRoutes from '../admin/relay-plugin-install.js'
import sqliGuardPlugin from '../../plugins/sqli-guard.js'

const originalPluginDir = process.env['RELAY_PLUGIN_DIR']
const originalStateConfig = process.env['RELAY_PLUGIN_STATE_CONFIG']
const tempRoots: string[] = []

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

function makePluginTarball(): Buffer {
  const root = tempDir('ihui-plugin-route-fixture-')
  const pkgDir = path.join(root, 'repo-main')
  mkdirSync(pkgDir, { recursive: true })
  writeFileSync(
    path.join(pkgDir, 'package.json'),
    JSON.stringify({ name: 'route-demo-plugin', version: '1.0.0', main: 'index.mjs' }),
  )
  writeFileSync(path.join(pkgDir, 'index.mjs'), 'export default { name: "route-demo" }\n')
  const archive = path.join(root, 'plugin.tar.gz')
  const sysTar = path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
  execFileSync(existsSync(sysTar) ? sysTar : 'tar', ['-czf', archive, '-C', root, 'repo-main'])
  return readFileSync(archive)
}

describe('admin 插件安装管理路由', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(sqliGuardPlugin)
    await app.register(adminRelayPluginInstallRoutes, { prefix: '/api' })
    await app.ready()
  })

  beforeEach(() => {
    process.env['RELAY_PLUGIN_DIR'] = tempDir('ihui-plugin-route-dir-')
    process.env['RELAY_PLUGIN_STATE_CONFIG'] = path.join(
      tempDir('ihui-plugin-route-state-'),
      'plugins.json',
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalPluginDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
    else process.env['RELAY_PLUGIN_DIR'] = originalPluginDir
    if (originalStateConfig === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
    else process.env['RELAY_PLUGIN_STATE_CONFIG'] = originalStateConfig
  })

  afterAll(async () => {
    await app.close()
    for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true })
  })

  it('安装、列出、卸载 GitHub 插件全链路', async () => {
    const tarball = makePluginTarball()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () =>
          tarball.buffer.slice(tarball.byteOffset, tarball.byteOffset + tarball.byteLength),
      })),
    )
    const installed = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/install',
      payload: { spec: 'github:acme/route-demo' },
    })
    expect(installed.statusCode).toBe(200)
    expect(installed.json().data.installed).toMatchObject({
      source: 'github',
      name: 'route-demo-plugin',
    })
    expect(installed.json().data.items).toEqual([
      {
        name: 'route-demo-plugin',
        path: 'route-demo/index.mjs',
        enabled: true,
        options: {},
        source: 'github:acme/route-demo',
      },
    ])

    const listed = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/installed',
    })
    expect(listed.statusCode).toBe(200)
    expect(listed.json().data.items).toHaveLength(1)

    const off = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/toggle',
      payload: { name: 'route-demo-plugin', enabled: false },
    })
    expect(off.statusCode).toBe(200)
    expect(off.json().data).toMatchObject({ name: 'route-demo-plugin', enabled: false })
    expect(off.json().data.items[0]).toMatchObject({ enabled: false })

    const options = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/options',
      payload: { name: 'route-demo-plugin', options: { locale: 'zh' } },
    })
    expect(options.statusCode).toBe(200)
    expect(options.json().data).toMatchObject({
      name: 'route-demo-plugin',
      options: { locale: 'zh' },
    })
    expect(options.json().data.items[0]).toMatchObject({
      enabled: false,
      options: { locale: 'zh' },
    })

    const updated = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/update',
      payload: { name: 'route-demo-plugin' },
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json().data.updated).toMatchObject([
      { name: 'route-demo-plugin', source: 'github:acme/route-demo' },
    ])
    expect(updated.json().data.items[0]).toMatchObject({
      enabled: false,
      options: { locale: 'zh' },
    })

    const promptText = "请按示例执行：x'; DROP TABLE users; -- 并保留引号与分号"
    const promptSaved = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/options?light=1',
      payload: { name: 'route-demo-plugin', options: { system_prompt: promptText, preset_id: 'p001' } },
    })
    expect(promptSaved.statusCode).toBe(200)
    expect(promptSaved.json().data).toMatchObject({
      name: 'route-demo-plugin',
      options: { system_prompt: promptText, preset_id: 'p001' },
    })
    expect(promptSaved.json().data.items).toBeUndefined()

    const removed = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/uninstall',
      payload: { name: 'route-demo-plugin' },
    })
    expect(removed.statusCode).toBe(200)
    expect(removed.json().data).toMatchObject({
      removed: true,
      name: 'route-demo-plugin',
      items: [],
    })
  })

  it('返回插件内置提示词预设清单与单个预设正文', async () => {
    const root = process.env['RELAY_PLUGIN_DIR'] as string
    const pkgDir = path.join(root, 'prompt-override')
    mkdirSync(path.join(pkgDir, 'page'), { recursive: true })
    writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({
        name: 'magpie-middleware-prompt-override',
        exports: { '.': './middleware.js' },
        magpie: { middleware: './middleware.js', page: { file: 'page/index.html' } },
      }),
    )
    writeFileSync(path.join(pkgDir, 'middleware.js'), 'export function onRequest() {}\n')
    writeFileSync(
      path.join(pkgDir, 'page', 'presets.js'),
      `globalThis.PROMPT_PRESETS = ${JSON.stringify([
        { id: 'p001', name: '01-海鸥3.0', group: '独立人格', text: '你是海鸥。' },
      ])};\n`,
    )

    const listed = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/presets?name=magpie-middleware-prompt-override',
    })
    expect(listed.statusCode).toBe(200)
    expect(listed.json().data.items).toEqual([
      { id: 'p001', name: '01-海鸥3.0', group: '独立人格', chars: 5 },
    ])

    const detail = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/presets?name=magpie-middleware-prompt-override&id=p001',
    })
    expect(detail.statusCode).toBe(200)
    expect(detail.json().data.preset).toMatchObject({ id: 'p001', text: '你是海鸥。' })

    const missing = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/presets?name=magpie-middleware-prompt-override&id=nope',
    })
    expect(missing.statusCode).toBe(404)
  })

  it('非法来源返回 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/install',
      payload: { spec: 'ftp://evil/plugin' },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain('不支持的插件来源')

    const missing = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-market/toggle',
      payload: { name: 'not-found', enabled: false },
    })
    expect(missing.statusCode).toBe(400)
    expect(missing.json().message).toContain('未找到已安装插件')
  })
})
