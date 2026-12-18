// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局自动取数(2026-12-17 立)。
 *
 * 只做两件事:
 *   1) 用托管的税局会话(桌面端内置浏览器回写的 Cookie)直连电子税务局接口,
 *      取「税种核定」与「申报历史」;
 *   2) 把税局原始回包规范化成平台口径(税种类型 / 申报周期 / 所属期 …)。
 *
 * 边界:只读不写。不代提交、不代缴款。
 * 说明:税局前置网关对「无浏览器特征」的服务端直连会回 412,所以这里刻意带上
 * 与桌面端内置浏览器一致的请求头;网关拦截与「会话失效(业务码 9999)」分开报,
 * 前者不能当成会话过期,后者必须把会话标成需重新登录。
 */

import { constants as cryptoConstants } from 'node:crypto'
import https from 'node:https'
import WebSocket from 'ws'

import type { FilingCycle } from './tax-period.js'
import type { TaxType } from './tax-service.js'

export const ETAX_ORIGIN = 'https://etax.jilin.chinatax.gov.cn:8443'
const ETAX_HOST = 'etax.jilin.chinatax.gov.cn'
const ETAX_PORT = 8443
const ETAX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0'

export interface EtaxCookie {
  name: string
  value: string
  domain?: string
  path?: string
}

/** 取某个请求路径该带的 Cookie:按域名后缀与 path 前缀过滤,不把 tpass 等其它域的 Cookie 混进来。 */
export function cookieHeaderFor(cookies: EtaxCookie[], host: string, reqPath: string): string {
  const h = host.toLowerCase()
  return cookies
    .filter((c) => {
      if (!c || !c.name) return false
      const dom = (c.domain || '').replace(/^\./, '').toLowerCase()
      if (dom && !(h === dom || h.endsWith('.' + dom))) return false
      const p = c.path || '/'
      return p === '/' || reqPath.startsWith(p)
    })
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
}

/** 业务码 9999 / 文案带「会话失效」= 税局会话过期,必须重新登录;与网关 412 不是一回事。 */
export function isEtaxSessionInvalid(json: unknown): boolean {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return false
  const o = json as Record<string, unknown>
  const code = o.code ?? o.Code
  if (code !== undefined && code !== null && String(code) === '9999') return true
  const msg = String(o.msg ?? o.message ?? o.Message ?? '')
  return /会话失效|请重新登录|登录超时|未登录/.test(msg)
}

export interface EtaxHttpResult {
  status: number
  text: string
  json: unknown
  /** Set-Cookie 原串：服务端保活命中税局续期时据此更新号池会话票。 */
  setCookies: string[]
}

export interface EtaxPostOptions {
  origin?: string
  host?: string
  port?: number
  timeoutMs?: number
}

/** 以 JSON POST 调税局同站接口(cookie 走请求头,不跟随跳转)。 */
export function postEtaxJson(
  cookies: EtaxCookie[],
  reqPath: string,
  body: unknown,
  opts: EtaxPostOptions = {},
): Promise<EtaxHttpResult> {
  const host = opts.host ?? ETAX_HOST
  const port = opts.port ?? ETAX_PORT
  const origin = opts.origin ?? ETAX_ORIGIN
  const payload = JSON.stringify(body ?? {})
  const headers: Record<string, string | number> = {
    'User-Agent': ETAX_UA,
    Accept: 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Content-Type': 'application/json;charset=UTF-8',
    Origin: origin,
    Referer: `${origin}/mhzx/api/mhsy/index`,
    Cookie: cookieHeaderFor(cookies, host, reqPath),
    'Content-Length': Buffer.byteLength(payload),
  }
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host,
        port,
        path: reqPath,
        method: 'POST',
        headers,
        // 税局网关的 TLS 握手需要放开 legacy renegotiation,否则连握手都过不去
        secureOptions: cryptoConstants.SSL_OP_LEGACY_SERVER_CONNECT,
        timeout: opts.timeoutMs ?? 15_000,
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let json: unknown = null
          try {
            json = JSON.parse(text)
          } catch {
            json = null
          }
          const rawSetCookie = res.headers['set-cookie']
          const setCookies = Array.isArray(rawSetCookie)
            ? rawSetCookie
            : rawSetCookie
              ? [rawSetCookie]
              : []
          resolve({ status: res.statusCode ?? 0, text, json, setCookies })
        })
      },
    )
    req.on('timeout', () => req.destroy(new Error('税局接口请求超时')))
    req.on('error', (err) => reject(err))
    req.write(payload)
    req.end()
  })
}

