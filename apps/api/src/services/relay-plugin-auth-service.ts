// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件登录态运行时（2026-12-20 立，对标 Magpie 的 OpenCode 插件 `auth` hook 登录）。
 *
 * 插件导出里的 `auth: { provider, icon?, methods: [...] }` 会登记成一个可选登录方式：
 * - `api` 方法：`authorize(inputs)` 返回 `{ type:'api', key }`（或字符串），登录态原子落盘；
 * - `oauth` 方法：`authorize(inputs)` 返回 `{ url, instructions?, method }`，先挂起，待回调
 *   `callback(code)` 完成后落盘；
 * - 凭据存 `~/.ihui-relay/plugin-auth.json`（`RELAY_PLUGIN_AUTH_CONFIG` 可覆盖，0600），
 *   管理端列表只回 signedIn / credentialType，不回显 token / key；
 * - 插件搜索接口声明 `auth: "<provider>"` 时通过 `getPluginAuthCredential` 取得登录态并注入
 *   `ctx.getAuth()`，不再要求手工配置搜索 API Key。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  importPluginRawModule,
  listPluginModuleEntries,
  resolvePluginDir,
} from './relay-plugin-middleware.js'

export interface PluginAuthPromptView {
  key: string
  message: string
  type: 'text' | 'password' | 'select'
  required: boolean
  placeholder?: string
  options?: Array<{ label: string; value: string; hint?: string }>
}

export interface PluginAuthMethodView {
  index: number
  type: string
  label: string
  placeholder?: string
  prompts: PluginAuthPromptView[]
}

export interface PluginAuthProviderView {
  provider: string
  plugin: string
  serves: boolean
  icon?: string
  signedIn: boolean
  credentialType?: string
  methodIndex?: number
  supportsUsage: boolean
  supportsAction: boolean
  methods: PluginAuthMethodView[]
}

export interface PluginAuthRuntimeOptions {
  dir?: string
  configPath?: string
  env?: Record<string, string | undefined>
  /** auth.usage / auth.action 单次调用超时（毫秒），默认 10s / 15s */
  usageTimeoutMs?: number
  actionTimeoutMs?: number
}

export interface StartPluginAuthInput {
  provider: string
  plugin?: string
  methodIndex?: number
  inputs?: Record<string, string>
}

export type StartPluginAuthResult =
  | { status: 'signed-in'; provider: string; plugin: string; credentialType: string }
  | {
      status: 'pending'
      provider: string
      plugin: string
      requiresCode: boolean
      url: string
      instructions?: string
    }

export interface CompletePluginAuthResult {
  status: 'signed-in'
  provider: string
  plugin: string
  credentialType: string
}

interface StoredAuthProvider {
  plugin?: string
  methodIndex?: number
  credential?: Record<string, unknown>
  updatedAt?: string
}

interface StoredAuthConfig {
  providers: Record<string, StoredAuthProvider>
  selected: Record<string, string>
}

interface RawPrompt {
  key?: string
  name?: string
  type?: string
  message?: string
  placeholder?: string
  required?: boolean
  options?: Array<{ label?: string; value?: string; hint?: string } | string>
}

interface RawAuthMethod {
  type?: string
  label?: string
  placeholder?: string
  prompts?: RawPrompt[]
  authorize?: (inputs: Record<string, string>) => unknown
  callback?: (code: string) => unknown
}

type PluginAuthGetter = () => Promise<Record<string, unknown> | null>
type RawUsageHook = (getAuth: PluginAuthGetter, provider: string) => unknown
type RawActionHook = (
  getAuth: PluginAuthGetter,
  provider: string,
  ctx: { id: string; signal: AbortSignal },
) => unknown

interface RawAuthHook {
  provider: string
  icon?: string
  methods: RawAuthMethod[]
  usage?: RawUsageHook
  action?: RawActionHook
}

interface LoadedPluginAuthInternal {
  plugin: string
  provider: string
  icon?: string
  raw: RawAuthHook
}

interface PendingLogin {
  provider: string
  plugin: string
  methodIndex: number
  callback: (code: string) => unknown
  createdAt: number
}

