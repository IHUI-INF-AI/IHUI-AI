// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { safeFetch as SafeFetchFn } from '../src/utils/ssrf-guard.js'

const spies = vi.hoisted(() => ({
  transaction: vi.fn(),
  select: vi.fn(),
  ensureSafeFetchUrl: vi.fn(async () => undefined),
  safeFetch: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({
  db: { transaction: spies.transaction },
  dbRead: { select: spies.select },
}))
vi.mock('../src/utils/crypto.js', () => ({
  encryptJSON: (value: unknown) => ({ fakeCipher: value }),
}))
vi.mock('../src/utils/ssrf-guard.js', () => ({
  ensureSafeFetchUrl: spies.ensureSafeFetchUrl,
  safeFetch: spies.safeFetch,
}))

import {
  RelayImportError,
  buildImportLinkRequest,
  commitImportLinkRequest,
  createRelayImportStore,
  downloadImportIcon,
  previewImportLinkRequest,
  queryImportBalanceRequest,
  type RelayImportStore,
} from '../src/services/relay-import-service.js'

function memoryStore(existing: { id: number; name: string } | null = null) {
  const created: Parameters<RelayImportStore['createImportedProvider']>[0][] = []
  const store: RelayImportStore = {
    findGlobalProviderByCode: vi.fn(async () => existing),
    createImportedProvider: vi.fn(async (input) => {
      created.push(input)
      return {
        configId: 42,
        keyPoolId: '00000000-0000-4000-8000-000000000042',
        modelIds: input.modelIds.map((_: any, i: any) => 100 + i),
      }
    }),
  }
  return { store, created }
}

describe('Magpie 导入链接服务（预览 / 确认添加 / 图标下载）', () => {
  beforeEach(() => {
    spies.ensureSafeFetchUrl.mockReset()
    spies.ensureSafeFetchUrl.mockResolvedValue(undefined)
    spies.safeFetch.mockReset()
    spies.transaction.mockReset()
  })
  afterEach(() => {
    delete process.env.RELAY_IMPORT_ICON_DIR
  })

  it('预览只返回脱敏信息，明文密钥与覆盖密钥都不出现在返回值里', async () => {
    const preview = await previewImportLinkRequest({
      link: 'magpie://import?name=Acme%20Relay&chat=https://api.acme.example/v1&models=gpt-5.5&key=sk-link-secret-1234',
    })
    expect(preview).toMatchObject({
      id: 'acme-relay',
      name: 'Acme Relay',
      hasKey: true,
      keyMasked: 'sk-l***1234',
      primary: {
        endpoint: 'chat',
        baseUrl: 'https://api.acme.example/v1',
        apiFormat: 'openai_chat',
      },
      models: ['gpt-5.5'],
    })
    expect(JSON.stringify(preview)).not.toContain('link-secret')
    expect('key' in preview).toBe(false)

    const overridden = await previewImportLinkRequest({
      link: 'magpie://import?name=NoKey&chat=https://api.no.example/v1',
      key: 'sk-override-secret-5678',
    })
    expect(overridden.hasKey).toBe(true)
    expect(overridden.keyMasked).toBe('sk-o***5678')
    expect(JSON.stringify(overridden)).not.toContain('override-secret')
  })

  it('确认门、非法链接、缺 Key 分别明确报错且不触达数据库', async () => {
    const { store } = memoryStore()
    await expect(
      commitImportLinkRequest(
        { link: 'magpie://import?preset=deepseek&key=sk-123456789', confirm: false },
        { store },
      ),
    ).rejects.toMatchObject({ code: 'CONFIRM_REQUIRED', statusCode: 400 })

    await expect(
      commitImportLinkRequest({ link: 'magpie://import?preset=nope', confirm: true }, { store }),
    ).rejects.toThrow(/未知预设/)

    await expect(
      commitImportLinkRequest(
        { link: 'magpie://import?preset=deepseek', confirm: true },
        { store },
      ),
    ).rejects.toThrow(/缺少 API Key/)

    expect(store.findGlobalProviderByCode).not.toHaveBeenCalled()
    expect(store.createImportedProvider).not.toHaveBeenCalled()
  })

  it('重复 provider id 返回 409，不下载图标也不写库', async () => {
    const { store } = memoryStore({ id: 1, name: 'DeepSeek' })
    const downloadIcon = vi.fn()
    await expect(
      commitImportLinkRequest(
        {
          link: 'magpie://import?preset=deepseek&key=sk-123456789',
          confirm: true,
        },
        { store, downloadIcon },
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER_ID_EXISTS', statusCode: 409 })
    expect(downloadIcon).not.toHaveBeenCalled()
    expect(store.createImportedProvider).not.toHaveBeenCalled()
  })

  it('确认添加：写入 provider/模型/Key 池输入，extraConfig 保存端点与图标但不保存明文 Key', async () => {
    const { store, created } = memoryStore()
    const downloadIcon = vi.fn(async () => ({ saved: true, path: '/tmp/icons/acme-relay.png' }))
    const link =
      'magpie://import?name=Acme%20Relay&chat=https://api.acme.example/v1&responses=https://api.acme.example/v1&models=gpt-5.5,claude-sonnet-5&website=https://acme.example&icon=https://acme.example/logo.png&key=sk-acme-secret-4321'
    const result = await commitImportLinkRequest({ link, confirm: true }, { store, downloadIcon })
    expect(downloadIcon).toHaveBeenCalledWith('https://acme.example/logo.png', 'acme-relay')
    expect(created).toHaveLength(1)
    const input = created[0]!
    expect(input).toMatchObject({
      name: 'Acme Relay',
      providerCode: 'acme-relay',
      baseUrl: 'https://api.acme.example/v1',
      apiFormat: 'openai_chat',
      apiKey: 'sk-acme-secret-4321',
      modelIds: ['gpt-5.5', 'claude-sonnet-5'],
      keyName: 'Acme Relay · 导入 Key',
    })
    expect(input.description).toContain('Magpie 导入链接')
    const extra = JSON.parse(input.extraConfig) as {
      importLink: Record<string, unknown>
    }
    expect(extra.importLink).toMatchObject({
      version: 1,
      endpoints: {
        chat: 'https://api.acme.example/v1',
        responses: 'https://api.acme.example/v1',
      },
      website: 'https://acme.example',
      icon: 'https://acme.example/logo.png',
      iconPath: '/tmp/icons/acme-relay.png',
      publishRequired: true,
    })
    expect(JSON.stringify(extra)).not.toContain('sk-acme-secret')

    expect(result).toMatchObject({
      provider: {
        id: 42,
        code: 'acme-relay',
        name: 'Acme Relay',
        baseUrl: 'https://api.acme.example/v1',
        apiFormat: 'openai_chat',
        enabled: true,
        providerGroup: 'imported',
      },
      keyPool: { keyPrefix: 'sk-a***4321' },
      models: { requested: 2, inserted: 2, ids: [100, 101], publishRequired: true },
      icon: { saved: true },
    })
    expect(JSON.stringify(result)).not.toContain('sk-acme-secret')
  })

  it('默认存储层：模型登记为未公开上架，配置与 Key 池均加密保存，事务内顺序写入', async () => {
    const inserted: Array<{ table: unknown; values: Record<string, unknown> }> = []
    const tx = {
      insert: (table: unknown) => ({
        values: (values: Record<string, unknown>) => ({
          returning: async () => {
            inserted.push({ table, values })
            if (inserted.length === 1) return [{ id: 77 }]
            if (inserted.length === 2) return [{ id: 201 }]
            return [{ id: '00000000-0000-4000-8000-000000000077' }]
          },
        }),
      }),
    }
    spies.transaction.mockImplementation(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx))
    const store = createRelayImportStore()
    const result = await store.createImportedProvider({
      name: 'Acme',
      providerCode: 'acme',
      baseUrl: 'https://api.acme.example/v1',
      apiFormat: 'openai_chat',
      apiKey: 'sk-cipher-check-123456',
      modelIds: ['m1'],
      description: 'desc',
      extraConfig: '{}',
      keyName: 'Acme · 导入 Key',
    })
    expect(result).toEqual({
      configId: 77,
      keyPoolId: '00000000-0000-4000-8000-000000000077',
      modelIds: [201],
    })
    expect(inserted).toHaveLength(3)
    expect(inserted[0]!.values).toMatchObject({
      name: 'Acme',
      providerCode: 'acme',
      isBuiltin: false,
      enabled: true,
      ownerUuid: null,
      providerGroup: 'imported',
      groupLabel: '导入链接',
    })
    expect(inserted[0]!.values.apiKeyEnc).toContain('fakeCipher')
    expect(inserted[1]!.values).toMatchObject({
      configId: 77,
      modelId: 'm1',
      enabled: true,
      isRelayPublic: false,
      inputPricePer1k: 0.001,
      outputPricePer1k: 0.001,
    })
    expect(inserted[2]!.values).toMatchObject({
      providerCode: 'acme',
      keyPrefix: 'sk-c***3456',
      isEnabled: true,
    })
    expect(inserted[2]!.values.apiKeyEnc).toContain('fakeCipher')
  })

  it('图标确认后安全下载：校验 HTTPS/SSRF、≤1MB、按文件内容识别格式并落盘', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ihui-import-icon-'))
    process.env.RELAY_IMPORT_ICON_DIR = dir
    try {
      const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
      spies.safeFetch.mockResolvedValue(
        new Response(png, { status: 200, headers: { 'content-type': 'image/png' } }),
      )
      const ok = await downloadImportIcon('https://acme.example/logo', 'acme')
      expect(ok.saved).toBe(true)
      expect(ok.path).toBe(join(dir, 'acme.png'))
      expect(spies.ensureSafeFetchUrl).toHaveBeenCalledWith('https://acme.example/logo', {
        allowCustomPort: false,
      })
      const bytes = await readFile(join(dir, 'acme.png'))
      expect(bytes.byteLength).toBe(png.byteLength)

      spies.safeFetch.mockResolvedValue(
        new Response(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), {
          status: 200,
        }),
      )
      const svg = await downloadImportIcon('https://acme.example/logo.svg', 'acme-svg')
      expect(svg.saved).toBe(true)
      expect(svg.path).toBe(join(dir, 'acme-svg.svg'))

      spies.safeFetch.mockResolvedValue(
        new Response(Buffer.alloc(1024 * 1024 + 1), { status: 200 }),
      )
      const big = await downloadImportIcon('https://acme.example/logo.png', 'big')
      expect(big).toMatchObject({ saved: false, error: '图标超过 1MB 上限' })

      spies.safeFetch.mockResolvedValue(new Response('not an image', { status: 200 }))
      const bad = await downloadImportIcon('https://acme.example/logo.png', 'bad')
      expect(bad.saved).toBe(false)
      expect(bad.error).toContain('不是受支持的图片格式')

      spies.ensureSafeFetchUrl.mockRejectedValueOnce(new Error('SSRF blocked'))
      const blocked = await downloadImportIcon('https://127.0.0.1/logo.png', 'blocked')
      expect(blocked.saved).toBe(false)
      expect(blocked.error).toContain('SSRF blocked')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('生成导入链接：复用共享 buildImportLink，返回链接与脱敏预览，非法 base/scheme/空参数 400', async () => {
    const built = await buildImportLinkRequest({
      params: {
        preset: 'deepseek',
        models: ['deepseek-chat', 'deepseek-reasoner'],
        key: 'sk-build-secret-12345678',
        name: '  构建器验收  ',
        empty: '   ',
      },
    })
    expect(built.link).toMatch(/^magpie:\/\/import\?/)
    expect(built.link).toContain('preset=deepseek')
    expect(built.link).toContain('models=deepseek-chat%2Cdeepseek-reasoner')
    expect(built.link).toContain('key=sk-build-secret-12345678')
    expect(built.preview).toMatchObject({
      id: 'deepseek',
      hasKey: true,
      keyMasked: 'sk-b***5678',
      models: ['deepseek-chat', 'deepseek-reasoner'],
    })
    expect(JSON.stringify(built.preview)).not.toContain('sk-build-secret')

    const https = await buildImportLinkRequest({
      params: { name: 'HTTPS Relay', chat: 'https://api.example.com/v1' },
      scheme: 'https',
      base: 'https://provider.example/import',
    })
    expect(https.link).toMatch(/^https:\/\/provider\.example\/import#/)
    expect(https.preview.primary.baseUrl).toBe('https://api.example.com/v1')

    await expect(buildImportLinkRequest({ params: {} })).rejects.toMatchObject({ statusCode: 400 })
    await expect(
      buildImportLinkRequest({ params: { name: 'x' }, scheme: 'http' }),
    ).rejects.toMatchObject({ statusCode: 400 })
    await expect(
      buildImportLinkRequest({
        params: { name: 'x' },
        scheme: 'https',
        base: 'http://insecure.example/import',
      }),
    ).rejects.toMatchObject({ statusCode: 400 })
    await expect(
      buildImportLinkRequest({ params: { name: ['ok', 2] } as unknown as Record<string, string> }),
    ).rejects.toMatchObject({ statusCode: 400 })
  })

  it('余额运行时查询按路径取值、替换 {key} 且失败时返回可读错误', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: { balance: 12.5 }, list: [{ left: 3 }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const loadSource = vi.fn(async () => ({
      url: 'https://api.acme.example/balance?key={key}',
      method: 'GET' as const,
      path: 'data.balance;list[0].left',
      apiKey: 'sk-secret',
    }))
    const result = await queryImportBalanceRequest(
      { code: 'acme' },
      {
        loadSource,
        fetcher: fetcher as unknown as typeof SafeFetchFn,
      },
    )
    expect(result).toMatchObject({
      code: 'acme',
      ok: true,
      status: 200,
      matches: [
        { path: 'data.balance', value: 12.5 },
        { path: 'list[0].left', value: 3 },
      ],
    })
    expect(loadSource).toHaveBeenCalledWith('acme')
    const [calledUrl, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(calledUrl).toBe('https://api.acme.example/balance?key=sk-secret')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk-secret')

    const missing = await queryImportBalanceRequest(
      { code: 'acme' },
      {
        loadSource,
        fetcher: (async () => new Response(JSON.stringify({ data: {} }), { status: 200 })) as never,
      },
    )
    expect(missing).toMatchObject({ code: 'acme', ok: false, status: 200 })
    expect(missing.error).toContain('没有找到路径')

    const empty = await queryImportBalanceRequest({ code: '  ' }).catch((e) => e)
    expect(empty).toMatchObject({ statusCode: 400 })
  })

  it('余额路径支持 $ 四则运算与 @ 时间格式化', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: { quota: 1200000, used: 300000, balance: '42.5' },
            quota: { resetsAt: 1767225600000 },
            dateText: '2026-03-05T08:00:00Z',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )
    const loadSource = vi.fn(async () => ({
      url: 'https://api.acme.example/balance',
      method: 'GET' as const,
      path: '$ data.quota / 500000 - data.used / 500000;重置: quota.resetsAt@;到期: dateText@;data.balance',
      apiKey: 'sk-secret',
    }))
    const result = await queryImportBalanceRequest(
      { code: 'acme' },
      {
        loadSource,
        fetcher: fetcher as unknown as typeof SafeFetchFn,
      },
    )
    expect(result.ok).toBe(true)
    expect(result.matches).toEqual([
      { path: '$ data.quota / 500000 - data.used / 500000', value: 1.8 },
      { path: '重置: quota.resetsAt@', value: '2026-01-01', label: '重置', kind: 'time' },
      { path: '到期: dateText@', value: '2026-03-05', label: '到期', kind: 'time' },
      { path: 'data.balance', value: '42.5' },
    ])
    expect(result.value).toEqual(result.matches)

    const divided = await queryImportBalanceRequest(
      { code: 'acme' },
      {
        loadSource: async () => ({
          url: 'https://api.acme.example/balance',
          method: 'GET' as const,
          path: '$ data.quota / 500000',
          apiKey: 'sk-secret',
        }),
        fetcher: fetcher as unknown as typeof SafeFetchFn,
      },
    )
    expect(divided.ok).toBe(true)
    expect(divided.value).toBe(2.4)
  })

  it('RelayImportError 带状态码，确认添加在数据库唯一冲突时映射为 409', async () => {
    const err = new RelayImportError('bad', 409)
    expect(err.statusCode).toBe(409)
    const store: RelayImportStore = {
      findGlobalProviderByCode: async () => null,
      createImportedProvider: async () => {
        throw new Error('duplicate key value violates unique constraint "x"')
      },
    }
    await expect(
      commitImportLinkRequest(
        { link: 'magpie://import?preset=deepseek&key=sk-123456789', confirm: true },
        { store, downloadIcon: async () => ({ saved: false }) },
      ),
    ).rejects.toMatchObject({ statusCode: 409, code: 'PROVIDER_ID_EXISTS' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