/**
 * 在回包里找第一个「元素对象带指定字段」的数组 —— 税局各接口外层包法不一
 * (Data.SfzrdxxList / Response.Data.Result.List …),按字段名定位比写死路径稳。
 */
function findArrayWithField(node: unknown, keyPattern: RegExp, depth = 0): unknown[] | null {
  if (depth > 8 || node === null || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const item of node) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const keys = Object.keys(item as Record<string, unknown>)
        if (keys.some((k) => keyPattern.test(k))) return node
      }
    }
    for (const item of node) {
      const found = findArrayWithField(item, keyPattern, depth + 1)
      if (found) return found
    }
    return null
  }
  for (const v of Object.values(node as Record<string, unknown>)) {
    const found = findArrayWithField(v, keyPattern, depth + 1)
    if (found) return found
  }
  return null
}

export type EtaxFetchFailReason = 'session_invalid' | 'gateway_blocked' | 'network' | 'bad_payload'

export type EtaxFetchResult<T> =
  | { ok: true; items: T[]; raw: unknown; setCookies?: string[] }
  | { ok: false; reason: EtaxFetchFailReason; status?: number; message: string }

function fail(reason: EtaxFetchFailReason, message: string, status?: number): {
  ok: false
  reason: EtaxFetchFailReason
  status?: number
  message: string
} {
  return status === undefined ? { ok: false, reason, message } : { ok: false, reason, status, message }
}

