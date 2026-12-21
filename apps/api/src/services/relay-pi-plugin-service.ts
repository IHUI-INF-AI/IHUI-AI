// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * pi 包 `registerProvider` 兼容运行时（2026-12-20 立，对标 Magpie pi package 插件）。
 *
 * 识别规则（与 Magpie 一致）：package.json 带 `pi` 清单、`pi-package` 关键词，或依赖
 * `@earendil-works/pi-coding-agent`（兼容旧包名 `@mariozechner/pi-coding-agent`）。
 * 兼容行为：
 * - 按 pi 清单 `pi.extensions` 或约定 `extensions/` 目录加载扩展模块，调用默认导出工厂并注入 `pi` API；
 * - `pi.registerProvider(name, config)` 与原生 Provider 对象形式（`registerProvider(provider)`）均可注册；
 * - 模型列表支持静态 `models`、`refreshModels` / `getModels` 动态刷新；
 * - 登录支持 legacy `oauth.login(callbacks)` 与原生 `auth.apiKey.login(interaction)` / `auth.oauth.login`，
 *   凭据落盘 `pi/auth.json`（尊重 `PI_CODING_AGENT_DIR`，可用 `RELAY_PI_AUTH_CONFIG` 覆盖）；
 * - 请求转发：原生 `streamSimple`/`stream` Provider 直接调用；否则按 `api` 走 OpenAI / Responses /
 *   Anthropic Messages 端点，原样返回上游 JSON（保留 thinking、tool_calls 等字段）。
 * 插件里的命令、工具、渲染器回调只接收不执行（与 Magpie 一样留空）。
 */
import { exec } from 'node:child_process'
import { toStringArray } from '@ihui/shared/utils/trim-string'
import { existsSync, statSync, type Dirent } from 'node:fs'
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { resolvePluginDir } from './relay-plugin-middleware.js'

const execAsync = promisify(exec)
const PI_KEYWORD = 'pi-package'
const PI_HOST_DEPS = [
  '@earendil-works/pi-coding-agent',
  '@mariozechner/pi-coding-agent',
  '@earendil-works/pi-ai',
  '@mariozechner/pi-ai',
]

export interface PiModelView {
  id: string
  name: string
  api?: string
  reasoning?: boolean
  input: string[]
  contextWindow?: number
  maxTokens?: number
}

export interface PiProviderView {
  id: string
  name: string
  plugin: string
  baseUrl: string
  api: string
  models: PiModelView[]
  modelCount: number
  signedIn: boolean
  authMethod: 'config' | 'env' | 'stored' | 'oauth' | 'none'
  oauthName?: string
  supportsRefreshModels: boolean
  nativeStream: boolean
}

export interface PiProviderListResult {
  providers: PiProviderView[]
  errors: { plugin: string; error: string }[]
}

export interface PiLoginPrompt {
  message: string
  placeholder?: string
  type: 'text' | 'password' | 'select'
  options?: { label: string; value: string }[]
}

export interface PiLoginAuthInfo {
  url?: string
  instructions?: string
  method?: string
}

export interface PiLoginSnapshot {
  providerId: string
  status: 'prompt' | 'pending' | 'done' | 'error'
  prompt?: PiLoginPrompt
  auth?: PiLoginAuthInfo
  error?: string
}

export interface PiForwardResult {
  provider: string
  model: string
  api: string
  status: number
  ok: boolean
  body: unknown
  contentType?: string
  native?: boolean
}

type AnyRecord = Record<string, unknown>

interface OAuthHooks {
  name?: string
  login?: (callbacks: unknown) => Promise<unknown>
  refreshToken?: (credentials: AnyRecord, signal?: AbortSignal) => Promise<unknown>
  getApiKey?: (credentials: AnyRecord) => string | undefined
}

interface NativeAuthHooks {
  apiKey?: {
    name?: string
    login?: (interaction: unknown) => Promise<unknown>
    resolve?: (ctx: { credential?: AnyRecord; signal?: AbortSignal }) => Promise<unknown> | unknown
  }
  oauth?: {
    name?: string
    login?: (callbacks: unknown) => Promise<unknown>
    refreshToken?: (credentials: AnyRecord, signal?: AbortSignal) => Promise<unknown>
    getApiKey?: (credentials: AnyRecord) => string | undefined
  }
  resolve?: (ctx: { credential?: AnyRecord; signal?: AbortSignal }) => Promise<unknown> | unknown
}

interface ProviderRuntime {
  id: string
  name: string
  plugin: string
  pluginDir: string
  baseUrl: string
  api: string
  apiKey?: string
  headers?: Record<string, string>
  models: AnyRecord[]
  oauth?: OAuthHooks
  auth?: NativeAuthHooks
  refreshModels?: (context: AnyRecord) => Promise<unknown> | unknown
  getModels?: (context: AnyRecord) => Promise<unknown> | unknown
  streamSimple?: (...args: unknown[]) => unknown
  stream?: (...args: unknown[]) => unknown
  raw: AnyRecord
}

