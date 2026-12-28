// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 医保官方数据接口服务端直调。
 *
 * 以前所有医保查询都必须依赖桌面端内置浏览器里一个已登录的医保页面，由页面自己的
 * axios 拦截器完成 SM4 加密和 SM2 签名；页面一关，后台就只能等人工打开。
 * 这里复用医保保活已经验证过的官方网关加密工具与号池里的最新会话，在服务端按同一套
 * 协议直接调用官方只读数据接口，让医保数据在桌面端未打开页面时也能自动获取。
 */
import { buildMedicalGatewayBody, unwrapMedicalRefreshResponse } from './medical-gateway-crypto.js'
import {
  MEDICAL_FETCH_UA,
  MEDICAL_GATEWAY_ORIGIN,
  MEDICAL_GATEWAY_SUCCESS_CODES,
  buildMedicalServerCookieAuth,
  shouldRetryMedicalGatewayEnvelope,
} from './medical-gateway-session.js'
import { loadLatestOfficialSessionPayload } from './official-session-vault.js'

export interface MedicalServerApiResult {
  ok: boolean
  status?: number
  code?: string | number
  message?: string
  body?: unknown
  durationMs: number
  transport: 'server-fetch' | 'none'
}

const MEDICAL_GATEWAY_ERROR_MESSAGE_RE =
  /登录.*(?:过期|失效)|未登录|请重新登录|会话.*(?:过期|失效)|令牌.*(?:过期|失效)|凭证.*(?:过期|失效)|调用目标服务异常|目标服务异常|网关异常|失败|异常|错误|无效/i

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function textOf(value: unknown): string {
  return typeof value === 'string'
    ? value.trim()
    : typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : ''
}

function pickCode(body: unknown): string | number | undefined {
  const record = asRecord(body)
  if (!record) return undefined
  const nested = asRecord(record.data)
  return (record.code ?? nested?.code) as string | number | undefined
}

function pickMessage(body: unknown): string | undefined {
  const record = asRecord(body)
  if (!record) return undefined
  const nested = asRecord(record.data)
  for (const source of [record, nested]) {
    if (!source) continue
    for (const key of ['message', 'msg', 'errorMsg', 'resultMsg']) {
      const value = textOf(source[key])
      if (value) return value.slice(0, 300)
    }
  }
  return undefined
}

function evaluateMedicalGatewayBody(
  body: unknown,
  status: number | undefined,
): { ok: boolean; code?: string | number; message?: string } {
  const record = asRecord(body)
  const code = pickCode(body)
  const message = pickMessage(body)
  const statusOk = status === undefined || (status >= 200 && status < 300)
  const codeOk = code === undefined || MEDICAL_GATEWAY_SUCCESS_CODES.has(String(code).trim())
  const type = textOf(record?.type).toLowerCase()
  const explicitFailure =
    record?.success === false || type === 'error' || type === 'fail' || type === 'failure'
  const messageFailure = Boolean(message && MEDICAL_GATEWAY_ERROR_MESSAGE_RE.test(message))
  if (!statusOk || !codeOk || explicitFailure || messageFailure) {
    return {
      ok: false,
      code: code ?? (status && status >= 400 ? status : undefined),
      message:
        message ||
        (code !== undefined ? `医保官方接口返回失败(${String(code)})` : '医保官方接口调用失败'),
    }
  }
  return { ok: true, code, message }
}

export async function hasMedicalServerSession(): Promise<boolean> {
  const payload = await loadLatestOfficialSessionPayload('medical').catch(() => null)
  if (!payload) return false
  const auth = buildMedicalServerCookieAuth(payload)
  return Boolean(auth.accessToken || auth.cookieHeader)
}

/**
 * 服务端直调医保官方数据接口。没有可用号池会话时返回 null，让上层继续走原有
 * 「请先打开官方页面」的提示；有会话但官方拒绝时返回明确失败原因。
 */
export async function invokeMedicalServerApi(input: {
  path: string
  payload: Record<string, unknown>
  timeoutMs: number
  startedAt: number
}): Promise<MedicalServerApiResult | null> {
  const startedAt = input.startedAt
  const payload = await loadLatestOfficialSessionPayload('medical').catch(() => null)
  if (!payload) return null
  const auth = buildMedicalServerCookieAuth(payload)
  if (!auth.accessToken) {
    return {
      ok: false,
      transport: 'none',
      message: '医保号池缺少可用的访问票据，请等待自动续期完成后再试',
      durationMs: Date.now() - startedAt,
    }
  }

  const attempt = async (wrapInData: boolean): Promise<MedicalServerApiResult> => {
    let requestBody: string
    try {
      requestBody = buildMedicalGatewayBody(input.payload, Date.now(), { wrapInData }).body
    } catch (error) {
      return {
        ok: false,
        transport: 'none',
        message: `医保请求报文构造失败：${(error as Error).message}`.slice(0, 300),
        durationMs: Date.now() - startedAt,
      }
    }
    try {
      const response = await fetch(`${MEDICAL_GATEWAY_ORIGIN}${input.path}`, {
        method: 'POST',
        signal: AbortSignal.timeout(input.timeoutMs),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          accessToken: auth.accessToken,
          ...(auth.cookieHeader ? { Cookie: auth.cookieHeader } : {}),
          encryptFlag: 'true',
          Origin: MEDICAL_GATEWAY_ORIGIN,
          Referer: `${MEDICAL_GATEWAY_ORIGIN}/hallEnter/`,
          'User-Agent': MEDICAL_FETCH_UA,
        },
        body: requestBody,
      })
      const raw = await response.text()
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        return {
          ok: false,
          status: response.status,
          code: 'bad-response',
          message: '医保官方接口返回非 JSON 响应',
          durationMs: Date.now() - startedAt,
          transport: 'server-fetch',
        }
      }
      let body: unknown
      try {
        body = unwrapMedicalRefreshResponse(parsed)
      } catch {
        return {
          ok: false,
          status: response.status,
          code: 'decrypt-error',
          message: '医保官方接口响应解密失败',
          durationMs: Date.now() - startedAt,
          transport: 'server-fetch',
        }
      }
      const outcome = evaluateMedicalGatewayBody(body, response.status)
      return {
        ok: outcome.ok,
        status: response.status,
        code: outcome.code,
        message: outcome.message,
        body,
        durationMs: Date.now() - startedAt,
        transport: 'server-fetch',
      }
    } catch (error) {
      return {
        ok: false,
        code: 'network-error',
        message: `医保官方接口请求异常：${(error as Error).message}`.slice(0, 300),
        durationMs: Date.now() - startedAt,
        transport: 'none',
      }
    }
  }

  const first = await attempt(false)
  if (first.ok || !shouldRetryMedicalGatewayEnvelope(first)) return first
  const second = await attempt(true)
  return second.ok ? second : second.code ? second : first
}
