/**
 * 本机 Agent 信箱存储（2026-12-23 第 299 批，对标 Magpie internal/mailbox）。
 *
 * 每个频道一个 JSON 文件，写入临时文件后 rename 原子替换；消息 id 是频道历史发帖序号，
 * 作为读取游标持续递增。频道上限 64、单频道保留最近 500 条/1MB；单条文本上限 16KB；
 * 频道名只允许小写字母、数字、-、_，首字符必须为字母或数字，并拒绝 Windows 设备保留名。
 * 2026-12-23 第 306 批：写入/读取加跨进程 `.lock` 文件锁，多进程并发发帖不丢消息。
 */
import { promises as fs } from 'node:fs'
import { join, dirname } from 'node:path'
import { randomBytes } from 'node:crypto'
import { libraryConfigPath } from './relay-library-paths.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'

export const MAILBOX_TEXT_MOST = 16 * 1024
export const MAILBOX_NAME_MOST = 48
export const MAILBOX_AS_MOST = 48
export const MAILBOX_KEPT_MOST = 500
export const MAILBOX_CHANNEL_BYTES_MOST = 1 << 20
export const MAILBOX_CHANNELS_MOST = 64
export const MAILBOX_IDLE_MS = 14 * 24 * 60 * 60 * 1000
export const MAILBOX_READ_MOST = 200
export const MAILBOX_READ_BYTES_MOST = 256 * 1024
const POLL_MS = 2000

export interface MailboxMessage {
  id: number
  at: string
  agent?: string
  as?: string
  folder?: string
  reply_to?: number
  text: string
}

export interface MailboxChannel {
  name: string
  messages: number
  last_id: number
  last: string
  last_from?: string
}

export interface MailboxPage {
  messages: MailboxMessage[]
  next: number
  more: boolean
  dropped?: number
  restarted?: boolean
}

interface MailboxFile {
  seq: number
  messages: MailboxMessage[]
}

const RESERVED = new Set(['con', 'prn', 'aux', 'nul'])
let chain: Promise<unknown> = Promise.resolve()
const waiters = new Set<() => void>()

export function mailboxDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_MAILBOX_DIR ?? '').trim()
  if (override) return override
  return join(dirname(libraryConfigPath()), 'mailbox')
}

/** 进程内串行 + 跨进程 `.lock` 文件锁，保证多个进程同时 post/read 不丢消息。 */
function withLock<T>(dir: string, fn: () => Promise<T>): Promise<T> {
  const run = async () => {
    const lock = await acquireFileLock(join(dir, '.lock'))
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

function notifyWaiters(): void {
  for (const wake of [...waiters]) wake()
}

function waitForChangeOrTimeout(ms: number): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      waiters.delete(finish)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    waiters.add(finish)
  })
}

function named(n: string): boolean {
  return /^[a-z0-9][a-z0-9_-]*$/.test(n)
}

