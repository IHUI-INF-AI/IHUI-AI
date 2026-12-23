// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅数据接口调用桥(2026-12-20)。
 *
 * 直接使用桌面端内置浏览器当前已登录官方页面的请求能力发请求:
 *   - 医保页面的 axios 实例会自动给请求体做 SM4 加密 + SM2 签名,并自动解密响应,
 *     所以这里不复制对方加密代码、也不保存任何密钥,只把业务参数交给页面自己的请求实例;
 *   - 人社/税务页面若找到与本域名匹配的 axios 实例同样复用其拦截器,
 *     否则退回页面内同源 fetch(浏览器自动携带登录 Cookie)。
 * 只允许访问当前渠道官方域名内的相对路径,不接受外部地址。
 */
import { CdpSession, findOfficialTarget, type CdpTarget } from './cdp-client.js'
import {
  OFFICIAL_CHANNEL_LABELS,
  isOfficialChannelUrl,
  type OfficialChannel,
} from './official-domains.js'
import { hasMedicalServerSession, invokeMedicalServerApi } from './medical-server-api.js'
import { invokeHrssServerApiFromVault } from './hrss-server-client.js'
import { invokeTaxServerApi } from './tax-server-api.js'

type OfficialApiHttpMethod = 'GET' | 'POST'

interface OfficialApiRawInput {
  channel: OfficialChannel
  path: string
  method?: OfficialApiHttpMethod
  payload?: Record<string, unknown> | null
  query?: Record<string, string> | null
  timeoutMs?: number
  target?: CdpTarget | null
}

export interface OfficialApiCallResult {
  ok: boolean
  channel: OfficialChannel
  path: string
  method: OfficialApiHttpMethod
  transport: 'page-axios' | 'page-fetch' | 'server-fetch' | 'none'
  status?: number
  code?: string | number
  message?: string
  /** 响应体中 data 字段的内容(若没有 data 字段则为整个响应体) */
  data?: unknown
  /** 官方页面原始响应体(已由页面自身完成解密) */
  body?: unknown
  durationMs: number
}

interface PageCallResult {
  ok?: boolean
  transport?: 'page-axios' | 'page-fetch'
  status?: number
  body?: unknown
  message?: string
  error?: string
}

const SAFE_PATH_RE = /^\/[A-Za-z0-9_\-./%?=&]*$/

export function validateOfficialApiPath(path: string): string {
  const value = String(path ?? '').trim()
  if (!value || value.length > 500) throw new Error('官方接口路径不能为空且不能超过 500 个字符')
  if (!value.startsWith('/') || value.startsWith('//')) {
    throw new Error('官方接口路径必须是以单个斜杠开头的站内相对路径')
  }
  if (value.includes('\\') || value.includes('\0') || /[\r\n]/.test(value)) {
    throw new Error('官方接口路径包含非法字符')
  }
  if (!SAFE_PATH_RE.test(value)) {
    throw new Error('官方接口路径包含未允许的字符')
  }
  return value
}

function serializeForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/**
 * 在官方页面里执行的调用脚本。
 * 这段脚本只做三件事:找当前页面的请求实例、按参数发一次请求、把结果原样带回后端;
 * 不读取、不落盘、不外传任何 Cookie 或本地存储。
 */
