/**
 * Magpie Artifacts endpoints 能力（2026-12-23 第 357 批，对标 artifacts_endpoints.go）。
 *
 * - 制品声明 endpoints（OpenAPI paths + 可选 entry）后，页面通过
 *   window.claude.use("endpoints").fetch(path, init) 调 POST /a/<id>/_api/endpoints；
 * - 处理器脚本（entry 或 _endpoints.js / endpoints.js / server/endpoints.js / api/endpoints.js）
 *   在隔离的 node:vm 上下文中执行，仅暴露 console 与 db 异步助手（get/set/update/delete/query），
 *   超时 15 秒、脚本上限 1 MiB；db 读写复用既有 artifactData，不另建存储。
 * - MCP artifact_endpoints 工具提供 get_endpoints / call_endpoint / run_script。
 */
import { runInContext, createContext } from 'node:vm'
import { getEndpointEnv } from './relay-magpie-artifacts-endpoints-env.js'
import type { Readable } from 'node:stream'
import {
  ArtifactError,
  artifactData,
  openArtifactFile,
  readArtifactMeta,
  type ArtifactDataStoreScope,
  type ArtifactVersion,
} from './relay-magpie-artifacts.js'
import { ArtifactRuntimeError } from './relay-magpie-artifacts-runtime.js'

import {
  ENDPOINT_METHODS,
  matchEndpointPath,
  parseEndpointsConfig,
  type EndpointsConfig,
} from './relay-magpie-artifacts-endpoints-config.js'
export { ENDPOINT_METHODS, matchEndpointPath, parseEndpointsConfig }
export type { EndpointInfo, EndpointsConfig } from './relay-magpie-artifacts-endpoints-config.js'

export const ENDPOINT_TIMEOUT_MS = 15_000
export const ENDPOINT_MAX_HANDLER = 1 << 20
export const ENDPOINT_MAX_LOGS = 32 << 10
const ENDPOINT_MAX_QUERY = 32
const ENDPOINT_MAX_QUERY_CHARS = 16_384
const ENDPOINT_MAX_BODY_CHARS = 65_536
const ENDPOINT_PATH_RE = /^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/
const ENDPOINT_TOKEN_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const ENDPOINT_EXPORT_DEFAULT_RE = /^[ \t]*export[ \t]+default\b[ \t]*/m

export interface EndpointRequest {
  method?: unknown
  path?: unknown
  query?: unknown
  body?: unknown
}

export interface EndpointResponse {
  status: number
  headers?: Record<string, string>
  body: unknown
}

export interface EndpointScriptResult {
  result?: unknown
  logs?: string
  error?: string
}

export function endpointConfigOfVersion(version: ArtifactVersion): EndpointsConfig {
  const raw = version.capabilities?.endpoints
  if (!raw) {
    throw new ArtifactRuntimeError(
      'not_granted',
      'this version of the page does not declare endpoints',
      403,
    )
  }
  try {
    return parseEndpointsConfig(raw)
  } catch (e) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `endpoints declaration is invalid: ${e instanceof Error ? e.message : String(e)}`,
      403,
    )
  }
}

async function streamTextLimited(stream: Readable, limit: number): Promise<string> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
    total += buf.length
    if (total > limit) {
      stream.destroy()
      throw new ArtifactRuntimeError('tool_error', 'a handler script is at most 1 MiB', 502)
    }
    chunks.push(buf)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export async function readArtifactHandlerSource(
  id: string,
  n: number,
  candidates: string[],
): Promise<{ name: string; src: string } | null> {
  for (const candidate of candidates) {
    try {
      const file = await openArtifactFile(id, n, candidate)
      const src = await streamTextLimited(file.stream, ENDPOINT_MAX_HANDLER)
      return { name: candidate, src }
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') continue
      if (e instanceof ArtifactRuntimeError) throw e
      throw new ArtifactRuntimeError(
        'tool_error',
        `couldn't read handler ${candidate}: ${e instanceof Error ? e.message : String(e)}`,
        502,
      )
    }
  }
  return null
}

async function endpointHandlerSource(
  id: string,
  n: number,
  cfg: EndpointsConfig,
): Promise<{ name: string; src: string }> {
  const candidates: string[] = []
  if (cfg.entry) candidates.push(cfg.entry)
  candidates.push('_endpoints.js', 'endpoints.js', 'server/endpoints.js', 'api/endpoints.js')
  const found = await readArtifactHandlerSource(id, n, candidates)
  if (found) return found
  throw new ArtifactRuntimeError(
    'tool_error',
    'no endpoint handler script found (add _endpoints.js or set capabilities.endpoints.entry)',
    502,
  )
}

export function normalizeHandlerModule(code: string): string {
  return code.replace(ENDPOINT_EXPORT_DEFAULT_RE, 'globalThis.__epExport = ')
}

