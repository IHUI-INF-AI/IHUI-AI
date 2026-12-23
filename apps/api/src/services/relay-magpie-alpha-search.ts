// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Codex `web.run` 的 `/v1/alpha/search` 搜索处理（2026-12-23 第 296 批，对标 Magpie `codex_search.go`）。
 *
 * - 供应商设置了 `search=yes`（API Key 接入且启用）时，原请求体原样转发到供应商
 *   Responses 地址下的 `/alpha/search`，成功响应原样返回；
 * - 转发失败（非 2xx / 网络错误 / 地址不合法）时，不结束模型回合，而是用本仓已有
 *   联网搜索兜底，并在工具输出开头说明失败原因；
 * - 没有匹配到自带搜索的供应商时，直接走本仓已有搜索；不能做的打开页面/点击等动作
 *   用 200 的工具输出明确告知模型，不返回会中断回合的错误状态。
 */
import {
  filterNativeRequestHeaders,
  signNativeRequestHeaders,
  type MagpieNativeProtocol,
} from './relay-magpie-native.js'

interface MagpieAlphaQuery {
  q?: unknown
  domains?: unknown
}

interface MagpieAlphaSearchRequest {
  model?: unknown
  commands?: {
    search_query?: unknown
    image_query?: unknown
    open?: unknown
    click?: unknown
    find?: unknown
  }
  search_query?: unknown
  image_query?: unknown
  settings?: { external_web_access?: unknown }
}

export interface MagpieAlphaSearchTarget {
  providerId: string
  providerName: string
  baseUrl: string
  apiKey: string
  protocol: MagpieNativeProtocol
  search: boolean
  disabledModels?: string[]
}

type AlphaSearchOutcome =
  | { kind: 'invalid'; status: number; message: string }
  | {
      kind: 'upstream'
      status: number
      contentType: string
      body: Buffer
      providerId: string
    }
  | {
      kind: 'local'
      status: number
      output: string
      note: string
      providerId?: string
      failureReason?: string
    }

function queryList(raw: unknown): MagpieAlphaQuery[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((x): x is MagpieAlphaQuery => Boolean(x) && typeof x === 'object')
}

/** 把 Codex 的 search_query / image_query 统一成可检索文本（domains 拼成 site:）。 */
export function buildAlphaSearchQueries(body: MagpieAlphaSearchRequest): string[] {
  const commands = body.commands && typeof body.commands === 'object' ? body.commands : {}
  const items = [
    ...queryList(commands.search_query),
    ...queryList(commands.image_query),
    ...queryList(body.search_query),
    ...queryList(body.image_query),
  ]
  const out: string[] = []
  for (const item of items) {
    let text = typeof item.q === 'string' ? item.q.trim() : ''
    if (!text) continue
    if (Array.isArray(item.domains)) {
      for (const d of item.domains) {
        const domain = typeof d === 'string' ? d.trim() : ''
        if (domain) text += ` site:${domain}`
      }
    }
    out.push(text)
  }
  return out
}

/** `/alpha/search` 挂在供应商 Responses 地址下面（例如 https://host/v1 → https://host/v1/alpha/search）。 */
export function buildAlphaSearchUpstreamUrl(baseUrl: string): string | null {
  let base: URL
  try {
    base = new URL(String(baseUrl ?? '').trim())
  } catch {
    return null
  }
  if ((base.protocol !== 'http:' && base.protocol !== 'https:') || !base.host) return null
  const path = base.pathname.replace(/\/+$/, '')
  const prefix = path.endsWith('/responses') ? path.slice(0, -'/responses'.length) : path
  base.pathname = `${prefix}/alpha/search`
  base.search = ''
  base.hash = ''
  return base.toString()
}

function modelOf(body: MagpieAlphaSearchRequest): string {
  return typeof body.model === 'string' ? body.model.trim() : ''
}