function buildPageCallExpression(input: {
  channel: OfficialChannel
  path: string
  method: OfficialApiHttpMethod
  payload: Record<string, unknown>
  query: Record<string, string>
  timeoutMs: number
}): string {
  const config = serializeForScript({
    channel: input.channel,
    path: input.path,
    method: input.method,
    payload: input.payload,
    query: input.query,
    timeoutMs: input.timeoutMs,
  })
  return `(async () => {
  const cfg = ${config};
  const extractMessage = (body, fallback) => {
    if (body && typeof body === 'object') {
      const msg = body.message || body.msg || body.errorMsg || body.resultMsg;
      if (msg) return String(msg).slice(0, 500);
    }
    if (typeof body === 'string' && body.trim()) return body.trim().slice(0, 500);
    return fallback || '官方接口调用失败';
  };
  const normalizeBody = (res) => {
    if (res && typeof res === 'object' && !Array.isArray(res)) {
      const hasEnvelope = ('code' in res) || ('type' in res) || ('success' in res);
      if (hasEnvelope) return res;
      if ('data' in res) return res.data;
    }
    return res;
  };
  const businessError = (body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    const type = String(body.type || '').toLowerCase();
    if (type === 'error' || type === 'fail' || type === 'failure') {
      return extractMessage(body, '官方接口返回失败');
    }
    if (body.success === false) return extractMessage(body, '官方接口返回失败');
    const msg = String(body.message || body.msg || '');
    if (body.code !== undefined && body.code !== null) {
      const code = String(body.code);
      const okCode = code === '0' || code === '200' || code === '0000' || code === '000000';
      if (!okCode && (type || /失败|异常|错误|无效/.test(msg))) {
        return extractMessage(body, '官方接口错误(' + code + ')');
      }
    }
    return null;
  };

  try {
    const queryString = new URLSearchParams(cfg.query || {}).toString();
    const targetUrl = new URL(cfg.path + (queryString ? (cfg.path.includes('?') ? '&' : '?') + queryString : ''), location.origin);
    if (targetUrl.origin !== location.origin) {
      return JSON.stringify({ ok: false, transport: 'none', error: '接口地址不在当前官方页面域名内' });
    }

    const findRequire = () => {
      if (typeof window.__ihuiWebpackRequire === 'function') return window.__ihuiWebpackRequire;
      const probe = (container, webpack5) => {
        let captured = null;
        try {
          const id = '__ihui_probe_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
          const moduleFactory = function(module, exports, require) { captured = require; };
          const modules = {};
          modules[id] = moduleFactory;
          if (webpack5) {
            container.push([[id], modules, function() {}]);
          } else {
            container.push([[id], modules, [[id]]]);
          }
        } catch (e) {}
        return captured;
      };
      try {
        if (Array.isArray(window.webpackJsonp)) {
          const req = probe(window.webpackJsonp, false);
          if (req) { window.__ihuiWebpackRequire = req; return req; }
        }
      } catch (e) {}
      try {
        for (const key of Object.keys(window)) {
          if (!/^webpackChunk/i.test(key)) continue;
          const container = window[key];
          if (!container || typeof container.push !== 'function') continue;
          const req = probe(container, true);
          if (req) { window.__ihuiWebpackRequire = req; return req; }
        }
      } catch (e) {}
      return null;
    };

    const isAxiosLike = (value) =>
      !!value && (typeof value === 'object' || typeof value === 'function') &&
      typeof value.post === 'function' && typeof value.get === 'function' &&
      !!value.defaults;

    const findAxiosClient = (req) => {
      if (!req) return null;
      const knownIds = cfg.channel === 'medical' ? ['0d5e'] : [];
      for (const id of knownIds) {
        try {
          const mod = req(id);
          const candidate = mod && (mod.a || mod.default || mod);
          if (isAxiosLike(candidate)) return { client: candidate, source: 'known:' + id };
        } catch (e) {}
      }
      let fallback = null;
      try {
        const cache = req.c && typeof req.c === 'object' ? req.c : {};
        for (const mod of Object.values(cache)) {
          const exp = mod && mod.exports;
          if (!exp) continue;
          const candidates = [exp, exp.a, exp.default, exp.default && exp.default.a];
          for (const candidate of candidates) {
            if (!isAxiosLike(candidate)) continue;
            const base = candidate.defaults && typeof candidate.defaults.baseURL === 'string'
              ? candidate.defaults.baseURL : '';
            if (base && (location.origin === base || location.origin.startsWith(base.replace(/\\/$/, '')))) {
              return { client: candidate, source: 'cache-base' };
            }
            if (!fallback) fallback = { client: candidate, source: 'cache-fallback' };
          }
        }
      } catch (e) {}
      if (cfg.channel === 'medical') return fallback;
      // 人社/税务未确认匹配时,优先页面同源 fetch,避免误用页面里无关的 axios 实例
      if (fallback && fallback.source === 'cache-base') return fallback;
      return null;
    };

    const req = findRequire();
    const axiosHit = findAxiosClient(req);
    if (axiosHit && (cfg.channel === 'medical' || axiosHit.source !== 'cache-fallback')) {
      const client = axiosHit.client;
      try {
        const requestConfig = {
          url: cfg.path,
          method: cfg.method,
          timeout: cfg.timeoutMs,
          headers: cfg.channel === 'medical' ? { encryptFlag: true } : {},
        };
        if (cfg.method === 'GET') requestConfig.params = cfg.query || {};
        else requestConfig.data = cfg.payload || {};
        const response = await client.request(requestConfig);
        const body = normalizeBody(response);
        const errMsg = businessError(body);
        return JSON.stringify({
          ok: !errMsg,
          transport: 'page-axios',
          status: response && response.status,
          body,
          error: errMsg || undefined,
        });
      } catch (err) {
        const resp = err && err.response;
        const body = resp ? normalizeBody(resp.data) : (err && err.data ? normalizeBody(err.data) : null);
        if (body) {
          return JSON.stringify({
            ok: false,
            transport: 'page-axios',
            status: resp && resp.status,
            body,
            error: businessError(body) || extractMessage(body, err && err.message),
          });
        }
        return JSON.stringify({
          ok: false,
          transport: 'page-axios',
          status: resp && resp.status,
          error: extractMessage(null, err && err.message ? err.message : String(err)),
        });
      }
    }

    const response = await fetch(targetUrl.toString(), {
      method: cfg.method,
      credentials: 'include',
      headers: {
        'Accept': 'application/json, text/plain, */*',
        ...(cfg.method === 'POST' ? { 'Content-Type': 'application/json;charset=UTF-8' } : {}),
      },
      body: cfg.method === 'POST' ? JSON.stringify(cfg.payload || {}) : undefined,
    });
    const text = await response.text();
    let body = text;
    try { body = text ? JSON.parse(text) : null; } catch (e) {}
    if (!response.ok) {
      return JSON.stringify({
        ok: false,
        transport: 'page-fetch',
        status: response.status,
        body,
        error: extractMessage(body, '官方接口 HTTP ' + response.status),
      });
    }
    const errMsg = businessError(body);
    return JSON.stringify({
      ok: !errMsg,
      transport: 'page-fetch',
      status: response.status,
      body,
      error: errMsg || undefined,
    });
  } catch (err) {
    return JSON.stringify({
      ok: false,
      transport: 'none',
      error: extractMessage(null, err && err.message ? err.message : String(err)),
    });
  }
})()`
}

