// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Taro 传输适配器 — 将 Taro.request 包装为 api-client Transport 接口。
 *
 * 使 @ihui/api-client 的 fetchApi/eduApi 可在微信小程序/支付宝小程序运行时使用,
 * 替代不可用的 native fetch。
 *
 * URL 已由 fetchApi 的 normalizeUrl 预处理(含 baseUrl 前缀),transport 直接透传。
 */
import Taro from '@tarojs/taro'
import type { Transport, TransportResponse } from '@ihui/api-client'
import {
  markDirectAvailable,
  markDirectUnavailable,
  rewriteUrlToDirect,
  shouldUseDirect,
} from './direct-route'

/** Taro.request 支持的 HTTP 方法 */
type TaroMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Taro 请求结果(简化类型,避免依赖 @tarojs/taro 内部类型) */
interface TaroRequestResult {
  statusCode: number
  data: unknown
  header?: Record<string, string>
}

/**
 * Taro/支付宝 request 的失败回调形态。
 *
 * 支付宝小程序对非 2xx HTTP 响应也会走 fail(实测 401 返回
 * `{ status: 401, statusCode: 401, data: { code: 401, ... }, headers, errorMessage: 'http status error' }`)。
 * 这类失败是服务器已应答的业务状态，不是断网/直连不可达，不能触发直连回退与网络重试。
 */
interface TaroRequestFailure {
  errMsg?: string
  errorMessage?: string
  status?: number
  statusCode?: number
  data?: unknown
  header?: Record<string, string>
  headers?: Record<string, string>
}

function httpStatusOfFailure(err: TaroRequestFailure): number {
  const status = Number(err.statusCode ?? err.status)
  return Number.isFinite(status) && status >= 100 && status <= 599 ? status : 0
}

/** Taro 请求任务(支持 abort) */
interface TaroRequestTask {
  abort: () => void
}

/** 把请求体字符串安全解析成 Taro 的 data;坏 body 回落 undefined 而不是抛异常 */
function parseBodyData(body: unknown): unknown {
  if (typeof body !== 'string') return undefined
  try {
    return JSON.parse(body)
  } catch {
    // 非 JSON 字符串体(如 form-urlencoded):原样传字符串,交服务端解释
    return body
  }
}

/** 把 Taro.request 的响应结果映射为 api-client TransportResponse */
function buildTransportResponse(res: TaroRequestResult): TransportResponse {
  // 构建大小写不敏感的 header map
  const headerMap: Record<string, string> = {}
  if (res.header) {
    for (const [k, v] of Object.entries(res.header)) {
      headerMap[k.toLowerCase()] = String(v)
    }
  }
  return {
    ok: res.statusCode >= 200 && res.statusCode < 300,
    status: res.statusCode,
    headers: {
      get: (name: string) => headerMap[name.toLowerCase()] ?? null,
    },
    text: async () => (typeof res.data === 'string' ? res.data : JSON.stringify(res.data)),
    json: async () => {
      if (typeof res.data !== 'string') return res.data
      try {
        return JSON.parse(res.data)
      } catch {
        // 服务端返回了非 JSON(HTML 错误页/空串/截断响应) ⇒ 抛可辨识错误而非 SyntaxError
        throw new Error(`Invalid JSON response: ${res.data.slice(0, 100)}`)
      }
    },
  }
}

