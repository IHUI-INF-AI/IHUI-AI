// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { CdpSession } from './cdp-client.js'
import { isOfficialChannelHost, type OfficialChannel } from './official-domains.js'

const CATALOG_FILE = 'official-api-catalog.json'
const MAX_CATALOG_ENTRIES = 500
const STATIC_EXT_RE =
  /\.(?:js|mjs|css|png|jpe?g|gif|svg|ico|woff2?|ttf|eot|map|html?|webp|mp4|pdf)(?:[?#]|$)/i
const API_PATH_HINT_RE = /\/(?:api|apigw|hsa-pss-pw|zuul|hsa-|svc|gateway)\//i

export interface OfficialApiObservationInput {
  channel: OfficialChannel
  method: string
  url: string
  status?: number
  contentType?: string
  requestBodyKeys?: string[]
  responseKeys?: string[]
  responseArrayPaths?: string[]
}

export interface OfficialApiEntry {
  id: string
  channel: OfficialChannel
  method: string
  origin: string
  path: string
  queryKeys: string[]
  status?: number
  contentType?: string
  requestBodyKeys: string[]
  responseKeys: string[]
  responseArrayPaths: string[]
  occurrences: number
  firstSeenAt: string
  lastSeenAt: string
}

interface CatalogFile {
  version: 1
  entries: OfficialApiEntry[]
}

export function officialSessionStorageDir(): string {
  return (
    process.env.IHUI_OFFICIAL_SESSION_DIR || join(process.cwd(), 'storage', 'official-sessions')
  )
}

function catalogPath(): string {
  return join(officialSessionStorageDir(), CATALOG_FILE)
}

export function normalizeOfficialApiUrl(
  raw: string,
): { origin: string; path: string; queryKeys: string[] } | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return null
    const queryKeys = [...new Set([...url.searchParams.keys()])].sort()
    const pathname = url.pathname.replace(/\/{2,}/g, '/')
    return { origin: url.origin, path: pathname || '/', queryKeys }
  } catch {
    return null
  }
}

export function isOfficialDataApiUrl(channel: OfficialChannel, raw: string): boolean {
  const normalized = normalizeOfficialApiUrl(raw)
  if (!normalized) return false
  if (STATIC_EXT_RE.test(normalized.path)) return false
  try {
    const host = new URL(raw).hostname.toLowerCase()
    const officialHost =
      isOfficialChannelHost(channel, host) || (channel !== 'tax' && host === 'user.jl.gov.cn')
    if (!officialHost) return false
  } catch {
    return false
  }
  return API_PATH_HINT_RE.test(normalized.path) || normalized.path.includes('/web/')
}

export function summarizeRequestPostData(postData: string | null | undefined): string[] {
  if (!postData || !postData.trim()) return []
  const text = postData.trim()
  try {
    const parsed = JSON.parse(text) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.keys(parsed as Record<string, unknown>).sort()
    }
    return []
  } catch {
    const params = new URLSearchParams(text)
    return [...new Set([...params.keys()])].sort()
  }
}

export function summarizeResponseBody(body: string | null | undefined): {
  responseKeys: string[]
  responseArrayPaths: string[]
} {
  if (!body || !body.trim()) return { responseKeys: [], responseArrayPaths: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return { responseKeys: [], responseArrayPaths: [] }
  }
  const keys = new Set<string>()
  const arrayPaths = new Set<string>()
  const visit = (value: unknown, prefix: string, depth: number) => {
    if (keys.size >= 60 || arrayPaths.size >= 20) return
    if (Array.isArray(value)) {
      if (prefix) arrayPaths.add(prefix)
      if (value.length > 0 && depth < 2) visit(value[0], prefix ? `${prefix}[]` : '[]', depth + 1)
      return
    }
    if (!value || typeof value !== 'object') return
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key
      keys.add(path)
      if (depth < 2) visit(nested, path, depth + 1)
      if (keys.size >= 60 || arrayPaths.size >= 20) return
    }
  }
  visit(parsed, '', 0)
  return {
    responseKeys: [...keys].sort(),
    responseArrayPaths: [...arrayPaths].sort(),
  }
}

