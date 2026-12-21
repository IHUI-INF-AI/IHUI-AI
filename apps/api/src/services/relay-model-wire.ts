// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 模型上游名映射（model wire，2026-12-21 第 176 批）。
 *
 * 同一个模型在客户端用平台名（如 `relay-b/model-2`），发给厂商时可能需要另一个名字
 * （如 `vendor-c/model-2-preview`）。配置按 Provider 规则（可带 `*` 占位）与模型单独规则保存，
 * 模型单独规则优先；只影响发往上游请求体里的 `model`，不改客户端感知的模型名与计费口径。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export interface ModelWireConfig {
  version: 1
  providers: Record<string, string>
  models: Record<string, string>
}

export interface WireResolution {
  model: string
  source: 'model' | 'provider' | 'default'
  providerRule?: string
}

export class ModelWireError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'ModelWireError'
    this.statusCode = statusCode
    this.code = code
  }
}

const MAX_KEY = 200
const MAX_TARGET = 240

function wirePath(): string {
  return (
    process.env.IHUI_RELAY_MODEL_WIRE_CONFIG?.trim() ||
    join(homedir(), '.ihui-relay', 'model-wire.json')
  )
}

function emptyConfig(): ModelWireConfig {
  return { version: 1, providers: {}, models: {} }
}

function stringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v !== 'string') continue
    const key = k.trim()
    const target = v.trim()
    if (key && target) out[key] = target
  }
  return out
}

function normalizeConfig(parsed: unknown): ModelWireConfig {
  const obj =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  return {
    version: 1,
    providers: stringMap(obj.providers),
    models: stringMap(obj.models),
  }
}

interface CacheEntry {
  path: string
  mtimeMs: number
  size: number
  config: ModelWireConfig
}
let cache: CacheEntry | null = null

/** 读取配置文件；文件损坏时返回空配置而不是让网关请求崩掉（写接口会先拒绝坏文件）。 */
export function readModelWireConfig(): ModelWireConfig {
  const file = wirePath()
  try {
    if (!existsSync(file)) {
      cache = { path: file, mtimeMs: -1, size: -1, config: emptyConfig() }
      return cache.config
    }
    const st = statSync(file)
    if (cache && cache.path === file && cache.mtimeMs === st.mtimeMs && cache.size === st.size) {
      return cache.config
    }
    const config = normalizeConfig(JSON.parse(readFileSync(file, 'utf8')))
    cache = { path: file, mtimeMs: st.mtimeMs, size: st.size, config }
    return config
  } catch {
    return emptyConfig()
  }
}

function writeConfigFile(config: ModelWireConfig): void {
  const file = wirePath()
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
  cache = null
}

function validateTarget(raw: unknown, label: string): string {
  if (typeof raw !== 'string') {
    throw new ModelWireError(`${label}必须是字符串`, 400, 'invalid_model_wire')
  }
  const value = raw.trim()
  if (!value) throw new ModelWireError(`${label}不能为空`, 400, 'invalid_model_wire')
  if (value.length > MAX_TARGET) {
    throw new ModelWireError(`${label}过长（最多 ${MAX_TARGET} 字）`, 400, 'invalid_model_wire')
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new ModelWireError(`${label}包含控制字符`, 400, 'invalid_model_wire')
  }
  return value
}

function validateProvider(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value || value.length > 80) {
    throw new ModelWireError('Provider 标识不合法', 400, 'invalid_model_wire')
  }
  if (/[\s\u0000-\u001f\u007f/]/.test(value)) {
    throw new ModelWireError('Provider 标识不能含空白、斜杠或控制字符', 400, 'invalid_model_wire')
  }
  return value
}

function validateModelKey(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value || value.length > MAX_KEY) {
    throw new ModelWireError(`模型标识不合法（最多 ${MAX_KEY} 字）`, 400, 'invalid_model_wire')
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new ModelWireError('模型标识包含控制字符', 400, 'invalid_model_wire')
  }
  return value
}

