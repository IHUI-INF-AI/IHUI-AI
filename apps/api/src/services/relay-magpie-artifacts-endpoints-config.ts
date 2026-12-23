/**
 * Magpie Artifacts endpoints 声明校验与路径匹配（第 357 批）。
 *
 * 独立成无依赖小模块，供发布校验（relay-magpie-artifacts.ts）与运行时/服务端共用，
 * 避免 artifacts.ts 与 endpoints 服务互相循环引用，且声明规则只有一份。
 */
export class EndpointsConfigError extends Error {
  readonly code = 'bad_capabilities'
}

export function isValidRelativeHandlerPath(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048) return false
  const p = raw.trim()
  return !(
    p.includes('\\') ||
    p.includes('\0') ||
    p.startsWith('/') ||
    /^[a-zA-Z]:/.test(p) ||
    p.split('/').some((seg) => seg === '..') ||
    /^(?:\.\/)?_api(?:\/|$)/.test(p) ||
    p === 'index.html'
  )
}

export const ENDPOINT_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export const ENDPOINT_MAX_PATHS = 200
const ENDPOINT_TEMPLATE_RE = /^\/(?:[A-Za-z0-9._~!$&'()*+,;=:@%/-]|\{[A-Za-z0-9_.-]+\})*$/

export interface EndpointInfo {
  title: string
  version: string
}

export interface EndpointsConfig {
  openapi: string
  info: EndpointInfo
  paths: Record<string, Record<string, unknown>>
  entry?: string
}

export function validateEndpointsCapability(raw: Record<string, unknown>): void {
  if (raw.openapi !== undefined && (typeof raw.openapi !== 'string' || raw.openapi.length > 40)) {
    throw new EndpointsConfigError('endpoints.openapi must be a string up to 40 chars')
  }
  if (raw.info !== undefined) {
    if (!raw.info || typeof raw.info !== 'object' || Array.isArray(raw.info)) {
      throw new EndpointsConfigError('endpoints.info must be an object')
    }
    for (const [k, v] of Object.entries(raw.info as Record<string, unknown>)) {
      if ((k === 'title' || k === 'version') && (typeof v !== 'string' || v.length > 200)) {
        throw new EndpointsConfigError(`endpoints.info.${k} must be a string up to 200 chars`)
      }
    }
  }
  if (raw.entry !== undefined) {
    if (typeof raw.entry !== 'string' || !raw.entry.trim() || raw.entry.length > 2048) {
      throw new EndpointsConfigError(
        'endpoints.entry must be a non-empty relative path up to 2048 chars',
      )
    }
    const p = raw.entry.trim()
    if (
      p.includes('\\') ||
      p.includes('\0') ||
      p.startsWith('/') ||
      /^[a-zA-Z]:/.test(p) ||
      p.split('/').some((seg) => seg === '..') ||
      /^(?:\.\/)?_api(?:\/|$)/.test(p) ||
      p === 'index.html'
    ) {
      throw new EndpointsConfigError(
        'endpoints.entry must be a relative supporting file path without .. or _api/',
      )
    }
  }
  if (raw.paths !== undefined) {
    if (!raw.paths || typeof raw.paths !== 'object' || Array.isArray(raw.paths)) {
      throw new EndpointsConfigError(
        'endpoints.paths must be an object mapping OpenAPI paths to operations',
      )
    }
    const entries = Object.entries(raw.paths as Record<string, unknown>)
    if (entries.length > ENDPOINT_MAX_PATHS) {
      throw new EndpointsConfigError(`endpoints.paths declares at most ${ENDPOINT_MAX_PATHS} paths`)
    }
    for (const [p, ops] of entries) {
      if (
        !p.startsWith('/') ||
        p.length > 200 ||
        !ENDPOINT_TEMPLATE_RE.test(p) ||
        !ops ||
        typeof ops !== 'object' ||
        Array.isArray(ops)
      ) {
        throw new EndpointsConfigError(
          `endpoints.paths[${JSON.stringify(p)}] must map a valid "/..." path to an operations object`,
        )
      }
      if (Object.keys(ops as Record<string, unknown>).length > 32) {
        throw new EndpointsConfigError(
          `endpoints.paths[${JSON.stringify(p)}] declares at most 32 operations`,
        )
      }
    }
  }
}

export function parseEndpointsConfig(raw: unknown): EndpointsConfig {
  const cfg =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const paths: Record<string, Record<string, unknown>> = {}
  if (cfg.paths && typeof cfg.paths === 'object' && !Array.isArray(cfg.paths)) {
    for (const [k, v] of Object.entries(cfg.paths as Record<string, unknown>)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        paths[k] = { ...(v as Record<string, unknown>) }
      }
    }
  }
  const infoRaw =
    cfg.info && typeof cfg.info === 'object' && !Array.isArray(cfg.info)
      ? (cfg.info as Record<string, unknown>)
      : {}
  const entry = typeof cfg.entry === 'string' && cfg.entry.trim() ? cfg.entry.trim() : ''
  return {
    openapi: typeof cfg.openapi === 'string' ? cfg.openapi : '3.1.0',
    info: {
      title: typeof infoRaw.title === 'string' ? infoRaw.title : '',
      version: typeof infoRaw.version === 'string' ? infoRaw.version : '',
    },
    paths,
    ...(entry ? { entry } : {}),
  }
}

export function matchEndpointPath(
  paths: Record<string, Record<string, unknown>>,
  method: string,
  reqPath: string,
): { params: Record<string, string>; matched: boolean } {
  if (Object.keys(paths).length === 0) return { params: {}, matched: true }
  const clean = reqPath.length > 1 && reqPath.endsWith('/') ? reqPath.slice(0, -1) : reqPath
  const got = clean.replace(/^\//, '').split('/')
  for (const [tmpl, ops] of Object.entries(paths)) {
    if (!tmpl.startsWith('/')) continue
    let hasMethod = false
    for (const m of Object.keys(ops)) {
      if (m.toUpperCase() === method) {
        hasMethod = true
        break
      }
    }
    if (!hasMethod) continue
    const tClean = tmpl.length > 1 && tmpl.endsWith('/') ? tmpl.slice(0, -1) : tmpl
    const tSegs = tClean.replace(/^\//, '').split('/')
    if (tSegs.length !== got.length) continue
    const params: Record<string, string> = {}
    let matched = true
    for (let i = 0; i < tSegs.length; i++) {
      const ts = tSegs[i]!
      if (ts.startsWith('{') && ts.endsWith('}') && ts.length > 2) {
        if (!got[i]) {
          matched = false
          break
        }
        params[ts.slice(1, -1)] = got[i]!
      } else if (ts !== got[i]) {
        matched = false
        break
      }
    }
    if (matched) return { params, matched: true }
  }
  return { params: {}, matched: false }
}
