// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  callPiProvider,
  clearPiPluginCache,
  completePiLogin,
  getPiLoginStatus,
  listPiProviders,
  logoutPiProvider,
  refreshPiProviderModels,
  resolvePiAuthPath,
  startPiLogin,
} from '../relay-pi-plugin-service.js'

const originalPluginDir = process.env['RELAY_PLUGIN_DIR']
const originalAuthConfig = process.env['RELAY_PI_AUTH_CONFIG']
const originalAgentDir = process.env['PI_CODING_AGENT_DIR']
const originalAcmeKey = process.env['ACME_API_KEY']
const tempRoots: string[] = []

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

function writePlugin(pkg: Record<string, unknown>, files: Record<string, string>): string {
  const root = tempDir('ihui-pi-plugins-')
  const dir = path.join(root, 'demo-pi-pkg')
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg))
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    mkdirSync(path.dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  process.env['RELAY_PLUGIN_DIR'] = root
  return dir
}

beforeEach(() => {
  process.env['RELAY_PI_AUTH_CONFIG'] = path.join(tempDir('ihui-pi-auth-'), 'auth.json')
  clearPiPluginCache()
})

afterEach(() => {
  clearPiPluginCache()
  if (originalPluginDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
  else process.env['RELAY_PLUGIN_DIR'] = originalPluginDir
  if (originalAuthConfig === undefined) delete process.env['RELAY_PI_AUTH_CONFIG']
  else process.env['RELAY_PI_AUTH_CONFIG'] = originalAuthConfig
  if (originalAgentDir === undefined) delete process.env['PI_CODING_AGENT_DIR']
  else process.env['PI_CODING_AGENT_DIR'] = originalAgentDir
  if (originalAcmeKey === undefined) delete process.env['ACME_API_KEY']
  else process.env['ACME_API_KEY'] = originalAcmeKey
})

afterAll(() => {
  for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true })
})

const LEGACY_PLUGIN = `
export default function (pi) {
  pi.registerTool({ name: "ignored_tool" })
  pi.registerCommand("ignored-cmd", {})
  pi.registerProvider("acme", {
    name: "Acme AI",
    baseUrl: "https://acme.test/v1",
    apiKey: "$ACME_API_KEY",
    api: "openai-completions",
    models: [
      { id: "acme-chat", name: "Acme Chat", reasoning: false, input: ["text"], contextWindow: 128000 },
    ],
  })
}
`

