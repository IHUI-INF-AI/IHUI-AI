/**
 * Magpie Artifacts 评论发给本机代理的队列（2026-12-23 第 322 批）。
 *
 * 对标上游 internal/gateway/artifacts_send.go，本仓独立实现：
 * - 六个本机代理（Claude Code / Codex / OpenCode / Pi / DeepSeek Harness / Antigravity CLI）
 *   按发布者优先、否则首个已安装者选择，也可由查看者指定；
 * - 每制品同时只跑一个任务，后来线程排队；Stop 取消排队或运行中的任务；
 * - 单次运行最长 20 分钟；代理最终回复写入线程并更新 run 状态；
 * - 发布者会话恢复（第 325 批）：优先复用现有 local session 扫描找发布者当时会话并续接，
 *   找不到才在发布目录（不可用时用制品 .runs/<id>）新开；
 *   命令通过 PATH 绝对路径启动、windowsHide 静默、提示词走 stdin。
 */
import { spawn } from 'node:child_process'
import { constants as fsConstants, existsSync, promises as fs, statSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { resolve } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { searchLocalSessions } from './relay-magpie-session-content.js'
import type { ArtifactMeta, ArtifactVersion } from './relay-magpie-artifacts.js'
import { artifactFolder, readArtifactMeta } from './relay-magpie-artifacts.js'
import {
  CommentError,
  checkCommentText,
  getCommentThread,
  replyCommentThread,
  setCommentThreadDraft,
  setCommentThreadRun,
  type ShellThread,
} from './relay-magpie-artifacts-comments.js'
import {
  artifactDraftDir,
  artifactDraftHasChanges,
  removeArtifactDraft,
  stageArtifactDraft,
} from './relay-magpie-artifacts-drafts.js'
import { shareCommentsOn, sharedArtifact } from './relay-magpie-artifacts-share.js'
import { handleShareComments } from './relay-magpie-artifacts-share-comments.js'

export const SEND_AGENTS = ['claude', 'codex', 'opencode', 'pi', 'dsh', 'agy'] as const
export type SendAgentId = (typeof SEND_AGENTS)[number]
export const SEND_AGENT_NAMES: Record<SendAgentId, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  pi: 'Pi',
  dsh: 'DeepSeek Harness',
  agy: 'Antigravity CLI',
}
export const SEND_TIMEOUT_MS = 20 * 60_000

export interface SendAgentChoice {
  id: SendAgentId
  name: string
}

export interface CommentAgentInfo {
  id?: SendAgentId
  name?: string
  can: 'available' | 'no_session'
  agents?: SendAgentChoice[]
}

export interface AgentRunInput {
  agent: SendAgentId
  bin: string
  args: string[]
  cwd: string
  prompt: string
  signal: AbortSignal
}

export interface AgentRunResult {
  stdout: string
  stderr: string
  code: number | null
}

export interface PublisherSessionHit {
  id: string
  cwd?: string
  time?: string
}

export interface PublisherSessionQuery {
  agent: SendAgentId
  artifactId: string
  publishedAt: string
  cwd?: string
  env: NodeJS.ProcessEnv
}

export type AgentSessionLookup = (query: PublisherSessionQuery) => PublisherSessionHit[]
export type AgentLook = (agent: SendAgentId) => string
export type AgentRunner = (input: AgentRunInput) => Promise<AgentRunResult>

// ---- 可注入适配（测试替换 CLI 探测、会话扫描与进程启动；生产用默认实现） ----

export function defaultLook(agent: SendAgentId): string {
  const pathEnv = process.env.PATH || process.env.Path || ''
  const dirs = pathEnv.split(delimiter).filter(Boolean)
  const exts =
    process.platform === 'win32'
      ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean)
      : ['']
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = join(dir, agent + ext.toLowerCase())
      try {
        const ok = existsSync(candidate) && !statSync(candidate).isDirectory()
        if (ok) return candidate
      } catch {
        // 继续下一个 PATH 目录
      }
    }
  }
  return ''
}

