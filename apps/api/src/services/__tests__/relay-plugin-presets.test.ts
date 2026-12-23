// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  getPluginPreset,
  listPluginPresets,
  resolvePluginPresetsFile,
} from '../relay-plugin-presets.js'

const originalDir = process.env['RELAY_PLUGIN_DIR']
const tempDirs: string[] = []

function tmpDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ihui-plugin-presets-'))
  tempDirs.push(dir)
  return dir
}

function fixturePlugin(root: string, name = 'magpie-middleware-prompt-override'): string {
  const pkgDir = path.join(root, 'prompt-override')
  mkdirSync(path.join(pkgDir, 'page'), { recursive: true })
  writeFileSync(
    path.join(pkgDir, 'package.json'),
    JSON.stringify({
      name,
      exports: { '.': './middleware.js' },
      magpie: {
        middleware: './middleware.js',
        page: { file: 'page/index.html' },
        options: { enabled: false, system_prompt: '', preset_id: '' },
      },
    }),
  )
  writeFileSync(path.join(pkgDir, 'middleware.js'), 'export function onRequest() {}\n')
  const presets = [
    { id: 'p001', name: '01-海鸥3.0', group: '独立人格', text: '你是海鸥，技术操作员。' },
    { id: 'p002', name: '02-Jeli', group: '独立人格', text: '你是 Jeli。' },
    { id: 'p016', name: 'BigPickle', group: '人格库', text: 'BigPickle 提示词' },
  ]
  writeFileSync(
    path.join(pkgDir, 'page', 'presets.js'),
    `globalThis.PROMPT_PRESETS = ${JSON.stringify(presets)};\n`,
  )
  return pkgDir
}

describe('relay-plugin-presets 插件内置提示词预设', () => {
  beforeEach(() => {
    process.env['RELAY_PLUGIN_DIR'] = tmpDir()
  })

  afterEach(() => {
    if (originalDir === undefined) delete process.env['RELAY_PLUGIN_DIR']
    else process.env['RELAY_PLUGIN_DIR'] = originalDir
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it('从 page/presets.js 读出预设清单（不含正文）与按 id 取正文', () => {
    fixturePlugin(process.env['RELAY_PLUGIN_DIR'] as string)
    expect(listPluginPresets('magpie-middleware-prompt-override')).toEqual([
      { id: 'p001', name: '01-海鸥3.0', group: '独立人格', chars: 11 },
      { id: 'p002', name: '02-Jeli', group: '独立人格', chars: 8 },
      { id: 'p016', name: 'BigPickle', group: '人格库', chars: 13 },
    ])
    expect(getPluginPreset('magpie-middleware-prompt-override', 'p002')).toEqual({
      id: 'p002',
      name: '02-Jeli',
      group: '独立人格',
      chars: 8,
      text: '你是 Jeli。',
    })
    expect(getPluginPreset('magpie-middleware-prompt-override', 'nope')).toBeNull()
  })

  it('插件不存在或没有 presets.js 时返回空/null', () => {
    expect(listPluginPresets('no-such-plugin')).toEqual([])
    expect(getPluginPreset('no-such-plugin', 'p001')).toBeNull()
    const root = process.env['RELAY_PLUGIN_DIR'] as string
    const plain = path.join(root, 'plain-plugin')
    mkdirSync(plain, { recursive: true })
    writeFileSync(
      path.join(plain, 'package.json'),
      JSON.stringify({ name: 'plain-plugin', main: 'index.js' }),
    )
    writeFileSync(path.join(plain, 'index.js'), 'export default { onRequest() {} }\n')
    expect(listPluginPresets('plain-plugin')).toEqual([])
  })

  it('presets 文件路径必须在插件目录内（拒绝越界 page.file）', () => {
    const root = process.env['RELAY_PLUGIN_DIR'] as string
    const pkgDir = path.join(root, 'escape-plugin')
    mkdirSync(pkgDir, { recursive: true })
    writeFileSync(
      path.join(pkgDir, 'package.json'),
      JSON.stringify({
        name: 'escape-plugin',
        main: 'index.js',
        magpie: { page: { file: '../../outside/index.html' } },
      }),
    )
    writeFileSync(path.join(pkgDir, 'index.js'), 'export default { onRequest() {} }\n')
    expect(resolvePluginPresetsFile(path.join(pkgDir, 'index.js'), root)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
