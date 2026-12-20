// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关插件 JS 中间件（2026-12-20 立，对标 Magpie 网关中间件 onRequest / onProvider / onAccount / onEvent / onResponse）。
 *
 * 定位：本地目录里的 `.mjs` / `.js` 插件文件可以挂五个钩子：
 * - onRequest：拿到最终出站请求体（已含参数覆盖结果）与模型名，可改提示词/参数/模型映射；
 * - onProvider：每个 Provider 尝试前拿到本次 body 拷贝与 provider 信息，可做按上游适配；
 * - onAccount：每个账号/Key 尝试前可返回 `{skip:true}` 跳过该账号（只影响本次请求）；
 * - onResponse：拿到非流式回包 JSON，可改写字段后再返回给客户端；
 * - onEvent：拿到流式/观测事件对象，可改写或返回 null 丢弃该事件。
 * onRequest/onResponse 同时兼容 Magpie 双参数签名 `(body, ctx)` 与旧单参数 `ctx` 形态；
 * Magpie `ctx.state`/`ctx.options`/`ctx.reject(status, message)` 可用来做请求内状态与可控拒绝。
 *
 * 安全与稳定约定（宁可插件失效也不拖垮转发）：
 * - 总开关 `RELAY_PLUGIN_MIDDLEWARE=1|true|on|yes`，默认关；
 * - 插件目录 `RELAY_PLUGIN_DIR`，缺省 `~/.ihui-relay/plugins`；文件名以下划线开头视为停用；
 * - 单个插件抛错、返回非法结构只记错误并保留该插件执行前的快照，后续插件照常执行；
 * - 协议关键字段受保护：`stream` 不允许被插件改写，`messages` 一旦原本是数组就不允许被改成非数组。
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync, type Dirent } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { logger } from '../utils/logger.js'

export type RelayMiddlewarePluginName = string

/** 调用方 agent 信息（Magpie `ctx.caller`：{agent,name,via}），由入口从请求头解析并沿转发链传递。 */
export interface RelayMiddlewareCaller {
  agent?: string
  name?: string
  via?: string[]
}

export interface RelayMiddlewareRequest {
  body: Record<string, unknown>
  model: string
  endpoint: string
  userId?: string
  stream: boolean
  /** 请求内共享状态（onRequest → onProvider → onAccount 同一对象） */
  state?: Record<string, unknown>
  /** 插件在 plugins.json 中配置的 options（只读副本，按插件注入） */
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
}

export interface RelayMiddlewareResponse {
  json: unknown
  model: string
  endpoint: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
}

export interface RelayMiddlewareEventMeta {
  model?: string
  endpoint?: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
  reject?: (status: number, message: string) => never
}

export interface RelayMiddlewareProviderMeta {
  provider: {
    id: string
    name?: string
    account?: Record<string, unknown>
    model?: string
    origin?: string
  }
  model?: string
  endpoint?: string
  userId?: string
  state?: Record<string, unknown>
  options?: Record<string, unknown>
  caller?: RelayMiddlewareCaller
  reject?: (status: number, message: string) => never
}

/** 中间件调用 ctx.reject 时抛出的可控拒绝（不按插件故障吞掉，交上层转成 HTTP 状态）。 */
export class MiddlewareRejectError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'MiddlewareRejectError'
    this.status = Number.isFinite(status) ? Math.trunc(status) : 403
  }
}

function rejectWith(status: number, message: string): never {
  throw new MiddlewareRejectError(status, message || 'Rejected by gateway middleware')
}

function positiveEnvMs(name: string, fallback: number): number {
  const raw = Number(process.env[name] ?? '')
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback
}

/** 请求类钩子超时（Magpie：15 秒，env 可调用于测试）；超时按插件故障回滚。 */
function requestHookTimeoutMs(): number {
  return positiveEnvMs('RELAY_PLUGIN_HOOK_TIMEOUT_MS', 15_000)
}

/** 事件钩子超时（Magpie：1 秒，env 可调用于测试）；超时保留原事件。 */
function eventHookTimeoutMs(): number {
  return positiveEnvMs('RELAY_PLUGIN_EVENT_TIMEOUT_MS', 1_000)
}

