// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SAG2 词法多跳检索通道 · web API 封装（本仓自有实现）。
 *
 * 类型真相源：@ihui/api-client/endpoints/sag2-lexical（与后端访问层同构复用）。
 * 后端统一信封 {code,message,data} 由 apiOrThrow 解包；任何失败都抛错，
 * 不把「空结果」伪装成「已判定」，与后端的诚实降级约定保持一致。
 */

import type {
  Sag2AddFolderOutcome,
  Sag2DocumentOutcome,
  Sag2FolderList,
  Sag2FuseResult,
  Sag2RemoveOutcome,
  Sag2ResultRow,
  Sag2RetrieveOptions,
  Sag2RetrieveResult,
  Sag2ScanResult,
  Sag2SearchOptions,
  Sag2SearchResult,
  Sag2Status,
  Sag2WatchOutcome,
} from '@ihui/api-client/endpoints/sag2-lexical'
import { apiOrThrow } from '@/lib/api'

export type {
  Sag2AddFolderOutcome,
  Sag2DocumentOutcome,
  Sag2FolderList,
  Sag2FuseResult,
  Sag2RemoveOutcome,
  Sag2ResultRow,
  Sag2RetrieveOptions,
  Sag2RetrieveResult,
  Sag2ScanResult,
  Sag2SearchItem,
  Sag2SearchOptions,
  Sag2SearchResult,
  Sag2ScanStats,
  Sag2Status,
  Sag2WatchOutcome,
} from '@ihui/api-client/endpoints/sag2-lexical'

const JSON_HEADERS: HeadersInit = { 'Content-Type': 'application/json' }

function postJson<T>(url: string, body: unknown): Promise<T> {
  return apiOrThrow<T>(url, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  })
}

export function sag2Status(): Promise<Sag2Status> {
  return apiOrThrow<Sag2Status>('/api/v1/ai/sag2/status')
}

export function sag2AddDocument(input: {
  path: string
  content: string
  title?: string | null
  heading?: string
  chunk_size?: number
  overlap?: number
}): Promise<Sag2DocumentOutcome> {
  return postJson<Sag2DocumentOutcome>('/api/v1/ai/sag2/documents', input)
}

export function sag2RemoveDocument(path: string): Promise<Sag2RemoveOutcome> {
  return apiOrThrow<Sag2RemoveOutcome>('/api/v1/ai/sag2/documents', {
    method: 'DELETE',
    headers: JSON_HEADERS,
    body: JSON.stringify({ path }),
  })
}

export function sag2Search(
  query: string,
  page = 1,
  perPage = 20,
  options: Sag2SearchOptions = {},
): Promise<Sag2SearchResult> {
  // 只在调用方真的给了才写进 body：既有两参调用的请求体必须逐字不变
  // （回归测试断言了 {query,page,per_page} 的精确形状）。
  const body: Record<string, unknown> = { query, page, per_page: perPage }
  if (options.filters) body.filters = options.filters
  if (options.highlight !== undefined) body.highlight = options.highlight
  return postJson<Sag2SearchResult>('/api/v1/ai/sag2/search', body)
}

export function sag2Retrieve(
  query: string,
  options: Sag2RetrieveOptions = {},
): Promise<Sag2RetrieveResult> {
  return postJson<Sag2RetrieveResult>('/api/v1/ai/sag2/retrieve', {
    query,
    ...options,
  })
}

export function sag2Fuse(
  sag2Results: Sag2ResultRow[],
  ragSources: Array<Record<string, unknown>> = [],
  k = 60,
): Promise<Sag2FuseResult> {
  return postJson<Sag2FuseResult>('/api/v1/ai/sag2/fuse', {
    sag2_results: sag2Results,
    rag_sources: ragSources,
    k,
  })
}

// -- 本地文件夹登记 / 增量扫描（对照的「Add a local folder」） ----------------

export function sag2ListFolders(): Promise<Sag2FolderList> {
  return apiOrThrow<Sag2FolderList>('/api/v1/ai/sag2/folders')
}

export function sag2AddFolder(input: {
  root: string
  include?: string[] | null
  exclude?: string[] | null
  recursive?: boolean
  scan?: boolean
  watch?: boolean
  watch_interval_s?: number
}): Promise<Sag2AddFolderOutcome> {
  return postJson<Sag2AddFolderOutcome>('/api/v1/ai/sag2/folders', input)
}

export function sag2ScanFolders(root?: string | null, force = false): Promise<Sag2ScanResult> {
  return postJson<Sag2ScanResult>('/api/v1/ai/sag2/folders/scan', {
    root: root ?? null,
    force,
  })
}

export function sag2RemoveFolder(root: string): Promise<{
  unregistered: boolean
  removed: number
  reason?: string
}> {
  return apiOrThrow(`/api/v1/ai/sag2/folders?root=${encodeURIComponent(root)}`, {
    method: 'DELETE',
  })
}

export function sag2WatchFolder(
  root: string,
  enabled: boolean,
  intervalS = 30,
): Promise<Sag2WatchOutcome> {
  return postJson<Sag2WatchOutcome>('/api/v1/ai/sag2/folders/watch', {
    root,
    enabled,
    interval_s: intervalS,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
