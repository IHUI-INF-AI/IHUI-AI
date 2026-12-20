// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件搜索 API 运行时（2026-12-20 立，对标 Magpie 插件 `search` hook）。
 *
 * 插件包/单文件导出（默认导出、`plugin` 或任意具名工厂/对象）只要带 `search: { <id>: {...} }`
 * 就登记为 `<plugin>:<id>` 搜索接口；支持：
 * - 名称 / keysURL / keyOptional / url（如 SearXNG 地址）/ execute({query,count,key,url}, ctx)
 * - 配置与启用状态存 `~/.ihui-relay/plugin-search-apis.json`（可用 RELAY_PLUGIN_SEARCH_CONFIG 覆盖），
 *   管理端只回 hasKey 不回显 Key；
 * - execute 返回数组或 `{results}`，统一净化为 `[{title,url,text?,age?}]`，带 10s 超时与 ctx.abort；
 * - 不支持的 `auth` 登录态接口明确报错（不静默跳过以后声称成功）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  importPluginRawModule,
  listPluginModuleEntries,
  resolvePluginDir,
} from './relay-plugin-middleware.js'
import { getPluginAuthCredential } from './relay-plugin-auth-service.js'

const API_ID_RE = /^[a-z0-9-]{1,32}$/
const SEARCH_TIMEOUT_MS = 10_000

export interface PluginSearchExecuteArgs {
  query: string
  count: number
  key: string
  url: string
}

export interface PluginSearchExecuteContext {
  abort: AbortSignal
  /** 插件声明 `auth: "<provider>"` 且已登录时注入：返回该 provider 登录凭据副本。 */
  getAuth?: () => Promise<Record<string, unknown>>
}

export type PluginSearchExecute = (
  args: PluginSearchExecuteArgs,
  ctx: PluginSearchExecuteContext,
) => unknown

export interface LoadedPluginSearchApi {
  key: string
  plugin: string
  id: string
  name: string
  keysUrl?: string
  keyOptional: boolean
  urlMode: boolean
  auth?: string
  execute: PluginSearchExecute
}

export interface StoredSearchApiConfig {
  key?: string
  keys?: string[]
  url?: string
  enabled?: boolean
}

interface StoredSearchConfig {
  order: string[]
  apis: Record<string, StoredSearchApiConfig>
}

export interface PluginSearchApiView {
  key: string
  plugin: string
  id: string
  name: string
  keysUrl?: string
  keyOptional: boolean
  urlMode: boolean
  auth?: string
  configured: boolean
  enabled: boolean
  hasKey: boolean
  keyCount: number
  hasUrl: boolean
  url?: string
}

export interface PluginSearchResult {
  title: string
  url: string
  text?: string
  age?: string
}