function findCaseInsensitive(map: Record<string, string>, key: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(map, key)) return map[key]
  const lower = key.toLowerCase()
  for (const [k, v] of Object.entries(map)) {
    if (k.toLowerCase() === lower) return v
  }
  return undefined
}

/** 把模板里的 `*` 换成裸模型名；没有 `*` 则整串作为固定厂商名。 */
export function applyWireTemplate(template: string, bareModel: string): string {
  const tpl = template.trim()
  if (!tpl) return bareModel
  return tpl.includes('*') ? tpl.split('*').join(bareModel) : tpl
}

function bareModelOf(provider: string, model: string): string {
  const p = provider.trim()
  const raw = model.trim()
  if (p && raw.toLowerCase().startsWith(`${p.toLowerCase()}/`)) {
    return raw.slice(p.length + 1)
  }
  return raw
}

/** 纯解析：模型单独规则 > Provider 规则 > 原名。 */
export function resolveWireFromConfig(
  config: ModelWireConfig,
  provider: string,
  model: string,
): WireResolution {
  const p = provider.trim()
  const raw = model.trim()
  if (!raw) return { model: raw, source: 'default' }
  const bare = bareModelOf(p, raw)
  const modelKeys = [...new Set([p && bare ? `${p}/${bare}` : '', raw, bare].filter(Boolean))]
  for (const key of modelKeys) {
    const target = findCaseInsensitive(config.models, key)
    if (target) return { model: applyWireTemplate(target, bare), source: 'model' }
  }
  if (p) {
    const rule = findCaseInsensitive(config.providers, p)
    if (rule) {
      return {
        model: applyWireTemplate(rule, bare),
        source: 'provider',
        providerRule: rule,
      }
    }
  }
  return { model: raw, source: 'default' }
}

/** 网关转发实际调用入口：读当前配置并解析。 */
export function resolveWireModel(provider: string, model: string): WireResolution {
  return resolveWireFromConfig(readModelWireConfig(), provider, model)
}

export function setProviderWire(providerRaw: unknown, targetRaw: unknown): ModelWireConfig {
  const provider = validateProvider(providerRaw)
  const config = readModelWireConfig()
  const existingKey = Object.keys(config.providers).find(
    (k) => k.toLowerCase() === provider.toLowerCase(),
  )
  if (targetRaw === null || targetRaw === undefined || targetRaw === '') {
    if (existingKey) delete config.providers[existingKey]
  } else {
    const target = validateTarget(targetRaw, '映射目标')
    if (existingKey && existingKey !== provider) delete config.providers[existingKey]
    config.providers[provider] = target
  }
  writeConfigFile(config)
  return config
}

export function setModelWire(modelRaw: unknown, targetRaw: unknown): ModelWireConfig {
  const modelKey = validateModelKey(modelRaw)
  const config = readModelWireConfig()
  const normalizedKey = modelKey.includes('/') ? modelKey : modelKey
  const existingKey = Object.keys(config.models).find(
    (k) => k.toLowerCase() === normalizedKey.toLowerCase(),
  )
  if (targetRaw === null || targetRaw === undefined || targetRaw === '') {
    if (existingKey) delete config.models[existingKey]
  } else {
    const target = validateTarget(targetRaw, '映射目标')
    if (existingKey && existingKey !== normalizedKey) delete config.models[existingKey]
    config.models[normalizedKey] = target
  }
  writeConfigFile(config)
  return config
}

/** 面向接口与 CLI 的读取结果：附带一条解析预览，不修改文件。 */
export function describeModelWires(
  provider = '',
  model = '',
): {
  config: ModelWireConfig
  resolution: WireResolution | null
  modelsOwn: string[]
} {
  const config = readModelWireConfig()
  const p = provider.trim()
  const rule = p ? findCaseInsensitive(config.providers, p) : undefined
  const modelsOwn = Object.keys(config.models)
  return {
    config,
    resolution: provider && model ? resolveWireFromConfig(config, provider, model) : null,
    modelsOwn: rule
      ? modelsOwn.filter((key) => !key.toLowerCase().startsWith(`${p.toLowerCase()}/`))
      : modelsOwn,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
