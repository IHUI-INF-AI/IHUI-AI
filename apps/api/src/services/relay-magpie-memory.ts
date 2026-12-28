/**
 * Magpie 跨 Agent 共享记忆存储（2026-12-23 第 300 批，对标 internal/memory）。
 *
 * 单一 JSON 文件、临时文件 + rename 原子落盘、进程内串行写；记录全局/项目/Agent 三种范围，
 * 支持七类 kind、标签清洗、同范围同文本合并、编辑、遗忘（归档保留）、按词频与整句命中的搜索。
 * 默认文件在 Library 配置同级的 memory/memory.json，可用 RELAY_MAGPIE_MEMORY_FILE 覆盖。
 * 2026-12-23 第 306 批：读写加跨进程 `<file>.lock` 文件锁，多进程同时保存不互相覆盖。
 */
import { promises as fs, existsSync, statSync, readFileSync } from 'node:fs'
import { dirname, join, basename, isAbsolute, resolve, sep } from 'node:path'
import { randomBytes } from 'node:crypto'
import { libraryConfigPath } from './relay-library-paths.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'
import { getMemorySemanticEmbeddingProvider, type EmbeddingProvider } from './embedding-provider.js'

export const MEMORY_KINDS = [
  'profile',
  'preference',
  'rule',
  'reference',
  'fact',
  'procedure',
  'episode',
] as const
const GLOBAL_KINDS = new Set(['profile', 'preference', 'rule'])
export const MEMORY_MAX_TEXT = 2000
const MEMORY_GLOBAL = 'global'

type MemoryKind = (typeof MEMORY_KINDS)[number]
type MemoryStatus = 'active' | 'candidate' | 'archived' | 'superseded'

interface MemorySource {
  agent?: string
  session?: string
  dir?: string
  project?: string
  at?: string
}

export interface MemoryRecord {
  id: string
  text: string
  kind: MemoryKind
  scope: string
  tags?: string[]
  why?: string
  origin: 'user' | 'agent' | 'imported' | 'inferred'
  status: MemoryStatus
  supersededBy?: string
  pinned?: boolean
  sources?: MemorySource[]
  created: string
  updated: string
  used?: string
  uses?: number
}

export interface MemoryProject {
  key: string
  name: string
  roots?: string[]
}

interface MemoryFile {
  version: number
  memories: MemoryRecord[]
  projects?: Record<string, MemoryProject>
}

interface MemoryInput {
  text?: string
  kind?: string
  scope?: string
  tags?: string[]
  why?: string
  status?: string
  pinned?: boolean
}

interface MemoryQuery {
  text: string
  scopes: string[]
  kinds: string[]
  tags: string[]
  limit: number
}

interface MemoryHit {
  memory: MemoryRecord
  score: number
}

export interface MemorySaveResult {
  memory: MemoryRecord
  added: boolean
}

const MAX_TERM_LIMIT = 50
let chain: Promise<unknown> = Promise.resolve()
let tmpCounter = 0

export function memoryFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_MEMORY_FILE ?? '').trim()
  if (override) return override
  return join(dirname(libraryConfigPath()), 'memory', 'memory.json')
}

/** 进程内串行 + 跨进程 `<file>.lock` 文件锁，避免多个进程同时保存记忆互相覆盖。 */
function withLock<T>(file: string, fn: () => Promise<T>): Promise<T> {
  const run = async () => {
    const lock = await acquireFileLock(`${file}.lock`)
    try {
      return await fn()
    } finally {
      await lock.release()
    }
  }
  const next = chain.then(run, run)
  chain = next.catch(() => {})
  return next
}

async function loadFile(file: string): Promise<MemoryFile> {
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, memories: [] }
    throw e
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    throw new Error(`memory can't be read now: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (typeof parsed !== 'object' || parsed === null)
    throw new Error("memory can't be read now: invalid shape")
  const p = parsed as Partial<MemoryFile>
  return {
    version: 1,
    memories: Array.isArray(p.memories) ? p.memories : [],
    ...(p.projects && typeof p.projects === 'object' ? { projects: p.projects } : {}),
  }
}

async function saveFile(file: string, data: MemoryFile): Promise<void> {
  await fs.mkdir(dirname(file), { recursive: true, mode: 0o700 })
  tmpCounter += 1
  const tmp = `${file}.${process.pid}.${tmpCounter}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(data), { mode: 0o600 })
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.unlink(tmp).catch(() => {})
    throw e
  }
}

function nowIso(): string {
  return new Date().toISOString()
}

