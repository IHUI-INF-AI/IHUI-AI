// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌​​‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌​‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍‌​‌‌​​‌‍‍​‌​​‌‌‌​‍‍​​‌‌‌​​‌​‍‍‌​​‌​‌​‍‌‍​‌‌​‌‌​‍‌⁠
/**
 * Remote magpie 连接（2026-12-21，第 170 批，对标 Magpie Remote magpie）。
 *
 * 把另一台电脑/实例上运行的 Magpie 兼容网关接成 Provider：
 *  - 只接受 https；本机/局域网地址允许 http（与 Magpie 同一口径）；
 *  - 自动探测 `/v1/models`，把远端暴露的模型登记到本机；
 *  - 网关 Key 只发往远端，不回显、不落日志。
 */
import { ensureSafeFetchUrl, safeFetch } from '../utils/ssrf-guard.js'

export class RemoteMagpieError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'RemoteMagpieError'
    this.statusCode = statusCode
    this.code = code
  }
}

export interface RemoteMagpieModel {
  id: string
  name?: string
}

/**
 * 远端 Magpie 的模型命名空间（2026-12-21 第 177 批，对标 Magpie Remote magpie）：
 * 远端 Provider id 为 `office`、远端模型 id 为 `relay-a/claude-sonnet-5` 时，
 * 本机登记为 `office/relay-a/claude-sonnet-5`，避免与本地 Provider 撞名；
 * 已有同名前缀时不重复叠加。
 */
export function namespacedRemoteModelId(remoteId: string, modelId: string): string {
  const prefix = remoteId.trim().replace(/^\/+|\/+$/g, '')
  const id = modelId.trim().replace(/^\/+/g, '')
  if (!prefix) return id
  if (id.toLowerCase() === prefix.toLowerCase()) return prefix
  if (id.toLowerCase().startsWith(`${prefix.toLowerCase()}/`)) return id
  return `${prefix}/${id}`
}

export interface RemoteMagpieDiscovery {
  rootUrl: string
  baseUrl: string
  models: RemoteMagpieModel[]
}

export interface RemoteMagpieDiscoveryDeps {
  fetcher?: typeof safeFetch
  ensureSafe?: typeof ensureSafeFetchUrl
}

function isLocalOrPrivateHost(rawHost: string): boolean {
  const host = rawHost.replace(/^\[/, '').replace(/\]$/, '').toLowerCase()
  if (!host) return false
  if (host === 'localhost' || host === '::1') return true
  if (host.endsWith('.local') || host.endsWith('.lan')) return true
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (v4) {
    const octets = v4.slice(1).map(Number)
    if (octets.some((n) => n > 255)) return false
    const [a = -1, b = -1] = octets
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 192 && b === 168) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 169 && b === 254) return true
    return false
  }
  if (host.includes(':')) {
    return host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')
  }
  return !host.includes('.')
}

/** 规范化远端 Magpie 根地址：允许用户带 /v1，最终统一存根地址。 */
export function normalizeRemoteMagpieRoot(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text) throw new RemoteMagpieError('缺少远程 Magpie 地址', 400, 'remote_magpie_url_required')
  if (text.length > 500)
    throw new RemoteMagpieError('远程 Magpie 地址过长', 400, 'remote_magpie_url_invalid')
  let url: URL
  try {
    url = new URL(text)
  } catch {
    throw new RemoteMagpieError('远程 Magpie 地址不是合法 URL', 400, 'remote_magpie_url_invalid')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new RemoteMagpieError('远程 Magpie 只支持 http/https', 400, 'remote_magpie_url_invalid')
  }
  if (url.username || url.password) {
    throw new RemoteMagpieError(
      '远程 Magpie 地址不能包含用户名或密码',
      400,
      'remote_magpie_url_invalid',
    )
  }
  if (url.search || url.hash) {
    throw new RemoteMagpieError(
      '远程 Magpie 地址不能包含查询参数或片段',
      400,
      'remote_magpie_url_invalid',
    )
  }
  if (url.protocol === 'http:' && !isLocalOrPrivateHost(url.hostname)) {
    throw new RemoteMagpieError(
      '公网远程 Magpie 必须使用 https（仅本机/局域网允许 http）',
      400,
      'remote_magpie_https_required',
    )
  }
  const pathname = url.pathname.replace(/\/+$/, '')
  const rootPath = pathname === '/' ? '' : pathname.replace(/\/v1$/i, '')
  return `${url.origin}${rootPath}`
}

