// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { apiOrThrow } from '@/lib/api'
import { registerSpecTokenReset } from './spec-token-reset'

/** 写请求携带的令牌头；服务端按 specId + 票面值校验。 */
export const SPEC_TOKEN_HEADER = 'x-gen-spec-token'

const REFRESH_AHEAD_MS = 120_000
const TOKEN_PATH = '/api/gen-ui/spec-token'

export interface SpecTokenGrant {
  ticket: string
  specId: string
  rootTable: string
  specSha: string
  /** 服务端绝对时间；本机时钟可能偏差，仅作参考。 */
  expiresAt: number
  ttlSeconds: number
}

interface TokenEntry {
  grant: SpecTokenGrant
  /** 本机单调到期时刻 = 收到响应时刻 + ttlSeconds*1000。 */
  localExpiresAt: number
  timer: ReturnType<typeof setTimeout> | null
}

interface RetainEntry {
  count: number
  generation: number
}

const entries = new Map<string, TokenEntry>()
const retainers = new Map<string, RetainEntry>()
const inflight = new Map<string, Promise<SpecTokenGrant>>()
const staleSpecs = new Set<string>()
let generation = 0

export class SpecTokenStaleError extends Error {
  status = 403
  errorCode = 'SPEC_PAGE_STALE'

  constructor() {
    super('页面内容已更新，请刷新后重新填写')
    this.name = 'SpecTokenStaleError'
  }
}

function isStaleError(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    (error as { errorCode?: string }).errorCode === 'SPEC_PAGE_STALE',
  )
}

function clearTimer(entry: TokenEntry): void {
  if (entry.timer) {
    clearTimeout(entry.timer)
    entry.timer = null
  }
}

function scheduleRefresh(specId: string, entry: TokenEntry): void {
  clearTimer(entry)
  const retain = retainers.get(specId)
  if (retain && retain.count <= 0) return
  const delay = Math.max(1_000, entry.localExpiresAt - Date.now() - REFRESH_AHEAD_MS)
  entry.timer = setTimeout(() => {
    entry.timer = null
    void refreshInBackground(specId, generation)
  }, delay)
}

async function requestGrant(specId: string): Promise<SpecTokenGrant> {
  const grant = await apiOrThrow<SpecTokenGrant>(TOKEN_PATH, {
    method: 'POST',
    body: JSON.stringify({ specId }),
  })
  if (!grant || typeof grant.ticket !== 'string' || !grant.ticket) {
    throw new Error('页面令牌签发失败：响应缺少票面值')
  }
  return grant
}

function storeGrant(specId: string, grant: SpecTokenGrant, previous?: SpecTokenGrant): void {
  if (previous && previous.specSha && grant.specSha && previous.specSha !== grant.specSha) {
    // 重新发布导致内容版本变化：不能拿新票重放旧表单，必须锁死等刷新。
    staleSpecs.add(specId)
    entries.delete(specId)
    throw new SpecTokenStaleError()
  }
  const entry: TokenEntry = {
    grant,
    localExpiresAt: Date.now() + Math.max(1, Number(grant.ttlSeconds) || 0) * 1_000,
    timer: null,
  }
  entries.set(specId, entry)
  scheduleRefresh(specId, entry)
}

async function refreshInBackground(specId: string, requestGeneration: number): Promise<void> {
  if (requestGeneration !== generation || staleSpecs.has(specId)) return
  const previous = entries.get(specId)?.grant
  try {
    const grant = await requestGrant(specId)
    if (requestGeneration !== generation) return
    storeGrant(specId, grant, previous)
  } catch (error) {
    if (requestGeneration !== generation) return
    if (isStaleError(error)) {
      staleSpecs.add(specId)
      entries.delete(specId)
    }
  }
}

/** 申领页面写令牌；逐次可用，剩余寿命不足 2 分钟时自动换新。 */
export async function getSpecToken(
  specId: string,
  expectedPrevious?: SpecTokenGrant,
): Promise<string> {
  if (staleSpecs.has(specId)) throw new SpecTokenStaleError()

  const existing = entries.get(specId)
  if (existing && Date.now() < existing.localExpiresAt - REFRESH_AHEAD_MS) {
    scheduleRefresh(specId, existing)
    return existing.grant.ticket
  }

  const awaiting = inflight.get(specId)
  if (awaiting) {
    const grant = await awaiting
    return grant.ticket
  }

  const requestGeneration = generation
  const previous = existing?.grant ?? expectedPrevious
  const promise = requestGrant(specId).finally(() => {
    if (inflight.get(specId) === promise) inflight.delete(specId)
  })
  inflight.set(specId, promise)

  try {
    const grant = await promise
    if (requestGeneration !== generation) throw new Error('会话已切换')
    storeGrant(specId, grant, previous)
    return grant.ticket
  } catch (error) {
    if (requestGeneration !== generation && !isStaleError(error)) {
      throw error instanceof Error && error.message === '会话已切换'
        ? error
        : new Error('会话已切换')
    }
    throw error
  }
}

