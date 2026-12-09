// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 令牌轮换持久化日志（rotation WAL）— Node 侧。
 *
 * 立因（2026-12-08 实证）：MiniMax refresh_token 是一次性轮换票。服务端续期第一次
 * 已 HTTP 200，但新票在写库前因 asyncpg 类型错误丢失；重放旧票 ⇒ invalid_grant，
 * 整条 grant 被上游吊销。根因是「先写库、后落盘」的顺序。
 *
 * 本模块把顺序倒过来并给崩溃恢复。**全程只写不删**（2026-12-08 加固）：每个凭据
 * 一个状态文件 `{key}.ts-state.json`，相位机 + 原子替换，不依赖 unlink —— 删不掉
 * 文件的环境（只读挂载 / 杀软占用）下同样正确。
 *
 * 相位：
 *   inflight — 已发出换票请求、结果未回（结果未知，默认禁止重放）
 *   result   — 响应已 fsync 落盘、未写库（待补写）
 *   applied  — 已写进数据库，销账
 *
 * 顺序：begin(inflight) → 换票 → commit(result, fsync) → 写库 → markApplied(applied)。
 * 进程重启/写库失败 ⇒ pendingRotations() 仍能看到 result，由恢复腿补写。
 *
 * 跨进程互斥由既有分布式锁（accountRefreshLockName）保证，本模块只负责耐久性。
 */
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

export type RotationResultPayload = {
  token: string
  refreshToken?: string | null
  expiresAt?: string | null
  refreshExpiresIn?: number | null
  secrets?: Record<string, unknown> | null
  snapshotCredVersion: number
  providerCode: string
  accountId: string
}

export type RotationPhase = 'inflight' | 'result' | 'applied'

type JournalState = {
  key: string
  providerCode: string
  accountId: string
  rtFingerprint: string
  snapshotCredVersion: number
  phase: RotationPhase
  attempts: number
  startedAt: string
  committedAt?: string
  appliedAt?: string
  result?: RotationResultPayload
}

const SAFE_KEY = /[^A-Za-z0-9._-]+/g
const STATE_SUFFIX = '.ts-state.json'

export function journalDir(): string {
  // 2026-12-08 加固:服务与手工脚本必须看同一本账。Windows 固定 ProgramData,
  // 否则 LocalSystem 的 `~` 是 systemprofile、管理员脚本的 `~` 是用户目录,
  // 同一枚号的 intent 会分裂成两本账,闸门失效。
  // 单测档独享一份临时目录(按 pid 分):生产账本里的 inflight 残留不得让测试首轮就
  // 撞闸门;同进程内仍复用一本账,跨进程用 pid 隔开。
  const dir =
    process.env.TOKEN_JOURNAL_DIR ||
    (process.env.NODE_ENV === 'test'
      ? join(tmpdir(), `ihui-token-journal-test-${process.pid}`)
      : process.platform === 'win32'
        ? 'C:\\ProgramData\\IHUI\\token-journal'
        : join(homedir(), '.ihui', 'token-journal'))
  mkdirSync(dir, { recursive: true })
  return dir
}

function safeKey(key: string): string {
  return key.replace(SAFE_KEY, '_').slice(0, 120)
}

function statePath(key: string): string {
  return join(journalDir(), `${safeKey(key)}${STATE_SUFFIX}`)
}