const pendingLogins = new Map<string, PendingLogin>()

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function resolveAuthConfigPath(opts: PluginAuthRuntimeOptions = {}): string {
  const env = opts.env ?? process.env
  const fromEnv = (env['RELAY_PLUGIN_AUTH_CONFIG'] ?? '').trim()
  if (opts.configPath) return opts.configPath
  if (fromEnv) return fromEnv
  const dir = opts.dir ?? resolvePluginDir()
  return path.join(path.dirname(dir), 'plugin-auth.json')
}

function readStoredAuth(configPath: string): StoredAuthConfig {
  if (!existsSync(configPath)) return { providers: {}, selected: {} }
  try {
    const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as unknown
    if (!isRecord(parsed)) return { providers: {}, selected: {} }
    const providers: Record<string, StoredAuthProvider> = {}
    if (isRecord(parsed['providers'])) {
      for (const [provider, raw] of Object.entries(parsed['providers'])) {
        if (!isRecord(raw)) continue
        providers[provider] = {
          ...(typeof raw['plugin'] === 'string' ? { plugin: raw['plugin'] } : {}),
          ...(typeof raw['methodIndex'] === 'number' ? { methodIndex: raw['methodIndex'] } : {}),
          ...(isRecord(raw['credential']) ? { credential: raw['credential'] } : {}),
          ...(typeof raw['updatedAt'] === 'string' ? { updatedAt: raw['updatedAt'] } : {}),
        }
      }
    }
    const selected: Record<string, string> = {}
    if (isRecord(parsed['selected'])) {
      for (const [provider, plugin] of Object.entries(parsed['selected'])) {
        if (typeof plugin === 'string' && plugin.trim()) selected[provider] = plugin.trim()
      }
    }
    return { providers, selected }
  } catch {
    return { providers: {}, selected: {} }
  }
}