/** 只读查看缓存票面，不触发申领。 */
export function peekSpecToken(specId: string): SpecTokenGrant | null {
  return entries.get(specId)?.grant ?? null
}

/** 主动作废某个页面的票，下一次写请求会重新申领。 */
export function invalidateSpecToken(specId: string): void {
  const entry = entries.get(specId)
  if (entry) clearTimer(entry)
  entries.delete(specId)
}

/** 清空全部票、定时器、在途请求和 STALE 锁；登出/会话切换时调用。 */
export function clearSpecTokens(): void {
  generation += 1
  for (const entry of entries.values()) clearTimer(entry)
  entries.clear()
  inflight.clear()
  retainers.clear()
  staleSpecs.clear()
}

/**
 * 页面挂载期间持有令牌并保活；返回的 cleanup 只释放本次挂载，
 * 不误清后来重新挂载的定时器。
 */
export function retainSpecToken(specId: string): () => void {
  const retainGeneration = generation
  const current = retainers.get(specId)
  if (current && current.generation === retainGeneration) {
    current.count += 1
  } else {
    retainers.set(specId, { count: 1, generation: retainGeneration })
  }
  const entry = entries.get(specId)
  if (entry) scheduleRefresh(specId, entry)

  let released = false
  return () => {
    if (released) return
    released = true
    if (retainGeneration !== generation) return
    const retain = retainers.get(specId)
    if (!retain || retain.generation !== retainGeneration) return
    retain.count = Math.max(0, retain.count - 1)
    if (retain.count === 0) {
      const currentEntry = entries.get(specId)
      if (currentEntry) clearTimer(currentEntry)
      retainers.delete(specId)
    }
  }
}

const TOKEN_ERROR_CODES = new Set([
  'GEN_SPEC_TOKEN_REQUIRED',
  'GEN_SPEC_TOKEN_INVALID',
  'GEN_SPEC_TOKEN_EXPIRED',
])

/** 只有票面自身失效才值得重签；STALE/409/403 只读绝不能靠换票绕过。 */
export function isSpecTokenFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const code = (error as { errorCode?: string }).errorCode
  return typeof code === 'string' && TOKEN_ERROR_CODES.has(code)
}

function markStale(specId: string): SpecTokenStaleError {
  staleSpecs.add(specId)
  const entry = entries.get(specId)
  if (entry) clearTimer(entry)
  entries.delete(specId)
  return new SpecTokenStaleError()
}

async function writeOnce<T>(
  path: string,
  init: Parameters<typeof apiOrThrow<T>>[1],
  ticket: string,
): Promise<T> {
  const headers = {
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
    [SPEC_TOKEN_HEADER]: ticket,
  }
  return apiOrThrow<T>(path, { ...init, headers })
}

/**
 * 带令牌写请求：
 *  - 401/403 票面过期 → 清缓存、重签一次、原请求重放一次；
 *  - 页面版本 STALE → 锁死写入口，提示刷新，绝不重放；
 *  - 409 表结构阻断、403 只读 → 原样抛出。
 */
export async function specWriteApiOrThrow<T>(
  specId: string,
  path: string,
  init: Parameters<typeof apiOrThrow<T>>[1] = {},
): Promise<T> {
  if (staleSpecs.has(specId)) throw new SpecTokenStaleError()

  const firstTicket = await getSpecToken(specId)
  try {
    return await writeOnce<T>(path, init, firstTicket)
  } catch (error) {
    const code = (error as { errorCode?: string } | null)?.errorCode
    if (code === 'GEN_SPEC_TOKEN_STALE') throw markStale(specId)
    if (!isSpecTokenFailure(error)) throw error

    const previousGrant = peekSpecToken(specId)
    invalidateSpecToken(specId)
    const secondTicket = await getSpecToken(specId, previousGrant ?? undefined)
    return writeOnce<T>(path, init, secondTicket)
  }
}

registerSpecTokenReset(clearSpecTokens)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
