// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 查询用户自带密钥在上游平台的剩余额度（余额/积分）。
 *
 * 各平台开放程度不同：仅对明确提供只读余额接口的平台发起查询，
 * 其余平台返回 supported:false，前端不展示余额，也不影响模型配置。
 * 所有请求走 safeFetch，只读、无计费；任何失败只影响余额展示。
 */
import { safeFetch } from '../utils/ssrf-guard.js'
import { getDecryptedApiKey } from './llm-connectivity-test.js'

const BALANCE_TIMEOUT_MS = 10_000

export interface ProviderBalanceInfo {
  /** 该平台是否支持通过 API 查询余额 */
  supported: boolean
  /** 本轮是否成功取到余额 */
  ok: boolean
  currency: string | null
  total: number | null
  /** 赠送额度（如平台返回） */
  granted?: number | null
  /** 充值额度（如平台返回） */
  toppedUp?: number | null
  /** 失败原因（用户可读中文） */
  error?: string
  fetchedAt: string
}

export interface ProviderBalanceRow {
  baseUrl: string
  apiKeyEnc: string | null
  providerCode: string
}

export type BalanceProviderKind = 'deepseek' | 'moonshot' | 'siliconflow' | 'openrouter'

export interface ParsedBalance {
  currency: string | null
  total: number | null
  granted?: number | null
  toppedUp?: number | null
  error?: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    const n = Number(trimmed)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function roundAmount(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

function parseDeepSeek(root: Record<string, unknown>): ParsedBalance {
  const rawInfos = Array.isArray(root.balance_infos) ? root.balance_infos : []
  const infos = rawInfos.map(asRecord).filter((x): x is Record<string, unknown> => !!x)
  if (infos.length === 0) {
    return { currency: null, total: null, error: '上游未返回余额信息' }
  }
  const picked =
    infos.find((x) => String(x.currency ?? '').toUpperCase() === 'CNY') ?? infos[0] ?? null
  if (!picked) return { currency: null, total: null, error: '上游未返回余额信息' }
  const total = toNumber(picked.total_balance)
  if (total === null) return { currency: null, total: null, error: '上游余额格式异常' }
  const currency =
    typeof picked.currency === 'string' && picked.currency.trim()
      ? picked.currency.trim().toUpperCase()
      : 'CNY'
  return {
    currency,
    total: roundAmount(total),
    granted: toNumber(picked.granted_balance),
    toppedUp: toNumber(picked.topped_up_balance),
  }
}

function parseMoonshot(root: Record<string, unknown>): ParsedBalance {
  const data = asRecord(root.data) ?? root
  const cash = toNumber(data.cash_balance)
  const voucher = toNumber(data.voucher_balance)
  const available = toNumber(data.available_balance)
  const total =
    available ?? (cash !== null || voucher !== null ? (cash ?? 0) + (voucher ?? 0) : null)
  if (total === null) return { currency: null, total: null, error: '上游余额格式异常' }
  return {
    currency: 'CNY',
    total: roundAmount(total),
    granted: voucher,
    toppedUp: cash,
  }
}

function parseSiliconFlow(root: Record<string, unknown>): ParsedBalance {
  const data = asRecord(root.data) ?? root
  const charge = toNumber(data.chargeBalance)
  const gift = toNumber(data.balance)
  const total =
    toNumber(data.totalBalance) ??
    (charge !== null || gift !== null ? (charge ?? 0) + (gift ?? 0) : null)
  if (total === null) return { currency: null, total: null, error: '上游余额格式异常' }
  return {
    currency: 'CNY',
    total: roundAmount(total),
    granted: gift,
    toppedUp: charge,
  }
}

function parseOpenRouter(root: Record<string, unknown>): ParsedBalance {
  const data = asRecord(root.data) ?? root
  const totalCredits = toNumber(data.total_credits ?? data.totalCredits)
  const totalUsage = toNumber(data.total_usage ?? data.totalUsage) ?? 0
  if (totalCredits === null) return { currency: null, total: null, error: '上游余额格式异常' }
  return {
    currency: 'USD',
    total: roundAmount(Math.max(0, totalCredits - totalUsage)),
  }
}

/** 纯解析函数：把不同平台的余额响应归一为统一结构，方便单测覆盖。 */
export function parseBalancePayload(kind: BalanceProviderKind, payload: unknown): ParsedBalance {
  const root = asRecord(payload)
  if (!root) return { currency: null, total: null, error: '上游余额数据格式异常' }
  switch (kind) {
    case 'deepseek':
      return parseDeepSeek(root)
    case 'moonshot':
      return parseMoonshot(root)
    case 'siliconflow':
      return parseSiliconFlow(root)
    case 'openrouter':
      return parseOpenRouter(root)
    default:
      return { currency: null, total: null, error: '暂不支持该平台余额查询' }
  }
}

export interface BalanceEndpoint {
  kind: BalanceProviderKind
  url: string
}

/** 根据 providerCode 或已知官方域名识别余额接口；未知平台返回 null。 */
export function resolveBalanceEndpoint(row: {
  baseUrl: string
  providerCode: string
}): BalanceEndpoint | null {
  let parsed: URL
  try {
    parsed = new URL(row.baseUrl)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  const host = parsed.hostname.toLowerCase()
  const code = row.providerCode.toLowerCase()
  let kind: BalanceProviderKind | null = null
  if (code === 'deepseek' || host === 'api.deepseek.com') {
    kind = 'deepseek'
  } else if (code === 'moonshot' || host.endsWith('moonshot.cn') || host.endsWith('moonshot.ai')) {
    kind = 'moonshot'
  } else if (code === 'siliconflow' || host.endsWith('siliconflow.cn')) {
    kind = 'siliconflow'
  } else if (code === 'openrouter' || host === 'openrouter.ai') {
    kind = 'openrouter'
  }
  if (!kind) return null
  switch (kind) {
    case 'deepseek':
      return { kind, url: `${parsed.origin}/user/balance` }
    case 'moonshot':
      return { kind, url: `${parsed.origin}/v1/users/me/balance` }
    case 'siliconflow':
      return { kind, url: `${parsed.origin}/v1/user/info` }
    case 'openrouter':
      return { kind, url: `${parsed.origin}/api/v1/credits` }
    default:
      return null
  }
}

function describeHttpFailure(status: number): string {
  if (status === 401 || status === 403) return '密钥无效或无权查询余额'
  if (status === 404) return '该平台未开放余额查询接口'
  if (status === 429) return '余额查询过于频繁，请稍后再试'
  return `余额查询失败（状态码 ${status}）`
}

/** 查询上游余额（只读、不计费）。任何异常都收敛为 ok:false，不向上抛。 */
export async function fetchProviderBalance(row: ProviderBalanceRow): Promise<ProviderBalanceInfo> {
  const fetchedAt = new Date().toISOString()
  const endpoint = resolveBalanceEndpoint(row)
  if (!endpoint) {
    return { supported: false, ok: false, currency: null, total: null, fetchedAt }
  }
  const apiKey = getDecryptedApiKey({ apiKeyEnc: row.apiKeyEnc })
  if (!apiKey) {
    return {
      supported: true,
      ok: false,
      currency: null,
      total: null,
      error: '模型密钥未配置',
      fetchedAt,
    }
  }
  try {
    const resp = await safeFetch(endpoint.url, {
      method: 'GET',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'x-api-key': apiKey,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(BALANCE_TIMEOUT_MS),
    })
    if (!resp.ok) {
      return {
        supported: true,
        ok: false,
        currency: null,
        total: null,
        error: describeHttpFailure(resp.status),
        fetchedAt,
      }
    }
    let payload: unknown
    try {
      payload = await resp.json()
    } catch {
      return {
        supported: true,
        ok: false,
        currency: null,
        total: null,
        error: '上游返回的余额数据无法解析',
        fetchedAt,
      }
    }
    const parsed = parseBalancePayload(endpoint.kind, payload)
    if (parsed.total === null) {
      return {
        supported: true,
        ok: false,
        currency: parsed.currency,
        total: null,
        error: parsed.error ?? '上游未返回余额',
        fetchedAt,
      }
    }
    return {
      supported: true,
      ok: true,
      currency: parsed.currency,
      total: parsed.total,
      granted: parsed.granted ?? null,
      toppedUp: parsed.toppedUp ?? null,
      fetchedAt,
    }
  } catch (e) {
    const err = e as Error
    const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError'
    return {
      supported: true,
      ok: false,
      currency: null,
      total: null,
      error: timedOut ? '余额查询超时，请稍后再试' : '网络异常，暂时无法查询余额',
      fetchedAt,
    }
  }
}