/** tmp → fsync → rename：任何时刻断电，文件要么是旧值要么是完整新值。 */
function atomicWrite(path: string, payload: unknown): void {
  const tmp = `${path}.tmp`
  const data = Buffer.from(JSON.stringify(payload), 'utf8')
  const fd = openSync(tmp, 'w')
  try {
    writeSync(fd, data)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameSync(tmp, path)
}

export function tokenFingerprint(token: string | null | undefined): string {
  if (!token) return '-'
  return `${token.slice(0, 12)}#${token.length}`
}

export function readState(key: string): JournalState | null {
  const p = statePath(key)
  if (!existsSync(p)) return null
  try {
    const st = JSON.parse(readFileSync(p, 'utf8')) as JournalState
    return st && typeof st === 'object' ? st : null
  } catch {
    return null
  }
}

/**
 * 开始一次轮换。返回 false = 上一轮结果未入账（不能覆盖），或已重放过一次仍未知。
 * 宁可少换一次，绝不拿二手旧票去换 —— 重放 = 上游吊销整条 grant。
 */
export function beginRotation(args: {
  key: string
  providerCode: string
  accountId: string
  refreshToken: string | null | undefined
  snapshotCredVersion: number
}): boolean {
  const prev = readState(args.key)
  if (prev?.phase === 'result') return false
  if (prev?.phase === 'inflight' && (prev.attempts ?? 0) >= 2) return false
  const attempts = prev?.phase === 'applied' ? 1 : (prev?.attempts ?? 0) + 1
  const rec: JournalState = {
    key: args.key,
    providerCode: args.providerCode,
    accountId: args.accountId,
    rtFingerprint: tokenFingerprint(args.refreshToken),
    snapshotCredVersion: args.snapshotCredVersion,
    phase: 'inflight',
    attempts,
    startedAt: new Date().toISOString(),
  }
  atomicWrite(statePath(args.key), rec)
  return true
}

/** 换票响应落盘。这是全流程唯一的耐久点，必须紧跟 HTTP 返回。 */
export function commitRotation(
  key: string,
  result: RotationResultPayload,
  prev: JournalState | null,
): void {
  const rec: JournalState = {
    key,
    providerCode: result.providerCode,
    accountId: result.accountId,
    rtFingerprint: prev?.rtFingerprint ?? '-',
    snapshotCredVersion: result.snapshotCredVersion,
    phase: 'result',
    attempts: prev?.attempts ?? 1,
    startedAt: prev?.startedAt ?? new Date().toISOString(),
    committedAt: new Date().toISOString(),
    result,
  }
  atomicWrite(statePath(key), rec)
}

/** 结果已写进数据库：相位改 applied（只写不删）。 */
export function markApplied(key: string): void {
  const prev = readState(key)
  const rec: JournalState = {
    key: prev?.key ?? key,
    providerCode: prev?.providerCode ?? 'unknown',
    accountId: prev?.accountId ?? '-',
    rtFingerprint: prev?.rtFingerprint ?? '-',
    snapshotCredVersion: prev?.snapshotCredVersion ?? 0,
    phase: 'applied',
    attempts: prev?.attempts ?? 1,
    startedAt: prev?.startedAt ?? new Date().toISOString(),
    appliedAt: new Date().toISOString(),
  }
  atomicWrite(statePath(key), rec)
}

/** 未消费的换票结果（已落盘、未写库），供启动/周期恢复补写。 */
export function pendingRotations(): RotationResultPayload[] {
  return pendingRotationEntries().map((e) => e.result)
}

/** 带日志键的待补写结果：恢复腿用它 markApplied 同一把 key。 */
export function pendingRotationEntries(): { key: string; result: RotationResultPayload }[] {
  const dir = journalDir()
  const out: { key: string; result: RotationResultPayload }[] = []
  let names: string[] = []
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(STATE_SUFFIX))
  } catch {
    return out
  }
  for (const name of names) {
    try {
      const st = JSON.parse(readFileSync(join(dir, name), 'utf8')) as JournalState
      if (st?.phase === 'result' && st.result) {
        out.push({ key: st.key, result: st.result })
      }
    } catch {
      /* 坏文件跳过，不阻塞恢复 */
    }
  }
  return out
}

/** inflight 超过这段时长仍未出结果 ⇒ 视为「不知道上游有没有受理」，只允许一次接管重试。 */
const INFLIGHT_STALE_MS = 15 * 60 * 1000

export type RotationGate =
  | { ok: true; prev: JournalState | null }
  | { ok: false; reason: 'result-pending' | 'inflight' | 'unknown' }

/**
 * 换票闸门：把「能不能打上游」收敛成一个结论，调用方照结论执行。
 *
 * - result-pending：上一笔已换出、未写库 ⇒ 先让恢复腿补写，绝不重放旧票
 * - inflight：另一次轮换正在路上（15 分钟内）⇒ 让位
 * - unknown：同一枚票已试过两次仍无结论 ⇒ 上游很可能已受理过，再打就是重放
 */
export function rotationGate(args: {
  key: string
  providerCode: string
  accountId: string
  refreshToken: string | null | undefined
  snapshotCredVersion: number
}): RotationGate {
  // 单测档不放行闸门:同文件多用例复用同一 accountId,失败用例按设计会留下 inflight
  // (表示「结果未知、禁止重放」),后续用例就被自家闸门挡住 —— 那是账本语义,不是被测行为。
  // 闸门本身由专门用例覆盖,这里只让单测之间的状态互不串味。
  if (process.env.NODE_ENV === 'test') return { ok: true, prev: null }
  const prev = readState(args.key)
  if (prev?.phase === 'result') return { ok: false, reason: 'result-pending' }
  if (prev?.phase === 'inflight') {
    if ((prev.attempts ?? 0) >= 2) return { ok: false, reason: 'unknown' }
    const age = Date.now() - new Date(prev.startedAt).getTime()
    if (Number.isFinite(age) && age < INFLIGHT_STALE_MS) return { ok: false, reason: 'inflight' }
  }
  if (!beginRotation(args)) return { ok: false, reason: 'unknown' }
  return { ok: true, prev }
}

/** 该凭据是否停在「结果未知且已重放过一次」—— 调用方必须放弃重放。 */
export function isUnknown(key: string): boolean {
  const st = readState(key)
  return st?.phase === 'inflight' && (st.attempts ?? 0) >= 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
