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
 * 本模块把顺序倒过来并给崩溃恢复：
 *   1. begin()  先写 intent（fsync）—— 谁、何时、拿哪枚票的指纹去换。
 *   2. 换票返回后 commit() 立刻把**完整结果**写进 result 文件（tmp + fsync + rename）。
 *   3. 之后才写数据库；写成功才 markApplied()。
 *   4. 进程重启/写库失败 ⇒ pending() 仍能看到 result，由 recover 补写。
 *   5. intent 有、result 无 ⇒ 结果未知：默认**禁止重放**（重放就是吊销整条 grant），
 *      只允许一次带计数的重试，第二次仍未知就判「待重新授权」。
 *
 * 跨进程互斥：Node 侧靠既有分布式锁（accountRefreshLockName）保证单写者；本模块
 * 只负责耐久性，不重复造锁。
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
  unlinkSync,
  writeSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export type RotationResultPayload = {
  token: string
  refreshToken?: string | null
  expiresAt?: string | null
  refreshExpiresAt?: string | null
  secrets?: Record<string, unknown> | null
  snapshotCredVersion: number
  providerCode: string
  accountId: string
}

type JournalRecord = {
  key: string
  providerCode: string
  accountId: string
  rtFingerprint: string
  snapshotCredVersion: number
  at: string
  attempts: number
  state: 'inflight' | 'unknown' | 'done'
  result?: RotationResultPayload
}

const SAFE_KEY = /[^A-Za-z0-9._-]+/g

export function journalDir(): string {
  const dir = process.env.TOKEN_JOURNAL_DIR || join(homedir(), '.ihui', 'token-journal')
  mkdirSync(dir, { recursive: true })
  return dir
}

function safeKey(key: string): string {
  return key.replace(SAFE_KEY, '_').slice(0, 120)
}

function intentPath(key: string): string {
  return join(journalDir(), `${safeKey(key)}.ts-intent.json`)
}

function resultPath(key: string): string {
  return join(journalDir(), `${safeKey(key)}.ts-result.json`)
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

/** 读取该凭据上一次轮换留下的状态（无则 null）。 */
export function readState(key: string): JournalRecord | null {
  const p = resultPath(key)
  if (!existsSync(p)) {
    const i = intentPath(key)
    if (!existsSync(i)) return null
    try {
      return JSON.parse(readFileSync(i, 'utf8')) as JournalRecord
    } catch {
      return null
    }
  }
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as JournalRecord
  } catch {
    return null
  }
}

/** 开始一次轮换。返回 false = 上一轮结果还没消费，调用方必须放弃本次。 */
export function beginRotation(args: {
  key: string
  providerCode: string
  accountId: string
  refreshToken: string | null | undefined
  snapshotCredVersion: number
}): boolean {
  const key = args.key
  const prev = readState(key)
  if (prev && prev.state === 'done') {
    markApplied(key)
  } else if (prev && prev.result) {
    // 有未消费结果 ⇒ 不能覆盖（那是唯一的新票）
    return false
  } else if (prev && prev.state === 'unknown' && prev.attempts >= 1) {
    // 已经「结果未知」过一次 ⇒ 不再重放，宁可等自然到期后重新授权
    return false
  }
  const attempts = (prev?.attempts ?? 0) + 1
  const rec: JournalRecord = {
    key,
    providerCode: args.providerCode,
    accountId: args.accountId,
    rtFingerprint: tokenFingerprint(args.refreshToken),
    snapshotCredVersion: args.snapshotCredVersion,
    at: new Date().toISOString(),
    attempts,
    state: 'unknown',
  }
  atomicWrite(intentPath(key), rec)
  // intent 留在盘上就是「结果未知」：commit 成功后会换成 done+result
  return true
}

/** 换票响应落盘。这是全流程唯一的耐久点，必须紧跟 HTTP 返回。 */
export function commitRotation(
  key: string,
  result: RotationResultPayload,
  prev: JournalRecord | null,
): void {
  const rec: JournalRecord = {
    key,
    providerCode: result.providerCode,
    accountId: result.accountId,
    rtFingerprint: prev?.rtFingerprint ?? '-',
    snapshotCredVersion: result.snapshotCredVersion,
    at: new Date().toISOString(),
    attempts: prev?.attempts ?? 1,
    state: 'done',
    result,
  }
  atomicWrite(resultPath(key), rec)
  try {
    unlinkSync(intentPath(key))
  } catch {
    /* 不存在即已清 */
  }
}

/** 结果已写进数据库：消费掉日志。 */
export function markApplied(key: string): void {
  for (const p of [resultPath(key), intentPath(key)]) {
    try {
      unlinkSync(p)
    } catch {
      /* noop */
    }
  }
}

/** 未消费的换票结果（已落盘、未写库），供启动/周期恢复补写。 */
export function pendingRotations(): RotationResultPayload[] {
  const dir = journalDir()
  const out: RotationResultPayload[] = []
  for (const name of listFiles(dir, '.ts-result.json')) {
    try {
      const rec = JSON.parse(readFileSync(join(dir, name), 'utf8')) as JournalRecord
      if (rec.result) out.push(rec.result)
    } catch {
      /* 坏文件跳过，不阻塞恢复 */
    }
  }
  return out
}

function listFiles(dir: string, suffix: string): string[] {
  try {
    return readdirSync(dir).filter((n) => n.endsWith(suffix))
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
