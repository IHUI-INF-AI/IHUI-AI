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
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { getEndpointEnv } from './relay-magpie-artifacts-endpoints-env.js'
import type { Readable } from 'node:stream'
import {
  ArtifactError,
  artifactData,
  artifactFolder,
  listArtifactMetas,
  openArtifactFile,
  readArtifactMeta,
  type ArtifactDataStoreScope,
  type ArtifactVersion,
} from './relay-magpie-artifacts.js'
import { ArtifactRuntimeError } from './relay-magpie-artifacts-runtime.js'

import {
  ENDPOINT_METHODS,
  endpointExternalRefPaths,
  matchEndpointPath,
  parseEndpointsConfig,
  validateEndpointRequestBody,
  type EndpointSchedule,
  type EndpointsConfig,
} from './relay-magpie-artifacts-endpoints-config.js'
export { ENDPOINT_METHODS, matchEndpointPath, parseEndpointsConfig }
export type {
  EndpointInfo,
  EndpointSchedule,
  EndpointsConfig,
} from './relay-magpie-artifacts-endpoints-config.js'

export const ENDPOINT_TIMEOUT_MS = 15_000
export const ENDPOINT_MAX_HANDLER = 1 << 20
export const ENDPOINT_MAX_LOGS = 32 << 10
const ENDPOINT_MAX_QUERY = 32
const ENDPOINT_MAX_QUERY_CHARS = 16_384
const ENDPOINT_MAX_BODY_CHARS = 65_536
const ENDPOINT_MAX_BINARY = 1 << 20
const ENDPOINT_MAX_INPUT_BINARY = 512 << 10
const ENDPOINT_MAX_HEADERS = 32
const ENDPOINT_PATH_RE = /^\/[\p{L}\p{N}\p{M}._~!$&'()*+,;=:@%/-]*$/u
const ENDPOINT_TOKEN_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const ENDPOINT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
const ENDPOINT_EXPORT_DEFAULT_RE = /^[ \t]*export[ \t]+default\b[ \t]*/m

export interface EndpointFormFile {
  name: string
  filename?: string
  contentType?: string
  dataBase64: string
}

export interface EndpointRequest {
  method?: unknown
  path?: unknown
  query?: unknown
  headers?: unknown
  body?: unknown
  bodyBase64?: unknown
  formFields?: unknown
  formFiles?: unknown
}

export interface EndpointResponse {
  status: number
  headers?: Record<string, string>
  body: unknown
  bodyBase64?: string
  isBase64?: boolean
  chunks?: string[]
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
            ...(typeof o.startAfter === 'string' && o.startAfter
              ? { start_after: o.startAfter }
              : typeof o.start_after === 'string' && o.start_after
                ? { start_after: o.start_after }
                : {}),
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
      TextEncoder,
      TextDecoder,
      atob,
      btoa,
      Response,
      Headers,
      Blob,
      FormData,
      ReadableStream,
      URL,
      URLSearchParams,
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
  let out: EndpointResponse = {
    status,
    ...(headers ? { headers } : {}),
    body: m.body === undefined ? null : m.body,
  }
  if (m.isBase64 === true) {
    const b64 = typeof m.bodyBase64 === 'string' ? m.bodyBase64 : ''
    if (b64.length > (ENDPOINT_MAX_BINARY * 4) / 3 + 16) {
      throw new ArtifactRuntimeError('tool_error', 'binary response exceeds 1 MiB', 502)
    }
    out = {
      status,
      ...(headers ? { headers } : {}),
      body: null,
      bodyBase64: b64,
      isBase64: true,
    }
  }
  if (Array.isArray(m.chunks) && m.chunks.length > 0) {
    const chunks: string[] = []
    let total = 0
    for (const item of m.chunks) {
      if (chunks.length >= 256) break
      if (typeof item !== 'string') continue
      total += Buffer.byteLength(item, 'utf8')
      if (total > ENDPOINT_MAX_BINARY) break
      chunks.push(item)
    }
    out = {
      status,
      ...(headers ? { headers } : {}),
      body: null,
      ...(chunks.length ? { chunks } : {}),
    }
  }
  return out
}

function invalidEndpointRequest(message: string): never {
  throw new ArtifactRuntimeError('invalid_request', message, 400)
}

function validateEndpointHeaders(raw: unknown): Record<string, string> | undefined {
  if (raw === undefined) return undefined
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    invalidEndpointRequest(
      `headers must be a plain object of strings with at most ${ENDPOINT_MAX_HEADERS} entries`,
    )
  }
  const entries = Object.entries(raw as Record<string, unknown>)
  if (entries.length > ENDPOINT_MAX_HEADERS) {
    invalidEndpointRequest(
      `headers must be a plain object of strings with at most ${ENDPOINT_MAX_HEADERS} entries`,
    )
  }
  const out: Record<string, string> = {}
  for (const [k, v] of entries) {
    if (!ENDPOINT_TOKEN_RE.test(k) || typeof v !== 'string' || /[\r\n\0]/.test(v)) {
      invalidEndpointRequest(
        `headers must be a plain object of strings with at most ${ENDPOINT_MAX_HEADERS} entries`,
      )
    }
    out[k.toLowerCase()] = v
  }
  return Object.keys(out).length ? out : undefined
}

