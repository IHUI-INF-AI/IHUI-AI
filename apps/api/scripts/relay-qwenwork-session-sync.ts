// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 千问办公(QwenWork CN)本机会话回灌落库(2027-01-01 加固)。
 *
 * 立因:千问办公与本机客户端共用同一枚轮换 refreshToken,号池登记为 client-first
 * (票未过期不抢刷),但此前缺少「本机客户端续期后把新票回灌号池」的自动腿:
 * 客户端一旦自己刷新并轮换 refreshToken,池内旧票就永久失效,自动签到会在下一次
 * 401 后停摆。本脚本与 qoder/trae 回灌腿同构:
 * - 判据复用 relay-session-sync-decision.ts 的 `decideSync`(单一真相源):
 *   同票不写 / 池内更新不写(避免把池里刚换出的新票被本机旧文件覆盖) /
 *   客户端更新或轮换才写;
 * - 目标行选择复用 `chooseSyncTargetRow`(运营池优先,个人池唯一行兜底,多行拒写);
 * - 只动凭证四列(token/refreshToken/到期时刻)+ `credVersion + 1`(签到侧按版本
 *   防降级,不涨版本新票推不过去),绝不碰 healthStatus / tempUnschedulable /
 *   refreshFailureCount / lastErrorMessage;
 * - 池内无此 uid 时不擅自造行(千问办公导入映射在 relay-account-pool-service.ts,
 *   由 relay-account-pool.mjs --from qwenwork 统一入口导入),如实记 missing。
 *
 * 编排上游 = scripts/sync-qwenwork-client-session.mjs(调用单一提取器
 * scripts/lib/qwenwork-auth-extract.mjs → stdin JSON)。
 * 退出码:0 全部处理完(含 skip/missing)/ 1 有行写入失败 / 2 参数·输入·环境未判定。
 * 任何输出面不得含凭据明文。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { readStdin } from './relay-stdin.js'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { config } from 'dotenv'
import { parseArgs } from './relay-session-sync-args.js'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')
config({ path: resolvePath(API_DIR, '.env') })

const { and, eq, sql } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { encryptField, decryptField } = await import('../src/utils/crypto.js')
const { db } = await import('../src/db/index.js')
const { chooseSyncTargetRow } = await import('../src/services/relay-session-sync-target.js')
const traeSync = await import('./relay-trae-session-sync.js')
const decideSync = traeSync.__test__.decideSync
const parseIso = traeSync.__test__.parseIso
const clientRefreshExpiryRaw = traeSync.__test__.clientRefreshExpiryRaw

interface QwenworkSyncCandidate {
  uid: string
  token: string
  refreshToken?: string | null
  expiresAt?: string | null
  refreshTokenExpiresAt?: string | null
}

interface QwenworkSyncPayload {
  providerCode: string
  accounts: QwenworkSyncCandidate[]
  meta?: Record<string, unknown>
}

interface RowOutcome {
  uid: string
  decision: string
  applied: boolean
  error?: string
}

interface QwenworkSyncSummary {
  ok: boolean
  dryRun: boolean
  providerCode: 'qwenwork'
  total: number
  applied: number
  skipped: number
  missing: number
  failed: number
  rows: RowOutcome[]
}