async function withHookTimeout<T>(label: string, ms: number, run: () => T | Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(run),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} 执行超时（${ms}ms）`)), ms)
        timer.unref?.()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 兼容 Magpie 双参数签名 `(body, ctx)`：ctx 提供 state/options/reject。 */
function magpieCtx(meta: Record<string, unknown>, provider?: RelayMiddlewareProviderMeta['provider']): Record<string, unknown> {
  return {
    ...meta,
    ...(provider ? { provider } : {}),
    state: isPlainObject(meta['state']) ? meta['state'] : {},
    options: isPlainObject(meta['options']) ? meta['options'] : {},
    reject: rejectWith,
  }
}

export type RelayRequestHook = (
  ctx: RelayMiddlewareRequest,
) => void | Partial<RelayMiddlewareRequest> | Promise<void | Partial<RelayMiddlewareRequest>>

export type RelayResponseHook = (
  ctx: RelayMiddlewareResponse,
) => void | Partial<RelayMiddlewareResponse> | Promise<void | Partial<RelayMiddlewareResponse>>

export type RelayEventHook = (
  event: Record<string, unknown>,
  meta: RelayMiddlewareEventMeta,
) => void | Record<string, unknown> | null | Promise<void | Record<string, unknown> | null>

export type RelayProviderHook = (
  body: Record<string, unknown>,
  ctx: Record<string, unknown>,
) => void | Record<string, unknown> | Promise<void | Record<string, unknown>>

export type RelayAccountHook = (
  account: Record<string, unknown>,
  ctx: Record<string, unknown>,
) => void | { skip?: boolean; [key: string]: unknown } | Promise<void | { skip?: boolean; [key: string]: unknown }>

export interface RelayMiddlewarePlugin {
  name?: RelayMiddlewarePluginName
  /** 插件级 options（来自 ~/.ihui-relay/plugins.json 的 plugins[<name>].options） */
  options?: Record<string, unknown>
  /** 插件自带的示例/默认 options，未配置时自动作为 ctx.options 初值 */
  exampleOptions?: Record<string, unknown>
  /** onEvent 事件过滤：仅当事件 type 在列表中才调用（如 ["message_start"]） */
  events?: string[]
  onRequest?: RelayRequestHook | ((body: Record<string, unknown>, ctx: Record<string, unknown>) => unknown)
  onEvent?: RelayEventHook
  onResponse?: RelayResponseHook | ((body: unknown, ctx: Record<string, unknown>) => unknown)
  onProvider?: RelayProviderHook
  onAccount?: RelayAccountHook
}

export interface MiddlewareRunResult<T> {
  value: T
  /** 成功执行过的插件名（按执行顺序） */
  applied: string[]
  /** 插件失败记录（name: message），非空只代表该插件被跳过，不影响主流程 */
  errors: string[]
}

const FLAG_ON = new Set(['1', 'true', 'on', 'yes'])

/** 插件中间件总开关（默认关）。 */
export function isRelayPluginMiddlewareEnabled(): boolean {
  const raw = (process.env['RELAY_PLUGIN_MIDDLEWARE'] ?? '').trim().toLowerCase()
  return FLAG_ON.has(raw)
}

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
      if (typeof raw['source'] === 'string' && raw['source'].trim()) entry.source = raw['source'].trim()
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

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function normalizePlugin(raw: unknown, fallbackName: string): RelayMiddlewarePlugin | null {
  if (!isPlainObject(raw)) return null
  const hasHook =
    typeof raw['onRequest'] === 'function' ||
    typeof raw['onResponse'] === 'function' ||
    typeof raw['onEvent'] === 'function' ||
    typeof raw['onProvider'] === 'function' ||
    typeof raw['onAccount'] === 'function'
  if (!hasHook) return null
  const name = typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'].trim() : fallbackName
  return { ...(raw as RelayMiddlewarePlugin), name }
}

async function normalizePluginExport(raw: unknown, fallbackName: string): Promise<RelayMiddlewarePlugin | null> {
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

async function importPluginModule(full: string, fallbackName: string): Promise<RelayMiddlewarePlugin | null> {
  const mod = await importPluginRawModule(full)
  const moduleEvents = Array.isArray(mod['events'])
    ? mod['events'].filter((e): e is string => typeof e === 'string' && e.trim() !== '')
    : []
  const moduleExample = isPlainObject(mod['exampleOptions'])
    ? mod['exampleOptions']
    : isPlainObject(mod['defaultOptions'])
      ? mod['defaultOptions']
      : null
  for (const key of ['default', 'plugin']) {
    if (!(key in mod)) continue
    const plugin = await normalizePluginExport(mod[key], fallbackName)
    if (plugin) {
      if (moduleEvents.length > 0) plugin.events = moduleEvents
      else if (Array.isArray(plugin.events)) {
        plugin.events = plugin.events.filter((e) => typeof e === 'string' && e.trim() !== '')
      }
      if (moduleExample) plugin.exampleOptions = { ...moduleExample }
      else if (isPlainObject(plugin.exampleOptions)) plugin.exampleOptions = { ...plugin.exampleOptions }
      return plugin
    }
  }
  return null
}

function readPackageJson(dir: string): Record<string, unknown> | null {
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

/** 解析 npm/Bun 插件包入口：magpie.entry / magpie / module / main / exports / index。 */
export function resolvePluginPackageEntry(pkgDir: string): string | null {
  const pkg = readPackageJson(pkgDir)
  const magpie = pkg?.['magpie']
  const candidates: Array<string | null | undefined> = []
  if (typeof magpie === 'string') candidates.push(magpie)
  if (isPlainObject(magpie) && typeof magpie['entry'] === 'string') candidates.push(magpie['entry'])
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
  if (Array.isArray(keywords) && keywords.some((k) => k === 'magpie-plugin' || k === 'opencode-plugin')) return true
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
  const named = isPlainObject(pkg?.['magpie']) && typeof pkg['magpie']['name'] === 'string'
    ? (pkg['magpie']['name'] as string).trim()
    : ''
  return named || (typeof pkg?.['name'] === 'string' ? (pkg['name'] as string).trim() : '') || path.basename(pkgDir)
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
    if (entry.name.startsWith('_') || entry.name.startsWith('.') || entry.name === 'node_modules') continue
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
        // options 按插件包名 / 文件名合并（状态文件 key 与「已安装插件」列表 name 对齐）
        const byFallback = state.plugins[item.fallbackName]?.options
        const byName = plugin.name ? state.plugins[plugin.name]?.options : undefined
        const merged = { ...(plugin.exampleOptions ?? {}), ...(byFallback ?? {}), ...(byName ?? {}) }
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

function pluginName(plugin: RelayMiddlewarePlugin, index: number): string {
  return plugin.name?.trim() || `plugin#${index + 1}`
}