function writeStoredAuth(configPath: string, config: StoredAuthConfig): void {
  const dir = path.dirname(configPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const tmp = `${configPath}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, configPath)
}

function normalizeMethodType(raw: unknown): string {
  const type = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return type || 'api'
}

function normalizePrompts(method: RawAuthMethod): PluginAuthPromptView[] {
  if (!Array.isArray(method.prompts)) return []
  const out: PluginAuthPromptView[] = []
  method.prompts.forEach((prompt, idx) => {
    if (!isRecord(prompt)) return
    const key =
      typeof prompt.key === 'string' && prompt.key.trim()
        ? prompt.key.trim()
        : typeof prompt.name === 'string' && prompt.name.trim()
          ? prompt.name.trim()
          : `input${idx + 1}`
    const message =
      typeof prompt.message === 'string' && prompt.message.trim()
        ? prompt.message.trim()
        : typeof prompt.placeholder === 'string' && prompt.placeholder.trim()
          ? prompt.placeholder.trim()
          : key
    const rawType = typeof prompt.type === 'string' ? prompt.type.trim().toLowerCase() : 'text'
    const type: PluginAuthPromptView['type'] =
      rawType === 'select' ? 'select' : rawType === 'password' ? 'password' : 'text'
    const view: PluginAuthPromptView = {
      key,
      message,
      type,
      required: prompt.required !== false,
    }
    if (typeof prompt.placeholder === 'string' && prompt.placeholder.trim()) {
      view.placeholder = prompt.placeholder.trim()
    }
    if (Array.isArray(prompt.options)) {
      const options = prompt.options
        .map((opt) => {
          if (typeof opt === 'string') return { label: opt, value: opt }
          if (!isRecord(opt) || typeof opt.value !== 'string') return null
          const label =
            typeof opt.label === 'string' && opt.label.trim() ? opt.label.trim() : opt.value
          return {
            label,
            value: opt.value,
            ...(typeof opt.hint === 'string' && opt.hint.trim() ? { hint: opt.hint.trim() } : {}),
          }
        })
        .filter((x): x is { label: string; value: string; hint?: string } => x !== null)
      if (options.length > 0) view.options = options
    }
    out.push(view)
  })
  return out
}

function parseRawAuthHook(value: unknown): RawAuthHook | null {
  if (!isRecord(value) || !isRecord(value['auth'])) return null
  const auth = value['auth']
  if (typeof auth['provider'] !== 'string' || !auth['provider'].trim()) return null
  const rawMethods = Array.isArray(auth['methods']) ? auth['methods'] : []
  const methods: RawAuthMethod[] = []
  for (const raw of rawMethods) {
    if (!isRecord(raw)) continue
    methods.push({
      type: typeof raw['type'] === 'string' ? raw['type'] : 'api',
      ...(typeof raw['label'] === 'string' ? { label: raw['label'] } : {}),
      ...(typeof raw['placeholder'] === 'string' ? { placeholder: raw['placeholder'] } : {}),
      ...(Array.isArray(raw['prompts']) ? { prompts: raw['prompts'] as RawPrompt[] } : {}),
      ...(typeof raw['authorize'] === 'function'
        ? { authorize: raw['authorize'] as RawAuthMethod['authorize'] }
        : {}),
      ...(typeof raw['callback'] === 'function'
        ? { callback: raw['callback'] as RawAuthMethod['callback'] }
        : {}),
    })
  }
  return {
    provider: auth['provider'].trim(),
    ...(typeof auth['icon'] === 'string' && auth['icon'].trim()
      ? { icon: auth['icon'].trim() }
      : {}),
    methods,
    ...(typeof auth['usage'] === 'function' ? { usage: auth['usage'] as RawUsageHook } : {}),
    ...(typeof auth['action'] === 'function' ? { action: auth['action'] as RawActionHook } : {}),
  }
}

function pluginFactoryInput(dir: string): Record<string, unknown> {
  return {
    directory: dir,
    worktree: dir,
    project: { id: 'magpie', worktree: dir },
    magpie: { cardActions: true, checkinActionRequired: true },
  }
}

async function collectAuthHooksFromModule(
  mod: Record<string, unknown>,
  packageName: string,
  out: LoadedPluginAuthInternal[],
  input: Record<string, unknown>,
): Promise<void> {
  const entries: Array<[string, unknown]> = []
  if ('default' in mod) entries.push(['default', mod['default']])
  for (const key of Object.keys(mod).sort()) {
    if (key === 'default') continue
    entries.push([key, mod[key]])
  }
  for (const [exportName, raw] of entries) {
    try {
      const value =
        typeof raw === 'function' ? await (raw as (input?: unknown) => unknown)(input) : raw
      if (!isRecord(value)) continue
      const hook = parseRawAuthHook(value)
      if (!hook) continue
      const named =
        typeof value['name'] === 'string' && value['name'].trim() ? value['name'].trim() : ''
      const plugin = named || packageName || exportName
      if (out.some((x) => x.provider === hook.provider && x.plugin === plugin)) continue
      out.push({
        plugin,
        provider: hook.provider,
        ...(hook.icon ? { icon: hook.icon } : {}),
        raw: hook,
      })
    } catch {
      // 单个导出工厂抛错不影响其它导出
    }
  }
}

/** 扫描插件目录，收集全部插件 `auth` hook（不执行登录）。 */
export async function listLoadedPluginAuthHooks(
  opts: PluginAuthRuntimeOptions = {},
): Promise<LoadedPluginAuthInternal[]> {
  const dir = opts.dir ?? resolvePluginDir()
  const input = pluginFactoryInput(dir)
  const out: LoadedPluginAuthInternal[] = []
  for (const item of listPluginModuleEntries(dir)) {
    try {
      const mod = await importPluginRawModule(item.file)
      await collectAuthHooksFromModule(mod, item.fallbackName, out, input)
    } catch {
      // 单个插件加载失败跳过
    }
  }
  return out
}

function effectivePluginForProvider(
  provider: string,
  hooks: LoadedPluginAuthInternal[],
  config: StoredAuthConfig,
): string | null {
  const candidates = hooks.filter((h) => h.provider === provider)
  if (candidates.length === 0) return null
  const selected = config.selected[provider]
  if (selected && candidates.some((h) => h.plugin === selected)) return selected
  return candidates[candidates.length - 1]?.plugin ?? null
}

function toMethodView(method: RawAuthMethod, index: number): PluginAuthMethodView {
  const type = normalizeMethodType(method.type)
  const label =
    typeof method.label === 'string' && method.label.trim()
      ? method.label.trim()
      : type === 'oauth'
        ? 'OAuth 登录'
        : 'API Key'
  return {
    index,
    type,
    label,
    ...(typeof method.placeholder === 'string' && method.placeholder.trim()
      ? { placeholder: method.placeholder.trim() }
      : {}),
    prompts: normalizePrompts(method),
  }
}

function credentialTypeOf(credential: Record<string, unknown> | undefined): string | undefined {
  if (!credential) return undefined
  return typeof credential['type'] === 'string' && credential['type'].trim()
    ? credential['type'].trim()
    : 'api'
}

/** 列出插件登录提供方（含每个 provider 的生效插件、登录态与登录方法；不回显任何凭据值）。 */
export async function listPluginAuthProviders(
  opts: PluginAuthRuntimeOptions = {},
): Promise<PluginAuthProviderView[]> {
  const hooks = await listLoadedPluginAuthHooks(opts)
  const config = readStoredAuth(resolveAuthConfigPath(opts))
  const byProvider = new Map<string, LoadedPluginAuthInternal[]>()
  for (const hook of hooks) {
    const arr = byProvider.get(hook.provider) ?? []
    arr.push(hook)
    byProvider.set(hook.provider, arr)
  }
  const out: PluginAuthProviderView[] = []
  for (const [provider, list] of byProvider) {
    const effective = effectivePluginForProvider(provider, hooks, config)
    for (const item of list) {
      const saved = config.providers[provider]
      const signedIn = Boolean(saved?.credential)
      const serves = item.plugin === effective
      out.push({
        provider,
        plugin: item.plugin,
        serves,
        ...(item.icon ? { icon: item.icon } : {}),
        signedIn,
        ...(signedIn ? { credentialType: credentialTypeOf(saved?.credential) } : {}),
        ...(signedIn && typeof saved?.methodIndex === 'number'
          ? { methodIndex: saved.methodIndex }
          : {}),
        supportsUsage: typeof item.raw.usage === 'function',
        supportsAction: typeof item.raw.action === 'function',
        methods: item.raw.methods.map((m, idx) => toMethodView(m, idx)),
      })
    }
  }
  return out.sort((a, b) =>
    a.provider === b.provider
      ? a.plugin.localeCompare(b.plugin)
      : a.provider.localeCompare(b.provider),
  )
}

function pickAuthHook(
  hooks: LoadedPluginAuthInternal[],
  provider: string,
  plugin?: string,
  config?: StoredAuthConfig,
): LoadedPluginAuthInternal {
  const candidates = hooks.filter((h) => h.provider === provider)
  if (candidates.length === 0) throw new Error(`未找到插件登录提供方: ${provider}`)
  if (plugin) {
    const hit = candidates.find((h) => h.plugin === plugin)
    if (!hit) throw new Error(`插件 ${plugin} 没有声明登录提供方 ${provider}`)
    return hit
  }
  const selected = config
    ? effectivePluginForProvider(provider, hooks, config)
    : candidates[candidates.length - 1]?.plugin
  const hit = candidates.find((h) => h.plugin === selected)
  if (!hit) throw new Error(`未找到插件登录提供方: ${provider}`)
  return hit
}

function normalizeCredential(raw: unknown, expectedType?: string): Record<string, unknown> {
  if (typeof raw === 'string' && raw.trim()) {
    return { type: 'api', key: raw.trim() }
  }
  if (!isRecord(raw)) throw new Error('插件 authorize 未返回有效登录凭据')
  const copy: Record<string, unknown> = { ...raw }
  if (typeof copy['type'] !== 'string' || !copy['type'].trim()) {
    copy['type'] = expectedType === 'oauth' ? 'oauth' : 'api'
  }
  if (Object.keys(copy).length === 0 || Object.keys(copy).every((k) => k === 'type')) {
    throw new Error('插件 authorize 未返回有效登录凭据')
  }
  return copy
}

/** 选定同一 provider 有多个插件时由哪个插件提供登录。 */
export async function selectPluginAuthProvider(
  provider: string,
  plugin: string,
  opts: PluginAuthRuntimeOptions = {},
): Promise<void> {
  const hooks = await listLoadedPluginAuthHooks(opts)
  const hit = hooks.find((h) => h.provider === provider && h.plugin === plugin)
  if (!hit) throw new Error(`插件 ${plugin} 没有声明登录提供方 ${provider}`)
  const configPath = resolveAuthConfigPath(opts)
  const config = readStoredAuth(configPath)
  config.selected[provider] = plugin
  writeStoredAuth(configPath, config)
}

/** 开始登录：api 方法立即返回 signed-in；oauth 方法返回待回调的 URL/说明。 */
export async function startPluginAuth(
  input: StartPluginAuthInput,
  opts: PluginAuthRuntimeOptions = {},
): Promise<StartPluginAuthResult> {
  const provider = String(input.provider ?? '').trim()
  if (!provider) throw new Error('provider 不能为空')
  const configPath = resolveAuthConfigPath(opts)
  const config = readStoredAuth(configPath)
  const hooks = await listLoadedPluginAuthHooks(opts)
  const hook = pickAuthHook(hooks, provider, input.plugin, config)
  const methods = hook.raw.methods
  const methodIndex = input.methodIndex ?? 0
  if (!Number.isInteger(methodIndex) || methodIndex < 0 || methodIndex >= methods.length) {
    throw new Error(`登录方式下标非法: ${String(input.methodIndex)}`)
  }
  const method = methods[methodIndex]!
  const type = normalizeMethodType(method.type)
  const inputs: Record<string, string> = {}
  if (isRecord(input.inputs)) {
    for (const [k, v] of Object.entries(input.inputs)) {
      if (typeof v === 'string') inputs[k] = v
    }
  }
  if (typeof method.authorize !== 'function') {
    throw new Error(`插件 ${hook.plugin} 的登录方式 ${type} 没有 authorize 实现`)
  }
  const rawResult = await method.authorize(inputs)
  if (type === 'oauth') {
    if (!isRecord(rawResult) || typeof rawResult['url'] !== 'string' || !rawResult['url'].trim()) {
      // 少数插件会把 oauth 直接转成凭据返回，按凭据保存。
      if (isRecord(rawResult) || typeof rawResult === 'string') {
        const credential = normalizeCredential(rawResult, 'oauth')
        config.providers[provider] = {
          plugin: hook.plugin,
          methodIndex,
          credential,
          updatedAt: new Date().toISOString(),
        }
        writeStoredAuth(configPath, config)
        return { status: 'signed-in', provider, plugin: hook.plugin, credentialType: 'oauth' }
      }
      throw new Error('插件 OAuth authorize 需要返回包含 url 的对象')
    }
    if (typeof method.callback !== 'function') {
      throw new Error('插件 OAuth 登录缺少 callback 回调实现')
    }
    pendingLogins.set(provider, {
      provider,
      plugin: hook.plugin,
      methodIndex,
      callback: method.callback,
      createdAt: Date.now(),
    })
    return {
      status: 'pending',
      provider,
      plugin: hook.plugin,
      requiresCode: rawResult['method'] === 'code',
      url: rawResult['url'].trim(),
      ...(typeof rawResult['instructions'] === 'string' && rawResult['instructions'].trim()
        ? { instructions: rawResult['instructions'].trim() }
        : {}),
    }
  }
  const credential = normalizeCredential(rawResult, type)
  config.providers[provider] = {
    plugin: hook.plugin,
    methodIndex,
    credential,
    updatedAt: new Date().toISOString(),
  }
  writeStoredAuth(configPath, config)
  return {
    status: 'signed-in',
    provider,
    plugin: hook.plugin,
    credentialType: credentialTypeOf(credential) ?? 'api',
  }
}

/** 完成 OAuth 登录（把回调码交给插件 callback，成功后落盘）。 */
export async function completePluginAuth(
  provider: string,
  code: string,
  opts: PluginAuthRuntimeOptions = {},
): Promise<CompletePluginAuthResult> {
  const normalized = provider.trim()
  const pending = pendingLogins.get(normalized)
  if (!pending) throw new Error(`没有等待完成的插件登录: ${normalized}`)
  try {
    const raw = await pending.callback(code)
    const credential = normalizeCredential(raw, 'oauth')
    const configPath = resolveAuthConfigPath(opts)
    const config = readStoredAuth(configPath)
    config.providers[normalized] = {
      plugin: pending.plugin,
      methodIndex: pending.methodIndex,
      credential,
      updatedAt: new Date().toISOString(),
    }
    writeStoredAuth(configPath, config)
    return {
      status: 'signed-in',
      provider: normalized,
      plugin: pending.plugin,
      credentialType: credentialTypeOf(credential) ?? 'oauth',
    }
  } finally {
    pendingLogins.delete(normalized)
  }
}

/** 退出插件登录（删除该 provider 的已存凭据）。 */
export function logoutPluginAuth(provider: string, opts: PluginAuthRuntimeOptions = {}): boolean {
  const normalized = provider.trim()
  const configPath = resolveAuthConfigPath(opts)
  const config = readStoredAuth(configPath)
  const existed = normalized in config.providers
  if (existed) {
    delete config.providers[normalized]
    writeStoredAuth(configPath, config)
  }
  pendingLogins.delete(normalized)
  return existed
}

/** 取插件登录凭据（供搜索 API `auth` 注入 ctx.getAuth；返回副本，插件拿不到存储原件）。 */
export async function getPluginAuthCredential(
  provider: string,
  opts: PluginAuthRuntimeOptions = {},
): Promise<Record<string, unknown> | null> {
  const config = readStoredAuth(resolveAuthConfigPath(opts))
  const saved = config.providers[provider]
  if (!saved?.credential) return null
  return { ...saved.credential }
}

// =============================================================================
// Magpie 插件额度与卡片操作（auth.usage / auth.action，2026-12-21）
// =============================================================================

export interface PluginAuthUsageWindowView {
  name: string
  used?: number
  limit?: number
  amount?: number
  unit?: string
  display?: string
  balance?: number
  balanceText?: string
  resetSecs?: number
  span?: number
  resetsAt?: string | number
  aside?: boolean
  free?: boolean
}

export interface PluginAuthUsageActionView {
  id: string
  label: string
  confirm?: string
}

export interface PluginAuthUsageView {
  provider: string
  plugin: string
  signedIn: boolean
  supported: boolean
  plan?: string
  user?: string
  until?: string | number
  renew?: string
  balance?: string
  error?: string
  resets?: {
    count?: number
    until?: string | number
    byWindow?: boolean
    fiveHour?: number
    weekly?: number
  }
  windows: PluginAuthUsageWindowView[]
  actions: PluginAuthUsageActionView[]
  fetchedAt?: string
}

export interface RunPluginAuthActionResult {
  provider: string
  id: string
  message?: string
  url?: string
}

const DEFAULT_USAGE_TIMEOUT_MS = 10_000
const DEFAULT_ACTION_TIMEOUT_MS = 15_000

function clampText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (!text) return undefined
  return text.slice(0, max)
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function optionalTime(value: unknown): string | number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 64)
  return undefined
}

function normalizeUsageWindow(raw: unknown): PluginAuthUsageWindowView | null {
  if (!isRecord(raw)) return null
  const name = clampText(raw['name'], 80) ?? '额度窗口'
  const window: PluginAuthUsageWindowView = { name }
  const used = optionalNumber(raw['used'])
  const limit = optionalNumber(raw['limit'])
  const amount = optionalNumber(raw['amount'])
  const balance = optionalNumber(raw['balance'])
  const resetSecs = optionalNumber(raw['resetSecs'])
  const span = optionalNumber(raw['span'])
  const resetsAt = optionalTime(raw['resetsAt'])
  const unit = clampText(raw['unit'], 32)
  const display = clampText(raw['display'], 200)
  const balanceText = clampText(raw['balanceText'], 80)
  if (used !== undefined) window.used = used
  if (limit !== undefined) window.limit = limit
  if (amount !== undefined) window.amount = amount
  if (balance !== undefined) window.balance = balance
  if (unit !== undefined) window.unit = unit
  if (display !== undefined) window.display = display
  if (balanceText !== undefined) window.balanceText = balanceText
  if (resetSecs !== undefined) window.resetSecs = resetSecs
  if (span !== undefined) window.span = span
  if (resetsAt !== undefined) window.resetsAt = resetsAt
  if (typeof raw['aside'] === 'boolean') window.aside = raw['aside']
  if (typeof raw['free'] === 'boolean') window.free = raw['free']
  return window
}

function normalizeUsageActions(raw: unknown, hasActionHook: boolean): PluginAuthUsageActionView[] {
  if (!hasActionHook || !Array.isArray(raw)) return []
  const out: PluginAuthUsageActionView[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (out.length >= 4) break
    if (!isRecord(item)) continue
    const id = typeof item['id'] === 'string' ? item['id'].trim() : ''
    if (!/^[a-z0-9_-]{1,40}$/.test(id) || seen.has(id)) continue
    const labels = isRecord(item['labels']) ? item['labels'] : null
    const confirms = isRecord(item['confirms']) ? item['confirms'] : null
    const label = clampText(labels?.['zh'] ?? item['label'], 40)
    const confirm = clampText(confirms?.['zh'] ?? item['confirm'], 300)
    if (!label) continue
    seen.add(id)
    out.push({ id, label, ...(confirm ? { confirm } : {}) })
  }
  return out
}

function normalizeUsageResult(
  provider: string,
  plugin: string,
  raw: unknown,
  hasActionHook: boolean,
): Omit<PluginAuthUsageView, 'signedIn' | 'supported' | 'fetchedAt'> {
  const view: Omit<PluginAuthUsageView, 'signedIn' | 'supported' | 'fetchedAt'> = {
    provider,
    plugin,
    windows: [],
    actions: [],
  }
  if (!isRecord(raw)) return { ...view, error: 'usage hook 未返回有效对象' }
  const plan = clampText(raw['plan'], 120)
  const user = clampText(raw['user'], 200)
  const until = optionalTime(raw['until'])
  const renew = clampText(raw['renew'], 20)
  const balance = clampText(raw['balance'], 120)
  const error = clampText(raw['error'], 500)
  if (plan) view.plan = plan
  if (user) view.user = user
  if (until !== undefined) view.until = until
  if (renew) view.renew = renew
  if (balance) view.balance = balance
  if (error) view.error = error
  if (Array.isArray(raw['windows'])) {
    view.windows = raw['windows']
      .map(normalizeUsageWindow)
      .filter((w): w is PluginAuthUsageWindowView => w !== null)
      .slice(0, 100)
  }
  view.actions = normalizeUsageActions(raw['actions'], hasActionHook)
  if (isRecord(raw['resets'])) {
    const r = raw['resets']
    const resets: NonNullable<PluginAuthUsageView['resets']> = {}
    const count = optionalNumber(r['count'])
    const untilReset = optionalTime(r['until'])
    const fiveHour = optionalNumber(r['fiveHour'])
    const weekly = optionalNumber(r['weekly'])
    if (count !== undefined) resets.count = count
    if (untilReset !== undefined) resets.until = untilReset
    if (typeof r['byWindow'] === 'boolean') resets.byWindow = r['byWindow']
    if (fiveHour !== undefined) resets.fiveHour = fiveHour
    if (weekly !== undefined) resets.weekly = weekly
    if (Object.keys(resets).length > 0) view.resets = resets
  }
  return view
}

function withTimeout<T>(task: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} 超时（${timeoutMs}ms）`)), timeoutMs)
    task.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