/** 税种核定(征收项目认定明细)原始列表。 */
export async function fetchEtaxTaxProfilesRaw(
  cookies: EtaxCookie[],
): Promise<EtaxFetchResult<Record<string, unknown>>> {
  const reqPath = '/xxbg/api/ztxxbg/ysbsfzxxbg/v1/initView'
  try {
    const res = await postEtaxJson(cookies, reqPath, {})
    if (res.status === 412 || res.status === 403) {
      return fail('gateway_blocked', `税局前置网关拦截了服务端直连(HTTP ${res.status})`, res.status)
    }
    if (res.status < 200 || res.status >= 300) {
      return fail('bad_payload', `税局税种核定接口返回 HTTP ${res.status}`, res.status)
    }
    if (res.json === null) return fail('bad_payload', '税局税种核定接口回包不是 JSON', res.status)
    if (isEtaxSessionInvalid(res.json)) {
      return fail('session_invalid', '税局提示会话失效,需要重新登录', res.status)
    }
    const list = findArrayWithField(res.json, /^zsxmmc$/i)
    if (!list) return fail('bad_payload', '税局税种核定回包里没有找到明细列表', res.status)
    return {
      ok: true,
      items: list.filter(
        (x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object' && !Array.isArray(x),
      ),
      raw: res.json,
      setCookies: res.setCookies,
    }
  } catch (err) {
    return fail('network', `税局税种核定接口请求失败:${(err as Error).message}`)
  }
}

/**
 * 借桌面端（智汇AI）已登录的内置浏览器 WebView（CDP 端口，默认 127.0.0.1:9333）
 * 在同一税局源内发同源 JSON POST。
 *
 * 立因：税局前置 WAF 对 Node 直连 /sbzx 这类接口会回 412，但浏览器内核（HTTP/2+TLS 指纹）
 * 的同源 fetch 能正常返回。这里只复用正在运行的桌面端内置 WebView，不自起浏览器、
 * 不新建/复制配置目录。为防串号：要求页面 localStorage.xwcj_tpass_token 必须能在本次
 * 托管 Cookie 里找到对应的 `tpass_<token>`，不一致直接拒绝。
 */
export async function fetchEtaxJsonViaDesktopWebView(
  cookies: EtaxCookie[],
  reqPath: string,
  body: unknown,
  timeoutMs = 15_000,
): Promise<EtaxHttpResult | null> {
  const port = Number(process.env.TAX_DESKTOP_CDP_PORT || 9333)
  if (!Number.isFinite(port) || port <= 0) return null
  let targets: Array<{ type?: string; url?: string; webSocketDebuggerUrl?: string }>
  try {
    const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(2500),
    })
    if (!listRes.ok) return null
    targets = (await listRes.json()) as Array<{ type?: string; url?: string; webSocketDebuggerUrl?: string }>
  } catch {
    return null
  }
  const target = targets.find(
    (t) => t.type === 'page' && typeof t.url === 'string' && /chinatax\.gov\.cn/.test(t.url),
  )
  if (!target?.webSocketDebuggerUrl) return null

  return await new Promise<EtaxHttpResult | null>((resolve) => {
    let settled = false
    const ws = new WebSocket(target.webSocketDebuggerUrl as string, { handshakeTimeout: 3000 })
    const timer = setTimeout(() => finish(null), timeoutMs)
    function finish(r: EtaxHttpResult | null): void {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        ws.terminate()
      } catch {
        /* 已断开 */
      }
      resolve(r)
    }
    let seq = 0
    const pending = new Map<number, (msg: { result?: { result?: { value?: unknown } } }) => void>()
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          id?: number
          result?: { result?: { value?: unknown } }
        }
        if (msg.id && pending.has(msg.id)) {
          pending.get(msg.id)?.(msg)
          pending.delete(msg.id)
        }
      } catch {
        /* 忽略非 JSON 帧 */
      }
    })
    ws.on('error', () => finish(null))
    ws.on('close', () => finish(null))
    const call = (method: string, params: Record<string, unknown>) =>
      new Promise<{ result?: { result?: { value?: unknown } } }>((res) => {
        const id = ++seq
        pending.set(id, res)
        ws.send(JSON.stringify({ id, method, params }))
      })
    ws.on('open', () => {
      void (async () => {
        try {
          const tokenRes = await call('Runtime.evaluate', {
            expression:
              "(function(){try{return localStorage.getItem('xwcj_tpass_token')||''}catch(e){return ''}})()",
            returnByValue: true,
          })
          const token = String(tokenRes.result?.result?.value ?? '')
          if (!token || !cookies.some((c) => c.name === token && Boolean(c.value))) {
            finish(null)
            return
          }
          const payload = JSON.stringify(body ?? {})
          const expression =
            '(async function(){try{' +
            `var r=await fetch(${JSON.stringify(reqPath)},{method:'POST',credentials:'include',headers:{'Content-Type':'application/json;charset=UTF-8','Accept':'application/json, text/plain, */*'},body:${JSON.stringify(payload)}});` +
            'var text=await r.text();return JSON.stringify({status:r.status,text:text});' +
            '}catch(e){return JSON.stringify({status:0,text:String(e&&e.message||e)});}})()'
          const r = await call('Runtime.evaluate', {
            expression,
            awaitPromise: true,
            returnByValue: true,
          })
          const raw = r.result?.result?.value
          if (typeof raw !== 'string' || !raw) {
            finish(null)
            return
          }
          const parsed = JSON.parse(raw) as { status?: unknown; text?: unknown }
          if (typeof parsed.status !== 'number' || !parsed.status || typeof parsed.text !== 'string') {
            finish(null)
            return
          }
          let json: unknown = null
          try {
            json = JSON.parse(parsed.text)
          } catch {
            json = null
          }
          finish({ status: parsed.status, text: parsed.text, json, setCookies: [] })
        } catch {
          finish(null)
        }
      })()
    })
  })
}