function pickCode(body: unknown): string | number | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined
  const record = body as Record<string, unknown>
  const value = record.code
  return typeof value === 'string' || typeof value === 'number' ? value : undefined
}

function pickMessage(body: unknown, fallback?: string): string | undefined {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>
    for (const key of ['message', 'msg', 'errorMsg', 'resultMsg']) {
      const value = record[key]
      if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 500)
    }
  }
  return fallback
}

function unwrapData(body: unknown): unknown {
  let current = body
  // 部分官方接口会在 data 里再包一层 { code, type, message, data } 信封,逐层剥到真正业务数据
  for (let depth = 0; depth < 3; depth += 1) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) break
    const record = current as Record<string, unknown>
    if (!('data' in record)) break
    const looksLikeEnvelope =
      'code' in record || 'type' in record || 'message' in record || 'msg' in record
    if (!looksLikeEnvelope) break
    current = record.data
  }
  return current
}

function makeFailure(
  input: OfficialApiRawInput,
  startedAt: number,
  message: string,
  extra?: Partial<OfficialApiCallResult>,
): OfficialApiCallResult {
  return {
    ok: false,
    channel: input.channel,
    path: input.path,
    method: input.method ?? 'POST',
    transport: 'none',
    message,
    durationMs: Date.now() - startedAt,
    ...extra,
  }
}

/**
 * 通过当前已登录的官方页面执行一次真实数据接口请求。
 * 调用方只传渠道、站内路径和业务参数;登录态、签名、加密、解密都由官方页面自身完成。
 */
