// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件模块扫描与加载（2026-12-20 自 relay-plugin-middleware.ts 拆出）。
 * 单文件 .mjs/.js、直接子目录包与 node_modules 声明包共用这一份扫描规则；
 * 中间件、插件搜索 API、auth hook 都经 listPluginModuleEntries / importPluginRawModule 取模块。
 */

import { existsSync, readFileSync, readdirSync, statSync, type Dirent } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { logger } from '../utils/logger.js'
import { readPluginState, resolvePluginDir } from './relay-plugin-state.js'
import { errorText, isPlainObject, type RelayMiddlewarePlugin } from './relay-plugin-types.js'

function normalizePlugin(raw: unknown, fallbackName: string): RelayMiddlewarePlugin | null {
  if (!isPlainObject(raw)) return null
  const hasHook =
    typeof raw['onRequest'] === 'function' ||
    typeof raw['onResponse'] === 'function' ||
    typeof raw['onEvent'] === 'function' ||
    typeof raw['onProvider'] === 'function' ||
    typeof raw['onAccount'] === 'function'
  if (!hasHook) return null
  const name =
    typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'].trim() : fallbackName
  return { ...(raw as RelayMiddlewarePlugin), name }
}

async function normalizePluginExport(
  raw: unknown,
  fallbackName: string,
): Promise<RelayMiddlewarePlugin | null> {
  if (typeof raw === 'function') {
    try {
      const produced = await (raw as (input?: unknown) => unknown)({})
      return normalizePlugin(produced, fallbackName)
    } catch {
      return null
    }
  }
  return normalizePlugin(raw, fallbackName)
}

export async function importPluginRawModule(full: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(full).href)) as Record<string, unknown>
}

/** Magpie 原生插件格式的模块级钩子名（`export function onRequest(body, ctx) {...}`）。 */
const NAMED_HOOK_KEYS = ['onRequest', 'onResponse', 'onEvent', 'onProvider', 'onAccount'] as const

function applyModuleExtras(
  plugin: RelayMiddlewarePlugin,
  mod: Record<string, unknown>,
): RelayMiddlewarePlugin {
  const moduleEvents = Array.isArray(mod['events'])
    ? mod['events'].filter((e): e is string => typeof e === 'string' && e.trim() !== '')
    : []
  const moduleExample = isPlainObject(mod['exampleOptions'])
    ? mod['exampleOptions']
    : isPlainObject(mod['defaultOptions'])
      ? mod['defaultOptions']
      : null
  if (moduleEvents.length > 0) plugin.events = moduleEvents
  else if (Array.isArray(plugin.events)) {
    plugin.events = plugin.events.filter((e) => typeof e === 'string' && e.trim() !== '')
  }
  if (moduleExample) plugin.exampleOptions = { ...moduleExample }
  else if (isPlainObject(plugin.exampleOptions))
    plugin.exampleOptions = { ...plugin.exampleOptions }
  return plugin
}

async function importPluginModule(
  full: string,
  fallbackName: string,
): Promise<RelayMiddlewarePlugin | null> {
  const mod = await importPluginRawModule(full)
  for (const key of ['default', 'plugin']) {
    if (!(key in mod)) continue
    const plugin = await normalizePluginExport(mod[key], fallbackName)
    if (plugin) return applyModuleExtras(plugin, mod)
  }
  // Magpie 原生插件格式：模块直接具名导出钩子函数（export function onRequest(body, ctx) {...}）
  const named: Record<string, unknown> = {}
  for (const hook of NAMED_HOOK_KEYS) {
    if (typeof mod[hook] === 'function') named[hook] = mod[hook]
  }
  if (Object.keys(named).length === 0) return null
  if (typeof mod['name'] === 'string' && mod['name'].trim()) named['name'] = mod['name'].trim()
  const namedPlugin = normalizePlugin(named, fallbackName)
  return namedPlugin ? applyModuleExtras(namedPlugin, mod) : null
}

export function readPackageJson(dir: string): Record<string, unknown> | null {
  const file = path.join(dir, 'package.json')
  if (!existsSync(file)) return null
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown
    return isPlainObject(parsed) ? parsed : null
  } catch {
    return null
  }
}

function pickExportsEntry(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (!isPlainObject(value)) return null
  for (const key of ['.', 'import', 'node', 'default', 'require']) {
    if (key in value) {
      const picked = pickExportsEntry(value[key])
      if (picked) return picked
    }
  }
  return null
}