/**
 * 执行 onRequest 链。无插件时原样返回（不克隆，零开销）。
 * 每个插件拿到的是出站 body 的深拷贝；插件可通过返回值或就地修改 ctx 生效。
 */
export async function runRequestMiddleware(
  input: RelayMiddlewareRequest,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<RelayMiddlewareRequest>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: input, applied, errors }

  const originalStream = input.stream
  let current: RelayMiddlewareRequest = { ...input, body: cloneJson(input.body) }
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onRequest) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const hook = plugin.onRequest
      let nextBody: unknown
      let nextModel: unknown = current.model
      if (hook.length >= 2) {
        // Magpie 兼容签名：onRequest(body, ctx)，返回改写后的 body 或就地改写
        const bodyClone = cloneJson(current.body)
        const meta = magpieCtx({
          model: current.model,
          endpoint: current.endpoint,
          userId: current.userId,
          stream: current.stream,
          state: input.state,
          options: plugin.options,
          caller: current.caller,
        })
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as (body: Record<string, unknown>, ctx: Record<string, unknown>) => unknown)(bodyClone, meta),
        )
        nextBody = isPlainObject(ret) ? ret : bodyClone
        if (isPlainObject(nextBody) && typeof nextBody['model'] === 'string') nextModel = nextBody['model']
      } else {
        const ctx: RelayMiddlewareRequest = { ...current, body: cloneJson(current.body), options: plugin.options }
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () => (hook as RelayRequestHook)(ctx))
        nextBody = ctx.body
        nextModel = ctx.model
        if (isPlainObject(ret)) {
          if ('body' in ret) nextBody = ret.body
          if ('model' in ret) nextModel = ret.model
        }
      }
      if (!isPlainObject(nextBody)) throw new Error('onRequest 改写的 body 不是对象')
      if (snapshot.body.messages !== undefined && !Array.isArray(nextBody['messages'])) {
        throw new Error('onRequest 不允许把 messages 改成非数组')
      }
      if (typeof nextModel !== 'string' || nextModel.trim() === '' || nextModel.length > 200) {
        throw new Error('onRequest 改写的 model 必须是非空字符串且不超过 200 字')
      }
      const body: Record<string, unknown> = { ...nextBody }
      // 协议保护：stream 永远以调用方原始语义为准，插件改不动
      if (snapshot.body['stream'] !== undefined || body['stream'] !== undefined) {
        body['stream'] = originalStream
      }
      if (isPlainObject(snapshot.body) && 'model' in snapshot.body) body['model'] = nextModel
      current = { ...current, body, model: nextModel }
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onRequest 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/** 执行 onResponse 链（非流式 JSON 回包）。无插件原样返回。 */
export async function runResponseMiddleware(
  input: RelayMiddlewareResponse,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<RelayMiddlewareResponse>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: input, applied, errors }

  let current: RelayMiddlewareResponse = { ...input, json: cloneJson(input.json) }
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onResponse) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const hook = plugin.onResponse
      let nextJson: unknown
      let nextModel: unknown = current.model
      if (hook.length >= 2) {
        // Magpie 兼容签名：onResponse(body, ctx)
        const jsonClone = cloneJson(current.json)
        const meta = magpieCtx({
          model: current.model,
          endpoint: current.endpoint,
          userId: current.userId,
          state: current.state,
          options: plugin.options,
          caller: current.caller,
        })
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () =>
          (hook as (body: unknown, ctx: Record<string, unknown>) => unknown)(jsonClone, meta),
        )
        nextJson = ret === undefined ? jsonClone : ret
        if (isPlainObject(nextJson) && typeof nextJson['model'] === 'string') nextModel = nextJson['model']
      } else {
        const ctx: RelayMiddlewareResponse = { ...current, json: cloneJson(current.json), options: plugin.options }
        const ret = await withHookTimeout(name, requestHookTimeoutMs(), () => (hook as RelayResponseHook)(ctx))
        nextJson = ctx.json
        nextModel = ctx.model
        if (isPlainObject(ret)) {
          if ('json' in ret) nextJson = ret.json
          if ('model' in ret) nextModel = ret.model
        }
      }
      if (typeof nextModel !== 'string' || nextModel.trim() === '') {
        throw new Error('onResponse 改写的 model 必须是非空字符串')
      }
      current = { ...current, json: nextJson, model: nextModel }
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onResponse 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/**
 * 执行 onProvider 链（2026-12-20，对标 Magpie 网关中间件 `onProvider`）：
 * 每次尝试某个 Provider 前拿到本次要发出的 body 拷贝与 provider 信息，可改写参数/模型；
 * 失败只告警并保留该插件执行前快照；ctx.reject 抛出可控拒绝交上层转状态码。
 */