async function runSync(payloadText: string, dryRun: boolean): Promise<QwenworkSyncSummary> {
  let payload: QwenworkSyncPayload
  try {
    payload = JSON.parse(payloadText) as QwenworkSyncPayload
  } catch {
    throw new Error('stdin 不是合法 JSON(未判定)')
  }
  if (!payload || typeof payload !== 'object' || payload.providerCode !== 'qwenwork') {
    throw new Error("providerCode 必须是 'qwenwork'(未判定)")
  }
  if (!Array.isArray(payload.accounts)) {
    throw new Error('accounts 必须是数组(未判定)')
  }

  const summary: QwenworkSyncSummary = {
    ok: true,
    dryRun,
    providerCode: 'qwenwork',
    total: payload.accounts.length,
    applied: 0,
    skipped: 0,
    missing: 0,
    failed: 0,
    rows: [],
  }

  for (const acc of payload.accounts) {
    const uid = typeof acc?.uid === 'string' ? acc.uid : ''
    try {
      if (!uid || typeof acc.token !== 'string' || acc.token === '') {
        summary.failed++
        summary.rows.push({ uid, decision: 'apply', applied: false, error: '缺 uid/token' })
        continue
      }
      const candidates = await db
        .select()
        .from(aiRelayAccountPool)
        .where(
          and(eq(aiRelayAccountPool.providerCode, 'qwenwork'), eq(aiRelayAccountPool.uid, uid)),
        )
      const target = chooseSyncTargetRow(candidates)
      if (target.kind === 'ambiguous') {
        summary.failed++
        summary.rows.push({
          uid,
          decision: 'apply',
          applied: false,
          error: `同 uid ${target.count} 行且无运营池行 —— 归属未判定,拒写`,
        })
        continue
      }
      if (target.kind === 'none') {
        summary.missing++
        summary.rows.push({
          uid,
          decision: 'missing',
          applied: false,
          error: '池内无此 uid(用 relay-account-pool.mjs --from qwenwork 导入)',
        })
        continue
      }
      const row = target.row
      let poolPlain: string | null = null
      try {
        poolPlain = row.tokenEnc ? decryptField(row.tokenEnc) : null
      } catch {
        poolPlain = null
      }
      const final = decideSync({
        poolToken: poolPlain,
        poolTokenExpiresAt: row.tokenExpiresAt,
        poolRefreshExpiresAt: row.refreshExpiresAt,
        clientToken: acc.token,
        clientRefreshToken: typeof acc.refreshToken === 'string' ? acc.refreshToken : null,
        clientExpiresAt: parseIso(acc.expiresAt),
        clientRefreshExpiresAt: parseIso(clientRefreshExpiryRaw(acc)),
      })
      if (!final.apply) {
        summary.skipped++
        summary.rows.push({ uid, decision: final.reason, applied: false })
        continue
      }
      if (dryRun) {
        summary.applied++
        summary.rows.push({ uid, decision: final.reason, applied: false, error: 'dry-run 未写' })
        continue
      }
      await db
        .update(aiRelayAccountPool)
        .set({
          tokenEnc: encryptField(final.next.token),
          ...(final.next.refreshToken !== null
            ? { refreshTokenEnc: encryptField(final.next.refreshToken) }
            : {}),
          tokenExpiresAt: final.next.tokenExpiresAt,
          refreshExpiresAt: final.next.refreshExpiresAt,
          credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      summary.applied++
      summary.rows.push({ uid, decision: final.reason, applied: true })
    } catch (e) {
      summary.failed++
      summary.rows.push({
        uid,
        decision: 'apply',
        applied: false,
        error: errorMessage(e).slice(0, 200),
      })
    }
  }
  if (summary.failed > 0) summary.ok = false
  return summary
}

async function main(argv: string[]): Promise<number> {
  const options = parseArgs(argv)
  if (options.error) {
    process.stderr.write(`❌ ${options.error}\n`)
    return 2
  }
  let payloadText: string
  try {
    payloadText = await readStdin()
  } catch (e) {
    process.stderr.write(`❌ 读 stdin 失败(未判定): ${errorMessage(e)}\n`)
    return 2
  }
  if (payloadText.trim() === '') {
    process.stderr.write('❌ stdin 为空(未判定)\n')
    return 2
  }
  let summary: QwenworkSyncSummary
  try {
    summary = await runSync(payloadText, options.dryRun)
  } catch (e) {
    process.stderr.write(`❌ ${errorMessage(e)}\n`)
    return 2
  }
  if (options.json) {
    process.stdout.write(`${JSON.stringify(summary)}\n`)
  } else {
    process.stderr.write(
      `回灌完成: applied=${summary.applied} skipped=${summary.skipped} missing=${summary.missing} failed=${summary.failed}${summary.dryRun ? '(dry-run 未写)' : ''}\n`,
    )
    for (const r of summary.rows) {
      process.stderr.write(
        `  ${r.uid} ${r.decision}${r.applied ? ' ✓已写' : ''}${r.error ? ` (${r.error})` : ''}\n`,
      )
    }
  }
  return summary.ok ? 0 : 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${errorMessage(e)}\n`)
      process.exit(2)
    })
}

export const __test__ = { runSync, parseIso }