/** 解析 npm/Bun 插件包入口：magpie.entry / magpie.middleware / magpie / module / main / exports / index。 */
export function resolvePluginPackageEntry(pkgDir: string): string | null {
  const pkg = readPackageJson(pkgDir)
  const magpie = pkg?.['magpie']
  const candidates: Array<string | null | undefined> = []
  if (typeof magpie === 'string') candidates.push(magpie)
  if (isPlainObject(magpie)) {
    // Magpie 插件清单标准字段 `magpie.middleware`（如 magpie-middleware-prompt-override），兼容既有 `magpie.entry`
    if (typeof magpie['middleware'] === 'string') candidates.push(magpie['middleware'])
    if (typeof magpie['entry'] === 'string') candidates.push(magpie['entry'])
  }
  if (pkg) candidates.push(pkg['module'] as string | undefined, pkg['main'] as string | undefined)
  candidates.push(pickExportsEntry(pkg?.['exports']))
  candidates.push('index.mjs', 'index.js')
  for (const rel of candidates) {
    if (!rel || typeof rel !== 'string') continue
    const full = path.resolve(pkgDir, rel)
    const root = path.resolve(pkgDir)
    if (full !== root && !full.startsWith(root + path.sep)) continue
    if (existsSync(full) && statSync(full).isFile()) return full
  }
  return null
}

function isMagpiePluginPackage(pkg: Record<string, unknown> | null): boolean {
  if (!pkg) return false
  if ('magpie' in pkg) return true
  const keywords = pkg['keywords']
  if (
    Array.isArray(keywords) &&
    keywords.some((k) => k === 'magpie-plugin' || k === 'opencode-plugin')
  )
    return true
  const name = typeof pkg['name'] === 'string' ? pkg['name'] : ''
  return name.startsWith('magpie-plugin-') || name.startsWith('@magpie-community/')
}

export function listInstalledPluginPackages(dir: string): string[] {
  const nm = path.join(dir, 'node_modules')
  if (!existsSync(nm)) return []
  const out: string[] = []
  let top: string[]
  try {
    top = readdirSync(nm).sort()
  } catch {
    return []
  }
  for (const name of top) {
    if (name.startsWith('.')) continue
    const full = path.join(nm, name)
    if (name.startsWith('@')) {
      try {
        for (const sub of readdirSync(full).sort()) {
          const scoped = path.join(full, sub)
          if (isMagpiePluginPackage(readPackageJson(scoped))) out.push(scoped)
        }
      } catch {
        // ignore broken scope dir
      }
      continue
    }
    if (isMagpiePluginPackage(readPackageJson(full))) out.push(full)
  }
  return out
}

export interface PluginModuleEntry {
  file: string
  fallbackName: string
}

/** 插件包显示名：package.json 的 magpie.name 优先，其次 npm name，最后目录名。 */
function pluginPackageFallbackName(pkgDir: string): string {
  const pkg = readPackageJson(pkgDir)
  const named =
    isPlainObject(pkg?.['magpie']) && typeof pkg['magpie']['name'] === 'string'
      ? (pkg['magpie']['name'] as string).trim()
      : ''
  return (
    named ||
    (typeof pkg?.['name'] === 'string' ? (pkg['name'] as string).trim() : '') ||
    path.basename(pkgDir)
  )
}

/**
 * 列出插件目录下全部可导入模块入口（按名称升序；`_`/`.`/node_modules 跳过）：
 * 单文件 .mjs/.js → 直接子目录包 → node_modules 声明包。中间件 / 搜索 API / auth hook 共用这一份扫描规则。
 */
export function listPluginModuleEntries(
  dir: string,
  options: { includeDisabled?: boolean } = {},
): PluginModuleEntry[] {
  if (!dir || !existsSync(dir)) return []
  let entries: Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    return []
  }
  const out: PluginModuleEntry[] = []
  for (const entry of entries) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.') || entry.name === 'node_modules')
      continue
    const full = path.join(dir, entry.name)
    if (entry.isFile() && (entry.name.endsWith('.mjs') || entry.name.endsWith('.js'))) {
      out.push({ file: full, fallbackName: entry.name.replace(/\.(mjs|js)$/, '') })
    } else if (entry.isDirectory()) {
      const entryFile = resolvePluginPackageEntry(full)
      if (entryFile) out.push({ file: entryFile, fallbackName: pluginPackageFallbackName(full) })
    }
  }
  for (const pkgDir of listInstalledPluginPackages(dir)) {
    const entryFile = resolvePluginPackageEntry(pkgDir)
    if (entryFile) out.push({ file: entryFile, fallbackName: pluginPackageFallbackName(pkgDir) })
  }
  if (options.includeDisabled) return out
  const state = readPluginState()
  return out.filter((entry) => state.plugins[entry.fallbackName]?.enabled !== false)
}