function memoryNorm(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.。!！ ]+$/u, '')
}

export function cleanMemoryTags(tags: readonly string[]): string[] {
  const out: string[] = []
  for (const raw of tags) {
    let t = raw.trim().replace(/^#/, '').trim().toLowerCase().replace(/\s+/g, '-')
    if (!t) continue
    if (Array.from(t).length > 40) continue
    if (!out.includes(t)) out.push(t)
  }
  return out
}

function isCjk(cp: number): boolean {
  return (
    (cp >= 0x3400 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x3040 && cp <= 0x30ff) ||
    (cp >= 0xac00 && cp <= 0xd7af)
  )
}

/** 分词：CJK 单字 + 相邻双字，其余字母数字按小写词；与上游 memory.Words 同口径。 */
export function memoryWords(text: string): string[] {
  const out: string[] = []
  let word = ''
  let cjk: string[] = []
  const flushWord = () => {
    if (word) {
      out.push(word)
      word = ''
    }
  }
  const flushCjk = () => {
    for (let i = 0; i < cjk.length; i++) {
      out.push(cjk[i]!)
      if (i + 1 < cjk.length) out.push(cjk[i]! + cjk[i + 1]!)
    }
    cjk = []
  }
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    if (isCjk(cp)) {
      flushWord()
      cjk.push(ch)
    } else if (/[\p{L}\p{N}]/u.test(ch)) {
      flushCjk()
      word += ch.toLowerCase()
    } else {
      flushWord()
      flushCjk()
    }
  }
  flushWord()
  flushCjk()
  return out
}

export function remoteKey(url: string): string {
  let u = url.trim()
  if (!u) return ''
  if (u.includes('://')) {
    const i = u.indexOf('://')
    const scheme = u.slice(0, i).toLowerCase()
    if (scheme === 'file') return ''
    u = u.slice(i + 3)
    const slash = u.indexOf('/')
    const authority = slash >= 0 ? u.slice(0, slash) : u
    const path = slash >= 0 ? u.slice(slash + 1) : ''
    const at = authority.lastIndexOf('@')
    let host = at >= 0 ? authority.slice(at + 1) : authority
    const colon = host.indexOf(':')
    if (colon >= 0) host = host.slice(0, colon)
    u = `${host}/${path}`
  } else {
    const colon = u.indexOf(':')
    if (colon <= 1 || u.slice(0, colon).includes('/')) return ''
    let host = u.slice(0, colon)
    const path = u.slice(colon + 1).replace(/^\/+/, '')
    const at = host.lastIndexOf('@')
    if (at >= 0) host = host.slice(at + 1)
    u = `${host}/${path}`
  }
  u = u.replace(/\/+$/, '').replace(/\.git$/i, '')
  const slash = u.indexOf('/')
  if (slash <= 0) return ''
  const host = u.slice(0, slash).toLowerCase()
  const path = u.slice(slash + 1)
  if (!host || !path) return ''
  return `${host}/${path}`
}

function readOriginUrl(configPath: string): string {
  try {
    const raw =
      existsSync(configPath) && statSync(configPath).isFile()
        ? readFileSync(configPath, 'utf8')
        : ''
    let section = ''
    let first = ''
    let origin = ''
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim()
      if (t.startsWith('[')) {
        section = t
          .replace(/^\[|\]$/g, '')
          .split(/\s+/)
          .join(' ')
          .toLowerCase()
        continue
      }
      const eq = t.indexOf('=')
      if (eq < 0 || !section.startsWith('remote ')) continue
      if (t.slice(0, eq).trim().toLowerCase() !== 'url') continue
      const v = t
        .slice(eq + 1)
        .trim()
        .replace(/^"|"$/g, '')
      if (!first) first = v
      if (section === 'remote "origin"' && !origin) origin = v
    }
    return origin || first
  } catch {
    return ''
  }
}

function gitRoot(dir: string): { root: string; common: string } | null {
  let d = dir
  for (;;) {
    const dot = join(d, '.git')
    let st
    try {
      st = statSync(dot)
    } catch {
      st = null
    }
    if (st) {
      if (st.isDirectory()) return { root: d, common: dot }
      if (st.isFile()) {
        let text = ''
        try {
          text = readFileSync(dot, 'utf8')
        } catch {
          return { root: d, common: dot }
        }
        const m = /^gitdir:\s*(.+)$/m.exec(text)
        if (!m?.[1]) return { root: d, common: dot }
        const gitdir = resolve(d, m[1].trim())
        let common = gitdir
        try {
          const c = readFileSync(join(gitdir, 'commondir'), 'utf8').trim()
          if (c) common = resolve(gitdir, c)
        } catch {
          // linked worktree without commondir: use gitdir itself
        }
        return { root: d, common }
      }
    }
    const up = dirname(d)
    if (up === d) return null
    d = up
  }
}