function validateEndpointForm(
  rawFields: unknown,
  rawFiles: unknown,
): { formFields?: Record<string, string>; formFiles?: EndpointFormFile[] } {
  let formFields: Record<string, string> | undefined
  if (rawFields !== undefined) {
    if (!rawFields || typeof rawFields !== 'object' || Array.isArray(rawFields)) {
      invalidEndpointRequest('formFields must be a plain object of strings')
    }
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawFields as Record<string, unknown>)) {
      if (typeof v !== 'string')
        invalidEndpointRequest('formFields must be a plain object of strings')
      out[k] = v
    }
    formFields = out
  }
  let formFiles: EndpointFormFile[] | undefined
  if (rawFiles !== undefined) {
    if (!Array.isArray(rawFiles)) invalidEndpointRequest('formFiles must be an array')
    formFiles = []
    for (const item of rawFiles) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        invalidEndpointRequest('formFiles entries must be objects')
      }
      const f = item as Record<string, unknown>
      if (typeof f.name !== 'string' || !f.name || typeof f.dataBase64 !== 'string') {
        invalidEndpointRequest('formFiles entries need name and dataBase64')
      }
      if (
        f.filename !== undefined &&
        (typeof f.filename !== 'string' || /[\r\n\0]/.test(f.filename))
      ) {
        invalidEndpointRequest('formFiles filename must be a string')
      }
      if (
        f.contentType !== undefined &&
        (typeof f.contentType !== 'string' || /[\r\n\0]/.test(f.contentType))
      ) {
        invalidEndpointRequest('formFiles contentType must be a string')
      }
      if (!ENDPOINT_BASE64_RE.test(f.dataBase64)) {
        invalidEndpointRequest('formFiles dataBase64 must be valid base64')
      }
      const decoded = Buffer.from(f.dataBase64, 'base64')
      if (decoded.length > ENDPOINT_MAX_INPUT_BINARY) {
        invalidEndpointRequest('FormData file exceeds 512 KiB')
      }
      formFiles.push({
        name: f.name,
        ...(typeof f.filename === 'string' ? { filename: f.filename } : {}),
        ...(typeof f.contentType === 'string' ? { contentType: f.contentType } : {}),
        dataBase64: f.dataBase64,
      })
    }
  }
  return {
    ...(formFields !== undefined ? { formFields } : {}),
    ...(formFiles !== undefined ? { formFiles } : {}),
  }
}