/**
 * 读插件包 package.json 的 `magpie.options` 默认配置（Magpie 插件清单字段）。
 * 单文件插件或包清单无该字段返回 {}；只向上找到插件目录边界，不顺带读目录外的 package.json。
 */
export function readPluginPackageDefaults(
  entryFile: string,
  pluginDir: string,
): Record<string, unknown> {
  const stop = path.resolve(pluginDir)
  let current = path.dirname(path.resolve(entryFile))
  for (let depth = 0; depth < 8; depth += 1) {
    const pkg = readPackageJson(current)
    if (pkg) {
      const magpie = pkg['magpie']
      if (isPlainObject(magpie) && isPlainObject(magpie['options'])) return { ...magpie['options'] }
      return {}
    }
    if (current === stop) break
    const parent = path.dirname(current)
    if (parent === current) break
    if (!(parent === stop || parent.startsWith(stop + path.sep))) break
    current = parent
  }
  return {}
}

/**
 * 从目录加载插件（按名称升序；`_` 开头或隐藏项忽略）。
 * 支持三种形态：
 * 1. 单文件 `.mjs` / `.js`（default 或 plugin 导出对象，或返回钩子对象的工厂函数）；
 * 2. 直接子目录 npm/Bun 包（读取 package.json 的 magpie.entry / magpie / module / main / exports）；
 * 3. `node_modules` 内声明了 magpie / magpie-plugin / opencode-plugin 的已安装包。
 * 加载失败只告警并跳过，不抛错。
 */
export async function loadMiddlewarePluginsFromDir(dir: string): Promise<RelayMiddlewarePlugin[]> {
  if (!dir || !existsSync(dir)) return []
  const plugins: RelayMiddlewarePlugin[] = []
  const loadedNames = new Set<string>()
  const push = (plugin: RelayMiddlewarePlugin | null, label: string) => {
    if (!plugin) {
      logger.warn('[relay-plugin-middleware] 跳过无有效钩子的插件', { label })
      return
    }
    if (plugin.name && loadedNames.has(plugin.name)) {
      logger.warn('[relay-plugin-middleware] 跳过重名插件', { label, plugin: plugin.name })
      return
    }
    if (plugin.name) loadedNames.add(plugin.name)
    plugins.push(plugin)
  }

  const state = readPluginState()
  for (const item of listPluginModuleEntries(dir)) {
    try {
      const plugin = await importPluginModule(item.file, item.fallbackName)
      if (plugin) {
        // options 按 包清单 magpie.options 默认值 → 模块示例 → plugins.json（包名 / 文件名）逐层覆盖
        const packageDefaults = readPluginPackageDefaults(item.file, dir)
        const byFallback = state.plugins[item.fallbackName]?.options
        const byName = plugin.name ? state.plugins[plugin.name]?.options : undefined
        const merged = {
          ...packageDefaults,
          ...(plugin.exampleOptions ?? {}),
          ...(byFallback ?? {}),
          ...(byName ?? {}),
        }
        if (Object.keys(merged).length > 0) plugin.options = merged
      }
      push(plugin, item.file)
    } catch (err) {
      logger.warn('[relay-plugin-middleware] 插件加载失败，已跳过', {
        file: item.file,
        error: errorText(err),
      })
    }
  }
  return plugins
}

let activeCache: { dir: string; at: number; plugins: RelayMiddlewarePlugin[] } | null = null
const ACTIVE_CACHE_TTL_MS = 30_000

/** 取当前生效插件列表（30s 进程缓存；目录取不到返回空集）。 */
export async function getActiveMiddlewarePlugins(): Promise<RelayMiddlewarePlugin[]> {
  const dir = resolvePluginDir()
  const now = Date.now()
  if (activeCache && activeCache.dir === dir && now - activeCache.at < ACTIVE_CACHE_TTL_MS) {
    return activeCache.plugins
  }
  const plugins = await loadMiddlewarePluginsFromDir(dir)
  activeCache = { dir, at: now, plugins }
  return plugins
}

/** 清空生效插件缓存（单测 / 后台手动刷新用）。 */
export function resetMiddlewarePluginCache(): void {
  activeCache = null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
