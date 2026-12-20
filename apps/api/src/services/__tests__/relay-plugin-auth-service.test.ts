// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  completePluginAuth,
  getPluginAuthCredential,
  listPluginAuthProviders,
  listPluginAuthUsage,
  logoutPluginAuth,
  resetPendingPluginAuthForTest,
  runPluginAuthAction,
  selectPluginAuthProvider,
  startPluginAuth,
} from '../relay-plugin-auth-service.js'
import { configurePluginSearchApi, executePluginSearchApi } from '../relay-plugin-search-service.js'

const roots: string[] = []
function makeEnv() {
  const root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-auth-'))
  roots.push(root)
  const dir = path.join(root, 'plugins')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    path.join(dir, 'auth-demo.mjs'),
    `export default {
  name: 'AuthPlugin',
  auth: {
    provider: 'seek',
    icon: 'https://seek.example/i.png',
    async usage(getAuth) {
      const a = await getAuth()
      return {
        plan: a.key ? 'Pro' : 'Free',
        user: 'ada@example.com',
        balance: '$12.40',
        windows: [
          { name: '5 hours', used: 37, resetsAt: '2026-10-03T18:00:00Z', span: 18000, display: '370 / 1000', amount: 370, limit: 1000, unit: 'credits' },
        ],
        actions: [
          { id: 'top-up', label: '充值', confirm: '去充值？' },
          { id: 'bad id', label: '非法 id' },
        ],
      }
    },
    async action(getAuth, provider, { id, signal }) {
      const a = await getAuth()
      if (id === 'top-up') return { url: 'https://acme.example/billing', message: 'plan=' + (a.key ? 'Pro' : 'Free') }
      if (id === 'unsafe') return { url: 'javascript:alert(1)', message: 'bad url dropped' }
      return { message: provider + ':' + id + ':' + (signal ? 'signal' : 'nosignal') }
    },
    methods: [
      {
        type: 'api', label: 'Seek API key', placeholder: 'sk-seek',
        prompts: [{ key: 'apiKey', message: '输入 Seek Key', type: 'password' }],
        authorize: async (inputs) => {
          if (!inputs.apiKey) throw new Error('缺少 Key')
          return { type: 'api', key: inputs.apiKey }
        },
      },
      {
        type: 'oauth', label: 'Seek OAuth',
        authorize: async () => ({ url: 'https://seek.example/auth', instructions: '浏览器授权后回填 code', method: 'code' }),
        callback: async (code) => {
          if (code !== 'good-code') throw new Error('bad code')
          return { type: 'oauth', access: 'oauth-access-token', refresh: 'refresh-token' }
        },
      },
    ],
  },
  search: {
    seek: {
      name: 'Seek Search', auth: 'seek',
      async execute({ query }, ctx) {
        const a = await ctx.getAuth()
        return [{ title: (a.access ? 'oauth:' : 'api:') + query, url: 'https://seek.example/r', text: 'token=' + (a.access || a.key) }]
      },
    },
  },
}`,
  )
  writeFileSync(
    path.join(dir, 'other-auth.mjs'),
    `export default {
  name: 'OtherPlugin',
  auth: {
    provider: 'seek',
    methods: [{ type: 'api', label: 'Other Key', authorize: async (inputs) => ({ type: 'api', key: inputs.apiKey }) }],
  },
}`,
  )
  const authConfigPath = path.join(root, 'plugin-auth.json')
  const searchConfigPath = path.join(root, 'plugin-search-apis.json')
  const authOpts = { dir, configPath: authConfigPath }
  const searchOpts = { dir, configPath: searchConfigPath, authConfigPath }
  return { dir, authConfigPath, searchConfigPath, authOpts, searchOpts }
}

afterAll(() => {
  resetPendingPluginAuthForTest()
  for (const dir of roots) rmSync(dir, { recursive: true, force: true })
})