function entryKey(input: OfficialApiObservationInput): string {
  const normalized = normalizeOfficialApiUrl(input.url)
  if (!normalized) return ''
  return [
    input.channel,
    input.method.toUpperCase(),
    normalized.origin,
    normalized.path,
    normalized.queryKeys.join(','),
  ].join('|')
}

export function mergeOfficialApiCatalog(
  entries: OfficialApiEntry[],
  input: OfficialApiObservationInput,
  now = new Date(),
): OfficialApiEntry[] {
  const normalized = normalizeOfficialApiUrl(input.url)
  if (!normalized || !isOfficialDataApiUrl(input.channel, input.url)) return entries
  const key = entryKey(input)
  if (!key) return entries
  const nowIso = now.toISOString()
  const next = entries.map((entry) => ({ ...entry }))
  const existing = next.find((entry) => entry.id === key)
  if (existing) {
    existing.occurrences += 1
    existing.lastSeenAt = nowIso
    if (input.status !== undefined) existing.status = input.status
    if (input.contentType) existing.contentType = input.contentType
    existing.requestBodyKeys = [
      ...new Set([...existing.requestBodyKeys, ...(input.requestBodyKeys ?? [])]),
    ].sort()
    existing.responseKeys = [
      ...new Set([...existing.responseKeys, ...(input.responseKeys ?? [])]),
    ].sort()
    existing.responseArrayPaths = [
      ...new Set([...existing.responseArrayPaths, ...(input.responseArrayPaths ?? [])]),
    ].sort()
  } else {
    next.push({
      id: key,
      channel: input.channel,
      method: input.method.toUpperCase(),
      origin: normalized.origin,
      path: normalized.path,
      queryKeys: normalized.queryKeys,
      status: input.status,
      contentType: input.contentType,
      requestBodyKeys: [...new Set(input.requestBodyKeys ?? [])].sort(),
      responseKeys: [...new Set(input.responseKeys ?? [])].sort(),
      responseArrayPaths: [...new Set(input.responseArrayPaths ?? [])].sort(),
      occurrences: 1,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
    })
  }
  if (next.length > MAX_CATALOG_ENTRIES) {
    next.sort((a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt))
    next.splice(0, next.length - MAX_CATALOG_ENTRIES)
  }
  return next
}

let catalogWriteChain: Promise<unknown> = Promise.resolve()

async function readCatalogFile(): Promise<OfficialApiEntry[]> {
  try {
    const parsed = JSON.parse(await readFile(catalogPath(), 'utf8')) as Partial<CatalogFile>
    return Array.isArray(parsed.entries) ? parsed.entries : []
  } catch {
    return []
  }
}

export async function readOfficialApiCatalog(): Promise<OfficialApiEntry[]> {
  return readCatalogFile()
}

export async function recordOfficialApiObservation(
  input: OfficialApiObservationInput,
): Promise<void> {
  catalogWriteChain = catalogWriteChain
    .catch(() => undefined)
    .then(async () => {
      const dir = officialSessionStorageDir()
      await mkdir(dir, { recursive: true })
      const entries = await readCatalogFile()
      const merged = mergeOfficialApiCatalog(entries, input)
      const tmp = `${catalogPath()}.${process.pid}.tmp`
      await writeFile(tmp, JSON.stringify({ version: 1, entries: merged }, null, 2), 'utf8')
      await rename(tmp, catalogPath())
    })
  await catalogWriteChain
}

export interface OfficialApiDirectObservation {
  method: string
  url: string
  status?: number
  contentType?: string | null
  postData?: string | null
  responseBody?: string | null
}

/**
 * 常驻网络监听(Network.getResponseBody 拿到真实响应体)汇总后的单个数据接口入库入口。
 * 与临时抓包共用同一套字段摘要与目录文件，不记录任何业务返回值。
 */
export async function recordOfficialApi(
  channel: OfficialChannel,
  input: OfficialApiDirectObservation,
): Promise<void> {
  if (!isOfficialDataApiUrl(channel, input.url)) return
  const summary = summarizeResponseBody(input.responseBody ?? '')
  await recordOfficialApiObservation({
    channel,
    method: input.method.toUpperCase(),
    url: input.url,
    status: input.status,
    contentType: input.contentType ?? undefined,
    requestBodyKeys: summarizeRequestPostData(input.postData),
    responseKeys: summary.responseKeys,
    responseArrayPaths: summary.responseArrayPaths,
  })
}