function parseModels(payload: unknown): RemoteMagpieModel[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).data ??
        (payload as Record<string, unknown>).models ??
        [])
      : []
  if (!Array.isArray(rawList)) return []
  const out: RemoteMagpieModel[] = []
  const seen = new Set<string>()
  for (const item of rawList) {
    if (out.length >= 5000) break
    let id = ''
    let name: string | undefined
    if (typeof item === 'string') id = item.trim()
    else if (item && typeof item === 'object') {
      const row = item as Record<string, unknown>
      id = String(row.id ?? row.model ?? '').trim()
      if (typeof row.name === 'string' && row.name.trim()) name = row.name.trim()
    }
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(name && name !== id ? { id, name } : { id })
  }
  return out
}

/** 探测远端 `/v1/models`（网关 Key 只作为 Bearer 发往已校验的远端地址）。 */
export async function discoverRemoteMagpieModels(
  input: { rootUrl: string; apiKey: string },
  deps: RemoteMagpieDiscoveryDeps = {},
): Promise<RemoteMagpieDiscovery> {
  const rootUrl = normalizeRemoteMagpieRoot(input.rootUrl)
  const apiKey = String(input.apiKey ?? '').trim()
  if (!apiKey)
    throw new RemoteMagpieError('缺少远程 Magpie 的网关 Key', 400, 'remote_magpie_key_required')
  const modelsUrl = `${rootUrl}/v1/models`
  const ensureSafe = deps.ensureSafe ?? ensureSafeFetchUrl
  const fetcher = deps.fetcher ?? safeFetch
  try {
    await ensureSafe(modelsUrl, { allowPrivate: true, allowCustomPort: true })
    const response = await fetcher(
      modelsUrl,
      {
        method: 'GET',
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(10000),
      },
      { allowPrivate: true, allowCustomPort: true },
    )
    if (!response.ok) {
      throw new RemoteMagpieError(
        `远程 Magpie 返回 HTTP ${response.status}`,
        502,
        'remote_magpie_unreachable',
      )
    }
    const text = (await response.text()).slice(0, 2 * 1024 * 1024)
    let payload: unknown
    try {
      payload = JSON.parse(text)
    } catch {
      throw new RemoteMagpieError(
        '远程 Magpie 的模型列表不是合法 JSON',
        502,
        'remote_magpie_invalid_response',
      )
    }
    const models = parseModels(payload)
    if (models.length === 0) {
      throw new RemoteMagpieError('远程 Magpie 没有返回可用模型', 502, 'remote_magpie_no_models')
    }
    return { rootUrl, baseUrl: `${rootUrl}/v1`, models }
  } catch (err) {
    if (err instanceof RemoteMagpieError) throw err
    throw new RemoteMagpieError(
      `连接远程 Magpie 失败：${err instanceof Error ? err.message : String(err)}`,
      502,
      'remote_magpie_unreachable',
    )
  }
}

export interface RemoteMagpieQuotaCard {
  id: string
  name: string
  provider: string
  kind: string
  plan: string
  status: string
  remainingPercent: number | null
  usedPercent: number | null
  resetsAt: string | null
  window: string | null
  note: string | null
}

export interface RemoteMagpieQuotas {
  rootUrl: string
  cards: RemoteMagpieQuotaCard[]
}

function asScalarString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 200)
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function asPercent(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return null
  if (num < 0) return 0
  if (num > 100) return 100
  return Math.round(num * 10) / 10
}