export async function runProviderMiddleware(
  body: Record<string, unknown>,
  meta: RelayMiddlewareProviderMeta,
  plugins?: RelayMiddlewarePlugin[],
): Promise<MiddlewareRunResult<Record<string, unknown>>> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { value: body, applied, errors }
  let current = cloneJson(body)
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onProvider) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    try {
      const bodyClone = cloneJson(current)
      const ctx = magpieCtx(
        {
          model: meta.model ?? bodyClone['model'],
          endpoint: meta.endpoint,
          userId: meta.userId,
          state: meta.state,
          options: plugin.options ?? meta.options,
          caller: meta.caller,
        },
        meta.provider,
      )
      const ret = await withHookTimeout(name, requestHookTimeoutMs(), () => plugin.onProvider!(bodyClone, ctx))
      const next = ret === undefined ? bodyClone : ret
      if (!isPlainObject(next)) throw new Error('onProvider 改写的 body 不是对象')
      if (snapshot['messages'] !== undefined && !Array.isArray(next['messages'])) {
        throw new Error('onProvider 不允许把 messages 改成非数组')
      }
      current = cloneJson(next)
      applied.push(name)
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onProvider 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { value: current, applied, errors }
}

/**
 * 执行 onAccount 链（2026-12-20，对标 Magpie `onAccount(account, ctx)`）：
 * 每个账号/Key 尝试前调用，返回或就地设置 `{skip: true}` 可跳过该账号（只影响本次请求）。
 */
