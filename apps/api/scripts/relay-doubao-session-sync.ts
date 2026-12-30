// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 豆包客户端会话回灌落库(2026-11-26 补缺)—— 写 cookiesEnc / tokenEnc / credVersion,
 * 并把行从上一张死票留下的健康判死里放回「待复检」(2026-12-28 根治)。
 *
 * 2026-12-28 实证事故:旧票过期 → 巡检 checkHealth(authFailed) 写 healthStatus=down +
 * tokenExpiresAt=判死时刻 + tempUnschedulable;客户端换出新票后本脚本只写
 * tokenEnc/cookiesEnc,于是新票进池了却永远选不中:
 *   · accountSchedulableCondition 要求 tokenExpiresAt IS NULL 或 > now(过期时刻还在);
 *   · 豆包不可 refresh ⇒ 巡检 down 恢复轮对不可续期平台直接 continue,down 永不复查。
 * 回灌到达此处 = 上游验票 accepted(verifyDoubaoSession),凭据真实有效 ⇒ 按新凭据
 * (credVersion+1)把健康态重置为 unknown / 清过期时刻,交给下一轮 sweep 拿新票实测验收;
 * 已被人为摘除(unschedulableSource=manual)的行保持摘除,不借回灌撤销人工处置。
 *
 * 为什么不能复用通用 relay-client-session-sync.ts:豆包的真凭据是整包 cookiesEnc,
 * 通用腿只写一个 token 列 ⇒ 券面看似刷新,转发适配器仍拿旧 cookies。本文件专门整包回灌。
 *
 * 上游 = scripts/sync-doubao-client-session.mjs(读本机 Cookies、服务端验票后 stdin 送入)。
 * 退出码:0 全部处理完(含 skip)/ 1 有行写入失败 / 2 参数·输入·环境未判定。
 * 任何输出面不得含凭据明文。
 */
import { asString as asText } from '@ihui/shared/utils/trim-string'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { detectPhoneMask, isFullPhone, phoneMatchesMask } from '../src/services/relay-account-format.js'
import { readStdin } from './relay-stdin.js'
import { createHash } from 'node:crypto'
import { resolve as resolvePath, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')

import { config } from 'dotenv'
config({ path: resolvePath(API_DIR, '.env') })

const { and, eq, inArray, sql } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { encryptField, decryptField } = await import('../src/utils/crypto.js')
const { db } = await import('../src/db/index.js')
const { chooseSyncTargetRow } = await import('../src/services/relay-session-sync-target.js')
const { resolveImportAccountUid, importAccounts } =
  await import('../src/services/relay-account-pool-service.js')
const traeSync = await import('./relay-trae-session-sync.js')
const touchClientHeartbeat = traeSync.touchClientHeartbeat
const { describeAutoImportOwner, resolveAutoImportOwner } =
  await import('./relay-session-autoimport-owner.js')
import type { ImportAccountInput } from '../src/services/relay-account-pool-service.js'

interface RowOutcome {
  uid: string
  decision: string
  applied: boolean
  error?: string
}

interface DoubaoSyncSummary {
  ok: boolean
  dryRun: boolean
  providerCode: 'doubao'
  total: number
  applied: number
  skipped: number
  missing: number
  failed: number
  imported: number
  heartbeat: number
  rows: RowOutcome[]
}

type CookieLike = Record<string, unknown>

/**
 * 回灌 write 一并落库的「待复检」健康重置(单一来源,测试直接 import 断言键集)。
 * 只放静态值;tempUnschedulable 需按 unschedulableSource 条件保留人工摘除,单独用 SQL 表达。
 */
export const DOUBAO_APPLIED_HEALTH_RESET = {
  healthStatus: 'unknown' as const,
  healthCheckedAt: null,
  consecutiveFailures: 0,
  lastErrorMessage: null,
  tokenExpiresAt: null,
}

/** cookie 名的唯一读点:跨界载荷带 name,内部条目带 key */
function cookieNameOf(c: CookieLike): string {
  return asText(c.name) || asText(c.key)
}

/**
 * 整包 cookie 指纹:只取 name/host/value 三元组并排序。
 * 排序是刻意的 —— Cookie 库的行序不是账号身份,换一行序不应被读成换票。
 */
function normalizeDoubaoCookieBundle(cookies: unknown): Array<{
  name: string
  host: string
  value: string
}> {
  if (!Array.isArray(cookies)) return []
  return cookies
    .map((c) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) return null
      const rec = c as CookieLike
      const name = cookieNameOf(rec)
      const value = asText(rec.value)
      if (!name || !value) return null
      return { name, host: asText(rec.host), value }
    })
    .filter((v): v is { name: string; host: string; value: string } => v !== null)
    .sort((a, b) =>
      `${a.host}\u0000${a.name}\u0000${a.value}`.localeCompare(
        `${b.host}\u0000${b.name}\u0000${b.value}`,
      ),
    )
}

