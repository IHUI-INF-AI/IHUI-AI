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

export interface EndpointSchedule {
  name: string
  method: string
  path: string
  everySeconds: number
}

export interface EndpointsConfig {
  openapi: string
  info: EndpointInfo
  paths: Record<string, Record<string, unknown>>
  components?: Record<string, unknown>
  entry?: string
  schedules?: EndpointSchedule[]
}

const ENDPOINT_MAX_SCHEDULES = 50

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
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
  if (raw.components !== undefined && !isPlainRecord(raw.components)) {
    throw new EndpointsConfigError('endpoints.components must be an OpenAPI components object')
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
  if (raw.schedules !== undefined) {
    if (!Array.isArray(raw.schedules)) {
      throw new EndpointsConfigError('endpoints.schedules must be an array')
    }
    if (raw.schedules.length > ENDPOINT_MAX_SCHEDULES) {
      throw new EndpointsConfigError(
        `endpoints.schedules declares at most ${ENDPOINT_MAX_SCHEDULES} schedules`,
      )
    }
    const seen = new Set<string>()
    raw.schedules.forEach((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new EndpointsConfigError(`endpoints.schedules[${idx}] must be an object`)
      }
      const s = item as Record<string, unknown>
      const name = typeof s.name === 'string' ? s.name.trim() : ''
      if (!name || name.length > 64) {
        throw new EndpointsConfigError(
          `endpoints.schedules[${idx}].name must be a non-empty string up to 64 chars`,
        )
      }
      if (seen.has(name)) {
        throw new EndpointsConfigError(`endpoints.schedules name ${JSON.stringify(name)} repeats`)
      }
      seen.add(name)
      if (s.method !== undefined) {
        const method = typeof s.method === 'string' ? s.method.toUpperCase() : ''
        if (!(ENDPOINT_METHODS as readonly string[]).includes(method)) {
          throw new EndpointsConfigError(
            `endpoints.schedules[${idx}].method must be one of ${ENDPOINT_METHODS.join(', ')}`,
          )
        }
      }
      const p = typeof s.path === 'string' ? s.path : ''
      if (!p.startsWith('/') || p.length > 200 || !ENDPOINT_TEMPLATE_RE.test(p)) {
        throw new EndpointsConfigError(
          `endpoints.schedules[${idx}].path must be a valid "/..." endpoint path`,
        )
      }
      const every = Number(s.everySeconds)
      if (!Number.isInteger(every) || every < 1 || every > 31_536_000) {
        throw new EndpointsConfigError(
          `endpoints.schedules[${idx}].everySeconds must be an integer between 1 and 31536000`,
        )
      }
    })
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
  const schedules: EndpointSchedule[] = []
  if (Array.isArray(cfg.schedules)) {
    for (const item of cfg.schedules) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const s = item as Record<string, unknown>
      const name = typeof s.name === 'string' ? s.name.trim() : ''
      const p = typeof s.path === 'string' ? s.path : ''
      const every = Number(s.everySeconds)
      if (!name || !p.startsWith('/') || !Number.isInteger(every) || every < 1) continue
      const method =
        typeof s.method === 'string' && s.method.trim() ? s.method.trim().toUpperCase() : 'GET'
      schedules.push({ name, method, path: p, everySeconds: every })
    }
  }
  const components = isPlainRecord(cfg.components) ? { ...cfg.components } : undefined
  return {
    openapi: typeof cfg.openapi === 'string' ? cfg.openapi : '3.1.0',
    info: {
      title: typeof infoRaw.title === 'string' ? infoRaw.title : '',
      version: typeof infoRaw.version === 'string' ? infoRaw.version : '',
    },
    paths,
    ...(components ? { components } : {}),
    ...(entry ? { entry } : {}),
    ...(schedules.length ? { schedules } : {}),
  }
}