export async function runAccountMiddleware(
  account: Record<string, unknown>,
  meta: { model?: string; endpoint?: string; userId?: string; state?: Record<string, unknown>; caller?: RelayMiddlewareCaller },
  plugins?: RelayMiddlewarePlugin[],
): Promise<{ skip: boolean; value: Record<string, unknown>; applied: string[]; errors: string[] }> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { skip: false, value: account, applied, errors }
  let current = cloneJson(account)
  let skip = false
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onAccount) continue
    const name = pluginName(plugin, i)
    const snapshot = cloneJson(current)
    const wasSkip = skip
    try {
      const accountClone = cloneJson(current)
      const ctx = magpieCtx({
        model: meta.model,
        endpoint: meta.endpoint,
        userId: meta.userId,
        state: meta.state,
        options: plugin.options,
        caller: meta.caller,
      })
      const ret = await withHookTimeout(name, requestHookTimeoutMs(), () => plugin.onAccount!(accountClone, ctx))
      const next = ret === undefined ? accountClone : ret
      if (!isPlainObject(next)) throw new Error('onAccount 返回值不是对象')
      current = cloneJson(next)
      if (next['skip'] === true) skip = true
      applied.push(name)
      if (skip) break
    } catch (err) {
      if (err instanceof MiddlewareRejectError) throw err
      current = snapshot
      skip = wasSkip
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onAccount 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { skip, value: current, applied, errors }
}

/** 执行 onEvent 链（流式/观测事件）。插件返回 null 表示丢弃该事件。无插件原样返回。 */
export async function runEventMiddleware(
  event: Record<string, unknown>,
  meta: RelayMiddlewareEventMeta = {},
  plugins?: RelayMiddlewarePlugin[],
): Promise<{ event: Record<string, unknown> | null; dropped: boolean; applied: string[]; errors: string[] }> {
  const list = plugins ?? (await getActiveMiddlewarePlugins())
  const applied: string[] = []
  const errors: string[] = []
  if (list.length === 0) return { event, dropped: false, applied, errors }

  let current: Record<string, unknown> | null = cloneJson(event)
  let dropped = false
  for (let i = 0; i < list.length; i += 1) {
    const plugin = list[i]
    if (!plugin?.onEvent) continue
    const name = pluginName(plugin, i)
    const snapshot: Record<string, unknown> | null = current === null ? null : cloneJson(current)
    try {
      if (current === null) break
      if (plugin.events && plugin.events.length > 0) {
        const evType = typeof current['type'] === 'string'
          ? current['type']
          : typeof current['event'] === 'string'
            ? current['event']
            : ''
        if (!plugin.events.includes(evType)) continue
      }
      const eventCtx: RelayMiddlewareEventMeta = {
        ...meta,
        state: meta.state ?? {},
        options: plugin.options ?? meta.options ?? {},
        reject: rejectWith,
      }
      const ret = await withHookTimeout(name, eventHookTimeoutMs(), () => plugin.onEvent!(cloneJson(current!), eventCtx))
      if (ret === null) {
        current = null
        dropped = true
        applied.push(name)
        break
      }
      if (ret !== undefined) {
        if (!isPlainObject(ret)) throw new Error('onEvent 返回了非对象事件')
        current = cloneJson(ret)
      }
      applied.push(name)
    } catch (err) {
      current = snapshot
      errors.push(`${name}: ${errorText(err)}`)
      logger.warn('[relay-plugin-middleware] onEvent 插件失败，已跳过', {
        plugin: name,
        error: errorText(err),
      })
    }
  }
  return { event: current, dropped, applied, errors }
}