function toSlash(p: string): string {
  return p.split(sep).join('/')
}

export function memoryProjectOf(dir: string): MemoryProject | null {
  const trimmed = dir.trim()
  if (!trimmed || !isAbsolute(trimmed)) return null
  const clean = resolve(trimmed)
  const git = gitRoot(clean)
  if (!git) return { key: `dir:${toSlash(clean)}`, name: basename(clean), roots: [clean] }
  const url = readOriginUrl(join(git.common, 'config'))
  const key = url ? remoteKey(url) : ''
  if (key) {
    return { key, name: key.replace(/\/+$/, '').split('/').pop() ?? key, roots: [git.root] }
  }
  const main = basename(git.common) === '.git' ? dirname(git.common) : git.root
  return { key: `dir:${toSlash(main)}`, name: basename(main), roots: [git.root] }
}

export function memoryScopeOf(project: MemoryProject | null | undefined): string {
  return project?.key ? `project:${project.key}` : ''
}

export function defaultMemoryScope(
  kind: string,
  project: MemoryProject | null | undefined,
): string {
  const p = memoryScopeOf(project)
  return p && !GLOBAL_KINDS.has(kind) ? p : MEMORY_GLOBAL
}

function newMemoryId(): string {
  return `m_${randomBytes(6).toString('hex')}`
}

function noteProject(file: MemoryFile, project: MemoryProject): void {
  if (!file.projects) file.projects = {}
  const have = file.projects[project.key] ?? { key: project.key, name: project.name, roots: [] }
  if (!have.name) have.name = project.name
  for (const r of project.roots ?? []) {
    if (r && !(have.roots ?? []).includes(r)) (have.roots ??= []).push(r)
  }
  if ((have.roots?.length ?? 0) > 10) have.roots = have.roots!.slice(-10)
  file.projects[project.key] = have
}

function validateMemory(m: MemoryRecord): void {
  const textLen = Array.from(m.text).length
  if (!m.text.trim()) throw new Error('a memory needs its text')
  if (textLen > MEMORY_MAX_TEXT) {
    throw new Error(
      `a memory is one fact, up to ${MEMORY_MAX_TEXT} characters: this one has ${textLen}`,
    )
  }
  if (!(MEMORY_KINDS as readonly string[]).includes(m.kind)) {
    throw new Error(`kind ${JSON.stringify(m.kind)} isn't one of ${MEMORY_KINDS.join(', ')}`)
  }
  const validScope =
    m.scope === MEMORY_GLOBAL ||
    ((m.scope.startsWith('project:') || m.scope.startsWith('agent:')) &&
      Boolean(m.scope.slice(m.scope.indexOf(':') + 1).trim()) &&
      !/[\r\n]/.test(m.scope))
  if (!validScope)
    throw new Error(`scope ${JSON.stringify(m.scope)} isn't "global", project:<key> or agent:<id>`)
  if (!['active', 'candidate', 'archived', 'superseded'].includes(m.status)) {
    throw new Error(
      `status ${JSON.stringify(m.status)} isn't active, candidate, archived or superseded`,
    )
  }
}

function applyInput(m: MemoryRecord, input: MemoryInput): void {
  if (input.text !== undefined) m.text = input.text.trim()
  if (input.kind !== undefined) m.kind = input.kind.trim().toLowerCase() as MemoryKind
  if (input.scope !== undefined) m.scope = input.scope.trim()
  if (input.tags !== undefined) m.tags = cleanMemoryTags(input.tags)
  if (input.why !== undefined) m.why = input.why.trim()
  if (input.status !== undefined) {
    m.status = input.status as MemoryStatus
    if (m.status !== 'superseded') delete m.supersededBy
  }
  if (input.pinned !== undefined) m.pinned = input.pinned
}

export async function listMemoryProjects(
  env: NodeJS.ProcessEnv = process.env,
): Promise<Record<string, MemoryProject>> {
  const file = memoryFilePath(env)
  return withLock(file, async () => (await loadFile(file)).projects ?? {})
}

function documentText(m: MemoryRecord): string {
  return [m.text, m.why ?? '', ...(m.tags ?? []), m.kind].join(' ')
}

function kindRank(kind: string): number {
  const i = (MEMORY_KINDS as readonly string[]).indexOf(kind)
  return i < 0 ? 99 : i
}

