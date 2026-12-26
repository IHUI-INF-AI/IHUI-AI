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

function matchesSchemaType(type: string, value: unknown): boolean {
  if (type === 'string') return typeof value === 'string'
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value)
  if (type === 'boolean') return typeof value === 'boolean'
  if (type === 'array') return Array.isArray(value)
  if (type === 'object') return isPlainRecord(value)
  if (type === 'null') return value === null
  return true
}

function schemaError(
  schema: unknown,
  value: unknown,
  root: Record<string, unknown>,
  path: string,
  depth: number,
  seenRefs: Set<string>,
): string | null {
  if (schema === true) return null
  if (schema === false) return `${path}: is not allowed`
  if (!isPlainRecord(schema)) return null
  if (depth > 64) return `${path}: schema nesting is too deep`
  if (typeof schema['$ref'] === 'string') {
    const ref = schema['$ref']
    if (!ref.startsWith('#/')) return null
    if (seenRefs.has(ref)) return null
    const target = resolveLocalPointer(root, ref)
    if (!isPlainRecord(target)) return null
    const next = new Set(seenRefs)
    next.add(ref)
    return schemaError(target, value, root, path, depth + 1, next)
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
      const err = schemaError(sub, value, root, path, depth + 1, seenRefs)
      if (err) return err
    }
  }
  const anyOf = schema['anyOf']
  if (Array.isArray(anyOf) && anyOf.length > 0) {
    if (!anyOf.some((sub) => schemaError(sub, value, root, path, depth + 1, seenRefs) === null)) {
      return `${path}: does not match any allowed schema`
    }
  }
  const oneOf = schema['oneOf']
  if (Array.isArray(oneOf) && oneOf.length > 0) {
    let ok = 0
    for (const sub of oneOf) {
      if (schemaError(sub, value, root, path, depth + 1, seenRefs) === null) ok++
    }
    if (ok !== 1) return `${path}: must match exactly one allowed schema`
  }
  if (schema['not'] !== undefined) {
    if (schemaError(schema['not'], value, root, path, depth + 1, seenRefs) === null) {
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
        const err = schemaError(prefix[i], value[i], root, `${path}[${i}]`, depth + 1, seenRefs)
        if (err) return err
      }
    }
    const items = schema['items']
    if (Array.isArray(items)) {
      for (let i = 0; i < Math.min(items.length, value.length); i++) {
        const err = schemaError(items[i], value[i], root, `${path}[${i}]`, depth + 1, seenRefs)
        if (err) return err
      }
    } else if (items !== undefined) {
      for (let i = 0; i < value.length; i++) {
        const err = schemaError(items, value[i], root, `${path}[${i}]`, depth + 1, seenRefs)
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
        const err = schemaError(props[key], value[key], root, subPath, depth + 1, seenRefs)
        if (err) return err
      } else if (schema['additionalProperties'] === false) {
        return `${subPath}: is not allowed`
      } else if (isPlainRecord(schema['additionalProperties'])) {
        const err = schemaError(
          schema['additionalProperties'],
          value[key],
          root,
          subPath,
          depth + 1,
          seenRefs,
        )
        if (err) return err
      }
    }
  }
  return null
}

/**
 * 校验 OpenAPI requestBody 的 application/json schema（含 components 内 $ref）。
 * 返回 null 表示通过，否则返回字段级错误；没声明 requestBody 的端点不受约束。
 */
export function validateEndpointRequestBody(
  operation: Record<string, unknown> | undefined,
  components: Record<string, unknown> | undefined,
  hasBody: boolean,
  body: unknown,
): string | null {
  if (!operation || operation['requestBody'] === undefined) return null
  const root = { components: components ?? {} }
  let spec: unknown = operation['requestBody']
  if (isPlainRecord(spec) && typeof spec['$ref'] === 'string') {
    spec = resolveLocalPointer(root, spec['$ref'])
  }
  if (!isPlainRecord(spec)) return null
  const required = spec['required'] === true
  if (!hasBody) return required ? 'body: request body is required' : null
  if (body === undefined) return null
  const content = spec['content']
  if (!isPlainRecord(content)) return null
  const entry = Object.entries(content).find(([mime]) => {
    const clean = mime.split(';')[0]!.trim().toLowerCase()
    return (
      clean === 'application/json' || (clean.startsWith('application/') && clean.endsWith('+json'))
    )
  })
  if (!entry || !isPlainRecord(entry[1])) return null
  return schemaError(entry[1]['schema'], body, root, 'body', 0, new Set())
}