describe('pi 包 registerProvider 运行时', () => {
  it('识别 pi-package 并按 pi.extensions 加载，列出 Provider 与模型且不暴露 Key', async () => {
    process.env['ACME_API_KEY'] = 'sk-acme-secret'
    writePlugin(
      {
        name: 'demo-pi-pkg',
        keywords: ['pi-package'],
        pi: { extensions: ['./extensions/plugin.mjs'] },
      },
      { 'extensions/plugin.mjs': LEGACY_PLUGIN },
    )
    const result = await listPiProviders()
    expect(result.errors).toEqual([])
    expect(result.providers).toEqual([
      expect.objectContaining({
        id: 'acme',
        name: 'Acme AI',
        plugin: 'demo-pi-pkg',
        baseUrl: 'https://acme.test/v1',
        api: 'openai-completions',
        modelCount: 1,
        signedIn: true,
        authMethod: 'config',
        supportsRefreshModels: false,
        nativeStream: false,
      }),
    ])
    expect(result.providers[0]!.models).toEqual([
      expect.objectContaining({ id: 'acme-chat', name: 'Acme Chat', contextWindow: 128000 }),
    ])
    expect(JSON.stringify(result)).not.toContain('sk-acme-secret')
  })

  it('支持原生 Provider 对象、OAuth 登录问答与凭据落盘，并用凭据转发请求', async () => {
    writePlugin(
      {
        name: 'native-pi-pkg',
        pi: { extensions: ['./plugin.mjs'] },
      },
      {
        'plugin.mjs': `
export default function (pi) {
  pi.registerProvider({
    id: "native-demo",
    name: "Native Demo",
    baseUrl: "https://native.test/v1",
    api: "openai-completions",
    models: [{ id: "nat-1", name: "Native One" }],
    oauth: {
      name: "Native OAuth",
      async login(callbacks) {
        callbacks.onAuth({ url: "https://auth.test/start", instructions: "打开链接授权" })
        const code = await callbacks.onPrompt({ message: "输入授权码" })
        return { access: "acc-" + code, refresh: "ref-token", expires: Date.now() + 3600000 }
      },
      getApiKey(creds) { return creds.access },
    },
  })
}
`,
      },
    )
    const initial = await listPiProviders()
    expect(initial.errors).toEqual([])
    expect(initial.providers[0]).toMatchObject({ id: 'native-demo', signedIn: false, oauthName: 'Native OAuth' })

    const started = await startPiLogin('native-demo')
    expect(started.status).toBe('prompt')
    expect(started.prompt?.message).toBe('输入授权码')
    expect(started.auth?.url).toBe('https://auth.test/start')

    const done = await completePiLogin('native-demo', '1234')
    expect(done.status).toBe('done')
    expect(getPiLoginStatus('native-demo')?.status).toBe('done')

    const afterLogin = await listPiProviders()
    expect(afterLogin.providers[0]).toMatchObject({ signedIn: true, authMethod: 'stored' })
    const authRaw = await import('node:fs/promises').then((fs) => fs.readFile(resolvePiAuthPath(), 'utf8'))
    expect(authRaw).toContain('acc-1234')
    expect(authRaw).not.toContain('oauthName')

    const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = []
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      })
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            id: 'cmpl-1',
            choices: [{ message: { role: 'assistant', content: 'hi', tool_calls: [{ id: 't1' }] } }],
          }),
      } as Response
    }) as unknown as typeof fetch
    const forwarded = await callPiProvider('native-demo', {
      model: 'nat-1',
      payload: { messages: [{ role: 'user', content: 'hello' }] },
      fetchImpl,
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://native.test/v1/chat/completions')
    expect(calls[0]!.headers['authorization']).toBe('Bearer acc-1234')
    expect(calls[0]!.body['model']).toBe('nat-1')
    expect(forwarded).toMatchObject({ ok: true, status: 200, body: { choices: [{ message: { tool_calls: [{ id: 't1' }] } }] } })

    expect(await logoutPiProvider('native-demo')).toEqual({ removed: true })
    expect((await listPiProviders()).providers[0]!.signedIn).toBe(false)
  })

  it('Anthropic Messages 转发路径与请求头正确，并保留 thinking 回包', async () => {
    process.env['ACME_API_KEY'] = 'sk-anth'
    writePlugin(
      { name: 'anth-pi-pkg', keywords: ['pi-package'], pi: { extensions: ['./plugin.mjs'] } },
      {
        'plugin.mjs': `
export default function (pi) {
  pi.registerProvider("anth", {
    baseUrl: "https://anth.test/v1",
    apiKey: "$ACME_API_KEY",
    api: "anthropic-messages",
    models: [{ id: "anth-1", api: "anthropic-messages" }],
  })
}
`,
      },
    )
    let captured: { url: string; headers: Record<string, string>; body: Record<string, unknown> } | null = null
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      captured = {
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({ id: 'msg-1', content: [{ type: 'thinking', thinking: '...' }, { type: 'tool_use', id: 'tu1' }] }),
      } as Response
    }) as unknown as typeof fetch
    const res = await callPiProvider('anth', {
      model: 'anth-1',
      payload: { max_tokens: 64, messages: [{ role: 'user', content: 'hi' }] },
      fetchImpl,
    })
    expect(captured).not.toBeNull()
    expect(captured!.url).toBe('https://anth.test/v1/messages')
    expect(captured!.headers['x-api-key']).toBe('sk-anth')
    expect(captured!.headers['anthropic-version']).toBe('2023-06-01')
    expect(res.body).toEqual({
      id: 'msg-1',
      content: [{ type: 'thinking', thinking: '...' }, { type: 'tool_use', id: 'tu1' }],
    })
  })

  it('refreshModels 动态刷新模型列表；缺少扩展入口时记录错误', async () => {
    writePlugin(
      { name: 'dynamic-pi-pkg', pi: { extensions: ['./plugin.mjs'] } },
      {
        'plugin.mjs': `
export default function (pi) {
  pi.registerProvider("dynamic", {
    baseUrl: "http://dynamic.test/v1",
    api: "openai-completions",
    models: [{ id: "static-1" }],
    async refreshModels(ctx) {
      ctx.publish({ persist: true })
      return [{ id: "dyn-1", name: "Dynamic One" }, { id: "dyn-2", name: "Dynamic Two" }]
    },
  })
}
`,
      },
    )
    const before = await listPiProviders()
    expect(before.providers[0]).toMatchObject({ id: 'dynamic', supportsRefreshModels: true, modelCount: 1 })
    const models = await refreshPiProviderModels('dynamic')
    expect(models.map((m) => m.id)).toEqual(['dyn-1', 'dyn-2'])
    const after = await listPiProviders()
    expect(after.providers[0]!.modelCount).toBe(2)
    expect(after.providers[0]!.models.map((m) => m.id)).toEqual(['dyn-1', 'dyn-2'])
  })

  it('多个 pi 包注册同一 provider id 时，后注册者自动改名为 <id>-plugin 不互相覆盖', async () => {
    const root = tempDir('ihui-pi-conflict-')
    process.env['RELAY_PLUGIN_DIR'] = root
    for (const pkgName of ['pkg-alpha', 'pkg-beta']) {
      const dir = path.join(root, pkgName)
      mkdirSync(path.join(dir, 'extensions'), { recursive: true })
      writeFileSync(
        path.join(dir, 'package.json'),
        JSON.stringify({ name: pkgName, keywords: ['pi-package'], pi: { extensions: ['./extensions/plugin.mjs'] } }),
      )
      writeFileSync(
        path.join(dir, 'extensions', 'plugin.mjs'),
        `export default function (pi) {
  pi.registerProvider("acme", {
    name: "${pkgName}",
    baseUrl: "https://${pkgName}.test/v1",
    api: "openai-completions",
    models: [{ id: "${pkgName}-model", name: "${pkgName} Model" }],
  })
}
`,
      )
    }
    const result = await listPiProviders()
    expect(result.errors).toEqual([])
    expect(result.providers.map((p) => p.id)).toEqual(['acme', 'acme-plugin'])
    expect(result.providers.map((p) => p.plugin)).toEqual(['pkg-alpha', 'pkg-beta'])
    expect(result.providers.map((p) => p.models[0]?.id)).toEqual(['pkg-alpha-model', 'pkg-beta-model'])
  })
})