function filterMemoryPool(memories: MemoryRecord[], query: MemoryQuery): MemoryRecord[] {
  const tags = cleanMemoryTags(query.tags)
  return memories.filter(
    (m) =>
      m.status === 'active' &&
      (query.scopes.length === 0 || query.scopes.includes(m.scope)) &&
      (query.kinds.length === 0 || query.kinds.includes(m.kind)) &&
      tags.every((t) => (m.tags ?? []).includes(t)),
  )
}

function lexicalScoreMap(pool: MemoryRecord[], text: string): Map<string, number> {
  const rawWords = memoryWords(text)
  if (rawWords.length === 0) return new Map()
  const termIndex = new Map<string, number>()
  const uniq: string[] = []
  const mult: number[] = []
  for (const w of rawWords) {
    const j = termIndex.get(w)
    if (j !== undefined) mult[j] = mult[j]! + 1
    else {
      termIndex.set(w, uniq.length)
      uniq.push(w)
      mult.push(1)
    }
  }
  const k = uniq.length
  const nPool = pool.length
  const whole = memoryNorm(text)
  const df = new Array<number>(k).fill(0)
  const docs = pool.map((m) => {
    const seen = new Set<number>()
    for (const w of memoryWords(documentText(m))) {
      const ti = termIndex.get(w)
      if (ti !== undefined) seen.add(ti)
    }
    for (const ti of seen) df[ti] = df[ti]! + 1
    return seen
  })
  const logNum = Math.log(nPool + 1)
  const idf = df.map((c) => (c > 0 ? 1 + Math.log(logNum / (c + 1)) : 0))
  const scores = new Map<string, number>()
  for (let i = 0; i < pool.length; i++) {
    const seen = docs[i]!
    if (seen.size === 0) continue
    const m = pool[i]!
    let score = 0
    let matched = 0
    for (const ti of seen) {
      const c = mult[ti]!
      matched += c
      score += c * idf[ti]!
    }
    score *= matched / rawWords.length
    if (memoryNorm(m.text).includes(whole)) score += 2
    if (m.pinned) score *= 1.2
    if (m.scope !== MEMORY_GLOBAL) score *= 1.1
    scores.set(m.id, Math.round(score * 100) / 100)
  }
  return scores
}

function rankMemoryHits(memories: MemoryRecord[], query: MemoryQuery): MemoryHit[] {
  const pool = filterMemoryPool(memories, query)
  const limit = Math.min(Math.max(query.limit, 0) || 20, MAX_TERM_LIMIT)
  const text = query.text.trim()
  if (!text) {
    return pool
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
        const d = kindRank(a.kind) - kindRank(b.kind)
        return d !== 0 ? d : b.updated.localeCompare(a.updated)
      })
      .slice(0, limit)
      .map((memory) => ({ memory, score: 0 }))
  }
  const scores = lexicalScoreMap(pool, text)
  const out = pool
    .filter((m) => scores.has(m.id))
    .map((memory) => ({ memory, score: scores.get(memory.id)! }))
  out.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : b.memory.updated.localeCompare(a.memory.updated),
  )
  return out.slice(0, limit)
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    dot += x * y
    na += x * x
    nb += y * y
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

/**
 * 混合语义排序：词频分 + 本地向量余弦相似度；嵌入失败/维度不合法返回 null 由调用方回落纯词频。
 * 只对已通过 scope/kind/tags/status 过滤的候选池打分，保持权限与过滤语义不变。
 */
async function rankMemoryHitsSemantic(
  memories: MemoryRecord[],
  query: MemoryQuery,
  provider: EmbeddingProvider,
): Promise<MemoryHit[] | null> {
  const pool = filterMemoryPool(memories, query)
  const limit = Math.min(Math.max(query.limit, 0) || 20, MAX_TERM_LIMIT)
  const text = query.text.trim()
  if (!text) return null
  if (pool.length === 0) return []
  const lexical = lexicalScoreMap(pool, text)
  let vectors: number[][]
  try {
    vectors = await provider.embed([text, ...pool.map(documentText)])
  } catch {
    return null
  }
  if (vectors.length !== pool.length + 1 || vectors.some((v) => v.length === 0)) return null
  const dim = vectors[0]!.length
  if (vectors.some((v) => v.length !== dim)) return null
  const queryVector = vectors[0]!
  const out: MemoryHit[] = []
  for (let i = 0; i < pool.length; i++) {
    const m = pool[i]!
    const lexicalScore = lexical.get(m.id) ?? 0
    const similarity = cosineSimilarity(queryVector, vectors[i + 1]!)
    if (lexicalScore === 0 && similarity <= 0.15) continue
    let score = lexicalScore + similarity * 2
    if (m.pinned) score *= 1.2
    if (m.scope !== MEMORY_GLOBAL) score *= 1.1
    out.push({ memory: m, score: Math.round(score * 100) / 100 })
  }
  out.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : b.memory.updated.localeCompare(a.memory.updated),
  )
  return out.slice(0, limit)
}