export interface OfficialApiCapture {
  stop: () => Promise<void>
}

interface PendingApiRequest {
  channel: OfficialChannel
  method: string
  url: string
  status?: number
  contentType?: string
  requestBodyKeys: string[]
  responseKeys: string[]
  responseArrayPaths: string[]
  bodyTask?: Promise<void>
}

/**
 * 自动发现并保存官方网厅真实调用的数据接口：
 * 仅记录地址、方法、查询参数名、请求/响应字段名，不保存任何返回值和业务数据。
 */
export async function startOfficialApiCapture(
  session: CdpSession,
  channel: OfficialChannel,
): Promise<OfficialApiCapture> {
  const pending = new Map<string, PendingApiRequest>()
  const flushed = new Set<string>()
  const bodyTasks = new Set<Promise<void>>()
  const writeTasks = new Set<Promise<void>>()

  const flush = (requestId: string, postData?: string | null) => {
    if (flushed.has(requestId)) return
    const info = pending.get(requestId)
    if (!info) return
    flushed.add(requestId)
    const requestKeys = postData ? summarizeRequestPostData(postData) : info.requestBodyKeys
    const writeTask = recordOfficialApiObservation({
      channel: info.channel,
      method: info.method,
      url: info.url,
      status: info.status,
      contentType: info.contentType,
      requestBodyKeys: requestKeys,
      responseKeys: info.responseKeys,
      responseArrayPaths: info.responseArrayPaths,
    }).catch(() => undefined)
    writeTasks.add(writeTask)
    void writeTask.finally(() => writeTasks.delete(writeTask))
  }

  const offRequest = session.onEvent('Network.requestWillBeSent', (raw) => {
    const params = raw as {
      requestId?: string
      type?: string
      request?: { url?: string; method?: string; postData?: string }
    }
    const url = params.request?.url ?? ''
    if (!params.requestId || !url) return
    if (!isOfficialDataApiUrl(channel, url)) return
    const resourceType = String(params.type ?? '').toLowerCase()
    if (
      resourceType &&
      resourceType !== 'xhr' &&
      resourceType !== 'fetch' &&
      !API_PATH_HINT_RE.test(url)
    ) {
      return
    }
    pending.set(params.requestId, {
      channel,
      method: params.request?.method ?? 'GET',
      url,
      requestBodyKeys: [],
      responseKeys: [],
      responseArrayPaths: [],
    })
    if (params.request?.postData) {
      const info = pending.get(params.requestId)
      if (info) info.requestBodyKeys = summarizeRequestPostData(params.request.postData)
    }
  })

  const offResponse = session.onEvent('Network.responseReceived', (raw) => {
    const params = raw as {
      requestId?: string
      response?: { status?: number; mimeType?: string }
    }
    if (!params.requestId) return
    const info = pending.get(params.requestId)
    if (!info) return
    info.status = params.response?.status
    info.contentType = params.response?.mimeType
  })

  const offFinished = session.onEvent('Network.loadingFinished', (raw) => {
    const params = raw as { requestId?: string; encodedDataLength?: number }
    if (!params.requestId) return
    const info = pending.get(params.requestId)
    if (!info) return
    const requestId = params.requestId
    const canReadJson =
      /json/i.test(info.contentType ?? '') && (params.encodedDataLength ?? 0) <= 2_000_000
    if (!canReadJson) {
      flush(requestId)
      return
    }
    const task = Promise.race([
      session
        .send<{ body?: string; base64Encoded?: boolean }>('Network.getResponseBody', { requestId })
        .then((result) => {
          const body = result?.body ?? ''
          const summary = summarizeResponseBody(
            result?.base64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body,
          )
          info.responseKeys = summary.responseKeys
          info.responseArrayPaths = summary.responseArrayPaths
        })
        .catch(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]).finally(() => {
      flush(requestId)
    })
    bodyTasks.add(task)
    void task.finally(() => bodyTasks.delete(task))
  })

  await session.send('Network.enable').catch(() => undefined)

  return {
    stop: async () => {
      offRequest()
      offResponse()
      offFinished()
      await Promise.race([
        Promise.allSettled([...bodyTasks]),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ])
      for (const requestId of pending.keys()) flush(requestId)
      await Promise.race([
        Promise.allSettled([...writeTasks]),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ])
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
