// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts `sample` 跨进程并发槽位（2026-12-24 第 428 批）。
 *
 * 取代原先只存在单进程内存里的 `slots` Map：把「运行中 2 个、等待 6 个」的租约
 * 原子写入制品目录的 `sample-slots.json`，每个持有者定时续租（30 秒过期），
 * 释放时删除租约并唤醒等待；等待者按同步登记的先后顺序轮询抢占空出的槽位。
 * 进程崩溃后租约到期自动回收，其他进程可以继续接手。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { artifactsDir } from './relay-magpie-artifacts.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'
import { ArtifactSampleError } from './relay-magpie-artifacts-sample-error.js'

export const ARTIFACT_SAMPLE_RUNNING = 2
export const ARTIFACT_SAMPLE_WAITING = 6

const SLOTS_FILE = 'sample-slots.json'
const SLOTS_LOCK = '.sample-slots-lock'
const LEASE_MS = 30_000
const HEARTBEAT_MS = 10_000
const POLL_MS = 20
const WAIT_GRACE_MS = 5_000

interface SlotEntry {
  token: string
  pid: number
  order: number
  exp: number
}

interface SlotState {
  version: 1
  running: SlotEntry[]
  waiting: SlotEntry[]
}

const localRunning = new Map<string, number>()
const localWaiting = new Map<string, Set<string>>()
const heartbeats = new Map<string, NodeJS.Timeout>()
const knownArtifacts = new Set<string>()
let orderSeq = 0

function slotsFolder(artifactId: string, env: NodeJS.ProcessEnv): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(artifactId)) {
    throw new ArtifactSampleError(400, 'invalid_request', `bad artifact id ${artifactId}`)
  }
  return join(artifactsDir(env), artifactId)
}

export function artifactSampleSlotsPath(
  artifactId: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return join(slotsFolder(artifactId, env), SLOTS_FILE)
}

function emptyState(): SlotState {
  return { version: 1, running: [], waiting: [] }
}

function parseEntries(raw: unknown): SlotEntry[] {
  if (!Array.isArray(raw)) return []
  const out: SlotEntry[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Partial<SlotEntry>
    if (
      typeof entry.token !== 'string' ||
      !entry.token ||
      typeof entry.pid !== 'number' ||
      typeof entry.order !== 'number' ||
      typeof entry.exp !== 'number'
    ) {
      continue
    }
    out.push({ token: entry.token, pid: entry.pid, order: entry.order, exp: entry.exp })
  }
  return out
}

async function readState(path: string): Promise<SlotState> {
  try {
    const parsed = JSON.parse(await fs.readFile(path, 'utf8')) as Partial<SlotState>
    return {
      version: 1,
      running: parseEntries(parsed.running),
      waiting: parseEntries(parsed.waiting),
    }
  } catch {
    return emptyState()
  }
}

function pruneState(state: SlotState, now: number): boolean {
  const beforeRunning = state.running.length
  const beforeWaiting = state.waiting.length
  state.running = state.running.filter((entry) => entry.exp > now)
  state.waiting = state.waiting.filter((entry) => entry.exp > now).sort((a, b) => a.order - b.order)
  return state.running.length !== beforeRunning || state.waiting.length !== beforeWaiting
}

async function writeState(path: string, _folder: string, state: SlotState): Promise<void> {
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 })
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

async function withSlotsLock<T>(
  artifactId: string,
  fn: (path: string, folder: string) => Promise<T>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<T> {
  const folder = slotsFolder(artifactId, env)
  await fs.mkdir(folder, { recursive: true })
  const lock = await acquireFileLock(join(folder, SLOTS_LOCK), {
    timeoutMs: 5_000,
    staleMs: 10_000,
  })
  try {
    return await fn(join(folder, SLOTS_FILE), folder)
  } finally {
    await lock.release()
  }
}

function reserveLocalWaiter(artifactId: string, token: string): Set<string> {
  let set = localWaiting.get(artifactId)
  if (!set) {
    set = new Set()
    localWaiting.set(artifactId, set)
  }
  if (set.size >= ARTIFACT_SAMPLE_WAITING) {
    if (set.size === 0) localWaiting.delete(artifactId)
    throw new ArtifactSampleError(
      429,
      'rate_limited',
      `${ARTIFACT_SAMPLE_RUNNING} rounds of this page are running and ${ARTIFACT_SAMPLE_WAITING} waiting`,
    )
  }
  set.add(token)
  return set
}

function dropLocalWaiter(artifactId: string, token: string): void {
  const set = localWaiting.get(artifactId)
  if (!set) return
  set.delete(token)
  if (set.size === 0) localWaiting.delete(artifactId)
}

function startHeartbeat(artifactId: string, token: string): void {
  localRunning.set(artifactId, (localRunning.get(artifactId) ?? 0) + 1)
  const timer = setInterval(() => {
    void renewLease(artifactId, token).catch(() => undefined)
  }, HEARTBEAT_MS)
  timer.unref?.()
  heartbeats.set(token, timer)
}

async function renewLease(artifactId: string, token: string): Promise<void> {
  await withSlotsLock(artifactId, async (path, folder) => {
    const state = await readState(path)
    const now = Date.now()
    pruneState(state, now)
    const found = state.running.find((entry) => entry.token === token)
    if (!found) return
    found.exp = now + LEASE_MS
    await writeState(path, folder, state)
  })
}

async function releasePersisted(artifactId: string, token: string): Promise<void> {
  await withSlotsLock(artifactId, async (path, folder) => {
    const state = await readState(path)
    const now = Date.now()
    pruneState(state, now)
    const before = state.running.length
    state.running = state.running.filter((entry) => entry.token !== token)
    if (state.running.length !== before) await writeState(path, folder, state)
  })
}

function makeRelease(artifactId: string, token: string): () => void {
  let released = false
  return () => {
    if (released) return
    released = true
    const timer = heartbeats.get(token)
    if (timer) clearInterval(timer)
    heartbeats.delete(token)
    const current = localRunning.get(artifactId) ?? 0
    if (current <= 1) localRunning.delete(artifactId)
    else localRunning.set(artifactId, current - 1)
    void releasePersisted(artifactId, token).catch(() => undefined)
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    timer.unref?.()
  })
}

