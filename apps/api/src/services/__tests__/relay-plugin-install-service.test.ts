// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  installPluginFromSpec,
  listInstalledPlugins,
  setPluginEnabled,
  setPluginOptions,
  uninstallPlugin,
  updatePlugins,
} from '../relay-plugin-install-service.js'

const originalPluginDir = process.env['RELAY_PLUGIN_DIR']
const originalStateConfig = process.env['RELAY_PLUGIN_STATE_CONFIG']
const tempRoots: string[] = []

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

function tarExe(): string {
  const sys = path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
  return existsSync(sys) ? sys : 'tar'
}

function makePluginTarball(pkgName = 'demo-plugin-demo'): Buffer {
  const root = tempDir('ihui-plugin-fixture-')
  const pkgDir = path.join(root, 'repo-main')
  mkdirSync(pkgDir, { recursive: true })
  writeFileSync(
    path.join(pkgDir, 'package.json'),
    JSON.stringify({ name: pkgName, version: '1.0.0', main: 'index.mjs' }),
  )
  writeFileSync(path.join(pkgDir, 'index.mjs'), 'export default { name: "demo" }\n')
  const archive = path.join(root, 'plugin.tar.gz')
  execFileSync(tarExe(), ['-czf', archive, '-C', root, 'repo-main'])
  return readFileSync(archive)
}

beforeEach(() => {
  process.env['RELAY_PLUGIN_DIR'] = tempDir('ihui-plugin-dir-')
  process.env['RELAY_PLUGIN_STATE_CONFIG'] = path.join(tempDir('ihui-plugin-state-'), 'plugins.json')
})

afterEach(() => {
  if (originalPluginDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
  else process.env['RELAY_PLUGIN_DIR'] = originalPluginDir
  if (originalStateConfig === undefined) delete process.env['RELAY_PLUGIN_STATE_CONFIG']
  else process.env['RELAY_PLUGIN_STATE_CONFIG'] = originalStateConfig
})

afterAll(() => {
  for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true })
})

describe('插件安装管理服务', () => {
  it('从 GitHub tarball 安装到插件目录，可列出与卸载', async () => {
    const tarball = makePluginTarball()
    const fetchCalls: string[] = []
    const fetchImpl = (async (input: string | URL | Request) => {
      fetchCalls.push(String(input))
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => tarball.buffer.slice(tarball.byteOffset, tarball.byteOffset + tarball.byteLength),
      }
    }) as unknown as typeof fetch

    const result = await installPluginFromSpec('github:acme/plugin-demo', { fetchImpl })
    expect(fetchCalls).toEqual(['https://api.github.com/repos/acme/plugin-demo/tarball'])
    expect(result).toMatchObject({
      source: 'github',
      name: 'demo-plugin-demo',
      dependenciesInstalled: false,
    })
    expect(existsSync(path.join(result.path, 'package.json'))).toBe(true)

    const installed = await listInstalledPlugins()
    expect(installed).toEqual([
      {
        name: 'demo-plugin-demo',
        path: 'plugin-demo/index.mjs',
        enabled: true,
        options: {},
        source: 'github:acme/plugin-demo',
      },
    ])

    const updated = await updatePlugins('demo-plugin-demo', { fetchImpl })
    expect(updated.failed).toEqual([])
    expect(updated.updated).toMatchObject([
      { name: 'demo-plugin-demo', source: 'github:acme/plugin-demo' },
    ])
    const updatedAll = await updatePlugins(undefined, { fetchImpl })
    expect(updatedAll.updated).toHaveLength(1)

    const removed = await uninstallPlugin('demo-plugin-demo')
    expect(removed).toEqual({ removed: true, name: 'demo-plugin-demo' })
    expect(await listInstalledPlugins()).toEqual([])
    expect(existsSync(result.path)).toBe(false)
  })

  it('GitHub 下载失败时报错且不写入插件目录', async () => {
    const fetchImpl = (async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) })) as unknown as typeof fetch
    await expect(installPluginFromSpec('github:acme/missing', { fetchImpl })).rejects.toThrow('GitHub 下载失败：HTTP 404')
    expect(await listInstalledPlugins()).toEqual([])
  })

  it('拒绝不支持的来源写法，卸载不存在插件返回 removed=false', async () => {
    await expect(installPluginFromSpec('ftp://evil/plugin')).rejects.toThrow('不支持的插件来源')
    expect(await uninstallPlugin('not-found')).toEqual({ removed: false, name: 'not-found' })
  })

  it('支持停用 / 启用与 options 持久化，停用插件仍可见可恢复', async () => {
    const pluginDir = process.env['RELAY_PLUGIN_DIR'] as string
    writeFileSync(path.join(pluginDir, 'demo.mjs'), 'export default { name: "demo" }\n')

    const off = await setPluginEnabled('demo', false)
    expect(off).toEqual({ name: 'demo', enabled: false })
    expect(await listInstalledPlugins()).toEqual([
      { name: 'demo', path: 'demo.mjs', enabled: false, options: {} },
    ])

    const saved = await setPluginOptions('demo', { prompt: 'hello', retries: 2 })
    expect(saved).toEqual({ name: 'demo', options: { prompt: 'hello', retries: 2 } })
    const on = await setPluginEnabled('demo', true)
    expect(on).toEqual({ name: 'demo', enabled: true })
    expect(await listInstalledPlugins()).toEqual([
      { name: 'demo', path: 'demo.mjs', enabled: true, options: { prompt: 'hello', retries: 2 } },
    ])

    const removed = await uninstallPlugin('demo')
    expect(removed.removed).toBe(true)
    expect(await listInstalledPlugins()).toEqual([])
    await expect(setPluginEnabled('missing', false)).rejects.toThrow('未找到已安装插件')
    await expect(setPluginOptions('missing', {})).rejects.toThrow('未找到已安装插件')
    await expect(updatePlugins('missing')).rejects.toThrow('未找到已安装插件')
    await expect(updatePlugins()).rejects.toThrow('没有记录了安装来源的插件')
    writeFileSync(path.join(pluginDir, 'manual.mjs'), 'export default { name: "manual" }\n')
    await expect(updatePlugins('manual')).rejects.toThrow('缺少安装来源')
  })
})