function parseQuotaCards(payload: unknown): RemoteMagpieQuotaCard[] {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).cards ??
        (payload as Record<string, unknown>).data ??
        [])
      : []
  if (!Array.isArray(rawList)) return []
  const out: RemoteMagpieQuotaCard[] = []
  const seen = new Set<string>()
  for (const item of rawList) {
    if (out.length >= 200) break
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = asScalarString(row.id) ?? asScalarString(row.key) ?? asScalarString(row.name) ?? ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const windows = Array.isArray(row.windows) ? row.windows : []
    const firstWindow =
      windows[0] && typeof windows[0] === 'object'
        ? (windows[0] as Record<string, unknown>)
        : undefined
    out.push({
      id,
      name: asScalarString(row.name) ?? id,
      provider: asScalarString(row.provider) ?? asScalarString(row.vendor) ?? '',
      kind: asScalarString(row.kind) ?? asScalarString(row.type) ?? '',
      plan: asScalarString(row.plan) ?? '',
      status: asScalarString(row.status) ?? asScalarString(row.state) ?? '',
      remainingPercent:
        asPercent(row.remainingPercent ?? row.remaining_percent ?? row.leftPercent) ?? null,
      usedPercent:
        asPercent(
          row.usedPercent ??
            row.used_percent ??
            (firstWindow ? (firstWindow.usedPercent ?? firstWindow.used_percent) : null),
        ) ?? null,
      resetsAt:
        asScalarString(row.resetsAt ?? row.resets_at ?? row.resetAt ?? row.reset_at) ??
        asScalarString(firstWindow ? (firstWindow.resetsAt ?? firstWindow.resets_at) : null) ??
        null,
      window:
        asScalarString(row.window ?? row.windowLabel ?? row.period) ??
        asScalarString(firstWindow ? (firstWindow.window ?? firstWindow.label) : null) ??
        null,
      note: asScalarString(row.note ?? row.message ?? row.detail) ?? null,
    })
  }
  return out
}