function dbHelpers(id: string, scope?: ArtifactDataStoreScope) {
  const wrap = (e: unknown): Error => {
    if (e instanceof ArtifactError) return new Error(e.message)
    return e instanceof Error ? e : new Error(String(e))
  }
  const plain = (v: unknown, what: string): Record<string, unknown> => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      throw new Error(`${what} data must be a plain object`)
    }
    return v as Record<string, unknown>
  }
  return {
    async get(path: unknown): Promise<unknown> {
      try {
        const row = (await artifactData(
          id,
          'get',
          { path: String(path ?? '') },
          process.env,
          scope,
        )) as Record<string, unknown>
        return row
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') return null
        throw wrap(e)
      }
    },
    async set(path: unknown, data: unknown): Promise<boolean> {
      await artifactData(
        id,
        'set',
        {
          path: String(path ?? ''),
          data: plain(data, 'db.set'),
        },
        process.env,
        scope,
      ).catch((e) => {
        throw wrap(e)
      })
      return true
    },
    async update(path: unknown, data: unknown): Promise<boolean> {
      await artifactData(
        id,
        'update',
        {
          path: String(path ?? ''),
          data: plain(data, 'db.update'),
        },
        process.env,
        scope,
      ).catch((e) => {
        throw wrap(e)
      })
      return true
    },
    async delete(path: unknown): Promise<boolean> {
      await artifactData(id, 'delete', { path: String(path ?? '') }, process.env, scope).catch(
        (e) => {
          throw wrap(e)
        },
      )
      return true
    },
    async query(collection: unknown, opts?: unknown): Promise<unknown> {
      const o =
        opts && typeof opts === 'object' && !Array.isArray(opts)
          ? (opts as Record<string, unknown>)
          : {}
      try {
        const rows = (await artifactData(
          id,
          'query',
          {
            path: String(collection ?? ''),
            where: Array.isArray(o.where) ? o.where : [],
            order_by:
              typeof o.orderBy === 'string'
                ? o.orderBy
                : typeof o.order_by === 'string'
                  ? o.order_by
                  : '',
            desc: o.desc === true || o.desc === 'desc',
            limit: typeof o.limit === 'number' && Number.isFinite(o.limit) ? o.limit : 100,
          },
          process.env,
          scope,
        )) as unknown[]
        return rows ?? []
      } catch (e) {
        throw wrap(e)
      }
    },
  }
}

function makeSandbox(db: ReturnType<typeof dbHelpers>, logs: string[]) {
  const log = (...args: unknown[]) => {
    const line = `${args.map((a) => String(a)).join(' ')}\n`
    const total = logs.reduce((n, s) => n + s.length, 0)
    if (total + line.length <= ENDPOINT_MAX_LOGS) logs.push(line)
  }
  return createContext(
    {
      console: { log, info: log, warn: log, error: log },
      __magpieDB: db,
    },
    { codeGeneration: { strings: false, wasm: false } },
  )
}

function scriptErrorMessage(e: unknown): string {
  if (e && typeof e === 'object') {
    const code = (e as { code?: unknown }).code
    if (code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return 'the endpoint script timed out'
    const message = (e as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
    const name = (e as { name?: unknown }).name
    if (typeof name === 'string' && name) return name
  }
  if (e instanceof Error) return e.message || e.name
  return String(e)
}

async function runInSandbox(
  script: string,
  db: ReturnType<typeof dbHelpers>,
  timeoutMs = ENDPOINT_TIMEOUT_MS,
): Promise<{ value: unknown; logs: string }> {
  const logs: string[] = []
  const ctx = makeSandbox(db, logs)
  let promise: Promise<unknown>
  try {
    promise = runInContext(script, ctx, { timeout: timeoutMs }) as Promise<unknown>
  } catch (e) {
    throw new ArtifactRuntimeError('tool_error', scriptErrorMessage(e), 502)
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('the endpoint script timed out')), timeoutMs)
  })
  try {
    const value = await Promise.race([Promise.resolve(promise), timeout])
    return { value, logs: logs.join('') }
  } catch (e) {
    throw new ArtifactRuntimeError('tool_error', scriptErrorMessage(e), 502)
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function normalizeEndpointResponse(raw: unknown): EndpointResponse {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { status: 200, body: raw === undefined ? null : raw }
  }
  const m = raw as Record<string, unknown>
  let status = 200
  if (Object.prototype.hasOwnProperty.call(m, 'status')) {
    const st = m.status
    if (typeof st !== 'number' || !Number.isInteger(st) || st < 200 || st > 599) {
      throw new ArtifactRuntimeError('tool_error', 'handler returned invalid HTTP status', 502)
    }
    status = st
  }
  let headers: Record<string, string> | undefined
  if (m.headers !== undefined && m.headers !== null) {
    if (typeof m.headers !== 'object' || Array.isArray(m.headers)) {
      throw new ArtifactRuntimeError('tool_error', 'handler returned malformed headers', 502)
    }
    headers = {}
    for (const [k, v] of Object.entries(m.headers as Record<string, unknown>)) {
      if (
        typeof v !== 'string' ||
        !ENDPOINT_TOKEN_RE.test(k) ||
        k.toLowerCase() === 'set-cookie' ||
        k.toLowerCase() === 'set-cookie2' ||
        /[\r\n\0]/.test(v)
      ) {
        continue
      }
      headers[k] = v
    }
    if (Object.keys(headers).length === 0) headers = undefined
  }
  return {
    status,
    ...(headers ? { headers } : {}),
    body: m.body === undefined ? null : m.body,
  }
}