/** 创建 Taro transport 实例(直连优先 + 失败自动回退原代理域名) */
export function createTaroTransport(): Transport {
  return (url, init) => {
    return new Promise<TransportResponse>((resolve, reject) => {
      // 信号已中止 → 立即拒绝
      if (init.signal?.aborted) {
        const err = new Error('Aborted')
        err.name = 'AbortError'
        reject(err)
        return
      }

      const method = (init.method || 'GET') as TaroMethod
      const baseTimeout = init.timeoutMs && init.timeoutMs > 0 ? init.timeoutMs : 30000
      // 2026-12-18 全端自动直连:已确认直连可达时,本次请求先打 fast.aizhs.top:8443;
      // 直连失败/超时自动回退本次请求到原 www 地址,并置 60s 冷却。
      // 以本次实际请求地址判断是否属于可直连的自有域名:开发/自定义基址不触发探测与改写。
      const directUrl = shouldUseDirect(url, Date.now(), true) ? rewriteUrlToDirect(url) : ''
      const attempts: Array<{ url: string; direct: boolean }> =
        directUrl && directUrl !== url
          ? [
              { url: directUrl, direct: true },
              { url, direct: false },
            ]
          : [{ url, direct: false }]

      let attemptIndex = 0
      let currentTask: TaroRequestTask | null = null
      let settled = false

      const abort = (): void => {
        if (settled) return
        settled = true
        try {
          if (currentTask && typeof currentTask.abort === 'function') currentTask.abort()
        } catch {
          /* 已结束的任务 abort 可能抛错,静默 */
        }
        const err = new Error('Aborted')
        err.name = 'AbortError'
        reject(err)
      }

      // 支持 AbortSignal 中止请求
      if (init.signal && typeof init.signal.addEventListener === 'function') {
        init.signal.addEventListener('abort', abort, { once: true })
      }

      const runAttempt = (): void => {
        if (settled) return
        const attempt = attempts[attemptIndex]
        if (!attempt) {
          settled = true
          reject(new Error('网络异常'))
          return
        }
        const isDirect = attempt.direct
        // 直连试探最多等 5s,避免极端网络把整次操作拖到 30s;回退代理腿沿用调用方超时。
        const timeout = isDirect ? Math.min(baseTimeout, 5000) : baseTimeout
        currentTask = Taro.request({
          url: attempt.url,
          method,
          data: parseBodyData(init.body),
          header: init.headers || {},
          // 小程序运行时没有 AbortController ⇒ client.ts 的看门狗给不出 signal,
          // 超时改由这一端原生实现;调用方自定义的 timeoutMs 必须在这里落地,不能继续写死 30s。
          timeout,
          success: (res: TaroRequestResult) => {
            if (settled) return
            const status = Number(res.statusCode || 0)
            if (isDirect && (status === 502 || status === 503 || status === 504)) {
              markDirectUnavailable()
              const safeMethod =
                method === 'GET' ||
                (method as string) === 'HEAD' ||
                (method as string) === 'OPTIONS'
              if (safeMethod && attemptIndex + 1 < attempts.length) {
                attemptIndex += 1
                runAttempt()
                return
              }
            } else if (isDirect) {
              markDirectAvailable()
            }
            settled = true
            resolve(buildTransportResponse(res))
          },
          fail: (err: TaroRequestFailure) => {
            if (settled) return
            const httpStatus = httpStatusOfFailure(err)
            if (httpStatus > 0) {
              const safeMethod =
                method === 'GET' ||
                (method as string) === 'HEAD' ||
                (method as string) === 'OPTIONS'
              if (
                isDirect &&
                safeMethod &&
                (httpStatus === 502 || httpStatus === 503 || httpStatus === 504) &&
                attemptIndex + 1 < attempts.length
              ) {
                markDirectUnavailable()
                attemptIndex += 1
                runAttempt()
                return
              }
              if (isDirect) markDirectAvailable()
              settled = true
              resolve(
                buildTransportResponse({
                  statusCode: httpStatus,
                  data: err.data,
                  header: err.header || err.headers || {},
                }),
              )
              return
            }
            if (isDirect && attemptIndex + 1 < attempts.length) {
              // 真网络失败:本次请求无缝切回代理腿重试,并进入 60s 冷却
              markDirectUnavailable()
              attemptIndex += 1
              runAttempt()
              return
            }
            settled = true
            reject(new Error(err.errMsg || err.errorMessage || '网络异常'))
          },
        }) as unknown as TaroRequestTask
      }

      runAttempt()
    })
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
