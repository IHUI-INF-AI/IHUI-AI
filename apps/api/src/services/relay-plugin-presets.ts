// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 插件内置提示词预设（Magpie 插件页 `page/presets.js` 的 `globalThis.PROMPT_PRESETS`）。
 *
 * prompt-override 这类插件把人格提示词库随包发布在 `page/presets.js`；中间件只认
 * `options.system_prompt`，这里把预设库读出来给后台配置面板点选，选完按 Magpie 插件页
 * 同语义写回 `options.system_prompt` + `options.preset_id`，不用手抄几万字提示词。
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { listPluginModuleEntries, readPackageJson } from './relay-plugin-loader.js'
import { isPlainObject } from './relay-plugin-types.js'
import { resolvePluginDir } from './relay-plugin-state.js'

export interface PluginPresetSummary {
  id: string
  name: string
  group: string
  chars: number
}

export interface PluginPreset extends PluginPresetSummary {
  text: string
}

interface PresetCacheEntry {
  mtimeMs: number
  size: number
  presets: PluginPreset[]
}

const presetCache = new Map<string, PresetCacheEntry>()

/** 从入口文件向上找插件包根（package.json 所在目录）；只在插件目录边界内找。 */
function packageRootOf(entryFile: string, pluginDir: string): string | null {
  const stop = path.resolve(pluginDir)
  let current = path.dirname(path.resolve(entryFile))
  for (let depth = 0; depth < 8; depth += 1) {
    if (readPackageJson(current)) return current
    if (current === stop) break
    const parent = path.dirname(current)
    if (parent === current) break
    if (!(parent === stop || parent.startsWith(stop + path.sep))) break
    current = parent
  }
  return null
}

/**
 * 定位插件预设文件：优先 package.json 的 `magpie.page.file` 同目录下 `presets.js`，
 * 再回落包根 `page/presets.js`。路径必须落在插件目录内。
 */
export function resolvePluginPresetsFile(entryFile: string, pluginDir: string): string | null {
  const root = packageRootOf(entryFile, pluginDir)
  if (!root) return null
  const pkg = readPackageJson(root)
  const magpie = pkg?.['magpie']
  const page = isPlainObject(magpie) ? magpie['page'] : undefined
  const pageFile = isPlainObject(page) && typeof page['file'] === 'string' ? page['file'] : ''
  const candidates: string[] = []
  if (pageFile) candidates.push(path.resolve(root, path.dirname(pageFile), 'presets.js'))
  candidates.push(path.join(root, 'page', 'presets.js'))
  const dirRoot = path.resolve(pluginDir)
  for (const file of candidates) {
    if (!(file === dirRoot || file.startsWith(dirRoot + path.sep))) continue
    if (existsSync(file) && statSync(file).isFile()) return file
  }
  return null
}

/** 解析 `globalThis.PROMPT_PRESETS = [...]` 纯 JSON 数组；格式异常返回空数组。 */
function parsePresets(text: string): PluginPreset[] {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1))
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  const out: PluginPreset[] = []
  for (const item of raw) {
    if (!isPlainObject(item)) continue
    const id = typeof item['id'] === 'string' ? item['id'].trim() : ''
    const body = typeof item['text'] === 'string' ? item['text'] : ''
    if (!id || !body) continue
    const name = typeof item['name'] === 'string' && item['name'].trim() ? item['name'].trim() : id
    const group =
      typeof item['group'] === 'string' && item['group'].trim() ? item['group'].trim() : '其他'
    out.push({ id, name, group, chars: body.length, text: body })
  }
  return out
}

function loadPresetsFile(file: string): PluginPreset[] {
  try {
    const stat = statSync(file)
    const hit = presetCache.get(file)
    if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.presets
    const presets = parsePresets(readFileSync(file, 'utf8'))
    presetCache.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, presets })
    return presets
  } catch {
    return []
  }
}

function presetsFileForPlugin(pluginName: string): string | null {
  const dir = resolvePluginDir()
  const entry = listPluginModuleEntries(dir, { includeDisabled: true }).find(
    (item) => item.fallbackName === pluginName,
  )
  if (!entry) return null
  return resolvePluginPresetsFile(entry.file, dir)
}

/** 已安装插件的内置提示词预设清单（不含正文，正文用 getPluginPreset 按 id 取）。 */
export function listPluginPresets(pluginName: string): PluginPresetSummary[] {
  const file = presetsFileForPlugin(pluginName)
  if (!file) return []
  return loadPresetsFile(file).map(({ text: _text, ...summary }) => summary)
}

/** 取单个预设的完整正文；插件/预设不存在返回 null。 */
export function getPluginPreset(pluginName: string, presetId: string): PluginPreset | null {
  const file = presetsFileForPlugin(pluginName)
  if (!file) return null
  return loadPresetsFile(file).find((preset) => preset.id === presetId) ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