function validateRequest(raw: EndpointRequest): {
  method: string
  path: string
  query?: Record<string, string>
  body?: unknown
} {
  const methodRaw = raw.method === undefined ? 'GET' : String(raw.method).trim().toUpperCase()
  const method = methodRaw || 'GET'
  if (!(ENDPOINT_METHODS as readonly string[]).includes(method)) {
    throw new ArtifactRuntimeError(
      'invalid_request',
      `unsupported method ${JSON.stringify(methodRaw)}: expected GET, POST, PUT, PATCH, or DELETE`,
      400,
    )
  }
  if (typeof raw.path !== 'string' || !raw.path.startsWith('/') || raw.path.length > 200) {
    throw new ArtifactRuntimeError(
      'invalid_request',
      "path must be a string starting with '/' and at most 200 chars",
      400,
    )
  }
  if (!ENDPOINT_PATH_RE.test(raw.path)) {
    throw new ArtifactRuntimeError('invalid_request', 'path may hold only URL path characters', 400)
  }
  let query: Record<string, string> | undefined
  if (raw.query !== undefined) {
    if (!raw.query || typeof raw.query !== 'object' || Array.isArray(raw.query)) {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'query must be a plain object of strings',
        400,
      )
    }
    const entries = Object.entries(raw.query as Record<string, unknown>)
    if (entries.length > ENDPOINT_MAX_QUERY) {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'query must have at most 32 string entries (<=16 KiB)',
        400,
      )
    }
    for (const [k, v] of entries) {
      if (!k || k.length > 64 || typeof v !== 'string') {
        throw new ArtifactRuntimeError(
          'invalid_request',
          'query must have at most 32 string entries (<=16 KiB)',
          400,
        )
      }
    }
    const qs = JSON.stringify(raw.query)
    if (qs.length > ENDPOINT_MAX_QUERY_CHARS) {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'query must have at most 32 string entries (<=16 KiB)',
        400,
      )
    }
    query = raw.query as Record<string, string>
  }
  let body: unknown
  if (raw.body !== undefined) {
    if (method === 'GET') {
      throw new ArtifactRuntimeError('invalid_request', 'a GET carries no body', 400)
    }
    let serialized: string | undefined
    try {
      serialized = JSON.stringify(raw.body)
    } catch {
      throw new ArtifactRuntimeError('invalid_request', 'body must be JSON-serializable', 400)
    }
    if (serialized === undefined || serialized.length > ENDPOINT_MAX_BODY_CHARS) {
      throw new ArtifactRuntimeError(
        'invalid_request',
        'body must be JSON-serializable and <=64 KiB',
        400,
      )
    }
    body = JSON.parse(serialized) as unknown
  }
  return {
    method,
    path: raw.path,
    ...(query ? { query } : {}),
    ...(body !== undefined ? { body } : {}),
  }
}

