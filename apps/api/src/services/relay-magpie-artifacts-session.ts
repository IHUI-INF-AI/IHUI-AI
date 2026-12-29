// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts session 能力（2026-12-23 第 359 批，对标 internal/artifact/session.go 与
 * internal/gateway/artifacts_session.go）。
 *
 * 每个制品独立持久化的 AI 会话线程：<artifact>/sessions.json，最多 32 线程、每线程 200 条、
 * 单条 64 KiB、线程名 ≤64 字符；消息由后台一轮模型调用写入（复用 sample 模型选择、
 * 每分钟额度与并发队列、统一 forwardToChannel 转发），可取消（stopped），变化通过
 * SessionWatch 通知 SSE。
 */
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { artifactsDir } from './relay-magpie-artifacts.js'
import { ArtifactRuntimeError } from './relay-magpie-artifacts-runtime.js'

export const SESSION_FILE_NAME = 'sessions.json'
export const SESSION_MAX_THREADS = 32
export const SESSION_MAX_MESSAGES = 200
export const SESSION_MAX_MSG_BYTES = 64 << 10
export const SESSION_MAX_THREAD_LEN = 64

export interface SessionMessage {
  id: string
  thread?: string
  role: 'user' | 'assistant'
  text: string
  at: string
  status?: string
  error?: string
  by?: string
}

interface SessionRun {
  msgId: string
  cancel: () => void
}

const runs = new Map<string, SessionRun>()
const watchers = new Map<string, Set<() => void>>()

const UNSAID_FOR_MS = 25 * 60_000
const PROCESS_STARTED_MS = Math.round(Date.now() - process.uptime() * 1000)
const THIS_PROCESS = `${process.pid}@${PROCESS_STARTED_MS}`

/** 本进程的运行身份 `pid@startedMs`，写入流式消息的 by，供重启后判断该轮是否已随进程消失。 */
export function processRunIdentity(): string {
  return THIS_PROCESS
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** 对标 atwork.go：by 指明的进程仍在跑才算 at work；无身份或查不到启动时间按 25 分钟窗口兜底。 */
export function atWork(by: string | undefined, at: string | undefined, now = Date.now()): boolean {
  if (by === THIS_PROCESS) return true
  const parsedAt = at ? Date.parse(at) : NaN
  const fresh = Number.isFinite(parsedAt) && now - parsedAt < UNSAID_FOR_MS
  const m = by ? /^(\d+)@(\d+)$/.exec(by) : null
  if (!m) return fresh
  const pid = Number(m[1])
  if (pid === process.pid) return false
  return pidAlive(pid)
}

function runLost(m: SessionMessage, now: number): boolean {
  return m.status === 'streaming' && !atWork(m.by, m.at, now)
}

function runKey(id: string, thread: string): string {
  return `${id}\u0000${thread}`
}

export function watchSession(id: string, fn: () => void): () => void {
  let set = watchers.get(id)
  if (!set) {
    set = new Set()
    watchers.set(id, set)
  }
  set.add(fn)
  return () => {
    set!.delete(fn)
    if (set!.size === 0) watchers.delete(id)
  }
}

function notifySession(id: string): void {
  const set = watchers.get(id)
  if (!set) return
  for (const fn of set) {
    try {
      fn()
    } catch {
      // 单个订阅者异常不影响其他连接
    }
  }
}

function sessionsPath(id: string, env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), id, SESSION_FILE_NAME)
}

async function withSessionLock<T>(env: NodeJS.ProcessEnv, fn: () => Promise<T>): Promise<T> {
  const { acquireFileLock } = await import('./relay-magpie-file-lock.js')
  const root = artifactsDir(env)
  await fs.mkdir(root, { recursive: true, mode: 0o700 })
  const lock = await acquireFileLock(join(root, '.session.lock'))
  try {
    return await fn()
  } finally {
    await lock.release()
  }
}

async function readMessagesUnlocked(id: string, env: NodeJS.ProcessEnv): Promise<SessionMessage[]> {
  const path = sessionsPath(id, env)
  let text: string
  try {
    text = await fs.readFile(path, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      if (!existsSync(join(artifactsDir(env), id, 'meta.json'))) {
        throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
      }
      return []
    }
    throw new ArtifactRuntimeError(
      'unavailable',
      `sessions.json can't be read: ${e instanceof Error ? e.message : String(e)}`,
      500,
    )
  }
  try {
    const parsed = JSON.parse(text) as { messages?: unknown }
    const messages = Array.isArray(parsed.messages) ? (parsed.messages as SessionMessage[]) : []
    const now = Date.now()
    for (const m of messages) {
      if (runLost(m, now)) {
        m.status = 'stopped'
        delete m.by
        if (!m.error) m.error = 'It quit before answering.'
      }
    }
    return messages
  } catch (e) {
    throw new ArtifactRuntimeError(
      'unavailable',
      `sessions.json is malformed: ${e instanceof Error ? e.message : String(e)}`,
      500,
    )
  }
}