export function matchEndpointPath(
  paths: Record<string, Record<string, unknown>>,
  method: string,
  reqPath: string,
): {
  params: Record<string, string>
  matched: boolean
  operation?: Record<string, unknown>
  template?: string
} {
  const upper = method.toUpperCase().trim()
  const clean = reqPath.length > 1 && reqPath.endsWith('/') ? reqPath.slice(0, -1) : reqPath
  const got = clean.replace(/^\//, '').split('/')
  let bestKey: string | null = null
  let bestTmpl = ''
  let bestParams: Record<string, string> | null = null
  let bestOp: unknown
  for (const [tmpl, ops] of Object.entries(paths)) {
    if (!tmpl.startsWith('/')) continue
    let matchedOp: unknown
    let hasMethod = false
    for (const [m, op] of Object.entries(ops)) {
      if (m.toUpperCase() === upper) {
        hasMethod = true
        matchedOp = op
        break
      }
    }
    if (!hasMethod) continue
    const tClean = tmpl.length > 1 && tmpl.endsWith('/') ? tmpl.slice(0, -1) : tmpl
    const tSegs = tClean.replace(/^\//, '').split('/')
    if (tSegs.length !== got.length) continue
    const params: Record<string, string> = {}
    const keySegs: string[] = []
    let fits = true
    for (let i = 0; i < tSegs.length; i++) {
      const ts = tSegs[i]!
      if (ts.startsWith('{') && ts.endsWith('}') && ts.length > 2) {
        if (!got[i]) {
          fits = false
          break
        }
        params[ts.slice(1, -1)] = got[i]!
        keySegs.push('\xff')
      } else {
        if (ts !== got[i]) {
          fits = false
          break
        }
        keySegs.push(ts)
      }
    }
    if (!fits) continue
    const key = keySegs.join('/')
    if (
      bestParams === null ||
      bestKey === null ||
      key < bestKey ||
      (key === bestKey && tmpl < bestTmpl)
    ) {
      bestKey = key
      bestTmpl = tmpl
      bestParams = params
      bestOp = matchedOp
    }
  }
  if (bestParams === null) return { params: {}, matched: false }
  return isPlainRecord(bestOp)
    ? { params: bestParams, matched: true, operation: bestOp, template: bestTmpl }
    : { params: bestParams, matched: true, template: bestTmpl }
}

function resolveLocalPointer(root: Record<string, unknown>, ref: string): unknown {
  if (ref === '#') return root
  if (!ref.startsWith('#/')) return undefined
  let cur: unknown = root
  for (const rawSeg of ref.slice(2).split('/')) {
    const seg = rawSeg.replace(/~1/g, '/').replace(/~0/g, '~')
    if (Array.isArray(cur)) {
      const idx = Number(seg)
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) return undefined
      cur = cur[idx]
    } else if (isPlainRecord(cur)) {
      cur = cur[seg]
    } else {
      return undefined
    }
  }
  return cur
}

/** 规范化外部 schema 引用路径；拒绝绝对路径与越出制品根的 `..`。 */
export function normalizeEndpointRefPath(basePath: string, refPath: string): string {
  const raw = String(refPath ?? '')
    .trim()
    .replace(/\\/g, '/')
  if (!raw || raw.startsWith('/') || /^[a-zA-Z]:/.test(raw) || raw.includes('\0')) return ''
  const baseParts = basePath ? basePath.split('/').slice(0, -1) : []
  const parts = [...baseParts]
  for (const seg of raw.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') {
      if (parts.length === 0) return ''
      parts.pop()
      continue
    }
    parts.push(seg)
  }
  return parts.join('/')
}

/** 收集 OpenAPI 文档里出现的外部 `$ref` 文件路径（相对引用按各自文档目录解析）。 */
export function endpointExternalRefPaths(
  value: unknown,
  basePath = '',
  out: string[] = [],
  depth = 0,
): string[] {
  if (depth > 32 || out.length >= 100) return out
  if (Array.isArray(value)) {
    for (const item of value) endpointExternalRefPaths(item, basePath, out, depth + 1)
    return out
  }
  if (!isPlainRecord(value)) return out
  const ref = value['$ref']
  if (typeof ref === 'string' && ref && !ref.startsWith('#')) {
    const file = ref.split('#')[0] ?? ''
    const resolved = normalizeEndpointRefPath(basePath, file)
    if (resolved && !out.includes(resolved)) out.push(resolved)
  }
  for (const item of Object.values(value)) {
    endpointExternalRefPaths(item, basePath, out, depth + 1)
  }
  return out
}

function jsonValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || b === null || typeof a !== typeof b) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => jsonValuesEqual(item, b[idx]))
  }
  if (isPlainRecord(a) && isPlainRecord(b)) {
    const ak = Object.keys(a)
    const bk = Object.keys(b)
    return (
      ak.length === bk.length &&
      ak.every((key) => Object.hasOwn(b, key) && jsonValuesEqual(a[key], b[key]))
    )
  }
  return false
}

interface UploadMarker {
  __artifactUpload: true
  name: string
  filename: string
  contentType: string
}

function isUploadMarker(value: unknown): value is UploadMarker {
  return isPlainRecord(value) && value['__artifactUpload'] === true
}

function matchesSchemaType(type: string, value: unknown): boolean {
  if (type === 'string') return typeof value === 'string' || isUploadMarker(value)
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value)
  if (type === 'boolean') return typeof value === 'boolean'
  if (type === 'array') return Array.isArray(value)
  if (type === 'object') return isPlainRecord(value)
  if (type === 'null') return value === null
  return true
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_RE =
  /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/i
const DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[Tt ]([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/
const HOSTNAME_RE =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const IPV4_RE = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/
const JSON_POINTER_RE = /^(?:\/(?:[^~/]|~[01])*)*$/
const REL_JSON_POINTER_RE = /^(?:0|[1-9]\d*)(?:#|(?:\/(?:[^~/]|~[01])*)*)$/

function validDateParts(value: string): boolean {
  const m = DATETIME_RE.exec(value) ?? DATE_RE.exec(value)
  if (!m) return false
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return day <= days
}

function stringFormatError(format: string, value: string, path: string): string | null {
  const f = format.trim().toLowerCase()
  if (!f) return null
  switch (f) {
    case 'date':
      return validDateParts(value) && DATE_RE.test(value)
        ? null
        : `${path}: must be a date (YYYY-MM-DD)`
    case 'time':
      return TIME_RE.test(value) ? null : `${path}: must be a time (RFC 3339)`
    case 'date-time':
      if (!DATETIME_RE.test(value) || !validDateParts(value)) {
        return `${path}: must be an RFC 3339 date-time`
      }
      return null
    case 'duration':
      return /^-?P(?:(\d+W)|(?:(\d+Y)?(\d+M)?(\d+D)?(?:T(\d+H)?(\d+M)?(\d+(?:\.\d+)?S)?)?))$/.test(
        value,
      )
        ? null
        : `${path}: must be an ISO 8601 duration`
    case 'email':
    case 'idn-email':
      return EMAIL_RE.test(value) ? null : `${path}: must be an email address`
    case 'hostname':
    case 'idn-hostname':
      return HOSTNAME_RE.test(value) ? null : `${path}: must be a hostname`
    case 'ipv4':
      return IPV4_RE.test(value) ? null : `${path}: must be an IPv4 address`
    case 'ipv6':
      if (value.includes(':')) {
        try {
          new URL(`http://[${value}]/`)
          return null
        } catch {
          // fall through
        }
      }
      return `${path}: must be an IPv6 address`
    case 'uri':
    case 'uri-reference':
    case 'iri':
    case 'iri-reference': {
      try {
        const parsed = new URL(
          value,
          f.endsWith('reference') || f.startsWith('iri') ? 'http://x/' : undefined,
        )
        if (!f.endsWith('reference') && !parsed.protocol) return `${path}: must be a URI`
        return null
      } catch {
        return `${path}: must be a URI`
      }
    }
    case 'uuid':
      return UUID_RE.test(value) ? null : `${path}: must be a UUID`
    case 'regex':
      try {
        new RegExp(value)
        return null
      } catch {
        return `${path}: must be a valid regular expression`
      }
    case 'json-pointer':
      return JSON_POINTER_RE.test(value) ? null : `${path}: must be a JSON pointer`
    case 'relative-json-pointer':
      return REL_JSON_POINTER_RE.test(value) ? null : `${path}: must be a relative JSON pointer`
    case 'byte':
      return /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
        ? null
        : `${path}: must be base64`
    case 'binary':
    case 'password':
      return null
    default:
      return null
  }
}

function numberFormatError(format: string, value: number, path: string): string | null {
  const f = format.trim().toLowerCase()
  if (f === 'int32') {
    return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647
      ? null
      : `${path}: must be a signed 32-bit integer`
  }
  if (f === 'int64') {
    return Number.isInteger(value) &&
      value >= Number.MIN_SAFE_INTEGER &&
      value <= Number.MAX_SAFE_INTEGER
      ? null
      : `${path}: must be a signed 64-bit integer`
  }
  if (f === 'float' || f === 'double')
    return Number.isFinite(value) ? null : `${path}: must be finite`
  return null
}

type SchemaDocuments = Map<string, Record<string, unknown>>

function schemaError(
  schema: unknown,
  value: unknown,
  document: Record<string, unknown>,
  path: string,
  depth: number,
  seenRefs: Set<string>,
  documents: SchemaDocuments = new Map(),
  documentPath = '',
): string | null {
  if (schema === true) return null
  if (schema === false) return `${path}: is not allowed`
  if (!isPlainRecord(schema)) return null
  if (depth > 64) return `${path}: schema nesting is too deep`
  if (typeof schema['$ref'] === 'string') {
    const ref = schema['$ref'].trim()
    if (ref.startsWith('#')) {
      if (seenRefs.has(documentPath + ref)) return null
      const target = resolveLocalPointer(document, ref)
      if (target === undefined) return null
      const next = new Set(seenRefs)
      next.add(documentPath + ref)
      return schemaError(target, value, document, path, depth + 1, next, documents, documentPath)
    }
    const hash = ref.indexOf('#')
    const filePart = hash >= 0 ? ref.slice(0, hash) : ref
    const pointer = hash >= 0 ? `#${ref.slice(hash + 1)}` : '#'
    const resolved = normalizeEndpointRefPath(documentPath, filePart)
    const targetDocument = resolved ? documents.get(resolved) : undefined
    if (!resolved || !targetDocument) {
      return `${path}: schema reference ${JSON.stringify(ref)} cannot be resolved`
    }
    const key = `${resolved}${pointer}`
    if (seenRefs.has(key)) return null
    const target = pointer === '#' ? targetDocument : resolveLocalPointer(targetDocument, pointer)
    if (target === undefined) {
      return `${path}: schema reference ${JSON.stringify(ref)} cannot be resolved`
    }
    const next = new Set(seenRefs)
    next.add(key)
    return schemaError(target, value, targetDocument, path, depth + 1, next, documents, resolved)
  }
  if (value === null && schema['nullable'] === true) return null
  const rawType = schema['type']
  const types =
    typeof rawType === 'string'
      ? [rawType]
      : Array.isArray(rawType)
        ? rawType.filter((t): t is string => typeof t === 'string')
        : []
  if (types.length > 0 && !types.some((t) => matchesSchemaType(t, value))) {
    return `${path}: expected ${types.join(' or ')}`
  }
  if (
    Array.isArray(schema['enum']) &&
    !schema['enum'].some((item) => jsonValuesEqual(item, value))
  ) {
    return `${path}: is not one of the allowed values`
  }
  if (Object.hasOwn(schema, 'const') && !jsonValuesEqual(schema['const'], value)) {
    return `${path}: does not match the required value`
  }
  const allOf = schema['allOf']
  if (Array.isArray(allOf)) {
    for (const sub of allOf) {
      const err = schemaError(
        sub,
        value,
        document,
        path,
        depth + 1,
        seenRefs,
        documents,
        documentPath,
      )
      if (err) return err
    }
  }
  const anyOf = schema['anyOf']
  if (Array.isArray(anyOf) && anyOf.length > 0) {
    if (
      !anyOf.some(
        (sub) =>
          schemaError(sub, value, document, path, depth + 1, seenRefs, documents, documentPath) ===
          null,
      )
    ) {
      return `${path}: does not match any allowed schema`
    }
  }
  const oneOf = schema['oneOf']
  if (Array.isArray(oneOf) && oneOf.length > 0) {
    let ok = 0
    for (const sub of oneOf) {
      if (
        schemaError(sub, value, document, path, depth + 1, seenRefs, documents, documentPath) ===
        null
      ) {
        ok++
      }
    }
    if (ok !== 1) return `${path}: must match exactly one allowed schema`
  }
  if (schema['not'] !== undefined) {
    if (
      schemaError(
        schema['not'],
        value,
        document,
        path,
        depth + 1,
        seenRefs,
        documents,
        documentPath,
      ) === null
    ) {
      return `${path}: matches a forbidden schema`
    }
  }
  if (typeof value === 'string') {
    const len = [...value].length
    if (typeof schema['minLength'] === 'number' && len < schema['minLength']) {
      return `${path}: shorter than ${schema['minLength']} characters`
    }
    if (typeof schema['maxLength'] === 'number' && len > schema['maxLength']) {
      return `${path}: longer than ${schema['maxLength']} characters`
    }
    if (typeof schema['pattern'] === 'string') {
      try {
        if (!new RegExp(schema['pattern']).test(value)) return `${path}: does not match the pattern`
      } catch {
        // 无效的 pattern 按未声明处理，不让坏 schema 卡死所有请求
      }
    }
    if (typeof schema['format'] === 'string') {
      const err = stringFormatError(schema['format'], value, path)
      if (err) return err
    }
  }
  if (isUploadMarker(value) && typeof schema['format'] === 'string') {
    const err = stringFormatError(schema['format'], '', path)
    if (err && schema['format'].toLowerCase() !== 'binary') return err
  }
  if (typeof value === 'number') {
    const min = schema['minimum']
    const max = schema['maximum']
    if (typeof min === 'number') {
      if (schema['exclusiveMinimum'] === true ? value <= min : value < min) {
        return `${path}: must be greater than or equal to ${min}`
      }
    }
    if (typeof schema['exclusiveMinimum'] === 'number' && value <= schema['exclusiveMinimum']) {
      return `${path}: must be greater than ${schema['exclusiveMinimum']}`
    }
    if (typeof max === 'number') {
      if (schema['exclusiveMaximum'] === true ? value >= max : value > max) {
        return `${path}: must be less than or equal to ${max}`
      }
    }
    if (typeof schema['exclusiveMaximum'] === 'number' && value >= schema['exclusiveMaximum']) {
      return `${path}: must be less than ${schema['exclusiveMaximum']}`
    }
    if (typeof schema['multipleOf'] === 'number' && schema['multipleOf'] > 0) {
      const quotient = value / schema['multipleOf']
      if (Math.abs(quotient - Math.round(quotient)) > 1e-9) {
        return `${path}: must be a multiple of ${schema['multipleOf']}`
      }
    }
    if (typeof schema['format'] === 'string') {
      const err = numberFormatError(schema['format'], value, path)
      if (err) return err
    }
  }
  if (Array.isArray(value)) {
    if (typeof schema['minItems'] === 'number' && value.length < schema['minItems']) {
      return `${path}: needs at least ${schema['minItems']} items`
    }
    if (typeof schema['maxItems'] === 'number' && value.length > schema['maxItems']) {
      return `${path}: allows at most ${schema['maxItems']} items`
    }
    if (schema['uniqueItems'] === true) {
      for (let i = 0; i < value.length; i++) {
        for (let j = i + 1; j < value.length; j++) {
          if (jsonValuesEqual(value[i], value[j])) return `${path}: items must be unique`
        }
      }
    }
    const prefix = schema['prefixItems']
    if (Array.isArray(prefix)) {
      for (let i = 0; i < Math.min(prefix.length, value.length); i++) {
        const err = schemaError(
          prefix[i],
          value[i],
          document,
          `${path}[${i}]`,
          depth + 1,
          new Set(),
          documents,
          documentPath,
        )
        if (err) return err
      }
    }
    const items = schema['items']
    if (Array.isArray(items)) {
      for (let i = 0; i < Math.min(items.length, value.length); i++) {
        const err = schemaError(
          items[i],
          value[i],
          document,
          `${path}[${i}]`,
          depth + 1,
          new Set(),
          documents,
          documentPath,
        )
        if (err) return err
      }
    } else if (items !== undefined) {
      for (let i = 0; i < value.length; i++) {
        const err = schemaError(
          items,
          value[i],
          document,
          `${path}[${i}]`,
          depth + 1,
          new Set(),
          documents,
          documentPath,
        )
        if (err) return err
      }
    }
  }
  if (isPlainRecord(value)) {
    const keys = Object.keys(value)
    if (typeof schema['minProperties'] === 'number' && keys.length < schema['minProperties']) {
      return `${path}: needs at least ${schema['minProperties']} properties`
    }
    if (typeof schema['maxProperties'] === 'number' && keys.length > schema['maxProperties']) {
      return `${path}: allows at most ${schema['maxProperties']} properties`
    }
    const required = Array.isArray(schema['required']) ? schema['required'] : []
    for (const key of required) {
      if (typeof key === 'string' && !Object.hasOwn(value, key)) {
        return `${path}.${key}: is required`
      }
    }
    const props = isPlainRecord(schema['properties']) ? schema['properties'] : {}
    for (const key of keys) {
      const subPath = `${path}.${key}`
      if (Object.hasOwn(props, key)) {
        const err = schemaError(
          props[key],
          value[key],
          document,
          subPath,
          depth + 1,
          new Set(),
          documents,
          documentPath,
        )
        if (err) return err
      } else if (schema['additionalProperties'] === false) {
        return `${subPath}: is not allowed`
      } else if (isPlainRecord(schema['additionalProperties'])) {
        const err = schemaError(
          schema['additionalProperties'],
          value[key],
          document,
          subPath,
          depth + 1,
          new Set(),
          documents,
          documentPath,
        )
        if (err) return err
      }
    }
  }
  return null
}

export interface EndpointBodyExtra {
  bodyBase64?: string
  formFields?: Record<string, unknown>
  formFiles?: Array<{
    name?: string
    filename?: string
    contentType?: string
    dataBase64?: string
  }>
  contentType?: string
  /** 外部引用文档：键为制品内相对路径（如 `schemas/user.json`），值为解析后的 JSON。 */
  documents?: SchemaDocuments | Record<string, Record<string, unknown>>
  /** 主 OpenAPI 文档；用于解析 `#/paths/...` 等本地引用，默认只含 components。 */
  rootDocument?: Record<string, unknown>
}

function coerceFormValue(
  schema: unknown,
  value: unknown,
  document: Record<string, unknown>,
  documents: SchemaDocuments,
  documentPath: string,
  depth = 0,
): unknown {
  if (depth > 32 || !isPlainRecord(schema)) return value
  if (typeof schema['$ref'] === 'string') {
    const ref = schema['$ref'].trim()
    if (ref.startsWith('#')) {
      const target = resolveLocalPointer(document, ref)
      return target === undefined
        ? value
        : coerceFormValue(target, value, document, documents, documentPath, depth + 1)
    }
    const hash = ref.indexOf('#')
    const filePart = hash >= 0 ? ref.slice(0, hash) : ref
    const pointer = hash >= 0 ? `#${ref.slice(hash + 1)}` : '#'
    const resolved = normalizeEndpointRefPath(documentPath, filePart)
    const targetDocument = resolved ? documents.get(resolved) : undefined
    if (!resolved || !targetDocument) return value
    const target = pointer === '#' ? targetDocument : resolveLocalPointer(targetDocument, pointer)
    return target === undefined
      ? value
      : coerceFormValue(target, value, targetDocument, documents, resolved, depth + 1)
  }
  if (isUploadMarker(value)) return value
  const rawType = schema['type']
  const types =
    typeof rawType === 'string'
      ? [rawType]
      : Array.isArray(rawType)
        ? rawType.filter((t): t is string => typeof t === 'string')
        : []
  if (Array.isArray(value)) {
    const items = schema['items']
    const itemSchema = Array.isArray(items) ? items[0] : items
    return value.map((item) =>
      coerceFormValue(itemSchema, item, document, documents, documentPath, depth + 1),
    )
  }
  if (isPlainRecord(value)) {
    const props = isPlainRecord(schema['properties']) ? schema['properties'] : {}
    const out: Record<string, unknown> = { ...value }
    for (const key of Object.keys(props)) {
      if (Object.hasOwn(value, key)) {
        out[key] = coerceFormValue(
          props[key],
          value[key],
          document,
          documents,
          documentPath,
          depth + 1,
        )
      }
    }
    return out
  }
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if ((types.includes('integer') || types.includes('number')) && trimmed !== '') {
    const parsed = Number(trimmed)
    if (Number.isFinite(parsed)) return parsed
  }
  if (types.includes('boolean')) {
    if (trimmed === 'true') return true
    if (trimmed === 'false') return false
  }
  return value
}

function mediaTypeMatches(declared: string, actual: string): boolean {
  const d = declared.split(';')[0]!.trim().toLowerCase()
  const a = actual.split(';')[0]!.trim().toLowerCase()
  if (d === a) return true
  if (d === '*/*') return true
  if (d.endsWith('/*')) return a.startsWith(d.slice(0, -1))
  return false
}

function resolveRequestSchema(
  spec: Record<string, unknown>,
  document: Record<string, unknown>,
  documents: SchemaDocuments,
  documentPath: string,
): {
  spec: Record<string, unknown>
  document: Record<string, unknown>
  documentPath: string
} | null {
  let cur = spec
  let doc = document
  let path = documentPath
  const seen = new Set<string>()
  for (let i = 0; i < 16; i += 1) {
    const ref = cur['$ref']
    if (typeof ref !== 'string') return { spec: cur, document: doc, documentPath: path }
    if (seen.has(path + ref)) return null
    seen.add(path + ref)
    if (ref.startsWith('#')) {
      const target = resolveLocalPointer(doc, ref)
      if (!isPlainRecord(target)) return null
      cur = target
      continue
    }
    const hash = ref.indexOf('#')
    const filePart = hash >= 0 ? ref.slice(0, hash) : ref
    const pointer = hash >= 0 ? `#${ref.slice(hash + 1)}` : '#'
    const resolved = normalizeEndpointRefPath(path, filePart)
    const nextDoc = resolved ? documents.get(resolved) : undefined
    if (!resolved || !nextDoc) return null
    const target = pointer === '#' ? nextDoc : resolveLocalPointer(nextDoc, pointer)
    if (!isPlainRecord(target)) return null
    cur = target
    doc = nextDoc
    path = resolved
  }
  return null
}

/**
 * 校验 OpenAPI requestBody：覆盖 JSON、application/x-www-form-urlencoded、multipart/form-data、
 * text/plain 与二进制请求体；支持 `#/...` 与外部文件 `$ref`（含外部文档内再引用与递归引用）。
 */
export function validateEndpointRequestBody(
  operation: Record<string, unknown> | undefined,
  components: Record<string, unknown> | undefined,
  hasBody: boolean,
  body: unknown,
  extra: EndpointBodyExtra = {},
): string | null {
  if (!operation || operation['requestBody'] === undefined) return null
  const document: Record<string, unknown> = extra.rootDocument ?? { components: components ?? {} }
  const documents: SchemaDocuments =
    extra.documents instanceof Map
      ? extra.documents
      : new Map(Object.entries(extra.documents ?? {}))
  if (!isPlainRecord(document['components']) && components) {
    document['components'] = components
  }
  const rawSpec = operation['requestBody']
  let spec: unknown = rawSpec
  if (isPlainRecord(spec) && typeof spec['$ref'] === 'string') {
    const resolved = resolveRequestSchema(spec, document, documents, '')
    if (!resolved) return 'body: request body schema reference cannot be resolved'
    spec = resolved.spec
  }
  if (!isPlainRecord(spec)) return null
  const anyBody =
    hasBody ||
    body !== undefined ||
    extra.bodyBase64 !== undefined ||
    extra.formFields !== undefined ||
    extra.formFiles !== undefined
  if (!anyBody) return spec['required'] === true ? 'body: request body is required' : null
  const content = spec['content']
  if (!isPlainRecord(content)) return null
  const entries = Object.entries(content).filter((e): e is [string, Record<string, unknown>] =>
    isPlainRecord(e[1]),
  )
  if (entries.length === 0) return null
  let selected: [string, Record<string, unknown>] | undefined
  const actual = String(extra.contentType ?? '').trim()
  if (actual) {
    selected = entries.find(([mime]) => mediaTypeMatches(mime, actual))
    if (!selected) return `body: content type ${actual} is not declared by this endpoint`
  } else {
    const clean = (m: string): string => m.split(';')[0]!.trim().toLowerCase()
    if (body !== undefined) {
      selected = entries.find(([mime]) => {
        const m = clean(mime)
        return m === 'application/json' || (m.startsWith('application/') && m.endsWith('+json'))
      })
    }
    if (!selected && (extra.formFiles !== undefined || extra.formFields !== undefined)) {
      selected = entries.find(([mime]) => clean(mime) === 'multipart/form-data')
      if (!selected)
        selected = entries.find(([mime]) => clean(mime) === 'application/x-www-form-urlencoded')
    }
    if (!selected && (extra.bodyBase64 !== undefined || body !== undefined)) {
      selected = entries.find(([mime]) => {
        const m = clean(mime)
        return (
          m === 'application/octet-stream' ||
          m.startsWith('image/') ||
          m.startsWith('audio/') ||
          m.startsWith('video/')
        )
      })
    }
    if (!selected) selected = entries[0]
  }
  if (!selected) return null
  const [mimeRaw, entry] = selected
  const mime = mimeRaw.split(';')[0]!.trim().toLowerCase()
  const schema = entry['schema']
  if (schema === undefined) return null
  let value: unknown
  if (mime === 'application/json' || (mime.startsWith('application/') && mime.endsWith('+json'))) {
    if (body === undefined)
      return spec['required'] === true ? 'body: request body is required' : null
    value = body
  } else if (mime === 'application/x-www-form-urlencoded') {
    value = coerceFormValue(
      schema,
      extra.formFields ?? (isPlainRecord(body) ? body : {}),
      document,
      documents,
      '',
    )
  } else if (mime === 'multipart/form-data') {
    const merged: Record<string, unknown> = { ...(extra.formFields ?? {}) }
    for (const file of extra.formFiles ?? []) {
      const name = String(file.name ?? '').trim()
      if (!name) continue
      const marker: UploadMarker = {
        __artifactUpload: true,
        name,
        filename: String(file.filename ?? name),
        contentType: String(file.contentType ?? 'application/octet-stream'),
      }
      if (Object.hasOwn(merged, name)) {
        const prev = merged[name]
        merged[name] = Array.isArray(prev) ? [...prev, marker] : [prev, marker]
      } else {
        merged[name] = marker
      }
    }
    value = coerceFormValue(schema, merged, document, documents, '')
  } else if (mime.startsWith('text/')) {
    if (body === undefined)
      return spec['required'] === true ? 'body: request body is required' : null
    value = typeof body === 'string' ? body : String(body ?? '')
  } else if (
    mime === 'application/octet-stream' ||
    mime.startsWith('image/') ||
    mime.startsWith('audio/') ||
    mime.startsWith('video/')
  ) {
    if (extra.bodyBase64 === undefined && body === undefined) {
      return spec['required'] === true ? 'body: request body is required' : null
    }
    const marker: UploadMarker = {
      __artifactUpload: true,
      name: 'body',
      filename: 'body',
      contentType: mime,
    }
    value = marker
  } else {
    value = body ?? extra.formFields ?? {}
  }
  return schemaError(schema, value, document, 'body', 0, new Set(), documents, '')
}
