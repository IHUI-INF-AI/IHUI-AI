// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = resolve(HERE, '../../../scripts/relay-gateway-cli.mjs')

interface InsertRecord {
  values: Record<string, unknown>
}

const stores = vi.hoisted(() => ({
  inserts: [] as InsertRecord[],
  existingProvider: null as { id: number; name: string } | null,
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))
vi.mock('../src/utils/crypto.js', () => ({
  encryptJSON: (value: unknown) => ({ fakeCipher: value }),
}))
vi.mock('../src/db/index.js', () => {
  const tx = {
    insert: () => ({
      values: (values: Record<string, unknown>) => ({
        returning: async () => {
          stores.inserts.push({ values })
          if (stores.inserts.length === 1) return [{ id: 91 }]
          if (stores.inserts.length === 2) return [{ id: 301 }]
          return [{ id: '00000000-0000-4000-8000-000000000091' }]
        },
      }),
    }),
  }
  return {
    db: {
      transaction: async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx),
    },
    dbRead: {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => (stores.existingProvider ? [stores.existingProvider] : []),
          }),
        }),
      }),
    },
  }
})

import adminRelayImportRoutes from '../src/routes/admin/relay-import.js'

describe('导入链接真实 HTTP + 真实 CLI 子进程冒烟', () => {
  const server = Fastify({ logger: false })
  let baseUrl = ''

  beforeAll(async () => {
    stores.inserts.length = 0
    stores.existingProvider = null
    await server.register(adminRelayImportRoutes, { prefix: '/api/admin' })
    await server.listen({ port: 0, host: '127.0.0.1' })
    const address = server.server.address()
    if (!address || typeof address === 'string') throw new Error('无法取得监听端口')
    baseUrl = `http://127.0.0.1:${address.port}`
  })
  afterAll(async () => {
    await server.close()
  })

  it('CLI preview 读预设、CLI add --yes 确认后写配置/模型/Key 池，输出全程不含明文 Key', async () => {
    const presets = await execFileAsync(process.execPath, [
      CLI,
      '--api',
      baseUrl,
      '--token',
      'tok',
      'import',
      'presets',
      '--json',
    ])
    const presetList = JSON.parse(presets.stdout) as Array<{ id: string }>
    expect(presetList.some((p) => p.id === 'deepseek')).toBe(true)

    const link =
      'magpie://import?name=Smoke%20Relay&chat=https://api.smoke.example/v1&models=smoke-1,smoke-2&key=sk-smoke-super-secret-7788'
    const preview = await execFileAsync(process.execPath, [
      CLI,
      '--api',
      baseUrl,
      '--token',
      'tok',
      'import',
      'preview',
      link,
    ])
    expect(preview.stdout).toContain('将添加 provider：Smoke Relay（id=smoke-relay）')
    expect(preview.stdout).toContain('API Key：已提供（sk-s***7788）')
    expect(preview.stdout).not.toContain('super-secret')
    expect(stores.inserts).toHaveLength(0)

    const add = await execFileAsync(process.execPath, [
      CLI,
      '--api',
      baseUrl,
      '--token',
      'tok',
      'import',
      'add',
      link,
      '--yes',
    ])
    expect(add.stdout).toContain('已添加 provider：Smoke Relay（id=smoke-relay）')
    expect(add.stdout).toContain('未公开上架')
    expect(add.stdout).not.toContain('super-secret')
    expect(stores.inserts).toHaveLength(4)
    expect(stores.inserts[0]!.values.providerCode).toBe('smoke-relay')
    expect(stores.inserts[0]!.values.apiKeyEnc).toContain('fakeCipher')
    expect(stores.inserts[1]!.values).toMatchObject({
      modelId: 'smoke-1',
      isRelayPublic: false,
    })
    expect(stores.inserts[2]!.values).toMatchObject({
      modelId: 'smoke-2',
      isRelayPublic: false,
    })
    expect(stores.inserts[3]!.values.providerCode).toBe('smoke-relay')

    // 第二次用同一 id：真实路由 + 真实服务查重返回 409
    stores.existingProvider = { id: 91, name: 'Smoke Relay' }
    const dup = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/commit',
      body: { link, confirm: true },
    })
    expect(dup.statusCode).toBe(409)
    expect(dup.body).not.toContain('super-secret')
  })
})