export async function invokeOfficialApiRaw(
  input: OfficialApiRawInput,
): Promise<OfficialApiCallResult> {
  const startedAt = Date.now()
  const method = input.method ?? 'POST'
  let path: string
  try {
    path = validateOfficialApiPath(input.path)
  } catch (err) {
    return makeFailure(input, startedAt, (err as Error).message)
  }
  const timeoutMs = Math.min(Math.max(input.timeoutMs ?? 20_000, 1000), 60_000)
  let target = input.target ?? null
  if (!target) {
    target = await findOfficialTarget((url) => isOfficialChannelUrl(input.channel, url)).catch(
      () => null,
    )
  }
  if (!target) {
    if (input.channel === 'medical' && method === 'POST') {
      const serverResult = await invokeMedicalServerApi({
        path,
        payload: input.payload ?? {},
        timeoutMs,
        startedAt,
      })
      if (serverResult) {
        return {
          ok: serverResult.ok,
          channel: 'medical',
          path,
          method,
          transport: serverResult.transport,
          status: serverResult.status,
          code: serverResult.code,
          message: serverResult.message,
          data: serverResult.body === undefined ? undefined : unwrapData(serverResult.body),
          body: serverResult.body,
          durationMs: serverResult.durationMs,
        }
      }
    }
    if (input.channel === 'hrss' && method === 'POST') {
      const hrssResult = await invokeHrssServerApiFromVault(path, input.payload ?? {})
      if (hrssResult) {
        return {
          ok: hrssResult.ok,
          channel: 'hrss',
          path,
          method,
          transport: 'server-fetch',
          status: hrssResult.status,
          code: hrssResult.code,
          message: hrssResult.message,
          data: hrssResult.body === undefined ? undefined : unwrapData(hrssResult.body),
          body: hrssResult.body,
          durationMs: Date.now() - startedAt,
        }
      }
    }
    if (input.channel === 'tax' && method === 'POST') {
      const taxResult = await invokeTaxServerApi({
        path,
        payload: input.payload ?? {},
        startedAt,
      })
      if (taxResult) {
        return {
          ok: taxResult.ok,
          channel: 'tax',
          path,
          method,
          transport: taxResult.transport,
          status: taxResult.status,
          code: taxResult.code,
          message: taxResult.message,
          data: taxResult.body === undefined ? undefined : unwrapData(taxResult.body),
          body: taxResult.body,
          durationMs: taxResult.durationMs,
        }
      }
    }
    return makeFailure(
      input,
      startedAt,
      `未找到${OFFICIAL_CHANNEL_LABELS[input.channel]}页面，请先在智汇AI桌面端内置浏览器登录并打开官方网厅`,
    )
  }
  let session: CdpSession | null = null
  try {
    session = await CdpSession.open(target)
    const expression = buildPageCallExpression({
      channel: input.channel,
      path,
      method,
      payload: input.payload ?? {},
      query: input.query ?? {},
      timeoutMs,
    })
    const raw = await session.evaluate<string>(expression, timeoutMs + 4000)
    let pageResult: PageCallResult
    try {
      pageResult = JSON.parse(String(raw ?? '{}')) as PageCallResult
    } catch {
      return makeFailure(input, startedAt, '官方页面返回了无法解析的结果', {
        transport: 'none',
      })
    }
    const transport =
      pageResult.transport === 'page-axios' || pageResult.transport === 'page-fetch'
        ? pageResult.transport
        : 'none'
    if (!pageResult.ok) {
      return makeFailure(
        input,
        startedAt,
        pageResult.error || pickMessage(pageResult.body, '官方接口调用失败') || '官方接口调用失败',
        {
          transport,
          status: pageResult.status,
          code: pickCode(pageResult.body),
          body: pageResult.body,
          data: unwrapData(pageResult.body),
        },
      )
    }
    return {
      ok: true,
      channel: input.channel,
      path,
      method,
      transport,
      status: pageResult.status,
      code: pickCode(pageResult.body),
      message: pickMessage(pageResult.body, '成功'),
      data: unwrapData(pageResult.body),
      body: pageResult.body,
      durationMs: Date.now() - startedAt,
    }
  } catch (err) {
    return makeFailure(input, startedAt, (err as Error).message || '官方页面调用失败')
  } finally {
    session?.close()
  }
}

/** 供接口探测/路由使用:某个渠道当前是否已有后台可调用的官方页面 */
export async function officialApiBridgeStatus(): Promise<Record<OfficialChannel, boolean>> {
  const result: Record<OfficialChannel, boolean> = { tax: false, hrss: false, medical: false }
  for (const channel of ['tax', 'hrss', 'medical'] as const) {
    const target = await findOfficialTarget((url) => isOfficialChannelUrl(channel, url)).catch(
      () => null,
    )
    result[channel] = Boolean(target)
  }
  if (!result.medical) {
    result.medical = await hasMedicalServerSession().catch(() => false)
  }
  return result
}
