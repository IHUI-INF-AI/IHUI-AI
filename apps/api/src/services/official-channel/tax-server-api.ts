// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局官方只读数据接口服务端直调（2026-12-23）。
 *
 * 复用电子税务局自动取数已有的税种核定、申报历史接口与税局号池 Cookie，
 * 让桌面端未打开税局页面时也能从服务端直接取数；只读不写，不代申报不代缴款。
 */
import { fetchEtaxFilingHistoryRaw, fetchEtaxTaxProfilesRaw } from '../fin-accounting/etax-pull.js'
import { readTaxSession } from '../tax-session-vault.js'

export const TAX_TAX_PROFILES_PATH = '/xxbg/api/ztxxbg/ysbsfzxxbg/v1/initView'
export const TAX_FILING_HISTORY_PATH = '/sbzx/api/ggsfsb/gzsb/v1/listSbxx'

export interface TaxServerApiResult {
  ok: boolean
  transport: 'server-fetch' | 'none'
  status?: number
  code?: string
  message?: string
  data?: unknown
  body?: unknown
  durationMs: number
}

function shanghaiDate(offsetDays: number): string {
  const date = new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000)
  return date.toISOString().slice(0, 10)
}

function compactDate(value: unknown, fallback: string): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.length >= 8) return digits.slice(0, 8)
  return fallback.replace(/[^0-9]/g, '').slice(0, 8)
}

export async function invokeTaxServerApi(input: {
  path: string
  payload: Record<string, unknown>
  startedAt: number
}): Promise<TaxServerApiResult | null> {
  if (input.path !== TAX_TAX_PROFILES_PATH && input.path !== TAX_FILING_HISTORY_PATH) return null
  let creds: Awaited<ReturnType<typeof readTaxSession>>['creds']
  try {
    const session = await readTaxSession('admin')
    creds = session.creds
  } catch (error) {
    return {
      ok: false,
      transport: 'none',
      message: `读取税局号池失败：${(error as Error).message}`.slice(0, 240),
      durationMs: Date.now() - input.startedAt,
    }
  }
  const cookies = creds?.cookies ?? []
  if (!cookies.length) {
    return {
      ok: false,
      transport: 'none',
      message: '税局号池没有可用会话，需要重新登录一次后才能恢复自动取数',
      durationMs: Date.now() - input.startedAt,
    }
  }
  if (input.path === TAX_TAX_PROFILES_PATH) {
    const result = await fetchEtaxTaxProfilesRaw(cookies)
    if (!result.ok) {
      return {
        ok: false,
        transport: result.reason === 'network' ? 'none' : 'server-fetch',
        status: result.status,
        code: result.reason,
        message:
          result.reason === 'session_invalid'
            ? '税局登录态已失效，需要重新登录一次后才能恢复自动取数'
            : result.message,
        durationMs: Date.now() - input.startedAt,
      }
    }
    return {
      ok: true,
      transport: 'server-fetch',
      data: result.items,
      body: result.raw,
      durationMs: Date.now() - input.startedAt,
    }
  }
  const fromYmd = compactDate(input.payload.fromYmd, shanghaiDate(-365))
  const toYmd = compactDate(input.payload.toYmd, shanghaiDate(0))
  const result = await fetchEtaxFilingHistoryRaw(cookies, fromYmd, toYmd)
  if (!result.ok) {
    return {
      ok: false,
      transport: result.reason === 'network' ? 'none' : 'server-fetch',
      status: result.status,
      code: result.reason,
      message:
        result.reason === 'session_invalid'
          ? '税局登录态已失效，需要重新登录一次后才能恢复自动取数'
          : result.message,
      durationMs: Date.now() - input.startedAt,
    }
  }
  return {
    ok: true,
    transport: 'server-fetch',
    data: result.items,
    body: result.raw,
    durationMs: Date.now() - input.startedAt,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
