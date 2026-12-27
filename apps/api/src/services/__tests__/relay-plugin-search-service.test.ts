// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  configurePluginSearchApi,
  executePluginSearchApi,
  listPluginSearchApis,
  removePluginSearchApi,
  resetPluginSearchKeyRestForTest,
  searchWithEnabledPluginApis,
} from '../relay-plugin-search-service.js'

const dirs: string[] = []
function makePluginDir(): { dir: string; configPath: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-search-'))
  dirs.push(root)
  const dir = path.join(root, 'plugins')
  mkdirSync(dir, { recursive: true })
  return { dir, configPath: path.join(root, 'plugin-search-apis.json') }
}

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
})

describe('插件搜索 API 运行时', () => {
  it('从单文件与 node_modules 声明包发现 plugin:api 描述', async () => {
    const { dir, configPath } = makePluginDir()
    writeFileSync(
      path.join(dir, 'demo.mjs'),
      `export const DemoSearch = async () => ({
        search: {
          mojeek: {
            name: 'Mojeek', keyOptional: true,
            async execute({ query, count }) {
              return { results: [{ title: 't:' + query, url: 'https://example.com/a', text: '<b>hi</b> there', age: '1d' }] }
            },
          },
          searx: {
            name: 'SearX', url: true,
            async execute({ query, url }) { return [{ title: 's', url: 'https://s.example/x', text: url + '/' + query }] },
          },
          locked: { name: 'Keyed', async execute() { return [] } },
          authy: { name: 'Auth', auth: 'acct', async execute() { return [] } },
        },
      })
`,
    )
    const pkg = path.join(dir, 'node_modules', 'npm-search-plugin')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(
      path.join(pkg, 'package.json'),
      JSON.stringify({ name: 'npm-search-plugin', main: 'index.mjs', magpie: { name: 'NpmSearch' } }),
    )
    writeFileSync(
      path.join(pkg, 'index.mjs'),
      `export default { search: { foo: { name: 'Foo', keyOptional: true, async execute() { return [{ title: 'f', url: 'https://f.example/' }] } } } }`,
    )

    const list = await listPluginSearchApis({ dir, configPath })
    expect(list.map((x) => x.key)).toEqual([
      'NpmSearch:foo',
      'demo:authy',
      'demo:locked',
      'demo:mojeek',
      'demo:searx',
    ])
    const mojeek = list.find((x) => x.key === 'demo:mojeek')
    expect(mojeek).toMatchObject({ keyOptional: true, configured: false, enabled: false })
    expect(list.find((x) => x.key === 'demo:searx')).toMatchObject({ urlMode: true })
    expect(list.find((x) => x.key === 'demo:authy')).toMatchObject({ auth: 'acct' })
  })

  it('配置、执行、净化和移除：Key 不回显，结果文本去标签', async () => {
    const { dir, configPath } = makePluginDir()
    writeFileSync(
      path.join(dir, 'demo.mjs'),
      `export const DemoSearch = async () => ({
        search: {
          mojeek: {
            name: 'Mojeek', keyOptional: true,
            async execute({ query }) { return { results: [{ title: 'T', url: 'https://example.com/a', text: '<b>hi</b> there', age: '1d' }, { title: 'bad', url: 'javascript:alert(1)' }] } },
          },
          searx: {
            name: 'SearX', url: true,
            async execute({ query, url }) { return [{ title: 's', url: 'https://s.example/x', text: url + '/' + query }] },
          },
          locked: { name: 'Keyed', async execute() { return [{ title: 'k', url: 'https://k.example/' }] } },
          authy: { name: 'Auth', auth: 'acct', async execute() { return [{ title: 'a', url: 'https://a.example/' }] } },
        },
      })
`,
    )
    const opts = { dir, configPath }
    const saved = await configurePluginSearchApi('demo:mojeek', {}, opts)
    expect(saved).toMatchObject({ configured: true, enabled: true, hasKey: false })
    const results = await executePluginSearchApi('demo:mojeek', { query: '天气' }, opts)
    expect(results).toEqual([
      { title: 'T', url: 'https://example.com/a', text: 'hi there', age: '1d' },
    ])

    await configurePluginSearchApi('demo:locked', {}, opts)
    await expect(executePluginSearchApi('demo:locked', { query: 'q' }, opts)).rejects.toThrow(/需要先配置 Key/)
    const keyed = await configurePluginSearchApi('demo:locked', { key: 'secret-search-key' }, opts)
    expect(keyed.hasKey).toBe(true)
    expect(JSON.stringify(keyed)).not.toContain('secret-search-key')
    expect(await executePluginSearchApi('demo:locked', { query: 'q' }, opts)).toHaveLength(1)

    await expect(configurePluginSearchApi('demo:searx', { url: 'ftp://bad' }, opts)).rejects.toThrow(/http\/https/)
    await configurePluginSearchApi('demo:searx', { url: 'https://searx.example' }, opts)
    expect(await executePluginSearchApi('demo:searx', { query: 'abc' }, opts)).toEqual([
      { title: 's', url: 'https://s.example/x', text: 'https://searx.example/abc' },
    ])

    await configurePluginSearchApi('demo:authy', { key: 'k' }, opts)
    await expect(executePluginSearchApi('demo:authy', { query: 'q' }, opts)).rejects.toThrow(/需要先登录 provider acct/)

    expect(removePluginSearchApi('demo:mojeek', opts)).toBe(true)
    expect(removePluginSearchApi('demo:mojeek', opts)).toBe(false)
    const after = await listPluginSearchApis(opts)
    expect(after.find((x) => x.key === 'demo:mojeek')).toMatchObject({ configured: false, enabled: false })
  })

  it('多 Key 按顺序尝试，被拒 Key 进入冷却后跳过', async () => {
    resetPluginSearchKeyRestForTest()
    const { dir, configPath } = makePluginDir()
    writeFileSync(
      path.join(dir, 'demo.mjs'),
      `export default {
  name: 'MultiKey',
  search: {
    multi: {
      name: 'Multi', keyOptional: false,
      async execute({ query, key }) {
        if (key === 'bad-key') {
          const err = new Error('refused')
          err.status = 429
          err.retryAfter = 60
          throw err
        }
        return [{ title: key + ':' + query, url: 'https://multi.example/' }]
      },
    },
  },
}`,
    )
    const opts = { dir, configPath }
    const saved = await configurePluginSearchApi('MultiKey:multi', { keys: ['bad-key', 'good-key'] }, opts)
    expect(saved).toMatchObject({ hasKey: true, keyCount: 2, enabled: true })
    expect(await executePluginSearchApi('MultiKey:multi', { query: '天气' }, opts)).toEqual([
      { title: 'good-key:天气', url: 'https://multi.example/' },
    ])
    // bad-key 已进入冷却：只剩被拒 Key 时可明确报冷却，而不是再次调用插件
    await configurePluginSearchApi('MultiKey:multi', { keys: ['bad-key'] }, opts)
    await expect(executePluginSearchApi('MultiKey:multi', { query: '天气' }, opts)).rejects.toThrow(/冷却中/)
    resetPluginSearchKeyRestForTest()
  })

  it('searchWithEnabledPluginApis 按顺序取首个有效结果，禁用/空结果跳过', async () => {
    const { dir, configPath } = makePluginDir()
    writeFileSync(
      path.join(dir, 'demo.mjs'),
      `export const DemoSearch = async () => ({
        search: {
          first: { name: 'First', keyOptional: true, async execute() { return [] } },
          second: { name: 'Second', keyOptional: true, async execute({ query }) { return [{ title: query, url: 'https://second.example/' }] } },
        },
      })
`,
    )
    const opts = { dir, configPath }
    await configurePluginSearchApi('demo:first', {}, opts)
    await configurePluginSearchApi('demo:second', {}, opts)
    const hit = await searchWithEnabledPluginApis('测试', 5, opts)
    expect(hit).toMatchObject({ source: 'demo:second' })
    expect(hit?.results[0]?.url).toBe('https://second.example/')

    await configurePluginSearchApi('demo:second', { enabled: false }, opts)
    expect(await searchWithEnabledPluginApis('测试', 5, opts)).toBeNull()
  })
})