/** 申报历史(已申报信息)原始列表;按页拉齐,最多 10 页。 */
export async function fetchEtaxFilingHistoryRaw(
  cookies: EtaxCookie[],
  fromYmd: string,
  toYmd: string,
  pageSize = 50,
): Promise<EtaxFetchResult<Record<string, unknown>>> {
  const reqPath = '/sbzx/api/ggsfsb/gzsb/v1/listSbxx'
  const all: Record<string, unknown>[] = []
  let total = -1
  try {
    for (let page = 1; page <= 10; page += 1) {
      const body = {
        Sbrqq: fromYmd,
        Sbrqz: toYmd,
        YzpzzlDm: '',
        PageNumber: page,
        PageSize: pageSize,
      }
      let res = await postEtaxJson(cookies, reqPath, body)
      if (res.status === 412 || res.status === 403) {
        const viaDesktop = await fetchEtaxJsonViaDesktopWebView(cookies, reqPath, body)
        if (viaDesktop && viaDesktop.status >= 200 && viaDesktop.status < 300) {
          res = viaDesktop
        } else {
          return fail(
            'gateway_blocked',
            `税局前置网关拦截了服务端直连(HTTP ${res.status})，桌面端内置浏览器兜底也未成功`,
            res.status,
          )
        }
      }
      if (res.status < 200 || res.status >= 300) {
        return fail('bad_payload', `税局申报历史接口返回 HTTP ${res.status}`, res.status)
      }
      if (res.json === null) return fail('bad_payload', '税局申报历史接口回包不是 JSON', res.status)
      if (isEtaxSessionInvalid(res.json)) {
        return fail('session_invalid', '税局提示会话失效,需要重新登录', res.status)
      }
      const list = findArrayWithField(res.json, /^sbuuid$/i)
      if (!list) return fail('bad_payload', '税局申报历史回包里没有找到记录列表', res.status)
      const rows = list.filter(
        (x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object' && !Array.isArray(x),
      )
      all.push(...rows)
      const totalRaw = (res.json as { Response?: { Data?: { Result?: { Total?: unknown } } } })
        ?.Response?.Data?.Result?.Total
      const parsedTotal = Number(totalRaw)
      if (Number.isFinite(parsedTotal) && parsedTotal >= 0) total = parsedTotal
      if (rows.length < pageSize) break
      if (total >= 0 && all.length >= total) break
    }
    return { ok: true, items: all, raw: { total, count: all.length } }
  } catch (err) {
    return fail('network', `税局申报历史接口请求失败:${(err as Error).message}`)
  }
}

// ───────────────────────── 规范化 ─────────────────────────

/** 不区分大小写地从对象里取第一个非空字符串字段。 */
function pickCI(obj: Record<string, unknown>, candidates: string[]): string {
  const map = new Map<string, unknown>()
  for (const k of Object.keys(obj)) map.set(k.toLowerCase(), obj[k])
  for (const c of candidates) {
    const v = map.get(c.toLowerCase())
    if (typeof v === 'string' && v.trim()) return v.trim()
    if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  }
  return ''
}

const TAX_TYPE_BY_NAME: Array<[RegExp, TaxType]> = [
  [/增值税/, 'VAT'],
  [/城市维护建设税|教育费附加|地方教育附加/, 'SURTAX'],
  [/企业所得税/, 'CIT'],
  [/个人所得税/, 'IIT'],
  [/印花税/, 'STAMP'],
  [/消费税/, 'CONSUMPTION'],
  [/房产税/, 'PROPERTY'],
  [/城镇土地使用税/, 'LAND_USE'],
  [/车船税/, 'VEHICLE_VESSEL'],
  [/文化事业建设费/, 'CULTURE'],
]

/** 按名称归税种;非税收入 / 残保金等统一落 OTHER。 */
export function mapTaxTypeByName(name: string): TaxType {
  for (const [re, t] of TAX_TYPE_BY_NAME) if (re.test(name)) return t
  return 'OTHER'
}

/** '20240101' / '2024-01-01 00:00:00' / ISO → 'YYYY-MM-DD';空返回 null。 */
export function normalizeEtaxDate(raw: string): string | null {
  const m = raw.match(/^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/)
  if (!m) return null
  return `${m[1]}-${m[2]}-${m[3]}`
}

/** 纳税期限名称(按月/按季/按年/按次) → 平台 filingCycle。 */
export function filingCycleFromNsqx(nsqxmc: string): FilingCycle {
  if (/季/.test(nsqxmc)) return 'quarterly'
  if (/年/.test(nsqxmc)) return 'annual'
  return 'monthly'
}

/** 税率(0.13 / 13% / 13)→ 0~1 小数;解析不了返回 null。 */
export function parseEtaxRate(raw: string): number | null {
  const s = raw.replace(/[%％\s]/g, '')
  if (!s) return null
  const isPct = /[%％]/.test(raw)
  let n = Number(s)
  if (!Number.isFinite(n) || n < 0) return null
  if (isPct || n > 1) n = n / 100
  if (n > 1) return null
  return Math.round(n * 10_000) / 10_000
}

export interface EtaxTaxProfile {
  taxType: TaxType
  /** 征收项目(如 增值税) */
  taxItemName: string
  /** 征收品目/子目(如 商业(17%、16%、13%) 的合并名,回填备注用) */
  itemNames: string[]
  filingCycle: FilingCycle
  collectionMethod: 'audit' | 'deemed'
  effectiveFrom: string | null
  effectiveTo: string | null
  rate: number | null
  remark: string
}

function isDateInRange(from: string | null, to: string | null, today: string): boolean {
  if (from && from > today) return false
  if (to && to < today) return false
  return true
}

/**
 * 把税局税种核定明细整理成「每个税种一条生效核定」。
 * 明细里同一税种会按品目/子目/有效期拆成多行,平台侧只认 active 的一条;
 * 已过有效期的组直接丢弃,不生成不存在的申报任务。
 */
export function normalizeEtaxTaxProfiles(rawItems: unknown[], today: string): EtaxTaxProfile[] {
  interface Row {
    taxType: TaxType
    taxItemName: string
    itemName: string
    cycle: FilingCycle
    method: 'audit' | 'deemed'
    from: string | null
    to: string | null
    rate: number | null
    nsqxmc: string
    sbqxmc: string
    active: boolean
  }
  const rows: Row[] = []
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue
    const o = raw as Record<string, unknown>
    const name = pickCI(o, ['Zsxmmc'])
    if (!name) continue
    const sub = [pickCI(o, ['Zspmmc']), pickCI(o, ['Zszmmc'])].filter(Boolean).join(' / ')
    const nsqxmc = pickCI(o, ['Nsqxmc'])
    const from = normalizeEtaxDate(pickCI(o, ['Rdyxqq']))
    const to = normalizeEtaxDate(pickCI(o, ['Rdyxqz']))
    const methodText = Object.values(o)
      .filter((v): v is string => typeof v === 'string')
      .join(' ')
    const method: 'audit' | 'deemed' = /核定/.test(methodText) && !/查账/.test(methodText) ? 'deemed' : 'audit'
    rows.push({
      taxType: mapTaxTypeByName(name),
      taxItemName: name,
      itemName: sub || name,
      cycle: filingCycleFromNsqx(nsqxmc),
      method,
      from,
      to,
      rate: parseEtaxRate(pickCI(o, ['Zsl'])),
      nsqxmc,
      sbqxmc: pickCI(o, ['Sbqxmc']),
      active: isDateInRange(from, to, today),
    })
  }
  const byType = new Map<TaxType, Row[]>()
  for (const r of rows) {
    const arr = byType.get(r.taxType) ?? []
    arr.push(r)
    byType.set(r.taxType, arr)
  }
  const out: EtaxTaxProfile[] = []
  for (const [taxType, group] of byType) {
    const activeRows = group.filter((r) => r.active)
    if (!activeRows.length) continue
    const primary = activeRows[0]!
    const itemNames = Array.from(new Set(activeRows.map((r) => r.itemName).filter(Boolean)))
    const remarkParts = [
      '税局核定自动同步',
      itemNames.join('、'),
      primary.nsqxmc,
      primary.sbqxmc,
    ].filter(Boolean)
    out.push({
      taxType,
      taxItemName: primary.taxItemName,
      itemNames,
      filingCycle: primary.cycle,
      collectionMethod: primary.method,
      effectiveFrom: activeRows.map((r) => r.from).filter((d): d is string => Boolean(d)).sort()[0] ?? null,
      effectiveTo:
        activeRows.every((r) => r.to === null)
          ? null
          : activeRows.map((r) => r.to).filter((d): d is string => Boolean(d)).sort().pop() ?? null,
      rate: primary.rate,
      remark: remarkParts.join('｜'),
    })
  }
  return out
}