describe('插件 auth hook 登录态运行时', () => {
  it('发现插件 auth provider、多插件生效选择与登录方法描述', async () => {
    const { authOpts: opts } = makeEnv()
    const list = await listPluginAuthProviders(opts)
    const seek = list.filter((x) => x.provider === 'seek')
    expect(seek.map((x) => x.plugin).sort()).toEqual(['AuthPlugin', 'OtherPlugin'])
    // 未指定时最后一个插件生效
    expect(seek.filter((x) => x.serves).map((x) => x.plugin)).toEqual(['OtherPlugin'])
    const auth = seek.find((x) => x.plugin === 'AuthPlugin')!
    expect(auth).toMatchObject({ icon: 'https://seek.example/i.png', signedIn: false })
    expect(auth.methods[0]).toMatchObject({
      type: 'api',
      label: 'Seek API key',
      placeholder: 'sk-seek',
    })
    expect(auth.methods[0]?.prompts[0]).toMatchObject({
      key: 'apiKey',
      type: 'password',
      required: true,
    })
    expect(auth.methods[1]).toMatchObject({ type: 'oauth', label: 'Seek OAuth' })

    await selectPluginAuthProvider('seek', 'AuthPlugin', opts)
    const after = await listPluginAuthProviders(opts)
    expect(after.filter((x) => x.provider === 'seek' && x.serves).map((x) => x.plugin)).toEqual([
      'AuthPlugin',
    ])
  })

  it('api 登录落盘且列表不回显 Key；搜索 API 通过 ctx.getAuth 取登录态', async () => {
    const { authOpts, searchOpts } = makeEnv()
    await selectPluginAuthProvider('seek', 'AuthPlugin', authOpts)
    await configurePluginSearchApi('AuthPlugin:seek', { enabled: true }, searchOpts)
    await expect(
      executePluginSearchApi('AuthPlugin:seek', { query: 'x' }, searchOpts),
    ).rejects.toThrow(/需要先登录 provider seek/)

    const res = await startPluginAuth(
      { provider: 'seek', methodIndex: 0, inputs: { apiKey: 'sk-seek-secret' } },
      authOpts,
    )
    expect(res).toEqual({
      status: 'signed-in',
      provider: 'seek',
      plugin: 'AuthPlugin',
      credentialType: 'api',
    })
    const list = await listPluginAuthProviders(authOpts)
    expect(JSON.stringify(list)).not.toContain('sk-seek-secret')
    expect(list.find((x) => x.provider === 'seek' && x.plugin === 'AuthPlugin')).toMatchObject({
      signedIn: true,
      credentialType: 'api',
      methodIndex: 0,
    })
    const cred = await getPluginAuthCredential('seek', authOpts)
    expect(cred).toEqual({ type: 'api', key: 'sk-seek-secret' })
    expect(await executePluginSearchApi('AuthPlugin:seek', { query: '天气' }, searchOpts)).toEqual([
      { title: 'api:天气', url: 'https://seek.example/r', text: 'token=sk-seek-secret' },
    ])

    expect(logoutPluginAuth('seek', authOpts)).toBe(true)
    expect(logoutPluginAuth('seek', authOpts)).toBe(false)
    expect(await getPluginAuthCredential('seek', authOpts)).toBeNull()
    const after = await listPluginAuthProviders(authOpts)
    expect(after.find((x) => x.provider === 'seek' && x.plugin === 'AuthPlugin')?.signedIn).toBe(
      false,
    )
  })

  it('oauth 登录挂起后凭 code 完成，凭据类型为 oauth 并可注入搜索', async () => {
    const { authOpts, searchOpts } = makeEnv()
    await selectPluginAuthProvider('seek', 'AuthPlugin', authOpts)
    await configurePluginSearchApi('AuthPlugin:seek', { enabled: true }, searchOpts)
    const started = await startPluginAuth({ provider: 'seek', methodIndex: 1 }, authOpts)
    expect(started).toMatchObject({
      status: 'pending',
      provider: 'seek',
      plugin: 'AuthPlugin',
      requiresCode: true,
      url: 'https://seek.example/auth',
      instructions: '浏览器授权后回填 code',
    })
    const done = await completePluginAuth('seek', 'good-code', authOpts)
    expect(done).toEqual({
      status: 'signed-in',
      provider: 'seek',
      plugin: 'AuthPlugin',
      credentialType: 'oauth',
    })
    const list = await listPluginAuthProviders(authOpts)
    expect(list.find((x) => x.provider === 'seek' && x.plugin === 'AuthPlugin')).toMatchObject({
      signedIn: true,
      credentialType: 'oauth',
      methodIndex: 1,
    })
    expect(JSON.stringify(list)).not.toContain('oauth-access-token')
    expect(await executePluginSearchApi('AuthPlugin:seek', { query: 'Q' }, searchOpts)).toEqual([
      { title: 'oauth:Q', url: 'https://seek.example/r', text: 'token=oauth-access-token' },
    ])
  })

  it('auth.usage/auth.action 读取套餐余量并执行卡片操作，不回显凭据且丢弃非法 action/URL', async () => {
    const { authOpts } = makeEnv()
    await selectPluginAuthProvider('seek', 'AuthPlugin', authOpts)
    await startPluginAuth(
      { provider: 'seek', methodIndex: 0, inputs: { apiKey: 'sk-usage-secret' } },
      authOpts,
    )

    const list = await listPluginAuthUsage(authOpts)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      provider: 'seek',
      plugin: 'AuthPlugin',
      signedIn: true,
      supported: true,
      plan: 'Pro',
      user: 'ada@example.com',
      balance: '$12.40',
    })
    expect(list[0]?.windows[0]).toMatchObject({
      name: '5 hours',
      used: 37,
      amount: 370,
      limit: 1000,
      unit: 'credits',
      display: '370 / 1000',
      span: 18000,
      resetsAt: '2026-10-03T18:00:00Z',
    })
    expect(list[0]?.actions).toEqual([{ id: 'top-up', label: '充值', confirm: '去充值？' }])
    expect(JSON.stringify(list)).not.toContain('sk-usage-secret')

    await expect(
      runPluginAuthAction({ provider: 'seek', id: 'top-up' }, authOpts),
    ).resolves.toEqual({
      provider: 'seek',
      id: 'top-up',
      message: 'plan=Pro',
      url: 'https://acme.example/billing',
    })
    const unsafe = await runPluginAuthAction({ provider: 'seek', id: 'unsafe' }, authOpts)
    expect(unsafe).toEqual({ provider: 'seek', id: 'unsafe', message: 'bad url dropped' })
    await expect(runPluginAuthAction({ provider: 'seek', id: 'Bad ID' }, authOpts)).rejects.toThrow(
      /action id 非法/,
    )
    await expect(
      runPluginAuthAction({ provider: 'other', id: 'top-up' }, authOpts),
    ).rejects.toThrow(/尚未登录/)
  })
})