export interface PluginSearchRuntimeOptions {
  dir?: string
  configPath?: string
  /** 插件登录态配置文件（默认与插件目录同级 plugin-auth.json；测试可单独指定）。 */
  authConfigPath?: string
  env?: Record<string, string | undefined>
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function keysOf(saved: StoredSearchApiConfig): string[] {
  if (Array.isArray(saved.keys) && saved.keys.length > 0) {
    return saved.keys.map((k) => k.trim()).filter((k) => k.length > 0)
  }
  return typeof saved.key === 'string' && saved.key.trim() ? [saved.key.trim()] : []
}

const KEY_REST_DEFAULT_MS = 5 * 60_000
const keyRestUntil = new Map<string, number>()

function keyRestId(apiKey: string, index: number): string {
  return `${apiKey}#${index}`
}

function keyRefused(e: unknown): boolean {
  if (!isRecord(e)) return false
  const raw = e['status'] ?? e['statusCode']
  const status = typeof raw === 'number' ? raw : Number(raw)
  return status === 401 || status === 402 || status === 403 || status === 429
}

function keyRestMs(e: unknown): number {
  if (!isRecord(e) || e['retryAfter'] === undefined) return KEY_REST_DEFAULT_MS
  const raw = Number(e['retryAfter'])
  if (!Number.isFinite(raw) || raw <= 0) return KEY_REST_DEFAULT_MS
  const ms = raw < 3600 ? raw * 1000 : raw
  return Math.min(24 * 3600_000, Math.max(1000, ms))
}

/** 清空 Key 冷却表（单测用）。 */
export function resetPluginSearchKeyRestForTest(): void {
  keyRestUntil.clear()
}

function resolveConfigPath(opts: PluginSearchRuntimeOptions = {}): string {
  const env = opts.env ?? process.env
  const fromEnv = (env['RELAY_PLUGIN_SEARCH_CONFIG'] ?? '').trim()
  if (opts.configPath) return opts.configPath
  if (fromEnv) return fromEnv
  const dir = opts.dir ?? resolvePluginDir()
  return path.join(path.dirname(dir), 'plugin-search-apis.json')
}

function readStoredConfig(configPath: string): StoredSearchConfig {
  if (!existsSync(configPath)) return { order: [], apis: {} }
  try {
    const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as unknown
    if (!isRecord(parsed)) return { order: [], apis: {} }
    const apis: Record<string, StoredSearchApiConfig> = {}
    if (isRecord(parsed['apis'])) {
      for (const [key, raw] of Object.entries(parsed['apis'])) {
        if (!isRecord(raw)) continue
        const keys = Array.isArray(raw['keys'])
          ? raw['keys'].filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          : undefined
        apis[key] = {
          ...(typeof raw['key'] === 'string' ? { key: raw['key'] } : {}),
          ...(keys && keys.length > 0 ? { keys } : {}),
          ...(typeof raw['url'] === 'string' ? { url: raw['url'] } : {}),
          ...(typeof raw['enabled'] === 'boolean' ? { enabled: raw['enabled'] } : {}),
        }
      }
    }
    const order = Array.isArray(parsed['order'])
      ? parsed['order'].filter((v): v is string => typeof v === 'string')
      : []
    return { order, apis }
  } catch {
    return { order: [], apis: {} }
  }
}

function writeStoredConfig(configPath: string, config: StoredSearchConfig): void {
  const dir = path.dirname(configPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const tmp = `${configPath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, configPath)
}

interface RawHookSet {
  pluginName: string
  hooks: Record<string, unknown>
}

async function callHookExport(raw: unknown): Promise<unknown> {
  if (typeof raw === 'function') {
    return await (raw as (input?: unknown) => unknown)({})
  }
  return raw
}

async function collectHookSets(
  mod: Record<string, unknown>,
  packageName: string,
): Promise<RawHookSet[]> {
  const out: RawHookSet[] = []
  const inspect = (value: unknown, exportName: string) => {
    if (!isRecord(value)) return
    if (!('search' in value)) return
    const named = typeof value['name'] === 'string' && value['name'].trim() ? value['name'].trim() : ''
    out.push({ pluginName: named || packageName || exportName, hooks: value })
  }
  const entries: Array<[string, unknown]> = []
  if ('default' in mod) entries.push(['default', mod['default']])
  for (const key of Object.keys(mod).sort()) {
    if (key === 'default') continue
    entries.push([key, mod[key]])
  }
  for (const [exportName, raw] of entries) {
    try {
      const value = typeof raw === 'function' ? await callHookExport(raw) : raw
      inspect(value, exportName)
    } catch {
      // 单个导出工厂抛错不影响同一包其它导出
    }
  }
  return out
}

async function collectSearchApisFromModule(
  mod: Record<string, unknown>,
  packageName: string,
  out: Map<string, LoadedPluginSearchApi>,
): Promise<void> {
  for (const set of await collectHookSets(mod, packageName)) {
    if (!isRecord(set.hooks['search'])) continue
    for (const [apiId, raw] of Object.entries(set.hooks['search'])) {
      if (!API_ID_RE.test(apiId) || !isRecord(raw)) continue
      if (typeof raw['execute'] !== 'function') continue
      const key = `${set.pluginName}:${apiId}`
      if (out.has(key)) continue
      out.set(key, {
        key,
        plugin: set.pluginName,
        id: apiId,
        name: typeof raw['name'] === 'string' && raw['name'].trim() ? raw['name'].trim() : apiId,
        ...(typeof raw['keysURL'] === 'string' ? { keysUrl: raw['keysURL'] } : {}),
        keyOptional: raw['keyOptional'] === true,
        urlMode: raw['url'] === true,
        ...(typeof raw['auth'] === 'string' && raw['auth'].trim() ? { auth: raw['auth'].trim() } : {}),
        execute: raw['execute'] as PluginSearchExecute,
      })
    }
  }
}

/** 扫描插件目录（文件 / 子目录包 / node_modules 声明包），返回全部 `<plugin>:<id>` 搜索接口。 */
export async function listLoadedPluginSearchApis(
  opts: PluginSearchRuntimeOptions = {},
): Promise<LoadedPluginSearchApi[]> {
  const dir = opts.dir ?? resolvePluginDir()
  const out = new Map<string, LoadedPluginSearchApi>()
  for (const item of listPluginModuleEntries(dir)) {
    try {
      const mod = await importPluginRawModule(item.file)
      await collectSearchApisFromModule(mod, item.fallbackName, out)
    } catch {
      // 单个插件加载失败跳过，后续仍可用
    }
  }
  return [...out.values()]
}

export async function listPluginSearchApis(
  opts: PluginSearchRuntimeOptions = {},
): Promise<PluginSearchApiView[]> {
  const loaded = await listLoadedPluginSearchApis(opts)
  const config = readStoredConfig(resolveConfigPath(opts))
  const byKey = new Map(loaded.map((a) => [a.key, a]))
  const orderedKeys = [
    ...config.order.filter((k) => byKey.has(k)),
    ...loaded.map((a) => a.key).filter((k) => !config.order.includes(k)).sort(),
  ]
  return orderedKeys.map((key) => {
    const api = byKey.get(key)!
    const saved = config.apis[key] ?? {}
    const keys = keysOf(saved)
    const configured = Boolean(keys.length > 0 || saved.url || saved.enabled !== undefined)
    return {
      key: api.key,
      plugin: api.plugin,
      id: api.id,
      name: api.name,
      ...(api.keysUrl ? { keysUrl: api.keysUrl } : {}),
      keyOptional: api.keyOptional,
      urlMode: api.urlMode,
      ...(api.auth ? { auth: api.auth } : {}),
      configured,
      enabled: saved.enabled !== false && configured,
      hasKey: keys.length > 0,
      keyCount: keys.length,
      hasUrl: Boolean(saved.url),
      ...(saved.url ? { url: saved.url } : {}),
    }
  })
}

async function requireLoadedApi(
  key: string,
  opts: PluginSearchRuntimeOptions,
): Promise<LoadedPluginSearchApi> {
  const loaded = await listLoadedPluginSearchApis(opts)
  const api = loaded.find((a) => a.key === key)
  if (!api) throw new Error(`未找到插件搜索接口: ${key}`)
  return api
}

export async function configurePluginSearchApi(
  key: string,
  patch: { key?: string; keys?: string[]; url?: string; enabled?: boolean },
  opts: PluginSearchRuntimeOptions = {},
): Promise<PluginSearchApiView> {
  const api = await requireLoadedApi(key, opts)
  if (api.urlMode && patch.url !== undefined) {
    const rawUrl = patch.url.trim()
    if (rawUrl) {
      let parsed: URL
      try {
        parsed = new URL(rawUrl)
      } catch {
        throw new Error('插件搜索接口 url 不是合法网址')
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('插件搜索接口 url 仅支持 http/https')
      }
    }
  }
  const configPath = resolveConfigPath(opts)
  const config = readStoredConfig(configPath)
  if (!config.order.includes(key)) config.order.push(key)
  const prev = config.apis[key] ?? {}
  const next: StoredSearchApiConfig = { ...prev }
  if (patch.keys !== undefined) {
    const normalized = [...new Set(patch.keys.map((k) => k.trim()).filter((k) => k.length > 0))]
    if (normalized.length > 0) {
      next.keys = normalized
      delete next.key
    } else {
      delete next.keys
      delete next.key
    }
  }
  if (patch.key !== undefined) {
    const v = patch.key.trim()
    delete next.keys
    if (v) next.key = v
    else delete next.key
  }
  if (patch.url !== undefined) {
    const v = patch.url.trim()
    if (v) next.url = v
    else delete next.url
  }
  if (patch.enabled !== undefined) next.enabled = patch.enabled
  else if (next.enabled === undefined) next.enabled = true
  config.apis[key] = next
  writeStoredConfig(configPath, config)
  const list = await listPluginSearchApis(opts)
  const view = list.find((x) => x.key === key)
  if (!view) throw new Error(`保存后未找到插件搜索接口: ${key}`)
  return view
}

export function removePluginSearchApi(key: string, opts: PluginSearchRuntimeOptions = {}): boolean {
  const configPath = resolveConfigPath(opts)
  const config = readStoredConfig(configPath)
  if (!(key in config.apis)) return false
  delete config.apis[key]
  config.order = config.order.filter((k) => k !== key)
  writeStoredConfig(configPath, config)
  return true
}

function stripTags(input: string): string {
  return input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

function normalizeSearchResults(raw: unknown, count: number): PluginSearchResult[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw['results'])
      ? raw['results']
      : null
  if (!list) throw new Error('插件 search.execute 必须返回结果数组或 { results: [...] }')
  const out: PluginSearchResult[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const url = typeof item['url'] === 'string' ? item['url'].trim() : ''
    if (!url) continue
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      continue
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
    const title = typeof item['title'] === 'string' && item['title'].trim() ? item['title'].trim() : url
    const text = typeof item['text'] === 'string' ? stripTags(item['text']).slice(0, 1200) : undefined
    const age = typeof item['age'] === 'string' && item['age'].trim() ? item['age'].trim().slice(0, 80) : undefined
    out.push({
      title: title.slice(0, 300),
      url,
      ...(text ? { text } : {}),
      ...(age ? { age } : {}),
    })
    if (out.length >= count) break
  }
  return out
}

/** 执行一个插件搜索接口（管理端试搜与 MCP 回落共用）。 */
export async function executePluginSearchApi(
  key: string,
  input: { query: string; count?: number },
  opts: PluginSearchRuntimeOptions = {},
): Promise<PluginSearchResult[]> {
  const query = String(input.query ?? '').trim()
  if (!query) throw new Error('query 不能为空')
  const count = Math.min(10, Math.max(1, Math.trunc(input.count ?? 5)))
  const api = await requireLoadedApi(key, opts)
  const config = readStoredConfig(resolveConfigPath(opts))
  const saved = config.apis[key]
  if (!saved || saved.enabled === false) throw new Error(`插件搜索接口未启用: ${key}`)
  const configuredKeys = keysOf(saved)
  let getAuth: (() => Promise<Record<string, unknown>>) | undefined
  if (api.auth) {
    const credential = await getPluginAuthCredential(api.auth, {
      ...(opts.dir ? { dir: opts.dir } : {}),
      ...(opts.authConfigPath ? { configPath: opts.authConfigPath } : {}),
      ...(opts.env ? { env: opts.env } : {}),
    })
    if (!credential) {
      throw new Error(`插件搜索接口 ${key} 需要先登录 provider ${api.auth}`)
    }
    getAuth = async () => ({ ...credential })
  }
  if (api.urlMode && !saved.url) throw new Error(`插件搜索接口 ${key} 需要先配置 url`)
  if (!api.keyOptional && !api.urlMode && !api.auth && configuredKeys.length === 0) {
    throw new Error(`插件搜索接口 ${key} 需要先配置 Key`)
  }
  const keyAttempts = configuredKeys.length > 0 ? configuredKeys : ['']
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS)
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error(`插件搜索接口 ${key} 超时`)), {
      once: true,
    })
  })
  try {
    const now = Date.now()
    let attempted = 0
    let lastError: unknown = null
    for (let i = 0; i < keyAttempts.length; i++) {
      const until = keyRestUntil.get(keyRestId(key, i)) ?? 0
      if (until > now) continue
      attempted++
      try {
        const raw = await Promise.race([
          Promise.resolve(
            api.execute(
              { query, count, key: keyAttempts[i] ?? '', url: saved.url ?? '' },
              { abort: controller.signal, ...(getAuth ? { getAuth } : {}) },
            ),
          ),
          aborted,
        ])
        return normalizeSearchResults(raw, count)
      } catch (e) {
        lastError = e
        if (keyRefused(e)) {
          keyRestUntil.set(keyRestId(key, i), now + keyRestMs(e))
          continue
        }
        throw e
      }
    }
    if (attempted === 0) throw new Error(`插件搜索接口 ${key} 的所有 Key 均在冷却中，请稍后再试`)
    throw lastError ?? new Error(`插件搜索接口 ${key} 执行失败`)
  } catch (e) {
    throw new Error(errorText(e))
  } finally {
    clearTimeout(timer)
  }
}

/** 按配置顺序尝试已启用插件搜索接口；全部失败/无结果返回 null（由调用方回落内置搜索）。 */
export async function searchWithEnabledPluginApis(
  query: string,
  count = 5,
  opts: PluginSearchRuntimeOptions = {},
): Promise<{ source: string; results: PluginSearchResult[] } | null> {
  const views = await listPluginSearchApis(opts)
  for (const view of views) {
    if (!view.enabled) continue
    try {
      const results = await executePluginSearchApi(view.key, { query, count }, opts)
      if (results.length > 0) return { source: view.key, results }
    } catch {
      // 单个插件失败继续下一个
    }
  }
  return null
}