export interface EtaxFilingRecord {
  externalId: string
  taxType: TaxType
  /** monthly → YYYY-MM;quarterly → YYYY-Qn;annual → YYYY;其它粒度退回起止日 */
  period: string
  periodStart: string
  periodEnd: string
  /** 申报日期 */
  declaredAt: string | null
  formCode: string
  formName: string
  declaredTax: string | null
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** 税款所属期起止 → 平台期间口径。 */
export function periodFromRange(start: string, end: string): { period: string } {
  const ms = start.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const me = end.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!ms || !me) return { period: `${start}~${end}` }
  const sy = Number(ms[1])
  const sm = Number(ms[2])
  const sd = Number(ms[3])
  const ey = Number(me[1])
  const em = Number(me[2])
  const ed = Number(me[3])
  if (sy === ey && sm === 1 && sd === 1 && em === 12 && ed === 31) return { period: String(sy) }
  if (sy === ey && sd === 1 && ed === lastDayOfMonth(ey, em) && em - sm === 2 && (sm - 1) % 3 === 0) {
    return { period: `${sy}-Q${(sm - 1) / 3 + 1}` }
  }
  if (sy === ey && sm === em && sd === 1 && ed === lastDayOfMonth(ey, em)) {
    return { period: `${sy}-${String(sm).padStart(2, '0')}` }
  }
  return { period: `${start}~${end}` }
}

/** 申报历史明细 → 平台口径记录(按 externalId 去重)。 */
export function normalizeEtaxFilingHistory(rawItems: unknown[]): EtaxFilingRecord[] {
  const seen = new Set<string>()
  const out: EtaxFilingRecord[] = []
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue
    const o = raw as Record<string, unknown>
    const start = normalizeEtaxDate(pickCI(o, ['skssqq'])) ?? ''
    const end = normalizeEtaxDate(pickCI(o, ['skssqz'])) ?? ''
    const formName = pickCI(o, ['sbbMc'])
    if (!start || !end) continue
    const externalId = pickCI(o, ['sbuuid']) || pickCI(o, ['pzxh']) || `${start}|${end}|${formName}`
    if (seen.has(externalId)) continue
    seen.add(externalId)
    out.push({
      externalId,
      taxType: mapTaxTypeByName(formName),
      period: periodFromRange(start, end).period,
      periodStart: start,
      periodEnd: end,
      declaredAt: normalizeEtaxDate(pickCI(o, ['sbrq'])),
      formCode: pickCI(o, ['yzpzzlDm']),
      formName,
      declaredTax: pickCI(o, ['ynse']) || null,
    })
  }
  return out
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