async function writeMessagesUnlocked(
  id: string,
  messages: SessionMessage[],
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const dir = join(artifactsDir(env), id)
  if (!existsSync(join(dir, 'meta.json'))) {
    throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
  }
  const tmp = join(dir, `${SESSION_FILE_NAME}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`)
  await fs.writeFile(tmp, JSON.stringify({ messages }), { encoding: 'utf8', mode: 0o600 })
  await fs.rename(tmp, sessionsPath(id, env))
  notifySession(id)
}

function truncateBytes(text: string, max: number): string {
  if (Buffer.byteLength(text, 'utf8') <= max) return text
  return Buffer.from(text, 'utf8')
    .subarray(0, max)
    .toString('utf8')
    .replace(/\uFFFD+$/, '')
}

export async function sessionMessages(
  id: string,
  thread = '',
  env: NodeJS.ProcessEnv = process.env,
): Promise<SessionMessage[]> {
  return await withSessionLock(env, async () => {
    const all = await readMessagesUnlocked(id, env)
    for (const m of all) delete m.by
    if (!thread) return all
    return all.filter((m) => m.thread === thread)
  })
}

function validateThread(thread: string): void {
  if (thread.length > SESSION_MAX_THREAD_LEN) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `thread is at most ${SESSION_MAX_THREAD_LEN} characters`,
      400,
    )
  }
  for (const ch of thread) {
    const cp = ch.codePointAt(0) ?? 0
    if (cp < 0x20 || cp === 0x7f) {
      throw new ArtifactRuntimeError('invalid_argument', 'invalid thread name', 400)
    }
  }
}

export async function sessionAppend(
  id: string,
  msg: Omit<SessionMessage, 'id' | 'at'> & { id?: string; at?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<SessionMessage> {
  const thread = msg.thread ?? ''
  validateThread(thread)
  if (msg.role !== 'user' && msg.role !== 'assistant') {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `invalid role ${JSON.stringify(msg.role)}`,
      400,
    )
  }
  if (Buffer.byteLength(msg.text ?? '', 'utf8') > SESSION_MAX_MSG_BYTES) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `message exceeds ${SESSION_MAX_MSG_BYTES} bytes`,
      400,
    )
  }
  const out: SessionMessage = {
    id: msg.id || randomBytes(12).toString('hex'),
    ...(thread ? { thread } : {}),
    role: msg.role,
    text: msg.text ?? '',
    at: msg.at || new Date().toISOString(),
    status: msg.status || 'done',
    ...(msg.error ? { error: msg.error } : {}),
    ...(msg.by ? { by: msg.by } : {}),
  }
  return await withSessionLock(env, async () => {
    const all = await readMessagesUnlocked(id, env)
    const counts = new Map<string, number>()
    for (const m of all) {
      const key = m.thread ?? ''
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    if (!counts.has(thread) && counts.size >= SESSION_MAX_THREADS) {
      throw new ArtifactRuntimeError(
        'invalid_argument',
        `at most ${SESSION_MAX_THREADS} session threads`,
        400,
      )
    }
    if ((counts.get(thread) ?? 0) >= SESSION_MAX_MESSAGES) {
      throw new ArtifactRuntimeError(
        'invalid_argument',
        `at most ${SESSION_MAX_MESSAGES} messages per thread`,
        400,
      )
    }
    all.push(out)
    await writeMessagesUnlocked(id, all, env)
    return out
  })
}

export async function sessionUpdate(
  id: string,
  msgId: string,
  patch: Partial<Pick<SessionMessage, 'text' | 'status' | 'error'>>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  await withSessionLock(env, async () => {
    const all = await readMessagesUnlocked(id, env)
    const idx = all.findIndex((m) => m.id === msgId)
    if (idx < 0) throw new ArtifactRuntimeError('not_found', 'no such session message', 404)
    const cur = all[idx]!
    if (patch.text !== undefined) cur.text = truncateBytes(patch.text, SESSION_MAX_MSG_BYTES)
    if (patch.status !== undefined) cur.status = patch.status
    if (patch.error !== undefined) cur.error = patch.error
    if (cur.status !== 'streaming') delete cur.by
    await writeMessagesUnlocked(id, all, env)
  })
}

export function registerSessionRun(
  id: string,
  thread: string,
  msgId: string,
  cancel: () => void,
): void {
  const key = runKey(id, thread)
  const prev = runs.get(key)
  if (prev) prev.cancel()
  runs.set(key, { msgId, cancel })
}

export function clearSessionRun(id: string, thread: string, msgId: string): void {
  const key = runKey(id, thread)
  const cur = runs.get(key)
  if (cur && cur.msgId === msgId) runs.delete(key)
}