function effectiveHooksByProvider(
  hooks: LoadedPluginAuthInternal[],
  config: StoredAuthConfig,
): Array<{ provider: string; hook: LoadedPluginAuthInternal }> {
  const byProvider = new Map<string, LoadedPluginAuthInternal>()
  for (const provider of new Set(hooks.map((h) => h.provider))) {
    const effective = effectivePluginForProvider(provider, hooks, config)
    const hook = hooks.find((h) => h.provider === provider && h.plugin === effective)
    if (hook) byProvider.set(provider, hook)
  }
  return [...byProvider.entries()]
    .map(([provider, hook]) => ({ provider, hook }))
    .sort((a, b) => a.provider.localeCompare(b.provider))
}

/**
 * 调用插件 auth.usage 获取每个已登录 provider 的额度（只读；永不回显凭据）。
 * 单个插件抛错/超时只在该 provider 上给 error，不影响其它 provider。
 */
export async function listPluginAuthUsage(
  opts: PluginAuthRuntimeOptions = {},
  providerFilter?: string,
): Promise<PluginAuthUsageView[]> {
  const hooks = await listLoadedPluginAuthHooks(opts)
  const config = readStoredAuth(resolveAuthConfigPath(opts))
  const timeoutMs = opts.usageTimeoutMs ?? DEFAULT_USAGE_TIMEOUT_MS
  const filter = providerFilter?.trim()
  const entries = effectiveHooksByProvider(hooks, config).filter(
    (entry) => !filter || entry.provider === filter,
  )
  return Promise.all(
    entries.map(async ({ provider, hook }): Promise<PluginAuthUsageView | null> => {
      const saved = config.providers[provider]
      if (!saved?.credential) return null
      const credential = { ...saved.credential }
      const getAuth: PluginAuthGetter = async () => ({ ...credential })
      if (typeof hook.raw.usage !== 'function') {
        return {
          provider,
          plugin: hook.plugin,
          signedIn: true,
          supported: false,
          windows: [],
          actions: [],
        }
      }
      try {
        const raw = await withTimeout(
          Promise.resolve().then(() => hook.raw.usage!(getAuth, provider)),
          timeoutMs,
          `${provider} auth.usage`,
        )
        return {
          ...normalizeUsageResult(
            provider,
            hook.plugin,
            raw,
            typeof hook.raw.action === 'function',
          ),
          signedIn: true,
          supported: true,
          fetchedAt: new Date().toISOString(),
        }
      } catch (e) {
        return {
          provider,
          plugin: hook.plugin,
          signedIn: true,
          supported: true,
          error: errorText(e).slice(0, 500),
          windows: [],
          actions: [],
          fetchedAt: new Date().toISOString(),
        }
      }
    }),
  ).then((list) => list.filter((x): x is PluginAuthUsageView => x !== null))
}