function safeParseBody(rawBody: Buffer): MagpieAlphaSearchRequest | null {
  try {
    const parsed: unknown = JSON.parse(rawBody.toString('utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as MagpieAlphaSearchRequest
  } catch {
    return null
  }
}

async function forwardToProvider(
  target: MagpieAlphaSearchTarget,
  rawBody: Buffer,
  incomingHeaders: Record<string, string | string[] | number | undefined>,
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<
  { ok: true; status: number; contentType: string; body: Buffer } | { ok: false; reason: string }
> {
  const url = buildAlphaSearchUpstreamUrl(target.baseUrl)
  if (!url) return { ok: false, reason: 'base URL 无效' }
  const headers = filterNativeRequestHeaders(incomingHeaders)
  headers['content-type'] = 'application/json'
  const signed = signNativeRequestHeaders(headers, target.apiKey, target.protocol)
  let upstream: Response
  try {
    upstream = await fetchImpl(url, {
      method: 'POST',
      headers: signed,
      body: new Uint8Array(rawBody),
      redirect: 'manual',
      signal,
    })
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  }
  let responseBody: Buffer
  try {
    responseBody = Buffer.from(await upstream.arrayBuffer())
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  }
  if (upstream.status < 200 || upstream.status > 299) {
    const snippet = responseBody.toString('utf8', 0, Math.min(responseBody.length, 2048)).trim()
    return {
      ok: false,
      reason: `${upstream.status} ${upstream.statusText}${snippet ? `: ${snippet}` : ''}`,
    }
  }
  const contentType = upstream.headers.get('content-type') || 'application/json'
  return { ok: true, status: upstream.status, contentType, body: responseBody }
}

async function searchLocally(
  queries: string[],
  model: string,
  note: string,
  searchLocal: (query: string) => Promise<string>,
): Promise<AlphaSearchOutcome> {
  if (queries.length === 0) {
    return {
      kind: 'local',
      status: 200,
      note,
      output:
        note +
        `magpie can only search the web for ${model}: give web.run a search_query. Opening, clicking or finding in a page goes to the ChatGPT backend, for a ChatGPT account's model in magpie.`,
    }
  }
  const said: string[] = []
  for (const query of queries) {
    try {
      let found = await searchLocal(query)
      if (!found.trim()) found = '（本次搜索没有返回结果）'
      if (queries.length > 1) found = `Search: ${query}\n${found}`
      said.push(found)
    } catch (err) {
      said.push(
        `magpie couldn't search the web for ${query}: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }
  return { kind: 'local', status: 200, note, output: note + said.join('\n\n') }
}

interface ExecuteAlphaSearchInput {
  rawBody: Buffer
  incomingHeaders?: Record<string, string | string[] | number | undefined>
  /** 单候选（兼容既有调用）；与 targets 同给时以 targets 为准。 */
  target?: MagpieAlphaSearchTarget | null
  /** 路由组按本次请求顺序展开后的候选列表，逐个供应商搜索失败时顺延到下一成员。 */
  targets?: MagpieAlphaSearchTarget[]
  searchLocal: (query: string) => Promise<string>
  fetchImpl?: typeof fetch
  signal?: AbortSignal
}

export async function executeAlphaSearch(
  input: ExecuteAlphaSearchInput,
): Promise<AlphaSearchOutcome> {
  const body = safeParseBody(input.rawBody)
  if (!body) {
    return {
      kind: 'invalid',
      status: 400,
      message: "magpie couldn't read the web search request: 请求体不是合法 JSON 对象",
    }
  }
  const model = modelOf(body)
  if (!model) {
    return { kind: 'invalid', status: 400, message: 'the web search request names no model' }
  }
  const candidates =
    input.targets !== undefined ? input.targets : input.target ? [input.target] : []
  const isDisabled = (target: MagpieAlphaSearchTarget): boolean =>
    Boolean(
      target.disabledModels?.some((m) => m === model || m === `${target.providerId}/${model}`),
    )
  if (candidates.length === 1 && isDisabled(candidates[0]!)) {
    const only = candidates[0]!
    return {
      kind: 'invalid',
      status: 403,
      message: `供应商 ${only.providerName} 的模型 ${model} 已停用`,
    }
  }
  const queries = buildAlphaSearchQueries(body)
  let note = ''
  const failureReasons: string[] = []
  for (const target of candidates) {
    if (isDisabled(target) || !target.search) continue
    const forwarded = await forwardToProvider(
      target,
      input.rawBody,
      input.incomingHeaders ?? {},
      input.fetchImpl ?? fetch,
      input.signal,
    )
    if (forwarded.ok) {
      return {
        kind: 'upstream',
        status: forwarded.status,
        contentType: forwarded.contentType,
        body: forwarded.body,
        providerId: target.providerId,
      }
    }
    failureReasons.push(forwarded.reason)
    note += `${target.providerName}'s web search failed (${forwarded.reason}); magpie searched in its place.\n\n`
  }
  const outcome = await searchLocally(queries, model, note, input.searchLocal)
  if (outcome.kind === 'local') {
    const first = candidates[0]
    const firstSearch = candidates.find((t) => t.search) ?? first
    if (firstSearch) outcome.providerId = firstSearch.providerId
    if (failureReasons.length > 0) outcome.failureReason = failureReasons.join('; ')
  }
  return outcome
}