export async function invokeArtifactEndpoint(
  id: string,
  version: number,
  rawReq: EndpointRequest,
  viewer: { id: string; level: string; isOwner: boolean } = {
    id: 'owner',
    level: 'owner',
    isOwner: true,
  },
  dataScope?: ArtifactDataStoreScope,
): Promise<EndpointResponse> {
  let meta
  try {
    meta = await readArtifactMeta(id)
  } catch {
    throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
  }
  const ver = meta.versions.find((v) => v.n === version)
  if (!ver) throw new ArtifactRuntimeError('revoked', 'no such version', 404)
  const cfg = endpointConfigOfVersion(ver)
  const req = validateRequest(rawReq)
  const match = matchEndpointPath(cfg.paths, req.method, req.path)
  if (!match.matched) {
    throw new ArtifactRuntimeError(
      'invalid_request',
      `no endpoint for ${req.method} ${req.path} is declared by this artifact`,
      400,
    )
  }
  const handler = await endpointHandlerSource(id, ver.n, cfg)
  const envSecrets = await getEndpointEnv(id)
  const payload = {
    method: req.method,
    path: req.path,
    params: match.params,
    ...(req.query ? { query: req.query } : {}),
    ...(req.body !== undefined ? { body: req.body } : {}),
    viewer,
  }
  const driver = `
const module = { exports: {} };
const exports = module.exports;
const db = {
  get: async (p) => __magpieDB.get(p),
  set: async (p, d) => __magpieDB.set(p, d),
  update: async (p, d) => __magpieDB.update(p, d),
  delete: async (p) => __magpieDB.delete(p),
  query: async (c, o) => __magpieDB.query(c, o),
};
${normalizeHandlerModule(handler.src)};
(async () => {
  const req = ${JSON.stringify(payload)};
  const ctx = { db, artifact: ${JSON.stringify({ id, version: ver.n })}, env: ${JSON.stringify(envSecrets)} };
  const target = globalThis.__epExport || module.exports.default || module.exports;
  let res;
  if (typeof target === "function") {
    res = await target(req, ctx);
  } else if (target && typeof target.fetch === "function") {
    res = await target.fetch(req, ctx);
  } else if (target && typeof target === "object") {
    const key = req.method + " " + req.path;
    const fn = target[key] || target[req.path] || target[req.method.toLowerCase()];
    if (typeof fn === "function") {
      res = await fn(req, ctx);
    } else {
      throw new Error("no handler matched " + key);
    }
  } else {
    throw new Error("endpoint module must export a handler function or { fetch }");
  }
  if (res && typeof res === "object" && !Array.isArray(res) && typeof res.status === "number") {
    return res;
  }
  return { status: 200, body: res === undefined ? null : res };
})()
`
  const { value } = await runInSandbox(driver, dbHelpers(id, dataScope))
  let raw: unknown
  try {
    raw = value === undefined ? null : JSON.parse(JSON.stringify(value))
  } catch {
    throw new ArtifactRuntimeError('tool_error', 'handler returned a non-JSON value', 502)
  }
  return normalizeEndpointResponse(raw)
}

export async function runEndpointScript(
  id: string,
  version: number,
  code: string,
  args: unknown,
  maxCodeBytes = ENDPOINT_MAX_HANDLER,
  dataScope?: ArtifactDataStoreScope,
): Promise<EndpointScriptResult> {
  if (typeof code !== 'string' || !code.trim()) {
    throw new ArtifactRuntimeError('invalid_request', 'code must be a non-empty script', 400)
  }
  if (Buffer.byteLength(code, 'utf8') > maxCodeBytes) {
    throw new ArtifactRuntimeError('invalid_request', 'code is at most 1 MiB', 400)
  }
  let meta
  try {
    meta = await readArtifactMeta(id)
  } catch {
    throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
  }
  const ver = meta.versions.find((v) => v.n === version)
  if (!ver) throw new ArtifactRuntimeError('revoked', 'no such version', 404)
  let argsLiteral = '{}'
  try {
    const serialized = JSON.stringify(args === undefined ? {} : args)
    if (typeof serialized === 'string' && serialized.length <= ENDPOINT_MAX_BODY_CHARS) {
      argsLiteral = serialized
    }
  } catch {
    argsLiteral = '{}'
  }
  const envSecrets = await getEndpointEnv(id)
  const driver = `
const db = {
  get: async (p) => __magpieDB.get(p),
  set: async (p, d) => __magpieDB.set(p, d),
  update: async (p, d) => __magpieDB.update(p, d),
  delete: async (p) => __magpieDB.delete(p),
  query: async (c, o) => __magpieDB.query(c, o),
};
const args = ${argsLiteral};
const env = ${JSON.stringify(envSecrets)};
(async () => {
${code}
})()
`
  const logs: string[] = []
  const ctx = makeSandbox(dbHelpers(id, dataScope), logs)
  let value: unknown
  let error = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const p = runInContext(driver, ctx, { timeout: ENDPOINT_TIMEOUT_MS }) as Promise<unknown>
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('the endpoint script timed out')),
        ENDPOINT_TIMEOUT_MS,
      )
    })
    value = await Promise.race([Promise.resolve(p), timeout])
  } catch (e) {
    error = scriptErrorMessage(e)
  } finally {
    if (timer) clearTimeout(timer)
  }
  let result: unknown
  if (!error) {
    try {
      result = value === undefined ? undefined : JSON.parse(JSON.stringify(value))
    } catch {
      error = 'script returned a non-JSON value'
    }
  }
  return {
    ...(result !== undefined ? { result } : {}),
    ...(logs.length ? { logs: logs.join('') } : {}),
    ...(error ? { error } : {}),
  }
}