async function remoteJsonRequest(
  url: string,
  apiKey: string,
  init: { method: 'GET' | 'POST'; body?: unknown },
  deps: RemoteMagpieDiscoveryDeps,
): Promise<unknown> {
  const ensureSafe = deps.ensureSafe ?? ensureSafeFetchUrl
  const fetcher = deps.fetcher ?? safeFetch
  try {
    await ensureSafe(url, { allowPrivate: true, allowCustomPort: true })
    const response = await fetcher(
      url,
      {
        method: init.method,
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${apiKey}`,
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        signal: AbortSignal.timeout(10000),
      },
      { allowPrivate: true, allowCustomPort: true },
    )
    if (!response.ok) {
      throw new RemoteMagpieError(
        `远程 Magpie 返回 HTTP ${response.status}`,
        502,
        'remote_magpie_unreachable',
      )
    }
    const text = (await response.text()).slice(0, 2 * 1024 * 1024)
    try {
      return JSON.parse(text)
    } catch {
      throw new RemoteMagpieError(
        '远程 Magpie 的响应不是合法 JSON',
        502,
        'remote_magpie_invalid_response',
      )
    }
  } catch (err) {
    if (err instanceof RemoteMagpieError) throw err
    throw new RemoteMagpieError(
      `连接远程 Magpie 失败：${err instanceof Error ? err.message : String(err)}`,
      502,
      'remote_magpie_unreachable',
    )
  }
}

function requireRemoteApiKey(apiKey: string): string {
  const trimmed = String(apiKey ?? '').trim()
  if (!trimmed)
    throw new RemoteMagpieError('缺少远程 Magpie 的网关 Key', 400, 'remote_magpie_key_required')
  return trimmed
}

/** 读取远端保留的配额卡片（`GET /v1/magpie/quotas/cards`），只保留白名单字段。 */
export async function fetchRemoteMagpieQuotas(
  input: { rootUrl: string; apiKey: string },
  deps: RemoteMagpieDiscoveryDeps = {},
): Promise<RemoteMagpieQuotas> {
  const rootUrl = normalizeRemoteMagpieRoot(input.rootUrl)
  const apiKey = requireRemoteApiKey(input.apiKey)
  const payload = await remoteJsonRequest(
    `${rootUrl}/v1/magpie/quotas/cards`,
    apiKey,
    { method: 'GET' },
    deps,
  )
  return { rootUrl, cards: parseQuotaCards(payload) }
}

export interface RemoteMagpieRoutingGroup {
  slug: string
  displayName?: string
  strategy?: string
  enabled?: boolean
  members: Array<{ model: string; priority?: number; weight?: number }>
}

/**
 * 拉取远端 Magpie 的路由组（2026-12-22 第 179 批，对标 Remote magpie 共享路由组）。
 * 老版本远端没有该接口或返回错误时按空列表处理，不影响连接与模型发现。
 */
export async function discoverRemoteMagpieRoutingGroups(
  input: { rootUrl: string; apiKey: string },
  deps: RemoteMagpieDiscoveryDeps = {},
): Promise<RemoteMagpieRoutingGroup[]> {
  const rootUrl = normalizeRemoteMagpieRoot(input.rootUrl)
  const apiKey = requireRemoteApiKey(input.apiKey)
  let payload: unknown
  try {
    payload = await remoteJsonRequest(
      `${rootUrl}/v1/magpie/routing-groups`,
      apiKey,
      { method: 'GET' },
      deps,
    )
  } catch {
    return []
  }
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).groups ??
        (payload as Record<string, unknown>).data ??
        (payload as Record<string, unknown>).list)
      : null
  if (!Array.isArray(rawList)) return []
  const seen = new Set<string>()
  const out: RemoteMagpieRoutingGroup[] = []
  for (const item of rawList.slice(0, 200)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const obj = item as Record<string, unknown>
    const slug = typeof obj.slug === 'string' ? obj.slug.trim() : ''
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(slug) || seen.has(slug)) continue
    seen.add(slug)
    const members: Array<{ model: string; priority?: number; weight?: number }> = []
    if (Array.isArray(obj.members)) {
      for (const m of obj.members) {
        if (!m || typeof m !== 'object') continue
        const row = m as Record<string, unknown>
        const model = typeof row.model === 'string' ? row.model.trim() : ''
        if (!model) continue
        members.push({
          model,
          ...(typeof row.priority === 'number' ? { priority: Math.trunc(row.priority) } : {}),
          ...(typeof row.weight === 'number' ? { weight: Math.trunc(row.weight) } : {}),
        })
      }
    }
    out.push({
      slug,
      ...(typeof obj.displayName === 'string' && obj.displayName.trim()
        ? { displayName: obj.displayName.trim() }
        : {}),
      ...(typeof obj.strategy === 'string' && obj.strategy.trim()
        ? { strategy: obj.strategy.trim() }
        : {}),
      ...(typeof obj.enabled === 'boolean' ? { enabled: obj.enabled } : {}),
      members,
    })
  }
  return out
}

/** 让远端刷新某张卡片（或全部），随后回读最新配额卡片。 */
export async function refreshRemoteMagpieQuotas(
  input: { rootUrl: string; apiKey: string; cardId?: string },
  deps: RemoteMagpieDiscoveryDeps = {},
): Promise<RemoteMagpieQuotas> {
  const rootUrl = normalizeRemoteMagpieRoot(input.rootUrl)
  const apiKey = requireRemoteApiKey(input.apiKey)
  const cardId = typeof input.cardId === 'string' ? input.cardId.trim() : ''
  if (cardId.length > 200)
    throw new RemoteMagpieError('配额卡片 id 过长', 400, 'remote_magpie_card_id_invalid')
  await remoteJsonRequest(
    `${rootUrl}/v1/magpie/quotas/refresh`,
    apiKey,
    { method: 'POST', body: cardId ? { id: cardId } : {} },
    deps,
  )
  const payload = await remoteJsonRequest(
    `${rootUrl}/v1/magpie/quotas/cards`,
    apiKey,
    { method: 'GET' },
    deps,
  )
  return { rootUrl, cards: parseQuotaCards(payload) }
}
