// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件目录与 plugins.json 状态文件（2026-12-20 自 relay-plugin-middleware.ts 拆出）。
 * 只负责路径解析、启停/options/source 读写与原子落盘；插件加载与钩子执行在相邻模块。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { isPlainObject } from './relay-plugin-types.js'

/** 插件目录：`RELAY_PLUGIN_DIR` 优先，缺省 `~/.ihui-relay/plugins`。 */
export function resolvePluginDir(): string {
  const fromEnv = (process.env['RELAY_PLUGIN_DIR'] ?? '').trim()
  if (fromEnv) return fromEnv
  return path.join(homedir(), '.ihui-relay', 'plugins')
}

/** 插件启用/options 状态文件（2026-12-20，对标 Magpie plugins.json）：缺省 `~/.ihui-relay/plugins.json`。 */
export function resolvePluginStatePath(): string {
  const fromEnv = (process.env['RELAY_PLUGIN_STATE_CONFIG'] ?? '').trim()
  if (fromEnv) return fromEnv
  return path.join(homedir(), '.ihui-relay', 'plugins.json')
}

export interface PluginStateEntry {
  enabled?: boolean
  options?: Record<string, unknown>
  /** 安装来源（github:owner/repo / npm:pkg），供插件更新复用 */
  source?: string
}

export interface PluginState {
  plugins: Record<string, PluginStateEntry>
}

/** 读取插件状态；文件缺失/损坏一律按空状态处理（插件默认启用）。 */
export function readPluginState(): PluginState {
  try {
    const file = resolvePluginStatePath()
    if (!existsSync(file)) return { plugins: {} }
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown
    if (!isPlainObject(parsed) || !isPlainObject(parsed['plugins'])) return { plugins: {} }
    const plugins: Record<string, PluginStateEntry> = {}
    for (const [name, raw] of Object.entries(parsed['plugins'] as Record<string, unknown>)) {
      if (!isPlainObject(raw)) continue
      const entry: PluginStateEntry = {}
      if (typeof raw['enabled'] === 'boolean') entry.enabled = raw['enabled']
      if (isPlainObject(raw['options'])) entry.options = { ...raw['options'] }
      if (typeof raw['source'] === 'string' && raw['source'].trim())
        entry.source = raw['source'].trim()
      plugins[name] = entry
    }
    return { plugins }
  } catch {
    return { plugins: {} }
  }
}

/** 原子写入插件状态文件（同目录临时文件 + rename）。 */
export function writePluginState(state: PluginState): void {
  const file = resolvePluginStatePath()
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  renameSync(tmp, file)
}

/** 写入/合并单个插件的启用状态与 options；options 传 null 表示清除。 */
export function updatePluginState(
  name: string,
  patch: { enabled?: boolean; options?: Record<string, unknown> | null; source?: string | null },
): PluginState {
  const key = name.trim()
  if (!key) throw new Error('插件名不能为空')
  const state = readPluginState()
  const prev = state.plugins[key] ?? {}
  const next: PluginStateEntry = { ...prev }
  if (patch.enabled !== undefined) next.enabled = patch.enabled
  if (patch.options === null) delete next.options
  else if (patch.options !== undefined) next.options = { ...patch.options }
  if (patch.source === null) delete next.source
  else if (patch.source !== undefined && patch.source.trim()) next.source = patch.source.trim()
  if (next.enabled === undefined && next.options === undefined && next.source === undefined) {
    delete state.plugins[key]
  } else state.plugins[key] = next
  writePluginState(state)
  return state
}

export function removePluginState(name: string): void {
  const state = readPluginState()
  if (!(name in state.plugins)) return
  delete state.plugins[name]
  writePluginState(state)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