function doubaoBundleFingerprint(cookies: unknown): string {
  const rows = normalizeDoubaoCookieBundle(cookies)
  if (rows.length === 0) return ''
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex')
}

function poolBundleFingerprint(cookiesEnc: string | null): string {
  if (!cookiesEnc) return ''
  try {
    return doubaoBundleFingerprint(JSON.parse(decryptField(cookiesEnc)))
  } catch {
    return ''
  }
}

interface PhoneTargetRow {
  id: string
  uid: string
  name: string
  isEnabled: boolean
  ownerUserId: string | null
}

/**
 * uid 由 uid_tt 派生,而豆包会轮换 uid_tt(2026-12-28 实测每 10 分钟换一次)。
 * uid 查不到任何行时,再用上游验票返回的掩码手机号(如 186******08)匹配池内全号行,
 * 命中唯一启用行就回灌到它,避免每次轮换都 auto-import 出一枚新行。
 * 命中多行启用行仍按 chooseSyncTargetRow 判 ambiguous,绝不猜行写穿。
 */
function selectPhoneMatchedTarget<T extends PhoneTargetRow>(
  rows: readonly T[],
  rawPhone: unknown,
): ReturnType<typeof chooseSyncTargetRow<T>> {
  // 验票有时回掩码(186******08),有时回全号(18643389808);两种都必须能归位。
  // 此前只认掩码,全号被当「没有证据」⇒ uid 一轮换就 auto-import 出同手机号重复行。
  const phone = asText(rawPhone)
  const fullPhone = isFullPhone(phone) ? phone : null
  const mask = detectPhoneMask(phone)
  if (!fullPhone && !mask) return { kind: 'none' }
  const matches = rows.filter((r) => {
    const name = asText(r.name)
    if (!isFullPhone(name)) return false
    return fullPhone ? name === fullPhone : phoneMatchesMask(name, mask!)
  })
  if (matches.length === 0) return { kind: 'none' }
  const enabled = matches.filter((r) => r.isEnabled)
  return chooseSyncTargetRow(enabled.length > 0 ? enabled : matches)
}

function parseArgs(argv: string[]): {
  stdin: boolean
  dryRun: boolean
  json: boolean
  provider: string | null
  error: string | null
} {
  const options = {
    stdin: false,
    dryRun: false,
    json: false,
    provider: null as string | null,
    error: null as string | null,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? ''
    if (a === '--stdin') options.stdin = true
    else if (a === '--dry-run') options.dryRun = true
    else if (a === '--json') options.json = true
    else if (a.startsWith('--provider=')) options.provider = a.slice('--provider='.length).trim()
    else if (a === '--provider') {
      options.provider = (argv[i + 1] ?? '').trim()
      i++
    } else if (a === '--') continue
    else options.error = `未知参数: ${a}`
  }
  if (options.provider && options.provider !== 'doubao')
    options.error = `豆包回灌腿只认 --provider=doubao(实得 ${options.provider})`
  if (!options.stdin && !options.error) options.error = '必须 --stdin(凭据经标准输入,不落盘)'
  return options
}