export async function acquireArtifactSampleSlot(
  artifactId: string,
  timeoutMs = 5 * 60_000,
  env: NodeJS.ProcessEnv = process.env,
): Promise<() => void> {
  knownArtifacts.add(artifactId)
  const token = randomBytes(9).toString('hex')
  reserveLocalWaiter(artifactId, token)
  const order = Date.now() + (orderSeq++ % 1000) / 1000
  let outcome: 'claimed' | 'waiting' | 'full'
  try {
    outcome = await tryEnterWithEnv(artifactId, token, order, timeoutMs, env)
  } catch (e) {
    dropLocalWaiter(artifactId, token)
    throw e
  }
  if (outcome === 'claimed') {
    dropLocalWaiter(artifactId, token)
    startHeartbeat(artifactId, token)
    return makeRelease(artifactId, token)
  }
  if (outcome === 'full') {
    dropLocalWaiter(artifactId, token)
    throw new ArtifactSampleError(
      429,
      'rate_limited',
      `${ARTIFACT_SAMPLE_RUNNING} rounds of this page are running and ${ARTIFACT_SAMPLE_WAITING} waiting`,
    )
  }
  const deadline = Date.now() + timeoutMs
  try {
    while (Date.now() < deadline) {
      await sleep(POLL_MS)
      const result = await tryEnterWithEnv(artifactId, token, order, timeoutMs, env)
      if (result === 'claimed') {
        dropLocalWaiter(artifactId, token)
        startHeartbeat(artifactId, token)
        return makeRelease(artifactId, token)
      }
      if (result === 'full') {
        dropLocalWaiter(artifactId, token)
        await leaveWaitingWithEnv(artifactId, token, env).catch(() => undefined)
        throw new ArtifactSampleError(
          429,
          'rate_limited',
          `${ARTIFACT_SAMPLE_RUNNING} rounds of this page are running and ${ARTIFACT_SAMPLE_WAITING} waiting`,
        )
      }
    }
  } catch (e) {
    dropLocalWaiter(artifactId, token)
    await leaveWaitingWithEnv(artifactId, token, env).catch(() => undefined)
    throw e
  }
  dropLocalWaiter(artifactId, token)
  await leaveWaitingWithEnv(artifactId, token, env).catch(() => undefined)
  throw new ArtifactSampleError(429, 'rate_limited', 'the round waited too long for its turn')
}

async function tryEnterWithEnv(
  artifactId: string,
  token: string,
  order: number,
  timeoutMs: number,
  env: NodeJS.ProcessEnv,
): Promise<'claimed' | 'waiting' | 'full'> {
  return withSlotsLock(
    artifactId,
    async (path, folder) => {
      const state = await readState(path)
      const now = Date.now()
      pruneState(state, now)
      const othersBefore = state.waiting.filter(
        (entry) => entry.token !== token && entry.order < order,
      )
      if (state.running.length < ARTIFACT_SAMPLE_RUNNING && othersBefore.length === 0) {
        state.waiting = state.waiting.filter((entry) => entry.token !== token)
        state.running.push({ token, pid: process.pid, order, exp: now + LEASE_MS })
        await writeState(path, folder, state)
        return 'claimed'
      }
      const existing = state.waiting.find((entry) => entry.token === token)
      const others = state.waiting.filter((entry) => entry.token !== token)
      if (!existing && others.length >= ARTIFACT_SAMPLE_WAITING) return 'full'
      if (existing) {
        existing.exp = now + Math.max(1, timeoutMs) + WAIT_GRACE_MS
      } else {
        state.waiting.push({
          token,
          pid: process.pid,
          order,
          exp: now + Math.max(1, timeoutMs) + WAIT_GRACE_MS,
        })
      }
      await writeState(path, folder, state)
      return 'waiting'
    },
    env,
  )
}

async function leaveWaitingWithEnv(
  artifactId: string,
  token: string,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  await withSlotsLock(
    artifactId,
    async (path, folder) => {
      const state = await readState(path)
      const prunedChanged = pruneState(state, Date.now())
      const before = state.waiting.length
      state.waiting = state.waiting.filter((entry) => entry.token !== token)
      if (prunedChanged || state.waiting.length !== before) {
        await writeState(path, folder, state)
      }
    },
    env,
  )
}

export function artifactSampleActive(artifactId: string): number {
  return localRunning.get(artifactId) ?? 0
}

export async function artifactSampleSlotSummary(
  artifactId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ running: number; waiting: number }> {
  const path = artifactSampleSlotsPath(artifactId, env)
  const state = await readState(path)
  pruneState(state, Date.now())
  return { running: state.running.length, waiting: state.waiting.length }
}

export function resetArtifactSampleSlots(): void {
  for (const timer of heartbeats.values()) clearInterval(timer)
  heartbeats.clear()
  localRunning.clear()
  localWaiting.clear()
  for (const artifactId of knownArtifacts) {
    void fs.rm(artifactSampleSlotsPath(artifactId), { force: true }).catch(() => undefined)
  }
  knownArtifacts.clear()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