async function defaultRun(input: AgentRunInput): Promise<AgentRunResult> {
  const { bin, args, cwd, prompt, signal } = input
  return new Promise((resolve, reject) => {
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(bin, args, {
        cwd,
        env: process.env,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      })
    } catch (e) {
      reject(e)
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      signal.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = () => {
      try {
        child.kill()
      } catch {
        // 进程已结束
      }
      finish(() => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    }
    if (signal.aborted) {
      onAbort()
      return
    }
    signal.addEventListener('abort', onAbort, { once: true })
    const keep = (s: string, chunk: Buffer | string) => (s + chunk.toString()).slice(-1 << 20)
    child.stdout?.on('data', (chunk: Buffer) => {
      stdout = keep(stdout, chunk)
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = keep(stderr, chunk)
    })
    child.on('error', (e) => finish(() => reject(e)))
    child.on('close', (code) => finish(() => resolve({ stdout, stderr, code })))
    child.stdin?.on('error', () => {})
    child.stdin?.end(prompt)
  })
}

const SESSION_AGENT_NAME: Record<SendAgentId, string> = {
  claude: 'claude-code',
  codex: 'codex',
  opencode: 'opencode',
  pi: 'pi',
  dsh: 'dsh',
  agy: 'agy',
}

function sameFolder(a: string, b: string): boolean {
  const x = resolve(a).replace(/[\\/]+$/, '')
  const y = resolve(b).replace(/[\\/]+$/, '')
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y
}

function defaultSessionLookup(q: PublisherSessionQuery): PublisherSessionHit[] {
  try {
    const res = searchLocalSessions({
      query: q.artifactId,
      agent: SESSION_AGENT_NAME[q.agent],
      days: 30,
      limit: 50,
      env: q.env,
    })
    const pubMs = Date.parse(q.publishedAt)
    const out: PublisherSessionHit[] = []
    const seen = new Set<string>()
    for (const hit of res.hits) {
      if (!hit.id || seen.has(hit.id)) continue
      if (q.cwd && (!hit.cwd || !sameFolder(hit.cwd, q.cwd))) continue
      const t = Date.parse(hit.time)
      if (Number.isFinite(pubMs) && Number.isFinite(t) && Math.abs(t - pubMs) > 10 * 60_000)
        continue
      seen.add(hit.id)
      out.push({
        id: hit.id,
        ...(hit.cwd ? { cwd: hit.cwd } : {}),
        ...(hit.time ? { time: hit.time } : {}),
      })
    }
    return out.sort((a, b) => (Date.parse(b.time || '') || 0) - (Date.parse(a.time || '') || 0))
  } catch {
    return []
  }
}

let lookFn: AgentLook = defaultLook
let runFn: AgentRunner = defaultRun
let sessionFn: AgentSessionLookup = defaultSessionLookup

export function setArtifactSendAdapters(patch: {
  look?: AgentLook
  run?: AgentRunner
  sessions?: AgentSessionLookup
}): void {
  if (patch.look) lookFn = patch.look
  if (patch.run) runFn = patch.run
  if (patch.sessions) sessionFn = patch.sessions
}

/** 发布者当时会话：同代理、同目录、发布时间附近且内容含制品 id；否则返回空 id。 */
export function publisherSessionFor(
  meta: ArtifactMeta,
  agent: SendAgentId,
  env: NodeJS.ProcessEnv = process.env,
): { id: string; cwd?: string } {
  const v = publisherVersion(meta)
  if (!v || sendAgentOf(v.agent) !== agent) return { id: '' }
  let hits: PublisherSessionHit[] = []
  try {
    hits = sessionFn({
      agent,
      artifactId: meta.id,
      publishedAt: v.time,
      cwd: v.cwd,
      env,
    })
  } catch {
    hits = []
  }
  for (const hit of hits) {
    if (!hit || typeof hit.id !== 'string' || !hit.id) continue
    if (v.cwd && (!hit.cwd || !sameFolder(hit.cwd, v.cwd))) continue
    return { id: hit.id, ...(hit.cwd ? { cwd: hit.cwd } : {}) }
  }
  return { id: '' }
}

export function resetArtifactSend(): void {
  lookFn = defaultLook
  runFn = defaultRun
  sessionFn = defaultSessionLookup
  for (const id of [...sends.keys()]) {
    const st = sends.get(id)!
    for (const ctl of st.cancel.values()) ctl.abort()
    for (const timer of st.timers.values()) clearTimeout(timer)
  }
  sends.clear()
}

// ---- 代理身份与选择 ---------------------------------------------------------

/** 把版本里记录的发布者名称映射为六个代理之一；不是则空串。 */
export function sendAgentOf(name: string | undefined): SendAgentId | '' {
  const raw = (name || '').trim().toLowerCase()
  if (!raw) return ''
  if ((SEND_AGENTS as readonly string[]).includes(raw)) return raw as SendAgentId
  const rules: Array<[string, SendAgentId]> = [
    ['claude-cli', 'claude'],
    ['claude-code', 'claude'],
    ['claude_code', 'claude'],
    ['opencode', 'opencode'],
    ['pi-', 'pi'],
    ['pi/', 'pi'],
    ['dsh-', 'dsh'],
    ['dsh/', 'dsh'],
    ['deepseek-harness', 'dsh'],
    ['antigravity', 'agy'],
    ['agy-', 'agy'],
    ['agy/', 'agy'],
  ]
  for (const [prefix, id] of rules) if (raw.startsWith(prefix)) return id
  return ''
}

function publisherVersion(meta: ArtifactMeta): ArtifactVersion | undefined {
  for (let i = meta.versions.length - 1; i >= 0; i--) {
    const v = meta.versions[i]!
    if (v.agent && v.agent !== 'page') return v
  }
  return undefined
}

export function sendAgentFor(meta: ArtifactMeta): SendAgentId | '' {
  const pub = publisherVersion(meta)
  if (pub) {
    const ag = sendAgentOf(pub.agent)
    if (ag && lookFn(ag)) return ag
  }
  for (const ag of SEND_AGENTS) if (lookFn(ag)) return ag
  return ''
}

/** 外壳列表/`can` 返回的代理信息：默认代理在前，其余已安装代理随后。 */
export function commentAgentInfo(meta: ArtifactMeta): CommentAgentInfo {
  const def = sendAgentFor(meta)
  if (!def) return { can: 'no_session' }
  const agents: SendAgentChoice[] = [{ id: def, name: SEND_AGENT_NAMES[def] }]
  for (const ag of SEND_AGENTS) {
    if (ag !== def && lookFn(ag)) agents.push({ id: ag, name: SEND_AGENT_NAMES[ag] })
  }
  return { id: def, name: SEND_AGENT_NAMES[def], can: 'available', agents }
}

/**
 * 一次发送落到哪个代理：显式 pick > 线程上次 run.agent（重试仍去原代理，若已安装）
 * > 默认代理。显式不可用或没有代理时抛 claude_unavailable，不写任何评论。
 */
export function resolveSendAgent(
  meta: ArtifactMeta,
  picked: string | undefined,
  thread?: Pick<ShellThread, 'run'>,
): SendAgentId {
  let want = (picked || '').trim()
  if (!want && thread?.run?.agent && lookFn(thread.run.agent as SendAgentId)) {
    want = thread.run.agent
  }
  if (!want) {
    const def = sendAgentFor(meta)
    if (def) return def
    throw new CommentError(
      'claude_unavailable',
      'no agent can take it on this computer; nothing was posted',
    )
  }
  if (!(SEND_AGENTS as readonly string[]).includes(want)) {
    throw new CommentError(
      'claude_unavailable',
      `${want} can't take it on this computer; nothing was posted`,
    )
  }
  const id = want as SendAgentId
  if (!lookFn(id)) {
    throw new CommentError(
      'claude_unavailable',
      `${SEND_AGENT_NAMES[id]} can't take it on this computer; nothing was posted`,
    )
  }
  return id
}

// ---- 提示词 -----------------------------------------------------------------

export function sendPrompt(meta: ArtifactMeta, thread: ShellThread, draftDir?: string): string {
  const lines: string[] = []
  let where = `A comment on the page "${meta.title}" (artifact ${meta.id}, version ${thread.version})`
  if (thread.label && thread.anchor) {
    const spot = `${thread.anchor.path || ''}${thread.anchor.name || ''}`
    where += `, at "${thread.label}" (element "${spot}")`
  } else if (thread.anchor) {
    where += `, at element "${thread.anchor.path || thread.anchor.name || ''}"`
  } else if (thread.label) {
    where += `, at "${thread.label}"`
  }
  lines.push(where + ':')
  if (thread.quote) lines.push(`\nSelected text there: "${thread.quote}"`)
  if (thread.detail) lines.push(`About the spot: "${thread.detail}"`)
  if (thread.comments.length > 1) {
    lines.push('\nThe thread so far:')
    for (const c of thread.comments.slice(0, -1)) {
      const who = c.agent ? 'You' : 'Person'
      lines.push(`- ${who}: ${c.text}`)
    }
    lines.push('\nThe latest comment:')
  }
  const latest = thread.comments[thread.comments.length - 1]
  lines.push('\n' + (latest?.text ?? '') + '\n')
  if (draftDir) {
    lines.push(
      `The page and its files are in this folder: ${draftDir}\nEdit index.html and any supporting files there so the page does what the comment asks. Do not publish the page: another person will look at your changes first. If the comment only asks a question, change nothing and answer it. End with one or two plain sentences saying what you did; they are posted in reply to the comment.`,
    )
  } else {
    lines.push(
      `Change the page as the comment asks, and publish it again as the same artifact (id ${meta.id}): read its current version first. If the comment only asks a question, answer it and publish nothing. End with one or two plain sentences saying what you did; they are posted in reply to the comment.`,
    )
  }
  return lines.join('\n')
}

// ---- 队列与运行 -------------------------------------------------------------

interface SendJob {
  thread: string
  agent: SendAgentId
}

interface SendState {
  busy: boolean
  queue: SendJob[]
  cancel: Map<string, AbortController>
  timers: Map<string, ReturnType<typeof setTimeout>>
}

const sends = new Map<string, SendState>()

function stateOf(id: string): SendState {
  let st = sends.get(id)
  if (!st) {
    st = { busy: false, queue: [], cancel: new Map(), timers: new Map() }
    sends.set(id, st)
  }
  return st
}

export function artifactSendState(id: string): {
  busy: boolean
  queue: Array<{ thread: string; agent: SendAgentId }>
} {
  const st = sends.get(id)
  return { busy: !!st?.busy, queue: (st?.queue ?? []).map((j) => ({ ...j })) }
}

/**
 * 把线程 tid 发给代理 ag：空闲则立即运行，否则排队；同线程重复发送只更新目标代理。
 * 先落库 run=waiting（或 working）再启动后台任务，函数本身不等待代理结束。
 */
export async function sendThreadToAgent(
  id: string,
  tid: string,
  agent: SendAgentId,
  env: NodeJS.ProcessEnv = process.env,
): Promise<'working' | 'waiting'> {
  const st = stateOf(id)
  const found = st.queue.find((q) => q.thread === tid)
  if (found) {
    found.agent = agent
    await setCommentThreadRun(
      id,
      tid,
      { agent, state: 'waiting', at: new Date().toISOString() },
      env,
    )
    return 'waiting'
  }
  if (st.cancel.has(tid)) return 'working'
  st.queue.push({ thread: tid, agent })
  const start = !st.busy
  if (start) st.busy = true
  const state = start ? 'working' : 'waiting'
  try {
    await setCommentThreadRun(id, tid, { agent, state, at: new Date().toISOString() }, env)
  } catch (e) {
    st.queue = st.queue.filter((q) => q.thread !== tid)
    if (start) st.busy = false
    throw e
  }
  if (start) void runQueue(id, env)
  return state
}

/** 停止线程的排队任务或运行中的任务；停止等待中线程会清掉 run 状态。 */
export async function stopThreadAgent(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const st = sends.get(id)
  if (!st) return
  const qi = st.queue.findIndex((q) => q.thread === tid)
  if (qi >= 0) {
    st.queue.splice(qi, 1)
    const timer = st.timers.get(tid)
    if (timer) {
      clearTimeout(timer)
      st.timers.delete(tid)
    }
    await setCommentThreadRun(id, tid, undefined, env)
    return
  }
  st.cancel.get(tid)?.abort()
}

async function runQueue(id: string, env: NodeJS.ProcessEnv): Promise<void> {
  const st = stateOf(id)
  try {
    for (;;) {
      const job = st.queue.shift()
      if (!job) break
      const ctl = new AbortController()
      st.cancel.set(job.thread, ctl)
      const timer = setTimeout(() => ctl.abort(), SEND_TIMEOUT_MS)
      st.timers.set(job.thread, timer)
      try {
        await runOne(id, job.thread, job.agent, ctl.signal, env)
      } finally {
        clearTimeout(timer)
        st.timers.delete(job.thread)
        st.cancel.delete(job.thread)
      }
    }
  } finally {
    const cur = sends.get(id)
    if (cur) {
      cur.busy = false
      if (!cur.queue.length && !cur.cancel.size) sends.delete(id)
    }
  }
}

async function runOne(
  id: string,
  tid: string,
  agent: SendAgentId,
  signal: AbortSignal,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  let meta: ArtifactMeta
  let thread: ShellThread
  try {
    meta = await readArtifactMeta(id, env)
    thread = await getCommentThread(id, tid, env)
  } catch {
    return
  }
  await setCommentThreadRun(id, tid, { agent, state: 'working', at: new Date().toISOString() }, env)
  const before = meta.versions[meta.versions.length - 1]?.n ?? 0
  let baseVersion = before
  let answer = ''
  let failure: Error | null = null
  try {
    await setCommentThreadDraft(id, tid, undefined, env)
    baseVersion = await stageArtifactDraft(id, tid, env)
    const draftDir = artifactDraftDir(id, tid, env)
    answer = await runAgent(meta, thread, agent, env, signal, draftDir)
  } catch (e) {
    failure = e instanceof Error ? e : new Error(String(e))
  }
  if (signal.aborted) {
    await removeArtifactDraft(id, tid, env).catch(() => {})
    await setCommentThreadDraft(id, tid, undefined, env).catch(() => {})
    await setCommentThreadRun(id, tid, undefined, env).catch(() => {})
    return
  }
  let after = before
  try {
    const now = await readArtifactMeta(id, env)
    after = now.versions[now.versions.length - 1]?.n ?? 0
  } catch {
    // 制品在运行期间被删：保留失败/取消语义即可
  }
  const runBase = {
    agent,
    at: new Date().toISOString(),
    ...(after > before ? { version: after } : {}),
  }
  if (failure) {
    await removeArtifactDraft(id, tid, env).catch(() => {})
    await setCommentThreadDraft(id, tid, undefined, env).catch(() => {})
    await setCommentThreadRun(
      id,
      tid,
      { ...runBase, state: 'failed', error: oneLineError(failure) },
      env,
    ).catch(() => {})
    return
  }
  if (after === before) {
    let draftChanges = false
    try {
      draftChanges = await artifactDraftHasChanges(id, tid, baseVersion, env)
    } catch (e) {
      await removeArtifactDraft(id, tid, env).catch(() => {})
      await setCommentThreadDraft(id, tid, undefined, env).catch(() => {})
      await setCommentThreadRun(
        id,
        tid,
        {
          ...runBase,
          state: 'failed',
          error: oneLineError(e instanceof Error ? e : new Error(String(e))),
        },
        env,
      ).catch(() => {})
      return
    }
    if (!draftChanges) await removeArtifactDraft(id, tid, env).catch(() => {})
    await setCommentThreadDraft(
      id,
      tid,
      { changes: draftChanges, baseVersion, agent, at: runBase.at },
      env,
    ).catch(() => {})
  } else {
    // 代理绕过草稿流程直接发布了版本：按既有直发语义收口，不留下过期草稿。
    await removeArtifactDraft(id, tid, env).catch(() => {})
    await setCommentThreadDraft(id, tid, undefined, env).catch(() => {})
  }
  let trimmed = answer.trim()
  if (trimmed) {
    if (Buffer.byteLength(trimmed, 'utf8') > 4096) {
      const chars = [...trimmed]
      while (chars.length && Buffer.byteLength(chars.join('') + '…', 'utf8') > 4096) chars.pop()
      trimmed = chars.join('') + '…'
    }
    try {
      checkCommentText(trimmed)
      await replyCommentThread(
        id,
        tid,
        { author: `agent:${agent}`, agent, text: trimmed, sent: false },
        env,
      )
      if (thread.linkMirror) {
        try {
          const share = await sharedArtifact(id, env)
          if (share && shareCommentsOn(share)) {
            await handleShareComments(
              share,
              {
                id: 'owner',
                name: 'Owner',
                owner: true,
                role: 'owner',
                version: share.version,
                artifactVersion: before,
                on: true,
              },
              { op: 'reply', thread: tid, text: trimmed },
              { ip: 'owner' },
            )
          }
        } catch {
          // 分享已关闭或线程被删：本地镜像仍保留代理答复
        }
      }
    } catch {
      // 线程被删或文本非法：状态仍按完成收口
    }
  }
  await setCommentThreadRun(id, tid, { ...runBase, state: 'done' }, env).catch(() => {})
}

// ---- 各代理命令 -------------------------------------------------------------

const SEND_TOOLS = [
  'mcp__magpie-artifacts',
  'mcp__magpie__publish_artifact',
  'mcp__magpie__read_artifact',
  'mcp__magpie__list_artifacts',
  'mcp__magpie__artifact_guide',
  'mcp__magpie__artifact_data',
  'Read',
  'Glob',
  'Grep',
  'Edit',
  'Write',
].join(',')

function usableDir(dir: string | undefined): dir is string {
  if (!dir) return false
  try {
    return statSync(dir).isDirectory()
  } catch {
    return false
  }
}

function runDir(meta: ArtifactMeta, env: NodeJS.ProcessEnv, sessionCwd?: string): string {
  const pub = publisherVersion(meta)
  if (usableDir(sessionCwd)) return sessionCwd
  if (usableDir(pub?.cwd)) return pub!.cwd
  return join(artifactFolder(meta.id, env), '.runs', meta.id)
}

export const AGY_SEND_ALLOW = [
  'write_file(*)',
  'mcp(magpie-artifacts/*)',
  ...[
    'publish_artifact',
    'read_artifact',
    'list_artifacts',
    'artifact_guide',
    'artifact_data',
  ].flatMap((t) => [`mcp(magpie/${t})`, `mcp(magpie/magpie-artifacts__${t})`]),
]

async function agySettingsFile(env: NodeJS.ProcessEnv): Promise<{
  path: string
  cleanup: () => Promise<void>
}> {
  const home = env.USERPROFILE || env.HOME || homedir()
  const own = join(home, '.gemini', 'antigravity-cli', 'settings.json')
  let base: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(own, 'utf8'))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      base = { ...(parsed as Record<string, unknown>) }
  } catch {
    base = {}
  }
  const rawPerm = base.permissions
  const perm: Record<string, unknown> =
    rawPerm && typeof rawPerm === 'object' && !Array.isArray(rawPerm)
      ? { ...(rawPerm as Record<string, unknown>) }
      : {}
  const allow = Array.isArray(perm.allow) ? [...(perm.allow as unknown[])] : []
  for (const rule of AGY_SEND_ALLOW) if (!allow.includes(rule)) allow.push(rule)
  perm.allow = allow
  base.permissions = perm
  const dir = await fs.mkdtemp(join(tmpdir(), 'magpie-send-agy-'))
  const path = join(dir, 'magpie-settings.json')
  await fs.writeFile(path, JSON.stringify(base), { mode: 0o600 })
  return {
    path,
    cleanup: () => fs.rm(dir, { recursive: true, force: true }).catch(() => {}),
  }
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true, mode: 0o700 })
  try {
    await fs.access(dir, fsConstants.W_OK)
  } catch {
    throw new Error(`can't write to the run folder ${dir}`)
  }
}