export function mailboxName(raw: string): string {
  const n = raw.trim().replace(/^#/, '').toLowerCase()
  if (!n) throw new Error('a channel needs a name')
  if (Buffer.byteLength(n, 'utf8') > MAILBOX_NAME_MOST || !named(n)) {
    throw new Error(
      `a channel's name is up to ${MAILBOX_NAME_MOST} letters, digits, - and _, starting with a letter or digit: ${JSON.stringify(raw)} isn't`,
    )
  }
  if (RESERVED.has(n) || /^(com|lpt)[1-9]$/.test(n)) {
    throw new Error(`${JSON.stringify(n)} is a name Windows keeps for a device; pick another`)
  }
  return n
}

function filePath(dir: string, name: string): string {
  return join(dir, `${name}.json`)
}

async function load(dir: string, name: string): Promise<{ file: MailboxFile; exists: boolean }> {
  try {
    const raw = await fs.readFile(filePath(dir, name), 'utf8')
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (e) {
      throw new Error(
        `channel ${name} can't be read: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
    if (typeof parsed !== 'object' || parsed === null) {
      throw new Error(`channel ${name} can't be read: invalid shape`)
    }
    const p = parsed as Partial<MailboxFile>
    return {
      file: {
        seq: Number.isInteger(p.seq) ? Number(p.seq) : 0,
        messages: Array.isArray(p.messages) ? p.messages : [],
      },
      exists: true,
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT')
      return { file: { seq: 0, messages: [] }, exists: false }
    throw e
  }
}

async function save(dir: string, name: string, file: MailboxFile): Promise<void> {
  await fs.mkdir(dir, { recursive: true, mode: 0o700 })
  const tmp = `${filePath(dir, name)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(file), { mode: 0o600 })
    await fs.rename(tmp, filePath(dir, name))
  } catch (e) {
    await fs.unlink(tmp).catch(() => {})
    throw e
  }
}

async function listNames(dir: string): Promise<string[]> {
  let entries: string[]
  try {
    entries = await fs.readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
  return entries
    .filter((e) => e.endsWith('.json') && named(e.slice(0, -5)))
    .map((e) => e.slice(0, -5))
}

export function mailboxFrom(m: MailboxMessage): string {
  if (m.agent && m.as) return `${m.as} (${m.agent})`
  if (m.as) return m.as
  if (m.agent) return m.agent
  return 'an agent'
}

function bound(messages: MailboxMessage[]): MailboxMessage[] {
  let ms = messages.length > MAILBOX_KEPT_MOST ? messages.slice(-MAILBOX_KEPT_MOST) : messages
  let size = 64
  for (let i = ms.length - 1; i >= 0; i--) {
    size += Buffer.byteLength(JSON.stringify(ms[i]!), 'utf8') + 1
    if (size > MAILBOX_CHANNEL_BYTES_MOST && i < ms.length - 1) {
      ms = ms.slice(i + 1)
      break
    }
  }
  return ms
}

async function makeRoom(dir: string): Promise<void> {
  const names = await listNames(dir)
  if (names.length < MAILBOX_CHANNELS_MOST) return
  let oldest = ''
  let oldestAt = ''
  for (const n of names) {
    const { file, exists } = await load(dir, n)
    if (!exists) continue
    const last = file.messages[file.messages.length - 1]?.at ?? ''
    if (!oldest || last < oldestAt) {
      oldest = n
      oldestAt = last
    }
  }
  const idle = oldest && Date.now() - Date.parse(oldestAt || '0') >= MAILBOX_IDLE_MS
  if (!idle) {
    throw new Error(
      `there are ${MAILBOX_CHANNELS_MOST} channels already, the most there may be: post in one of them (list_channels); one quiet for ${Math.round(MAILBOX_IDLE_MS / 86400000)} days makes room`,
    )
  }
  await fs.unlink(filePath(dir, oldest))
}

export async function listMailboxChannels(
  env: NodeJS.ProcessEnv = process.env,
): Promise<MailboxChannel[]> {
  const dir = mailboxDir(env)
  return withLock(dir, async () => {
    const out: MailboxChannel[] = []
    for (const n of await listNames(dir)) {
      const { file, exists } = await load(dir, n)
      if (!exists) continue
      const last = file.messages[file.messages.length - 1]
      out.push({
        name: n,
        messages: file.messages.length,
        last_id: file.seq,
        last: last?.at ?? '',
        ...(last ? { last_from: mailboxFrom(last) } : {}),
      })
    }
    out.sort((a, b) => {
      if (a.last !== b.last) return a.last < b.last ? 1 : -1
      return a.name.localeCompare(b.name)
    })
    return out
  })
}

export interface MailboxPostInput {
  channel: string
  text: string
  agent?: string
  as?: string
  folder?: string
  replyTo?: number
}

export async function postMailboxMessage(
  input: MailboxPostInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<MailboxMessage> {
  const dir = mailboxDir(env)
  const name = mailboxName(input.channel)
  const text = input.text.trim()
  const as = (input.as ?? '').trim()
  const agent = (input.agent ?? '').trim()
  const folder = (input.folder ?? '').trim()
  if (!text) throw new Error('a message needs text')
  if (Buffer.byteLength(text, 'utf8') > MAILBOX_TEXT_MOST) {
    throw new Error(
      `a message is up to ${MAILBOX_TEXT_MOST >> 10} KB of text; this one is ${Math.ceil(Buffer.byteLength(text, 'utf8') / 1024)} KB: post a path to a file instead, or split it`,
    )
  }
  if (Buffer.from(text, 'utf8').toString('utf8') !== text)
    throw new Error("a message's text must be UTF-8")
  if (Array.from(as).length > MAILBOX_AS_MOST || /[\r\n]/.test(as)) {
    throw new Error(`the name you post as is one line of up to ${MAILBOX_AS_MOST} characters`)
  }
  if (input.replyTo !== undefined && (!Number.isInteger(input.replyTo) || input.replyTo < 0)) {
    throw new Error("reply_to is a message's id in this channel")
  }
  const msg = await withLock(dir, async () => {
    const { file, exists } = await load(dir, name)
    if (!exists) await makeRoom(dir)
    if (input.replyTo && input.replyTo > file.seq) {
      throw new Error(
        `there is no message ${input.replyTo} in ${name} to reply to: its last is ${file.seq}`,
      )
    }
    file.seq += 1
    const created: MailboxMessage = {
      id: file.seq,
      at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      ...(agent ? { agent } : {}),
      ...(as ? { as } : {}),
      ...(folder ? { folder } : {}),
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      text,
    }
    file.messages = bound([...file.messages, created])
    await save(dir, name, file)
    return created
  })
  notifyWaiters()
  return msg
}

function buildPage(file: MailboxFile, since: number, limit: number): MailboxPage {
  const page: MailboxPage = { messages: [], next: file.seq, more: false }
  let cursor = since
  if (cursor > file.seq) {
    cursor = 0
    page.restarted = true
  }
  let ms = file.messages
  if (cursor < 0) {
    ms = ms.slice(Math.max(0, ms.length - limit))
  } else {
    const i = ms.findIndex((m) => m.id > cursor)
    if (i < 0) {
      ms = []
    } else {
      if (ms[i]!.id > cursor + 1) page.dropped = ms[i]!.id - cursor - 1
      ms = ms.slice(i)
    }
  }
  let size = 0
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i]!
    size += Buffer.byteLength(m.text, 'utf8')
    if (i >= limit || (i > 0 && size > MAILBOX_READ_BYTES_MOST)) {
      page.more = true
      break
    }
    page.messages.push(m)
  }
  const last = page.messages[page.messages.length - 1]
  if (last) page.next = last.id
  return page
}

function clampLimit(limit: number | undefined): number {
  if (!limit || limit <= 0) return 50
  return Math.min(limit, MAILBOX_READ_MOST)
}

export async function readMailboxChannel(
  channel: string,
  since: number,
  limit: number | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ name: string; page: MailboxPage }> {
  const dir = mailboxDir(env)
  const name = mailboxName(channel)
  const lim = clampLimit(limit)
  return withLock(dir, async () => {
    const { file, exists } = await load(dir, name)
    if (!exists)
      throw new Error(`no such channel: ${name}; list_channels lists them, and a post begins one`)
    return { name, page: buildPage(file, since, lim) }
  })
}

export async function waitMailboxChannel(
  channel: string,
  since: number,
  limit: number | undefined,
  timeoutSeconds: number | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ name: string; page: MailboxPage }> {
  const dir = mailboxDir(env)
  const name = mailboxName(channel)
  const lim = clampLimit(limit)
  const seconds = Math.min(
    300,
    Math.max(1, timeoutSeconds && timeoutSeconds > 0 ? timeoutSeconds : 30),
  )
  const deadline = Date.now() + seconds * 1000
  let cursor = since
  for (;;) {
    const res = await withLock(dir, async () => {
      const { file } = await load(dir, name)
      if (cursor < 0) cursor = file.seq
      return buildPage(file, cursor, lim)
    })
    if (res.messages.length > 0) return { name, page: res }
    const left = deadline - Date.now()
    if (left <= 0) return { name, page: { messages: [], next: cursor, more: false } }
    await waitForChangeOrTimeout(Math.min(POLL_MS, left))
  }
}