/** 运行插件 auth.action（如重置额度/打开充值页）；只接受合法 id，URL 仅放行 https。 */
export async function runPluginAuthAction(
  input: { provider: string; id: string },
  opts: PluginAuthRuntimeOptions = {},
): Promise<RunPluginAuthActionResult> {
  const provider = input.provider.trim()
  const id = input.id.trim()
  if (!provider) throw new Error('provider 不能为空')
  if (!/^[a-z0-9_-]{1,40}$/.test(id)) throw new Error('action id 非法')
  const config = readStoredAuth(resolveAuthConfigPath(opts))
  const saved = config.providers[provider]
  if (!saved?.credential) throw new Error(`插件 provider ${provider} 尚未登录`)
  const hooks = await listLoadedPluginAuthHooks(opts)
  const hook = pickAuthHook(hooks, provider, undefined, config)
  if (typeof hook.raw.action !== 'function') {
    throw new Error(`插件 ${hook.plugin} 未提供 auth.action`)
  }
  const credential = { ...saved.credential }
  const getAuth: PluginAuthGetter = async () => ({ ...credential })
  const controller = new AbortController()
  const timeoutMs = opts.actionTimeoutMs ?? DEFAULT_ACTION_TIMEOUT_MS
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error(`插件 action 执行超时（${timeoutMs}ms）`))
    }, timeoutMs)
  })
  let raw: unknown
  try {
    raw = await Promise.race([
      Promise.resolve().then(() =>
        hook.raw.action!(getAuth, provider, { id, signal: controller.signal }),
      ),
      timeout,
    ])
  } catch (e) {
    throw new Error(errorText(e))
  } finally {
    if (timer) clearTimeout(timer)
  }
  if (!isRecord(raw)) return { provider, id }
  const messages = isRecord(raw['messages']) ? raw['messages'] : null
  const message = clampText(messages?.['zh'] ?? raw['message'], 300)
  const rawUrl = typeof raw['url'] === 'string' ? raw['url'].trim() : ''
  const url = /^https:\/\//i.test(rawUrl) ? rawUrl.slice(0, 2000) : undefined
  return {
    provider,
    id,
    ...(message ? { message } : {}),
    ...(url ? { url } : {}),
  }
}

/** 清空内存里的 OAuth 挂起登录（单测用）。 */
export function resetPendingPluginAuthForTest(): void {
  pendingLogins.clear()
}

/** 把服务层异常转成可读中文（导出供路由/测试复用）。 */
export function pluginAuthErrorText(e: unknown): string {
  return errorText(e)
}