function lastJsonLine(out: string): string {
  const lines = out.trimEnd().split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!.trim()
    if (l.startsWith('{')) return l
  }
  return out
}

/** opencode run --format json 的文本：最后一次工具调用之后的 text 片段。 */
export function opencodeText(out: string): string {
  let said: string[] = []
  for (const line of out.split(/\r?\n/)) {
    let e: { type?: string; part?: { type?: string; text?: string } }
    try {
      e = JSON.parse(line) as typeof e
    } catch {
      continue
    }
    const typ = e.type || e.part?.type
    if (typ === 'text' && e.part?.text) said.push(e.part.text)
    else if (typ === 'text' && typeof (e as { text?: string }).text === 'string') {
      said.push((e as { text: string }).text)
    } else if (typ === 'tool_use' || typ === 'tool') said = []
  }
  return said.join('\n').trim()
}

interface AgyResultEvent {
  status?: string
  response?: string
  error?: string
  denied_actions?: Array<{ action?: string; display_name?: string }>
}

/** agy stream-json 输出里最后一条 result 事件。 */
export function agyResult(out: string): { result: AgyResultEvent; ok: boolean } {
  const lines = out.split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const e = JSON.parse(lines[i]!.trim()) as { event?: string; result?: AgyResultEvent }
      if (e.event === 'result' && e.result) return { result: e.result, ok: true }
    } catch {
      // 非 JSON 行
    }
  }
  return { result: {}, ok: false }
}