async function runSync(payloadText: string, dryRun: boolean): Promise<DoubaoSyncSummary> {
  let payload: {
    accounts?: unknown
    clientActiveAt?: string | null
    providerCode?: string
  }
  try {
    payload = JSON.parse(payloadText) as typeof payload
  } catch {
    throw new Error('stdin 不是合法 JSON(未判定)')
  }
  if (String(payload.providerCode ?? 'doubao') !== 'doubao') {
    throw new Error('providerCode 必须是 doubao(未判定)')
  }
  if (!Array.isArray(payload.accounts)) throw new Error('accounts 必须是数组(未判定)')

  const summary: DoubaoSyncSummary = {
    ok: true,
    dryRun,
    providerCode: 'doubao',
    total: payload.accounts.length,
    applied: 0,
    skipped: 0,
    missing: 0,
    failed: 0,
    imported: 0,
    heartbeat: 0,
    rows: [],
  }

  const candidateUidSet = new Set<string>()
  for (const a of payload.accounts as unknown[]) {
    const account = (a && typeof a === 'object' ? a : {}) as ImportAccountInput & {
      targetUid?: unknown
    }
    const derived = resolveImportAccountUid('doubao', account)
    if (typeof derived === 'string' && derived !== '') candidateUidSet.add(derived)
    // 人工点名 --uid 的目标行 uid 可能和 cookie 推导 uid 不同;不把它纳入查询,
    // 后面的 chooseSyncTargetRow(rowsByUid.get(namedUid)) 永远查不到 ⇒ 误报"池内无行"。
    const named = typeof account.targetUid === 'string' ? account.targetUid.trim() : ''
    if (named !== '') candidateUidSet.add(named)
  }
  const candidateUids = [...candidateUidSet]
  const candidateRows =
    candidateUids.length > 0
      ? await db
          .select()
          .from(aiRelayAccountPool)
          .where(
            and(
              eq(aiRelayAccountPool.providerCode, 'doubao'),
              inArray(aiRelayAccountPool.uid, candidateUids),
            ),
          )
      : []
  const rowsByUid = new Map<string, typeof candidateRows>()
  for (const r of candidateRows) {
    const list = rowsByUid.get(r.uid) ?? []
    list.push(r)
    rowsByUid.set(r.uid, list)
  }

  const heartbeatRowIds = new Set<string>()
  for (const uid of candidateUids) {
    const rows = (rowsByUid.get(uid) ?? []).filter((r) => r.isEnabled)
    const t = chooseSyncTargetRow(rows)
    if (t.kind === 'row') heartbeatRowIds.add(t.row.id)
  }
  summary.heartbeat = await touchClientHeartbeat(
    [...heartbeatRowIds],
    payload.clientActiveAt ?? null,
    dryRun,
  )

  for (const raw of payload.accounts as unknown[]) {
    const account = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
    const resolvedUid = resolveImportAccountUid('doubao', account as ImportAccountInput)
    // --uid 是人工切号后点名目标行的唯一出口;它只改目标行,不改 cookie 推导出的账号身份
    const namedUid = asText(account.targetUid)
    const uid = namedUid || resolvedUid || ''
    try {
      const cookies = normalizeDoubaoCookieBundle(account.cookies)
      const fingerprint = doubaoBundleFingerprint(cookies)
      if (!uid || !fingerprint) {
        summary.failed++
        summary.rows.push({
          uid: uid || '(unknown)',
          decision: 'apply',
          applied: false,
          error: '稳定 uid 或整包 cookies 缺失(未判定,不猜)',
        })
        continue
      }
      const token = asText(account.token) || cookies[0]?.value || ''
      if (!token) {
        summary.failed++
        summary.rows.push({
          uid,
          decision: 'apply',
          applied: false,
          error: '主票为空(未判定)',
        })
        continue
      }
      const uidRows = rowsByUid.get(uid) ?? []
      const enabledUidRows = uidRows.filter((r) => r.isEnabled)
      let target = namedUid
        ? chooseSyncTargetRow(uidRows)
        : enabledUidRows.length > 0
          ? chooseSyncTargetRow(enabledUidRows)
          : ({ kind: 'none' } as const)
      if (target.kind === 'none' && !namedUid) {
        const allDoubaoRows = await db
          .select()
          .from(aiRelayAccountPool)
          .where(eq(aiRelayAccountPool.providerCode, 'doubao'))
        target = selectPhoneMatchedTarget(allDoubaoRows, account.phone)
      }
      if (target.kind === 'ambiguous') {
        summary.failed++
        summary.rows.push({
          uid,
          decision: 'apply',
          applied: false,
          error: `同 uid 或同手机号有 ${target.count} 行启用行且无唯一运营池行,归属未判定(不猜)`,
        })
        continue
      }
      if (target.kind === 'none') {
        if (namedUid) {
          summary.failed++
          summary.rows.push({
            uid,
            decision: 'auto-import',
            applied: false,
            error: '点名 --uid 在池内无行,拒自动新建(不猜)',
          })
          continue
        }
        let autoOwner: ReturnType<typeof resolveAutoImportOwner>
        try {
          autoOwner = resolveAutoImportOwner()
        } catch (e) {
          summary.failed++
          summary.rows.push({
            uid,
            decision: 'auto-import',
            applied: false,
            error: `归属判据装载失败(未判定): ${errorMessage(e).slice(0, 160)}`,
          })
          continue
        }
        if (dryRun) {
          summary.imported++
          summary.rows.push({
            uid,
            decision: 'auto-import',
            applied: false,
            error: `dry-run 未写(将落:${describeAutoImportOwner(autoOwner)})`,
          })
          continue
        }
        const res = await importAccounts(
          'doubao',
          [account as ImportAccountInput],
          autoOwner.ownerUserId,
        )
        const item = res.items[0]
        if (item && (item.status === 'imported' || item.status === 'updated')) {
          summary.imported++
          summary.rows.push({ uid, decision: 'auto-import', applied: true })
        } else {
          summary.failed++
          summary.rows.push({
            uid,
            decision: 'auto-import',
            applied: false,
            error: (item?.reason ?? '导入未回报条目').slice(0, 200),
          })
        }
        continue
      }

      const row = target.row
      if (!heartbeatRowIds.has(row.id) && payload.clientActiveAt) {
        heartbeatRowIds.add(row.id)
        summary.heartbeat += await touchClientHeartbeat(
          [row.id],
          payload.clientActiveAt,
          dryRun,
        )
      }
      let poolToken: string | null = null
      try {
        poolToken = row.tokenEnc ? decryptField(row.tokenEnc) : null
      } catch {
        poolToken = null
      }
      const poolFingerprint = poolBundleFingerprint(row.cookiesEnc)
      if (poolFingerprint === fingerprint && poolToken === token) {
        summary.skipped++
        summary.rows.push({ uid: row.uid, decision: 'same-bundle', applied: false })
        continue
      }
      if (dryRun) {
        summary.applied++
        summary.rows.push({
          uid: row.uid,
          decision: 'cookie-bundle-changed',
          applied: false,
          error: 'dry-run 未写',
        })
        continue
      }
      await db
        .update(aiRelayAccountPool)
        .set({
          tokenEnc: encryptField(token),
          cookiesEnc: encryptField(JSON.stringify(cookies)),
          credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
          // 新票(上游验票 accepted)进池即脱离上一张死票留下的判死态,交给 sweep 复检:
          // 不清 tokenExpiresAt=判死时刻 ⇒ accountSchedulableCondition 永远选不中;
          // 豆包不可 refresh ⇒ 巡检 down 恢复轮不覆盖它,只有这里能把它放回候选面。
          ...DOUBAO_APPLIED_HEALTH_RESET,
          // 人工摘除不借回灌撤销(unschedulableSource=manual 保持原值),自动摘除随新票放回。
          tempUnschedulable: sql`case when ${aiRelayAccountPool.extraMetadata}->>'unschedulableSource' = 'manual' then ${aiRelayAccountPool.tempUnschedulable} else false end`,
          // 清掉旧票遗留的过期标记与明文残影(其它键 checkinSync/keepAliveForever 等原样保留)。
          extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) - 'importedExpired' - 'value'`,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      summary.applied++
      summary.rows.push({ uid: row.uid, decision: 'cookie-bundle-changed', applied: true })
    } catch (e) {
      summary.failed++
      summary.rows.push({
        uid: uid ?? '(unknown)',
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
  let summary: DoubaoSyncSummary
  try {
    summary = await runSync(payloadText, options.dryRun)
  } catch (e) {
    process.stderr.write(`❌ ${errorMessage(e)}\n`)
    return 2
  }
  if (options.json) process.stdout.write(`${JSON.stringify(summary)}\n`)
  else {
    process.stderr.write(
      `回灌完成: 平台=doubao applied=${summary.applied} skipped=${summary.skipped} ` +
        `missing=${summary.missing} imported=${summary.imported} 心跳=${summary.heartbeat} ` +
        `failed=${summary.failed}${summary.dryRun ? '(dry-run 未写)' : ''}\n`,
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

export const __test__ = {
  parseArgs,
  normalizeDoubaoCookieBundle,
  doubaoBundleFingerprint,
  selectPhoneMatchedTarget,
}