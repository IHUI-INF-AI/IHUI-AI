// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管流式通道 · RN 实现(2026-12-04 立)。
 *
 * 为什么不用 fetch:React Native 的 fetch 基于 whatwg-fetch 的 polyfill,
 * `response.body` 为空 —— 拿不到增量,只能等整段回来。XHR 的原生实现支持
 * `onprogress` 且 `responseText` 会累积,是 RN 上读 SSE 的常规做法。
 *
 * 本文件只负责"把新到的那一段文本交给 onChunk";切帧、落气泡、会话落盘都在
 * @ihui/rn-app 的 use-master-chat 里,与小程序同一份。
 *
 * 2026-12-17 补强：
 * - 国内 IPv6 直连优先（fast.aizhs.top:8443，经 Next 前门保留全部 rewrite），
 *   直连在收到响应头前失败/5 秒超时才回退原域名；已收到增量后绝不重放（防重复输出）；
 * - 显式带 `Authorization: Bearer` 与 `X-Requested-With`（直连子域不同源，不能只靠 cookie；
 *   API 的 CSRF 防护要求 X-Requested-With）；
 * - 复用端内唯一的 access token 新鲜度与 401 单次续期出口 `runWithFreshToken`。
 */
import { normalizeUrlPublic } from '@ihui/api-client'
import type { MasterStreamRequest, MasterStreamStarter } from '@ihui/rn-app'
import { API_BASE_URL, DIRECT_WEB_BASE_URL } from '../lib/config'
import {
  DIRECT_RETRY_COOLDOWN_MS,
  DIRECT_TRY_TIMEOUT_MS,
  rewriteUrlToDirect,
} from '../lib/direct-transport'
import { runWithFreshToken } from '../lib/token'

let directCooldownUntil = 0

/** 测试专用：清空直连冷却状态，避免用例间串扰。 */
export function __resetMasterStreamDirectStateForTest(): void {
  directCooldownUntil = 0
}

type XhrFailure = Error & { status?: number; beforeResponse?: boolean }

function statusFailure(status: number): XhrFailure {
  const err = new Error(`HTTP ${status}`) as XhrFailure
  err.status = status
  return err
}

function beforeResponseFailure(message: string): XhrFailure {
  const err = new Error(message) as XhrFailure
  err.beforeResponse = true
  return err
}

/** 解析主/直连 URL（导出供单测钉住路由；线上由 masterStream 调用）。 */
export function resolveMasterStreamUrls(rawUrl: string): {
  primary: string
  direct: string | null
} {
  const primary = normalizeUrlPublic(rawUrl)
  const direct = rewriteUrlToDirect(primary, API_BASE_URL, DIRECT_WEB_BASE_URL)
  return { primary, direct }
}

function abortError(): Error {
  const err = new Error('aborted')
  err.name = 'AbortError'
  return err
}

function postXhrStream(
  url: string,
  body: string,
  headers: Record<string, string>,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
  connectTimeoutMs?: number,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const xhr = new XMLHttpRequest()
    let seen = 0
    let connected = false
    let settled = false
    let timer: ReturnType<typeof setTimeout> | null = null

    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }
    const cleanupAbort = () => signal?.removeEventListener('abort', onAbort)
    const settle = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimer()
      cleanupAbort()
      fn()
    }
    const onAbort = () => {
      xhr.abort()
      settle(() => reject(abortError()))
    }
    const drain = () => {
      const text = xhr.responseText ?? ''
      if (text.length <= seen) return
      const chunk = text.slice(seen)
      seen = text.length
      if (chunk) onChunk(chunk)
    }

    xhr.open('POST', url, true)
    signal?.addEventListener('abort', onAbort)
    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value)
    }
    xhr.onreadystatechange = () => {
      // readyState 2（HEADERS_RECEIVED）起算已建立响应：此后断开不再回退重放。
      if (xhr.readyState >= 2 && !connected) {
        connected = true
        clearTimer()
      }
    }
    xhr.onprogress = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          drain()
        } catch (err) {
          xhr.abort()
          settle(() => reject(err))
        }
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          drain()
          settle(resolve)
        } catch (err) {
          settle(() => reject(err))
        }
        return
      }
      const err = statusFailure(xhr.status)
      err.beforeResponse = seen === 0
      settle(() => reject(err))
    }
    xhr.onerror = () => {
      const err = beforeResponseFailure('network')
      err.beforeResponse = !connected
      settle(() => reject(err))
    }
    xhr.onabort = () => {
      const err = beforeResponseFailure('aborted')
      err.beforeResponse = !connected
      settle(() => reject(err))
    }
    xhr.ontimeout = () => {
      const err = beforeResponseFailure('timeout')
      err.beforeResponse = !connected
      settle(() => reject(err))
    }
    if (connectTimeoutMs && connectTimeoutMs > 0) {
      timer = setTimeout(() => {
        xhr.abort()
      }, connectTimeoutMs)
    }
    xhr.send(body)
  })
}

async function streamWithDirectFallback(
  primaryUrl: string,
  directUrl: string | null,
  body: string,
  headers: Record<string, string>,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!directUrl || Date.now() < directCooldownUntil) {
    await postXhrStream(primaryUrl, body, headers, onChunk, signal)
    return
  }
  try {
    await postXhrStream(directUrl, body, headers, onChunk, signal, DIRECT_TRY_TIMEOUT_MS)
    directCooldownUntil = 0
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) throw err
    const failure = err as XhrFailure
    const rejectedBeforeResponse = failure.beforeResponse === true && failure.status === undefined
    const serverFailure =
      typeof failure.status === 'number' && failure.status >= 500 && failure.status < 600
    if (!rejectedBeforeResponse && !serverFailure) throw err
    directCooldownUntil = Date.now() + DIRECT_RETRY_COOLDOWN_MS
    if (signal?.aborted) throw abortError()
    await postXhrStream(primaryUrl, body, headers, onChunk, signal)
  }
}

export const masterStream: MasterStreamStarter = (req: MasterStreamRequest) =>
  runWithFreshToken(async (token) => {
    const { primary, direct } = resolveMasterStreamUrls(req.url)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'X-Requested-With': 'XMLHttpRequest',
    }
    if (token) headers.Authorization = `Bearer ${token}`
    await streamWithDirectFallback(primary, direct, req.body, headers, req.onChunk, req.signal)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