function chromiumLog(line: string): boolean {
  return /^\[(\d+:)*\d{4}\/\d{6}\.\d+:[A-Z0-9_]+:[^\]]*\]/.test(line)
}

/** 代理 stderr/stdout 里最后一句有用的话，最多 200 字节。 */
export function saidLine(text: string): string {
  const lines = text.split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!.replace(/\s+/g, ' ').trim()
    if (!l || chromiumLog(l)) continue
    if (Buffer.byteLength(l, 'utf8') > 200) {
      let chars = [...l]
      while (chars.length && Buffer.byteLength(chars.join('') + '…', 'utf8') > 200) chars.pop()
      return chars.join('') + '…'
    }
    return l
  }
  return ''
}

function runError(result: AgentRunResult, err?: unknown): Error {
  const line = saidLine(result.stderr) || saidLine(result.stdout)
  if (line) return new Error(line)
  if (err instanceof Error) return err
  return new Error('It quit before answering.')
}

function oneLineError(err: Error): string {
  const s = err.message.replace(/\s+/g, ' ').trim()
  if (Buffer.byteLength(s, 'utf8') <= 300) return s
  let chars = [...s]
  while (chars.length && Buffer.byteLength(chars.join('') + '…', 'utf8') > 300) chars.pop()
  return chars.join('') + '…'
}