interface PiPackage {
  name: string
  dir: string
  pkg: AnyRecord
}

interface PendingLogin {
  providerId: string
  state: 'prompt' | 'pending' | 'done'
  prompt?: PiLoginPrompt
  auth?: PiLoginAuthInfo
  result?: { ok: boolean; error?: string }
  resolvePrompt?: (value: string) => void
  loginPromise?: Promise<{ ok: boolean; error?: string }>
}

let registry: Map<string, ProviderRuntime> | null = null
let registryErrors: { plugin: string; error: string }[] = []
const pendingLogins = new Map<string, PendingLogin>()

function isRecord(v: unknown): v is AnyRecord {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function stringValue(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

const stringArray = (v: unknown) => toStringArray(v, { trim: false, skipBlank: false })

function pluginConfigDir(): string {
  return path.dirname(resolvePluginDir())
}

/** pi 自己的 auth.json 路径：默认 `<配置目录>/pi/auth.json`，尊重 PI_CODING_AGENT_DIR / RELAY_PI_AUTH_CONFIG。 */
export function resolvePiAuthPath(): string {
  if (process.env['RELAY_PI_AUTH_CONFIG']) return process.env['RELAY_PI_AUTH_CONFIG']
  const agentDir = process.env['PI_CODING_AGENT_DIR']
  if (agentDir) return path.join(agentDir, 'auth.json')
  return path.join(pluginConfigDir(), 'pi', 'auth.json')
}

async function readJsonFile(file: string): Promise<AnyRecord> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
    return isRecord(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

async function readStoredAuth(): Promise<AnyRecord> {
  const raw = await readJsonFile(resolvePiAuthPath())
  if (isRecord(raw['providers'])) return raw['providers']
  return raw
}

async function writeStoredAuth(map: AnyRecord): Promise<void> {
  const file = resolvePiAuthPath()
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  const payload = JSON.stringify({ providers: map }, null, 2)
  await writeFile(tmp, payload, { encoding: 'utf8', mode: 0o600 })
  await rename(tmp, file)
}

function interpolateString(raw: string): string {
  return raw
    .replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_m, name: string) => process.env[name] ?? '')
    .replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_m, name: string) => process.env[name] ?? '')
    .replace(/\$\$/g, '$')
}

async function resolveApiKeyLiteral(raw: string): Promise<string> {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('!')) {
    const command = trimmed.slice(1).trim()
    if (!command) return ''
    try {
      const res = await execAsync(command, {
        timeout: 15_000,
        windowsHide: true,
        maxBuffer: 1024 * 1024,
      })
      return String(res.stdout ?? '').trim()
    } catch {
      return ''
    }
  }
  if (trimmed.startsWith('$$')) return trimmed.slice(2)
  return interpolateString(trimmed)
}

function isPiPackage(pkg: AnyRecord): boolean {
  if (isRecord(pkg['pi']) || typeof pkg['pi'] === 'string' || Array.isArray(pkg['pi'])) return true
  const keywords = stringArray(pkg['keywords']).map((k) => k.toLowerCase())
  if (keywords.includes(PI_KEYWORD)) return true
  for (const field of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
  ]) {
    const deps = pkg[field]
    if (isRecord(deps) && PI_HOST_DEPS.some((name) => typeof deps[name] === 'string')) return true
  }
  return false
}

function packageNameOf(pkg: AnyRecord, fallback: string): string {
  const name = stringValue(pkg['name'])
  if (name) return name
  const piManifest = pkg['pi']
  if (isRecord(piManifest)) {
    const n = stringValue(piManifest['name'])
    if (n) return n
  }
  return fallback
}

async function scanPiPackages(dir: string): Promise<PiPackage[]> {
  if (!dir || !existsSync(dir)) return []
  const out: PiPackage[] = []
  const seenDirs = new Set<string>()
  const consider = async (packageDir: string, fallbackName: string) => {
    const abs = path.resolve(packageDir)
    if (seenDirs.has(abs)) return
    seenDirs.add(abs)
    const pkg = await readJsonFile(path.join(abs, 'package.json'))
    if (!isPiPackage(pkg)) return
    out.push({ name: packageNameOf(pkg, fallbackName), dir: abs, pkg })
  }
  let topEntries: Dirent[] = []
  try {
    topEntries = await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  for (const entry of topEntries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory() && entry.name !== 'node_modules') await consider(full, entry.name)
    if (entry.isDirectory() && entry.name === 'node_modules') {
      let nmEntries: Dirent[] = []
      try {
        nmEntries = await readdir(full, { withFileTypes: true })
      } catch {
        continue
      }
      for (const nm of nmEntries) {
        if (nm.name.startsWith('.')) continue
        if (nm.name.startsWith('@') && nm.isDirectory()) {
          let scopeEntries: Dirent[] = []
          try {
            scopeEntries = await readdir(path.join(full, nm.name), { withFileTypes: true })
          } catch {
            continue
          }
          for (const scoped of scopeEntries) {
            if (scoped.isDirectory())
              await consider(path.join(full, nm.name, scoped.name), `${nm.name}/${scoped.name}`)
          }
        } else if (nm.isDirectory()) {
          await consider(path.join(full, nm.name), nm.name)
        }
      }
    }
  }
  return out
}