function validateRequest(raw: EndpointRequest): {
  method: string
  path: string
  query?: Record<string, string>
  headers?: Record<string, string>
  body?: unknown
  bodyBase64?: string
  formFields?: Record<string, string>
  formFiles?: EndpointFormFile[]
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
  const headers = validateEndpointHeaders(raw.headers)
  const hasBase64 = raw.bodyBase64 !== undefined
  const hasForm = raw.formFields !== undefined || raw.formFiles !== undefined
  if (hasBase64 && raw.body !== undefined) {
    invalidEndpointRequest('body and bodyBase64 cannot be combined')
  }
  if (hasForm && (raw.body !== undefined || hasBase64)) {
    invalidEndpointRequest('form fields and body cannot be combined')
  }
  if (method === 'GET' && (raw.body !== undefined || hasBase64 || hasForm)) {
    throw new ArtifactRuntimeError('invalid_request', 'a GET carries no body', 400)
  }
  let body: unknown
  if (raw.body !== undefined) {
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
  let bodyBase64: string | undefined
  if (hasBase64) {
    if (typeof raw.bodyBase64 !== 'string' || !ENDPOINT_BASE64_RE.test(raw.bodyBase64)) {
      invalidEndpointRequest('bodyBase64 must be a valid base64 string')
    }
    const decoded = Buffer.from(raw.bodyBase64, 'base64')
    if (decoded.length > ENDPOINT_MAX_INPUT_BINARY) {
      invalidEndpointRequest('binary body exceeds 512 KiB')
    }
    bodyBase64 = raw.bodyBase64
  }
  const form = validateEndpointForm(raw.formFields, raw.formFiles)
  return {
    method,
    path: raw.path,
    ...(query ? { query } : {}),
    ...(headers ? { headers } : {}),
    ...(body !== undefined ? { body } : {}),
    ...(bodyBase64 !== undefined ? { bodyBase64 } : {}),
    ...(form.formFields !== undefined ? { formFields: form.formFields } : {}),
    ...(form.formFiles !== undefined ? { formFiles: form.formFiles } : {}),
  }
}

async function loadEndpointRefDocuments(
  id: string,
  n: number,
  cfg: EndpointsConfig,
): Promise<Map<string, Record<string, unknown>>> {
  const documents = new Map<string, Record<string, unknown>>()
  const queue = endpointExternalRefPaths({ paths: cfg.paths, components: cfg.components })
  while (queue.length > 0 && documents.size < 100) {
    const rel = queue.shift()!
    if (documents.has(rel)) continue
    let file
    try {
      file = await openArtifactFile(id, n, rel)
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') {
        throw new ArtifactRuntimeError('tool_error', `endpoint schema ${rel} is missing`, 502)
      }
      throw new ArtifactRuntimeError(
        'tool_error',
        `couldn't read endpoint schema ${rel}: ${e instanceof Error ? e.message : String(e)}`,
        502,
      )
    }
    const text = await streamTextLimited(file.stream, ENDPOINT_MAX_HANDLER)
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new ArtifactRuntimeError('tool_error', `endpoint schema ${rel} is not valid JSON`, 502)
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ArtifactRuntimeError(
        'tool_error',
        `endpoint schema ${rel} must be a JSON object`,
        502,
      )
    }
    const doc = parsed as Record<string, unknown>
    documents.set(rel, doc)
    for (const next of endpointExternalRefPaths(doc, rel)) {
      if (!documents.has(next) && !queue.includes(next)) queue.push(next)
    }
  }
  if (queue.length > 0) {
    throw new ArtifactRuntimeError(
      'tool_error',
      'endpoint schema references more than 100 files',
      502,
    )
  }
  return documents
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
  const hasBody =
    req.body !== undefined ||
    req.bodyBase64 !== undefined ||
    req.formFields !== undefined ||
    req.formFiles !== undefined
  const documents = await loadEndpointRefDocuments(id, ver.n, cfg)
  const bodyError = validateEndpointRequestBody(
    match.operation,
    cfg.components,
    hasBody,
    req.body,
    {
      bodyBase64: req.bodyBase64,
      formFields: req.formFields as Record<string, unknown> | undefined,
      formFiles: req.formFiles,
      documents,
      rootDocument: cfg as unknown as Record<string, unknown>,
    },
  )
  if (bodyError) throw new ArtifactRuntimeError('invalid_request', bodyError, 400)
  const handler = await endpointHandlerSource(id, ver.n, cfg)
  const envSecrets = await getEndpointEnv(id)
  const payload = {
    method: req.method,
    path: req.path,
    params: match.params,
    ...(req.query ? { query: req.query } : {}),
    ...(req.headers ? { headers: req.headers } : {}),
    ...(req.body !== undefined ? { body: req.body } : {}),
    ...(req.bodyBase64 !== undefined ? { bodyBase64: req.bodyBase64 } : {}),
    ...(req.formFields !== undefined ? { formFields: req.formFields } : {}),
    ...(req.formFiles !== undefined ? { formFiles: req.formFiles } : {}),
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
function __b64ToBytes(b64) {
  const s = atob(String(b64 || ""));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
function __bytesToB64(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}
${normalizeHandlerModule(handler.src)};
(async () => {
  const req = ${JSON.stringify(payload)};
  req.arrayBuffer = async () => {
    if (typeof req.bodyBase64 === "string") return __b64ToBytes(req.bodyBase64).buffer;
    if (typeof req.body === "string") return new TextEncoder().encode(req.body).buffer;
    return new TextEncoder().encode(JSON.stringify(req.body ?? null)).buffer;
  };
  req.bytes = async () => new Uint8Array(await req.arrayBuffer());
  req.formData = async () => {
    const fields = req.formFields && typeof req.formFields === "object" ? req.formFields : {};
    const files = Array.isArray(req.formFiles) ? req.formFiles : [];
    const list = [];
    for (const k of Object.keys(fields)) list.push([k, String(fields[k])]);
    for (const f of files) {
      const data = __b64ToBytes(f.dataBase64 || "");
      list.push([f.name, { name: f.filename || f.name, type: f.contentType || "application/octet-stream", size: data.length, bytes: async () => data, arrayBuffer: async () => data.buffer, text: async () => new TextDecoder().decode(data) }]);
    }
    return {
      get: (k) => { const found = list.find((e) => e[0] === k); return found ? found[1] : null; },
      getAll: (k) => list.filter((e) => e[0] === k).map((e) => e[1]),
      has: (k) => list.some((e) => e[0] === k),
      entries: () => list.slice(),
      files: files.map((f) => ({ name: f.name, filename: f.filename || f.name, contentType: f.contentType || "application/octet-stream", bytes: __b64ToBytes(f.dataBase64 || "") })),
    };
  };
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
  if (res && typeof res === "object" && typeof res.arrayBuffer === "function" && typeof res.status === "number") {
    const hdrs = {};
    if (res.headers && typeof res.headers.forEach === "function") {
      res.headers.forEach((v, k) => { hdrs[k] = String(v); });
    }
    const ct = String(hdrs["content-type"] || "").toLowerCase();
    if (ct.includes("text/event-stream")) {
      const chunks = [];
      if (res.body && typeof res.body.getReader === "function") {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let total = 0;
        while (chunks.length < 256 && total < 1048576) {
          const step = await reader.read();
          if (step.done) break;
          const piece = typeof step.value === "string" ? step.value : dec.decode(step.value, { stream: true });
          total += piece.length;
          chunks.push(piece);
        }
      } else {
        const txt = await res.text();
        if (txt) chunks.push(txt);
      }
      return { status: res.status, headers: hdrs, chunks };
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > 1048576) throw new Error("endpoint binary response exceeds 1 MiB");
    if (ct.includes("application/json")) {
      const txt = new TextDecoder().decode(buf);
      let parsed = txt;
      try { parsed = JSON.parse(txt); } catch (_) {}
      return { status: res.status, headers: hdrs, body: parsed };
    }
    if (ct.startsWith("text/") || ct === "") {
      return { status: res.status, headers: hdrs, body: new TextDecoder().decode(buf) };
    }
    return { status: res.status, headers: hdrs, bodyBase64: __bytesToB64(buf), isBase64: true };
  }
  if (res && typeof res === "object" && !Array.isArray(res) && typeof res.status === "number") {
    if (res.body instanceof Uint8Array) {
      return { status: res.status, headers: res.headers, bodyBase64: __bytesToB64(res.body), isBase64: true };
    }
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

// -- declarative endpoint schedules ----------------------------------------
export interface EndpointScheduleRun {
  schedule: string
  method: string
  path: string
  status?: number
  error?: string
  ranAt: string
  durationMs: number
}

export const ENDPOINT_SCHEDULE_LOG_FILE = 'endpoint_schedules.json'
export const ENDPOINT_SCHEDULE_LAST_FILE = 'endpoint_schedules_last.json'
export const ENDPOINT_SCHEDULE_MAX_LOGS = 50
let scheduleLogChain: Promise<unknown> = Promise.resolve()
let scheduleLastChain: Promise<unknown> = Promise.resolve()

/** 上次运行记录存在但读不出来（对标上游 errScheduleLast）。 */
class EndpointScheduleLastUnreadable extends Error {}

export async function listEndpointScheduleLogs(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<EndpointScheduleRun[]> {
  try {
    return await readEndpointScheduleLogsStrict(id, env)
  } catch {
    return []
  }
}

/** 读日志：不存在算空，其它读错误抛出，JSON 坏了算空（对齐上游 EndpointScheduleLogs）。 */
async function readEndpointScheduleLogsStrict(
  id: string,
  env: NodeJS.ProcessEnv,
): Promise<EndpointScheduleRun[]> {
  let raw: string
  try {
    raw = await fs.readFile(join(artifactFolder(id, env), ENDPOINT_SCHEDULE_LOG_FILE), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') return []
    throw e
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as EndpointScheduleRun[]) : []
  } catch {
    return []
  }
}

/**
 * 写制品目录下的计划文件；制品已被删除时不重建目录
 * （对标上游 writeSchedule 先看 meta.json 是否还在）。
 */
async function writeEndpointScheduleFile(
  id: string,
  name: string,
  data: string,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const folder = artifactFolder(id, env)
  await fs.access(join(folder, 'meta.json'))
  const path = join(folder, name)
  const tmp = `${path}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  try {
    await fs.writeFile(tmp, data, { encoding: 'utf8', mode: 0o600 })
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

async function appendEndpointScheduleLog(
  id: string,
  run: EndpointScheduleRun,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const job = scheduleLogChain.then(async () => {
    let list: EndpointScheduleRun[] = []
    try {
      const parsed = JSON.parse(
        await fs.readFile(join(artifactFolder(id, env), ENDPOINT_SCHEDULE_LOG_FILE), 'utf8'),
      ) as unknown
      if (Array.isArray(parsed)) list = parsed as EndpointScheduleRun[]
    } catch {
      list = []
    }
    list.push(run)
    if (list.length > ENDPOINT_SCHEDULE_MAX_LOGS) {
      list = list.slice(list.length - ENDPOINT_SCHEDULE_MAX_LOGS)
    }
    try {
      await writeEndpointScheduleFile(
        id,
        ENDPOINT_SCHEDULE_LOG_FILE,
        JSON.stringify(list, null, 2),
        env,
      )
    } catch {
      // 制品在运行期间被删除：不重建目录，写日志失败也不盖住运行结果
    }
  })
  scheduleLogChain = job.catch(() => undefined)
  return job
}

/**
 * 各计划上次开始的时间（与 50 条运行日志分开记账，对标上游 scheduleLast）：
 * 日志只留最近 50 次运行，每分钟一次的计划会把每日计划挤出日志导致它反复重跑；
 * 没有上次运行文件时回落到日志里各计划最晚的一条。
 */
export async function readEndpointScheduleLast(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Map<string, number>> {
  const last = new Map<string, number>()
  let raw: string
  try {
    raw = await fs.readFile(join(artifactFolder(id, env), ENDPOINT_SCHEDULE_LAST_FILE), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') throw e
    const logs = await readEndpointScheduleLogsStrict(id, env)
    for (const record of logs) {
      const t = Date.parse(record.ranAt)
      if (!Number.isFinite(t)) continue
      const prev = last.get(record.schedule)
      if (prev === undefined || t > prev) last.set(record.schedule, t)
    }
    return last
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new EndpointScheduleLastUnreadable("the schedules' last runs don't read")
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new EndpointScheduleLastUnreadable("the schedules' last runs don't read")
  }
  for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
    const t = typeof value === 'string' ? Date.parse(value) : Number.NaN
    if (!Number.isFinite(t)) {
      throw new EndpointScheduleLastUnreadable("the schedules' last runs don't read")
    }
    last.set(name, t)
  }
  return last
}

/**
 * 记下这些计划在 at 时开始过：保留原有记录但丢掉 keep 拒绝的名字（null 保留全部），
 * 坏掉的旧文件从头开始，读不出的旧文件直接报错（对标上游 markScheduleRun）。
 */
export async function markEndpointScheduleRun(
  id: string,
  atMs: number,
  keep: ((name: string) => boolean) | null,
  names: string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const job = scheduleLastChain.then(async () => {
    let last: Map<string, number>
    try {
      last = await readEndpointScheduleLast(id, env)
    } catch (e) {
      if (!(e instanceof EndpointScheduleLastUnreadable)) throw e
      last = new Map()
    }
    if (keep) {
      for (const name of [...last.keys()]) {
        if (!keep(name)) last.delete(name)
      }
    }
    for (const name of names) last.set(name, atMs)
    const out: Record<string, string> = {}
    for (const name of [...last.keys()].sort()) {
      out[name] = new Date(last.get(name)!).toISOString()
    }
    await writeEndpointScheduleFile(id, ENDPOINT_SCHEDULE_LAST_FILE, JSON.stringify(out), env)
  })
  scheduleLastChain = job.catch(() => undefined)
  return job
}

export function endpointSchedulesOfVersion(version: ArtifactVersion): EndpointSchedule[] {
  const raw = version.capabilities?.endpoints
  if (!raw) return []
  try {
    return parseEndpointsConfig(raw).schedules ?? []
  } catch {
    return []
  }
}

export async function runEndpointSchedule(
  id: string,
  version: number,
  scheduleName: string,
  env: NodeJS.ProcessEnv = process.env,
  nowMs?: number,
): Promise<{ run: EndpointScheduleRun; response?: EndpointResponse }> {
  const meta = await readArtifactMeta(id, env)
  const ver =
    meta.versions.find((v) => v.n === (version || meta.versions[meta.versions.length - 1]?.n)) ??
    null
  if (!ver) throw new ArtifactError('not_found', `artifact ${id} has no version ${version}`)
  const cfg = endpointConfigOfVersion(ver)
  const target = (cfg.schedules ?? []).find((s) => s.name === scheduleName)
  if (!target) {
    throw new ArtifactError('invalid_argument', `no schedule named ${JSON.stringify(scheduleName)}`)
  }
  const started = nowMs ?? Date.now()
  // 对标上游 RunEndpointSchedule：开跑前先记下开始时间（失败不影响手动触发本身）
  await markEndpointScheduleRun(id, started, null, [target.name], env).catch(() => undefined)
  const run: EndpointScheduleRun = {
    schedule: target.name,
    method: target.method,
    path: target.path,
    ranAt: new Date(started).toISOString(),
    durationMs: 0,
  }
  try {
    const response = await invokeArtifactEndpoint(id, ver.n, {
      method: target.method,
      path: target.path,
      headers: { 'x-magpie-schedule': target.name },
    })
    run.status = response.status
    run.durationMs = Date.now() - started
    await appendEndpointScheduleLog(id, run, env)
    return { run, response }
  } catch (e) {
    run.error = e instanceof Error ? e.message : String(e)
    run.durationMs = Date.now() - started
    await appendEndpointScheduleLog(id, run, env)
    throw e
  }
}

/**
 * 扫描全部本地制品的最近版本，对声明了 endpoints.schedules 且距上次运行已超过
 * everySeconds 的计划执行一次（对标上游 RunDueEndpointSchedules）。
 * 无人开页时计划只有把本次运行先写进 endpoint_schedules_last.json 才跑：
 * 上次记录读不出（或这次写不进）就等待，不会每个 tick 反复重跑。
 * 返回本轮实际触发（含失败）的计划数；单个制品或单个计划失败不影响其它计划。
 */
export async function runDueEndpointSchedules(
  now: Date = new Date(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  let metas: Awaited<ReturnType<typeof listArtifactMetas>>
  try {
    metas = await listArtifactMetas(env)
  } catch {
    return 0
  }
  const nowMs = now.getTime()
  let ran = 0
  for (const meta of metas.artifacts) {
    try {
      if (meta.archived) continue
      const version = meta.versions[meta.versions.length - 1]
      if (!version) continue
      const schedules = endpointSchedulesOfVersion(version)
      if (!schedules.length) continue
      const declared = (name: string): boolean => schedules.some((s) => s.name === name)
      let last: Map<string, number>
      try {
        last = await readEndpointScheduleLast(meta.id, env)
      } catch (e) {
        if (e instanceof EndpointScheduleLastUnreadable) {
          // 上次运行时间丢了：每个计划都从现在起重新等一个间隔
          await markEndpointScheduleRun(
            meta.id,
            nowMs,
            declared,
            schedules.map((s) => s.name),
            env,
          ).catch(() => undefined)
        }
        continue
      }
      for (const schedule of schedules) {
        const prev = last.get(schedule.name)
        if (prev !== undefined) {
          const since = nowMs - prev
          // 记录里的上次运行在未来，是时钟曾经不准：不因此被压住一个间隔
          if (since >= 0 && since < schedule.everySeconds * 1000) continue
        }
        const marked = await markEndpointScheduleRun(
          meta.id,
          nowMs,
          declared,
          [schedule.name],
          env,
        ).then(
          () => true,
          () => false,
        )
        if (!marked) break
        await runEndpointSchedule(meta.id, version.n, schedule.name, env, nowMs).catch(
          () => undefined,
        )
        ran += 1
      }
    } catch {
      continue
    }
  }
  return ran
}

let endpointScheduleTimer: ReturnType<typeof setInterval> | null = null
let endpointScheduleSweepInFlight = false

/** 进程内到期计划巡检（默认每 30 秒；ENABLE_MAGPIE_ENDPOINT_SCHEDULES=false 时由启动入口跳过）。 */
export function startEndpointScheduleSweeper(intervalMs?: number): void {
  if (endpointScheduleTimer) return
  const configured = intervalMs ?? Number(process.env.MAGPIE_ENDPOINT_SCHEDULE_TICK_MS ?? 30_000)
  const ms = Number.isFinite(configured) && configured >= 1_000 ? configured : 30_000
  const tick = (): void => {
    if (endpointScheduleSweepInFlight) return
    endpointScheduleSweepInFlight = true
    void runDueEndpointSchedules()
      .catch(() => undefined)
      .finally(() => {
        endpointScheduleSweepInFlight = false
      })
  }
  endpointScheduleTimer = setInterval(tick, ms)
  endpointScheduleTimer.unref?.()
  tick()
}

export function stopEndpointScheduleSweeper(): void {
  if (!endpointScheduleTimer) return
  clearInterval(endpointScheduleTimer)
  endpointScheduleTimer = null
}