export function cancelSessionRun(id: string, thread: string, msgId: string): boolean {
  if (msgId) {
    for (const [key, cur] of runs) {
      if (key.startsWith(`${id}\u0000`) && cur.msgId === msgId) {
        cur.cancel()
        runs.delete(key)
        return true
      }
    }
    return false
  }
  if (thread) {
    const key = runKey(id, thread)
    const cur = runs.get(key)
    if (!cur) return false
    cur.cancel()
    runs.delete(key)
    return true
  }
  let stopped = false
  for (const [key, cur] of [...runs]) {
    if (key.startsWith(`${id}\u0000`)) {
      cur.cancel()
      runs.delete(key)
      stopped = true
    }
  }
  return stopped
}

/** 停止一条已不在本进程运行表中的流式消息（例如进程重启遗留），写盘为 stopped。 */
export async function markSessionMessageStopped(
  id: string,
  msgId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!msgId) return false
  return await withSessionLock(env, async () => {
    const all = await readMessagesUnlocked(id, env)
    const cur = all.find((m) => m.id === msgId)
    if (!cur || cur.status !== 'streaming') return false
    cur.status = 'stopped'
    delete cur.by
    await writeMessagesUnlocked(id, all, env)
    return true
  })
}

/** 会话历史窗口：取 asstMsg 之前、在 sample 文本预算内、以 user 开头的最近消息。 */
export function sessionHistory(all: SessionMessage[], upTo: string): SessionMessage[] {
  let end = all.findIndex((m) => m.id === upTo)
  if (end < 0) end = all.length
  let from = end
  let size = 0
  const budget = 256 << 10
  while (from > 0 && size + Buffer.byteLength(all[from - 1]!.text || '', 'utf8') <= budget) {
    from--
    size += Buffer.byteLength(all[from]!.text || '', 'utf8')
  }
  if (from > 0) {
    while (from < end && all[from]!.role !== 'user') from++
  }
  return all.slice(from, end)
}

export function sessionTurns(history: SessionMessage[]): Array<{ role: string; content: string }> {
  return history
    .filter((m) => (m.text || '').trim())
    .map((m) => ({ role: m.role, content: m.text }))
}

interface SessionRunArgs {
  id: string
  thread: string
  msgId: string
  model: string
  system: string
  messages: Array<{ role: string; content: string }>
}

/** 后台执行一轮会话回答；复用 sample 并发队列与统一转发器。 */
export async function runSessionTurn(args: SessionRunArgs): Promise<void> {
  const { id, thread, msgId, model, system, messages } = args
  const controller = new AbortController()
  registerSessionRun(id, thread, msgId, () => controller.abort())
  let release: (() => void) | null = null
  let finalText = ''
  let status = 'done'
  let error = ''
  try {
    const sample = await import('./relay-magpie-artifacts-sample-api.js')
    release = await sample.acquireArtifactSampleSlot(id)
    if (controller.signal.aborted) {
      status = 'stopped'
      return
    }
    const { forwardToChannel } = await import('./relay-upstream-forwarder.js')
    const timeout = AbortSignal.timeout(5 * 60_000)
    const signal =
      typeof AbortSignal.any === 'function'
        ? AbortSignal.any([controller.signal, timeout])
        : controller.signal
    const result = await forwardToChannel({
      model,
      endpoint: 'chat',
      stream: false,
      system,
      messages: messages.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })) as never,
      maxTokens: sample.ARTIFACT_SAMPLE_TOKENS,
      caller: { agent: 'artifacts', name: 'artifacts' },
      signal,
    })
    if (result === null) {
      status = 'error'
      error = 'no model provider is configured'
    } else if (!result.ok) {
      status = 'error'
      error = result.upstreamError || `the model gateway failed: ${result.reason}`
    } else {
      const json = (await result.response.json()) as Record<string, unknown>
      const choices = Array.isArray(json.choices)
        ? (json.choices as Array<Record<string, unknown>>)
        : []
      const message = (choices[0]?.message ?? {}) as Record<string, unknown>
      if (typeof message.content === 'string') finalText = message.content
      else if (Array.isArray(message.content)) {
        finalText = (message.content as Array<Record<string, unknown>>)
          .map((p) => (typeof p.text === 'string' ? p.text : ''))
          .join('')
      }
    }
  } catch (e) {
    if (controller.signal.aborted) {
      status = 'stopped'
    } else {
      status = 'error'
      error = e instanceof Error ? e.message : String(e)
    }
  } finally {
    try {
      await sessionUpdate(id, msgId, { text: finalText, status, ...(error ? { error } : {}) })
    } catch {
      // 制品已删除或消息不存在
    }
    if (release) release()
    clearSessionRun(id, thread, msgId)
  }
}

export async function sessionModel(
  model: string,
  tier: string,
  fallbackModel: string,
): Promise<string> {
  const sample = await import('./relay-magpie-artifacts-sample-api.js')
  const models = await sample.loadSampleModels()
  const pick = sample.chooseSampleModel(
    models,
    tier,
    model || fallbackModel,
    new Set<string>(),
    false,
  )
  return pick?.model.id ?? ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