export async function searchMemoryRecords(
  query: MemoryQuery,
  opts: { markUsed?: boolean; semanticProvider?: EmbeddingProvider | null } = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<MemoryHit[]> {
  const file = memoryFilePath(env)
  return withLock(file, async () => {
    const data = await loadFile(file)
    const semanticProvider =
      opts.semanticProvider === undefined
        ? getMemorySemanticEmbeddingProvider(env)
        : opts.semanticProvider
    let hits = rankMemoryHits(data.memories, query)
    if (semanticProvider && query.text.trim()) {
      const semantic = await rankMemoryHitsSemantic(data.memories, query, semanticProvider)
      if (semantic) hits = semantic
    }
    if (opts.markUsed && query.text.trim() && hits.length > 0) {
      const now = nowIso()
      const ids = new Set(hits.map((h) => h.memory.id))
      for (const m of data.memories) {
        if (!ids.has(m.id)) continue
        if (!m.used || Date.now() - Date.parse(m.used) > 60_000) m.used = now
        m.uses = (m.uses ?? 0) + 1
      }
      await saveFile(file, data)
    }
    return hits
  })
}

export async function saveMemoryRecord(
  input: MemoryInput,
  source: MemorySource | null,
  project: MemoryProject | null,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MemorySaveResult> {
  const file = memoryFilePath(env)
  return withLock(file, async () => {
    const data = await loadFile(file)
    const t = nowIso()
    const m: MemoryRecord = {
      id: '',
      text: '',
      kind: 'fact',
      scope: defaultMemoryScope((input.kind ?? 'fact').trim().toLowerCase(), project),
      origin: source ? 'agent' : 'user',
      status: 'active',
      created: t,
      updated: t,
    }
    applyInput(m, input)
    validateMemory(m)
    if (source) m.sources = [{ ...source, at: source.at || t }]
    else m.sources = [{ at: t }]
    if (project?.key && m.scope === `project:${project.key}`) noteProject(data, project)
    const won = data.memories.find(
      (o) =>
        o.scope === m.scope &&
        o.status !== 'archived' &&
        o.status !== 'superseded' &&
        memoryNorm(o.text) === memoryNorm(m.text),
    )
    if (won) {
      for (const tg of m.tags ?? []) {
        if (!(won.tags ?? []).includes(tg)) (won.tags ??= []).push(tg)
      }
      if (!won.pinned && won.origin !== 'user') {
        won.kind = m.kind
        if (m.why) won.why = m.why
      }
      if (won.status === 'candidate' && m.status === 'active') won.status = 'active'
      won.sources = [...(won.sources ?? []), ...(m.sources ?? [])].slice(-20)
      won.updated = t
      if (!source) won.origin = 'user'
      await saveFile(file, data)
      return { memory: won, added: false }
    }
    m.id = newMemoryId()
    data.memories.push(m)
    await saveFile(file, data)
    return { memory: m, added: true }
  })
}

export async function editMemoryRecord(
  id: string,
  input: MemoryInput,
  project: MemoryProject | null = null,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MemoryRecord> {
  const file = memoryFilePath(env)
  return withLock(file, async () => {
    const data = await loadFile(file)
    const idx = data.memories.findIndex((m) => m.id === id)
    if (idx < 0) throw new Error(`memory ${JSON.stringify(id)} was not found`)
    const current = data.memories[idx]!
    if (project?.key && current.scope === `project:${project.key}`) noteProject(data, project)
    const copy: MemoryRecord = { ...current }
    applyInput(copy, input)
    validateMemory(copy)
    copy.updated = nowIso()
    data.memories[idx] = copy
    await saveFile(file, data)
    return copy
  })
}

export async function forgetMemoryRecord(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MemoryRecord> {
  return editMemoryRecord(id, { status: 'archived' }, null, env)
}

export async function allMemoryRecords(
  env: NodeJS.ProcessEnv = process.env,
): Promise<MemoryRecord[]> {
  const file = memoryFilePath(env)
  return withLock(file, async () => (await loadFile(file)).memories)
}