function claudeResult(out: string): { result?: unknown; is_error?: boolean } | null {
  try {
    const parsed: unknown = JSON.parse(lastJsonLine(out))
    if (parsed && typeof parsed === 'object')
      return parsed as { result?: unknown; is_error?: boolean }
    return null
  } catch {
    return null
  }
}

async function runAgent(
  meta: ArtifactMeta,
  thread: ShellThread,
  agent: SendAgentId,
  env: NodeJS.ProcessEnv,
  signal: AbortSignal,
  draftDir?: string,
): Promise<string> {
  const bin = lookFn(agent)
  if (!bin) throw new Error(`${SEND_AGENT_NAMES[agent]} isn't installed`)
  const session = publisherSessionFor(meta, agent, env)
  const sid = session.id
  const dir = draftDir || runDir(meta, env, session.cwd)
  await ensureDir(dir)
  const prompt = sendPrompt(meta, thread, draftDir)
  const call = (args: string[], stdin = prompt) =>
    runFn({ agent, bin, args, cwd: dir, prompt: stdin, signal })

  if (agent === 'claude') {
    const res = await call([
      '-p',
      '--output-format',
      'json',
      '--permission-mode',
      'acceptEdits',
      '--allowedTools',
      SEND_TOOLS,
      ...(sid ? ['--resume', sid] : []),
    ])
    const parsed = claudeResult(res.stdout)
    if (!parsed) throw runError(res)
    if (parsed.is_error) throw new Error(String(parsed.result ?? 'the agent failed'))
    return String(parsed.result ?? '')
  }

  if (agent === 'codex') {
    const tmp = await fs.mkdtemp(join(tmpdir(), 'magpie-send-'))
    const outFile = join(tmp, 'last.txt')
    try {
      await fs.writeFile(outFile, '')
      const res = await call([
        'exec',
        ...(sid ? ['resume', sid] : []),
        '--skip-git-repo-check',
        '-c',
        'sandbox_mode="workspace-write"',
        '-o',
        outFile,
        '-',
      ])
      let said = ''
      try {
        said = await fs.readFile(outFile, 'utf8')
      } catch {
        said = ''
      }
      if (!said.trim()) throw runError(res)
      return said
    } finally {
      await fs.rm(tmp, { recursive: true, force: true }).catch(() => {})
    }
  }

  if (agent === 'opencode') {
    const res = await call(['run', '--format', 'json', ...(sid ? ['--session', sid] : [])])
    const said = opencodeText(res.stdout)
    if (!said) throw runError(res)
    return said
  }

  if (agent === 'pi') {
    const res = await call(['-p', ...(sid ? ['--session', sid] : [])])
    if ((res.code !== 0 && res.code !== null) || !res.stdout.trim()) throw runError(res)
    return res.stdout
  }

  if (agent === 'dsh') {
    let res = await call(['--profile', 'headless', ...(sid ? ['--session-id', sid] : [])])
    const rejected =
      res.code !== 0 && res.code !== null && res.stderr.includes(`dsh: session "${sid}"`)
    if (sid && rejected) res = await call(['--profile', 'headless'])
    if ((res.code !== 0 && res.code !== null) || !res.stdout.trim()) throw runError(res)
    return res.stdout
  }

  if (agent === 'agy') {
    const line = JSON.stringify({ event: 'user', message: { content: prompt } }) + '\n'
    const settings = await agySettingsFile(env)
    try {
      const baseArgs = [
        '--settings',
        settings.path,
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
      ]
      const run = async (extra: string[]) => {
        const r = await call([...baseArgs, ...extra], line)
        return { r, ...agyResult(r.stdout) }
      }
      let got = sid ? await run(['--conversation', sid]) : null
      const missing =
        !!sid &&
        !!got &&
        got.ok &&
        got.result.status === 'ERROR' &&
        got.result.error === `conversation "${sid}" not found`
      if (!got || missing) got = await run([])
      const { result, ok } = got
      if (!ok) throw runError(got.r)
      if (result.status === 'ERROR' && result.error) throw new Error(result.error)
      if (result.response && result.response.trim()) return result.response
      if (result.denied_actions?.length) {
        const names = result.denied_actions.map((d) => d.display_name || d.action || '')
        throw new Error(
          `It needed ${names.join(', ')}, which it can't ask for when a comment is sent to it.`,
        )
      }
      throw runError(got.r)
    } finally {
      await settings.cleanup()
    }
  }

  throw new Error(`${SEND_AGENT_NAMES[agent]} can't take a comment`)
}