function resolveExtensionFile(base: string): string | null {
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.mjs`,
    `${base}.js`,
    `${base}.cjs`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.mjs'),
    path.join(base, 'index.js'),
    path.join(base, 'index.cjs'),
  ]
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    } catch {
      // ignore
    }
  }
  return null
}

async function extensionEntriesOf(pkg: PiPackage): Promise<string[]> {
  const manifest = pkg.pkg['pi']
  if (isRecord(manifest) && Array.isArray(manifest['extensions'])) {
    const out: string[] = []
    for (const raw of manifest['extensions']) {
      if (typeof raw !== 'string' || !raw.trim()) continue
      const resolved = resolveExtensionFile(path.resolve(pkg.dir, raw.trim()))
      if (resolved) out.push(resolved)
    }
    if (out.length > 0) return out
  }
  const conventionalDir = path.join(pkg.dir, 'extensions')
  if (existsSync(conventionalDir)) {
    const out: string[] = []
    const walk = async (dir: string): Promise<void> => {
      let entries: Dirent[] = []
      try {
        entries = await readdir(dir, { withFileTypes: true })
      } catch {
        return
      }
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) await walk(full)
        else if (/\.(ts|mjs|js|cjs)$/.test(entry.name) && !entry.name.endsWith('.d.ts'))
          out.push(full)
      }
    }
    await walk(conventionalDir)
    if (out.length > 0) return out
  }
  for (const field of ['main', 'module']) {
    const raw = stringValue(pkg.pkg[field])
    if (raw) {
      const resolved = resolveExtensionFile(path.resolve(pkg.dir, raw))
      if (resolved) return [resolved]
    }
  }
  for (const candidate of ['index.ts', 'index.mjs', 'index.js', 'index.cjs']) {
    const full = path.join(pkg.dir, candidate)
    if (existsSync(full)) return [full]
  }
  return []
}

function modelViewOf(raw: unknown): PiModelView | null {
  if (!isRecord(raw)) {
    if (typeof raw === 'string' && raw.trim()) {
      return { id: raw.trim(), name: raw.trim(), input: ['text'] }
    }
    return null
  }
  const id = stringValue(raw['id']) || stringValue(raw['name'])
  if (!id) return null
  return {
    id,
    name: stringValue(raw['name']) || id,
    ...(stringValue(raw['api']) ? { api: stringValue(raw['api']) } : {}),
    ...(typeof raw['reasoning'] === 'boolean' ? { reasoning: raw['reasoning'] } : {}),
    input: stringArray(raw['input']).length > 0 ? stringArray(raw['input']) : ['text'],
    ...(typeof raw['contextWindow'] === 'number' ? { contextWindow: raw['contextWindow'] } : {}),
    ...(typeof raw['maxTokens'] === 'number' ? { maxTokens: raw['maxTokens'] } : {}),
  }
}

function modelsFromResult(raw: unknown): AnyRecord[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw['models'])
      ? raw['models']
      : isRecord(raw) && Array.isArray(raw['data'])
        ? raw['data']
        : []
  return list
    .map((item) => {
      if (typeof item === 'string') return { id: item, name: item }
      if (!isRecord(item)) return null
      const id = stringValue(item['id']) || stringValue(item['name'])
      return id ? { ...item, id: item['id'] ? item['id'] : id } : null
    })
    .filter((x): x is AnyRecord => x !== null)
}

function parseHeaders(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {}
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') out[key] = value
  }
  return out
}

function parseOAuth(raw: unknown): OAuthHooks | undefined {
  if (!isRecord(raw)) return undefined
  const login =
    typeof raw['login'] === 'function' ? (raw['login'] as OAuthHooks['login']) : undefined
  const refreshToken =
    typeof raw['refreshToken'] === 'function'
      ? (raw['refreshToken'] as OAuthHooks['refreshToken'])
      : undefined
  const getApiKey =
    typeof raw['getApiKey'] === 'function'
      ? (raw['getApiKey'] as OAuthHooks['getApiKey'])
      : undefined
  if (!login && !refreshToken && !getApiKey) return undefined
  return {
    ...(stringValue(raw['name']) ? { name: stringValue(raw['name']) } : {}),
    ...(login ? { login } : {}),
    ...(refreshToken ? { refreshToken } : {}),
    ...(getApiKey ? { getApiKey } : {}),
  }
}

function parseNativeAuth(raw: unknown): NativeAuthHooks | undefined {
  if (!isRecord(raw)) return undefined
  const out: NativeAuthHooks = {}
  if (isRecord(raw['apiKey'])) out.apiKey = parseOAuth(raw['apiKey'])
  if (isRecord(raw['oauth'])) out.oauth = parseOAuth(raw['oauth'])
  if (typeof raw['resolve'] === 'function')
    out.resolve = raw['resolve'] as NativeAuthHooks['resolve']
  if (!out.apiKey && !out.oauth && !out.resolve) return undefined
  return out
}

function apiLabelOf(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (isRecord(raw)) {
    const label = stringValue(raw['id']) || stringValue(raw['name']) || stringValue(raw['api'])
    if (label) return label
  }
  return 'openai-completions'
}

function buildRuntime(
  plugin: PiPackage,
  id: string,
  config: AnyRecord,
  fallbackPluginName?: string,
): ProviderRuntime | null {
  const normalizedId = id.trim()
  if (!normalizedId) return null
  const models = modelsFromResult(config['models'])
  const oauth = parseOAuth(config['oauth'])
  const auth = parseNativeAuth(config['auth'])
  const refreshModels =
    typeof config['refreshModels'] === 'function'
      ? (config['refreshModels'] as ProviderRuntime['refreshModels'])
      : undefined
  const getModels =
    typeof config['getModels'] === 'function'
      ? (config['getModels'] as ProviderRuntime['getModels'])
      : undefined
  const streamSimple =
    typeof config['streamSimple'] === 'function'
      ? (config['streamSimple'] as ProviderRuntime['streamSimple'])
      : undefined
  const stream =
    typeof config['stream'] === 'function'
      ? (config['stream'] as ProviderRuntime['stream'])
      : undefined
  return {
    id: normalizedId,
    name: stringValue(config['name']) || normalizedId,
    plugin: fallbackPluginName ?? plugin.name,
    pluginDir: plugin.dir,
    baseUrl: stringValue(config['baseUrl']),
    api: apiLabelOf(config['api'] ?? models[0]?.['api'] ?? undefined),
    ...(typeof config['apiKey'] === 'string' ? { apiKey: config['apiKey'] } : {}),
    headers: parseHeaders(config['headers']),
    models,
    ...(oauth ? { oauth } : {}),
    ...(auth ? { auth } : {}),
    ...(refreshModels ? { refreshModels } : {}),
    ...(getModels ? { getModels } : {}),
    ...(streamSimple ? { streamSimple } : {}),
    ...(stream ? { stream } : {}),
    raw: config,
  }
}

function reserveProviderId(map: Map<string, ProviderRuntime>, id: string): string {
  if (!map.has(id)) return id
  let candidate = `${id}-plugin`
  let n = 2
  while (map.has(candidate)) {
    candidate = `${id}-plugin-${n}`
    n += 1
  }
  return candidate
}

function registerRuntime(map: Map<string, ProviderRuntime>, runtime: ProviderRuntime | null): void {
  if (!runtime) return
  runtime.id = reserveProviderId(map, runtime.id)
  map.set(runtime.id, runtime)
}

function createFakePi(plugin: PiPackage, map: Map<string, ProviderRuntime>): unknown {
  const noop = (): void => undefined
  const target: AnyRecord = {
    registerProvider: (nameOrProvider: unknown, config?: unknown): void => {
      if (typeof nameOrProvider === 'string') {
        registerRuntime(map, buildRuntime(plugin, nameOrProvider, isRecord(config) ? config : {}))
        return
      }
      if (!isRecord(nameOrProvider)) return
      const obj = nameOrProvider
      const id = stringValue(obj['id']) || stringValue(obj['name'])
      if (!id) return
      registerRuntime(map, buildRuntime(plugin, id, obj))
    },
    registerTool: noop,
    registerCommand: noop,
    registerShortcut: noop,
    registerFlag: noop,
    registerMessageRenderer: noop,
    registerEntryRenderer: noop,
    on: noop,
    setActiveTools: noop,
    setModel: noop,
    setThinkingLevel: noop,
    appendEntry: noop,
    sendUserMessage: noop,
    sendMessage: noop,
  }
  return new Proxy(target, {
    get(t, prop) {
      if (prop in t) return t[prop as string]
      return noop
    },
  })
}

async function loadRegistry(): Promise<void> {
  const dir = resolvePluginDir()
  const packages = await scanPiPackages(dir)
  const map = new Map<string, ProviderRuntime>()
  const errors: { plugin: string; error: string }[] = []
  for (const pkg of packages) {
    const entries = await extensionEntriesOf(pkg)
    if (entries.length === 0) {
      errors.push({
        plugin: pkg.name,
        error: '没有找到扩展入口（pi.extensions / extensions/ / main）',
      })
      continue
    }
    for (const entry of entries) {
      try {
        const mtime = (await stat(entry)).mtimeMs
        const modUrl = `${pathToFileURL(entry).href}?t=${Math.trunc(mtime)}`
        const mod = (await import(modUrl)) as AnyRecord
        const factory = typeof mod['default'] === 'function' ? mod['default'] : null
        const piApi = createFakePi(pkg, map)
        if (factory) {
          await (factory as (api: unknown) => unknown)(piApi)
        } else if (isRecord(mod['default']) && typeof mod['default']['default'] === 'function') {
          await (mod['default']['default'] as (api: unknown) => unknown)(piApi)
        } else if (typeof mod['registerProvider'] === 'function') {
          await (mod['registerProvider'] as (api: unknown) => unknown)(piApi)
        } else if (Object.keys(mod).length > 0 && typeof mod['default'] !== 'object') {
          errors.push({ plugin: pkg.name, error: '扩展模块没有默认导出函数' })
        } else {
          errors.push({ plugin: pkg.name, error: '扩展模块没有默认导出函数' })
        }
      } catch (e) {
        errors.push({
          plugin: pkg.name,
          error: `加载 ${path.relative(dir, entry)} 失败：${errorText(e)}`,
        })
      }
    }
  }
  registry = map
  registryErrors = errors
}

async function ensureRegistry(): Promise<Map<string, ProviderRuntime>> {
  if (!registry) await loadRegistry()
  return registry ?? new Map()
}

function normalizeStoredCredentials(raw: unknown): AnyRecord | null {
  if (typeof raw === 'string' && raw.trim()) return { type: 'api_key', key: raw.trim() }
  if (!isRecord(raw)) return null
  if (
    stringValue(raw['type']) === 'api_key' ||
    typeof raw['key'] === 'string' ||
    typeof raw['apiKey'] === 'string'
  ) {
    const key = stringValue(raw['key']) || stringValue(raw['apiKey'])
    if (!key) return null
    return { ...raw, type: 'api_key', key }
  }
  const access =
    stringValue(raw['access']) || stringValue(raw['token']) || stringValue(raw['apiKey'])
  if (access) {
    return {
      ...raw,
      type: 'oauth',
      access,
      ...(typeof raw['expires'] === 'number' ? { expires: raw['expires'] } : {}),
    }
  }
  return null
}

function credentialKeyFrom(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim()
  if (!isRecord(raw)) return ''
  const direct = stringValue(raw['key']) || stringValue(raw['apiKey']) || stringValue(raw['access'])
  if (direct) return direct
  if (isRecord(raw['auth'])) {
    return (
      stringValue(raw['auth']['apiKey']) ||
      stringValue(raw['auth']['key']) ||
      stringValue(raw['auth']['access'])
    )
  }
  return ''
}

interface ResolvedKey {
  key?: string
  source: PiProviderView['authMethod']
}

async function resolveRuntimeApiKey(
  runtime: ProviderRuntime,
  options: { allowRefresh?: boolean; signal?: AbortSignal } = {},
): Promise<ResolvedKey> {
  const storedMap = await readStoredAuth()
  let cred = normalizeStoredCredentials(storedMap[runtime.id])
  if (cred) {
    if (cred['type'] === 'oauth' && options.allowRefresh !== false) {
      const expires = typeof cred['expires'] === 'number' ? cred['expires'] : 0
      const refresh = runtime.auth?.oauth?.refreshToken ?? runtime.oauth?.refreshToken
      if (
        expires > 0 &&
        expires <= Date.now() + 60_000 &&
        typeof cred['refresh'] === 'string' &&
        refresh
      ) {
        try {
          const refreshed = normalizeStoredCredentials(await refresh(cred, options.signal))
          if (refreshed) {
            cred = refreshed
            await writeStoredAuth({ ...storedMap, [runtime.id]: cred })
          }
        } catch {
          // 刷新失败沿用旧凭据，交给上游返回 401
        }
      }
    }
    let key = ''
    if (runtime.auth?.oauth?.getApiKey) key = runtime.auth.oauth.getApiKey(cred) ?? ''
    else if (runtime.oauth?.getApiKey) key = runtime.oauth.getApiKey(cred) ?? ''
    else if (runtime.auth?.apiKey?.resolve) {
      const resolved = await runtime.auth.apiKey.resolve({
        credential: cred,
        ...(options.signal ? { signal: options.signal } : {}),
      })
      key = credentialKeyFrom(resolved)
    } else if (runtime.auth?.resolve) {
      const resolved = await runtime.auth.resolve({
        credential: cred,
        ...(options.signal ? { signal: options.signal } : {}),
      })
      key = credentialKeyFrom(resolved)
    }
    if (!key) key = credentialKeyFrom(cred)
    if (key) return { key, source: 'stored' }
  }
  if (runtime.apiKey) {
    const key = await resolveApiKeyLiteral(runtime.apiKey)
    if (key) return { key, source: 'config' }
  }
  if (process.env[`${runtime.id.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`]) {
    return {
      key: process.env[`${runtime.id.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`],
      source: 'env',
    }
  }
  return { source: 'none' }
}

function toProviderView(runtime: ProviderRuntime, resolved: ResolvedKey): PiProviderView {
  const oauthName = runtime.oauth?.name ?? runtime.auth?.oauth?.name ?? runtime.auth?.apiKey?.name
  return {
    id: runtime.id,
    name: runtime.name,
    plugin: runtime.plugin,
    baseUrl: runtime.baseUrl,
    api: runtime.api,
    models: runtime.models.map(modelViewOf).filter((x): x is PiModelView => x !== null),
    modelCount: runtime.models.length,
    signedIn: !!resolved.key,
    authMethod: resolved.source,
    ...(oauthName ? { oauthName } : {}),
    supportsRefreshModels: !!(runtime.refreshModels || runtime.getModels),
    nativeStream: !!(runtime.streamSimple || runtime.stream),
  }
}

/** 重新扫描插件目录并加载 pi 包，返回 Provider 视图列表与加载错误（不包含任何 Key/Token）。 */
export async function listPiProviders(
  options: { reload?: boolean } = {},
): Promise<PiProviderListResult> {
  if (options.reload) await loadRegistry()
  const map = await ensureRegistry()
  const providers: PiProviderView[] = []
  for (const runtime of [...map.values()].sort((a, b) => a.id.localeCompare(b.id))) {
    const resolved = await resolveRuntimeApiKey(runtime, { allowRefresh: false })
    providers.push(toProviderView(runtime, resolved))
  }
  return { providers, errors: [...registryErrors] }
}

/** 网关模型目录里对外暴露的 pi 插件模型 ID：`pi/<provider>/<model>`（模型 ID 本身可含 `/`）。 */
export function piGatewayModelId(providerId: string, modelId: string): string {
  return `pi/${providerId}/${modelId}`
}

/** 列出 pi 插件 Provider 的网关目录条目（/v1/models 用；读取失败不抛错）。 */
export async function listPiGatewayModels(
  now = Date.now(),
): Promise<Array<Record<string, unknown>>> {
  try {
    const { providers } = await listPiProviders()
    const created = Math.floor(now / 1000)
    return providers.flatMap((provider) =>
      provider.models.map((model) => ({
        id: piGatewayModelId(provider.id, model.id),
        object: 'model',
        created,
        owned_by: `pi:${provider.id}`,
        available: true,
        x_pi_provider: provider.id,
        x_pi_model: model.id,
        ...(model.api ? { x_pi_api: model.api } : {}),
        ...(model.contextWindow !== undefined ? { context_length: model.contextWindow } : {}),
        ...(model.maxTokens !== undefined ? { max_output_tokens: model.maxTokens } : {}),
        ...(model.reasoning !== undefined ? { reasoning: model.reasoning } : {}),
        ...(model.input.length > 0 ? { input_modalities: model.input } : {}),
      })),
    )
  } catch {
    return []
  }
}

/** 清空 pi 插件运行时缓存（刷新/单测用）。 */
export function clearPiPluginCache(): void {
  registry = null
  registryErrors = []
  pendingLogins.clear()
}

async function runtimeOf(providerId: string): Promise<ProviderRuntime> {
  const map = await ensureRegistry()
  const runtime = map.get(providerId)
  if (!runtime) throw new Error(`未找到 pi Provider：${providerId}`)
  return runtime
}

function refreshContext(publishRef: { value?: unknown }, timeoutMs: number): AnyRecord {
  return {
    signal: AbortSignal.timeout(timeoutMs),
    publish: (data: unknown) => {
      publishRef.value = data
    },
  }
}

/** 调用 Provider 的 refreshModels / getModels 刷新模型列表并写回内存注册表。 */
export async function refreshPiProviderModels(
  providerId: string,
  options: { timeoutMs?: number } = {},
): Promise<PiModelView[]> {
  const runtime = await runtimeOf(providerId)
  const fn = runtime.refreshModels ?? runtime.getModels
  if (!fn) throw new Error(`Provider ${providerId} 不支持刷新模型列表`)
  const publishRef: { value?: unknown } = {}
  const raw = await fn(refreshContext(publishRef, options.timeoutMs ?? 20_000))
  const models = modelsFromResult(raw)
  if (models.length > 0) runtime.models = models
  return runtime.models.map(modelViewOf).filter((x): x is PiModelView => x !== null)
}

function snapshotOf(pending: PendingLogin): PiLoginSnapshot {
  if (pending.state === 'done') {
    if (pending.result?.ok) {
      return {
        providerId: pending.providerId,
        status: 'done',
        ...(pending.auth ? { auth: pending.auth } : {}),
      }
    }
    return {
      providerId: pending.providerId,
      status: 'error',
      error: pending.result?.error ?? '登录失败',
    }
  }
  return {
    providerId: pending.providerId,
    status: pending.state,
    ...(pending.prompt ? { prompt: pending.prompt } : {}),
    ...(pending.auth ? { auth: pending.auth } : {}),
  }
}

function normalizePrompt(raw: unknown): PiLoginPrompt {
  const rec = isRecord(raw) ? raw : {}
  const message = stringValue(rec['message']) || '请输入'
  const placeholder = stringValue(rec['placeholder'])
  const typeRaw = stringValue(rec['type'])
  const type: PiLoginPrompt['type'] =
    typeRaw === 'password' || typeRaw === 'secret'
      ? 'password'
      : typeRaw === 'select'
        ? 'select'
        : 'text'
  const options = Array.isArray(rec['options'])
    ? rec['options']
        .map((opt) => {
          if (typeof opt === 'string') return { label: opt, value: opt }
          if (isRecord(opt)) {
            const label = stringValue(opt['label']) || stringValue(opt['value'])
            const value = stringValue(opt['value']) || label
            return label ? { label, value } : null
          }
          return null
        })
        .filter((x): x is { label: string; value: string } => x !== null)
    : undefined
  return {
    message,
    ...(placeholder ? { placeholder } : {}),
    type,
    ...(options && options.length > 0 ? { options } : {}),
  }
}

function loginCallbacksOf(pending: PendingLogin): AnyRecord {
  const prompt = (raw: unknown): Promise<string> =>
    new Promise<string>((resolve) => {
      pending.state = 'prompt'
      pending.prompt = normalizePrompt(raw)
      pending.resolvePrompt = (value: string) => {
        pending.prompt = undefined
        pending.resolvePrompt = undefined
        pending.state = 'pending'
        resolve(value)
      }
    })
  return {
    onAuth: (info: unknown): void => {
      if (isRecord(info)) {
        pending.auth = {
          ...(stringValue(info['url']) ? { url: stringValue(info['url']) } : {}),
          ...(stringValue(info['instructions'])
            ? { instructions: stringValue(info['instructions']) }
            : {}),
          ...(stringValue(info['method']) ? { method: stringValue(info['method']) } : {}),
        }
      }
    },
    onPrompt: prompt,
    prompt,
    onProgress: (): void => undefined,
    onManualCodeInput: prompt,
  }
}

async function saveLoginCredential(providerId: string, raw: unknown): Promise<void> {
  const normalized = normalizeStoredCredentials(raw)
  if (!normalized) throw new Error('插件返回的登录凭据为空')
  const map = await readStoredAuth()
  map[providerId] = { ...normalized, updatedAt: new Date().toISOString() }
  await writeStoredAuth(map)
}

function loginRunnerOf(
  runtime: ProviderRuntime,
): ((callbacks: AnyRecord) => Promise<unknown>) | null {
  if (runtime.oauth?.login) return (cb) => runtime.oauth!.login!(cb)
  if (runtime.auth?.oauth?.login) return (cb) => runtime.auth!.oauth!.login!(cb)
  if (runtime.auth?.apiKey?.login) return (cb) => runtime.auth!.apiKey!.login!(cb)
  return null
}

async function awaitLoginTick(pending: PendingLogin): Promise<void> {
  if (!pending.loginPromise) return
  await Promise.race([
    pending.loginPromise.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 60)),
  ])
}

/** 开始 pi Provider 登录：立即返回需要回答的问题或授权链接；没有交互的 API Key 登录会直接完成。 */
export async function startPiLogin(providerId: string): Promise<PiLoginSnapshot> {
  const runtime = await runtimeOf(providerId)
  const runner = loginRunnerOf(runtime)
  if (!runner) {
    throw new Error('该 Provider 不支持交互登录（可通过 apiKey 环境变量或配置提供 Key）')
  }
  const existing = pendingLogins.get(providerId)
  if (existing && existing.state !== 'done') return snapshotOf(existing)
  const pending: PendingLogin = { providerId, state: 'pending' }
  pendingLogins.set(providerId, pending)
  const callbacks = loginCallbacksOf(pending)
  pending.loginPromise = (async () => {
    try {
      const raw = await runner(callbacks)
      await saveLoginCredential(providerId, raw)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: errorText(e) }
    }
  })()
  void pending.loginPromise.then((result) => {
    pending.result = result
    pending.state = 'done'
    pending.prompt = undefined
    pending.resolvePrompt = undefined
  })
  await awaitLoginTick(pending)
  return snapshotOf(pending)
}

/** 提交登录问题的答案，继续流程直到完成、出错或出现下一个问题。 */
export async function completePiLogin(
  providerId: string,
  answer: string,
): Promise<PiLoginSnapshot> {
  const pending = pendingLogins.get(providerId)
  if (!pending) throw new Error('没有进行中的登录流程')
  if (pending.state === 'done') return snapshotOf(pending)
  if (!pending.resolvePrompt) {
    await awaitLoginTick(pending)
    return snapshotOf(pending)
  }
  pending.resolvePrompt(answer)
  await awaitLoginTick(pending)
  return snapshotOf(pending)
}

/** 查询进行中的登录快照。 */
export function getPiLoginStatus(providerId: string): PiLoginSnapshot | null {
  const pending = pendingLogins.get(providerId)
  return pending ? snapshotOf(pending) : null
}

/** 退出登录：删除 pi/auth.json 中该 Provider 的凭据。 */
export async function logoutPiProvider(providerId: string): Promise<{ removed: boolean }> {
  const map = await readStoredAuth()
  if (!(providerId in map)) return { removed: false }
  delete map[providerId]
  await writeStoredAuth(map)
  return { removed: true }
}

function joinApiUrl(baseUrl: string, suffix: string): string {
  const base = baseUrl.replace(/\/+$/, '')
  if (!base) return ''
  if (base.endsWith(suffix)) return base
  if (suffix.startsWith('/v1/') && base.endsWith('/v1')) return `${base}${suffix.slice(3)}`
  return `${base}${suffix}`
}

function headersForRuntime(
  runtime: ProviderRuntime,
  apiKey: string | undefined,
  api: string,
): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (runtime.headers) {
    for (const [k, v] of Object.entries(runtime.headers)) headers[k] = interpolateString(v)
  }
  if (apiKey) {
    if (api.includes('anthropic')) {
      headers['x-api-key'] = apiKey
      headers['anthropic-version'] = headers['anthropic-version'] ?? '2023-06-01'
      headers['authorization'] = headers['authorization'] ?? `Bearer ${apiKey}`
    } else {
      headers['authorization'] = headers['authorization'] ?? `Bearer ${apiKey}`
    }
  }
  return headers
}

async function readResponseBody(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function findModel(runtime: ProviderRuntime, modelId: string | undefined): AnyRecord | undefined {
  if (modelId) {
    const exact = runtime.models.find((m) => stringValue(m['id']) === modelId)
    if (exact) return exact
  }
  return runtime.models[0]
}

/** 向 pi Provider 发起请求：优先原生 streamSimple/stream，否则按 api 转发 HTTP。 */
export async function callPiProvider(
  providerId: string,
  options: {
    model?: string
    payload?: Record<string, unknown>
    fetchImpl?: typeof fetch
    timeoutMs?: number
    signal?: AbortSignal
  } = {},
): Promise<PiForwardResult> {
  const runtime = await runtimeOf(providerId)
  const resolved = await resolveRuntimeApiKey(runtime, {
    allowRefresh: true,
    ...(options.signal ? { signal: options.signal } : {}),
  })
  const modelRaw = findModel(runtime, options.model)
  const modelId = options.model ?? stringValue(modelRaw?.['id'])
  const nativeFn = runtime.streamSimple ?? runtime.stream
  if (nativeFn) {
    const model = {
      ...(modelRaw ?? { id: modelId }),
      id: modelId,
      name: stringValue(modelRaw?.['name']) || modelId,
      provider: runtime.id,
      api: runtime.api,
      baseUrl: stringValue(modelRaw?.['baseUrl']) || runtime.baseUrl,
    }
    const context = options.payload ?? {}
    const result = await nativeFn(model, context, {
      ...(resolved.key ? { apiKey: resolved.key } : {}),
      headers: headersForRuntime(runtime, resolved.key, runtime.api),
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
    })
    if (result instanceof Response) {
      return {
        provider: runtime.id,
        model: modelId,
        api: runtime.api,
        status: result.status,
        ok: result.ok,
        body: await readResponseBody(result),
        contentType: result.headers.get('content-type') ?? '',
        native: true,
      }
    }
    return {
      provider: runtime.id,
      model: modelId,
      api: runtime.api,
      status: 200,
      ok: true,
      body: result ?? null,
      native: true,
    }
  }
  if (!runtime.baseUrl) throw new Error(`Provider ${providerId} 没有 baseUrl，无法转发请求`)
  const api = runtime.api
  const suffix = api.includes('anthropic')
    ? '/v1/messages'
    : api.includes('responses')
      ? '/responses'
      : '/chat/completions'
  const url = joinApiUrl(runtime.baseUrl, suffix)
  const payload: Record<string, unknown> = { ...(options.payload ?? {}) }
  if (!payload['model'] && modelId) payload['model'] = modelId
  const fetchImpl = options.fetchImpl ?? fetch
  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? 120_000
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (options.signal) {
    if (options.signal.aborted) controller.abort()
    else options.signal.addEventListener('abort', () => controller.abort(), { once: true })
  }
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: headersForRuntime(runtime, resolved.key, api),
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const body = await readResponseBody(res)
    return {
      provider: runtime.id,
      model: modelId,
      api,
      status: res.status,
      ok: res.ok,
      body,
      contentType: res.headers.get('content-type') ?? '',
      native: false,
    }
  } finally {
    clearTimeout(timer)
  }
}

/** 用最小请求测试 Provider 连通性；成功返回上游原始回复。 */
export async function testPiProvider(
  providerId: string,
  options: { model?: string; prompt?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<PiForwardResult> {
  const runtime = await runtimeOf(providerId)
  const modelRaw = findModel(runtime, options.model)
  const model = options.model ?? stringValue(modelRaw?.['id'])
  const prompt = options.prompt?.trim() || 'ping'
  const api = stringValue(modelRaw?.['api']) || runtime.api
  const payload: Record<string, unknown> = api.includes('responses')
    ? { model, input: prompt, max_output_tokens: 32 }
    : api.includes('anthropic')
      ? { model, max_tokens: 32, messages: [{ role: 'user', content: prompt }] }
      : { model, max_tokens: 32, messages: [{ role: 'user', content: prompt }] }
  return callPiProvider(providerId, {
    ...(model ? { model } : {}),
    payload,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
  })
}
