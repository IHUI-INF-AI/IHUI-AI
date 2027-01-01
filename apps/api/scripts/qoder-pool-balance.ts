// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * qoder 号池余额看板 + 阈值守护（2026-12-04 立）。
 *
 * 立因：号池"还能用多久"的真相是每个号的 add-on credits 余额，此前只有管理面
 * 单号点查（adapter.getQuota），没有任何聚合视图；等 forwarder 收到
 * "reached your credit usage limit" 才摘号，已经是"用坏了"才被动反应。
 * 本脚本逐号调 getQuota（GET /api/v2/quota/usage，只读查询、不消耗对话额度），
 * 提前给出余额读数；--apply 时把低于阈值的号主动摘除、把回升到阈值以上的
 * （且当初是被本守护摘的）恢复回池。
 *
 * 纪律：
 *  - 判据复用 adapter.getQuota / hasVerifiedQuotaEndpoint，不另写第二份；
 *  - 默认只读，不写库；--apply 才落库；
 *  - 单号查询失败记 indeterminate（不把"查不到"读成"余额 0"）；
 *  - 输出零凭据明文（只回名称/余额/结论）。
 *  - 只恢复带 qoderBalanceGuard 标记的行，绝不碰 forwarder/人工摘的号。
 *
 * 用法：
 *   node <tsx> apps/api/scripts/qoder-pool-balance.ts [--json] [--apply] [--threshold 30] [--concurrency 4]
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { dirname, resolve as resolvePath, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { config as dotenvConfig } from 'dotenv'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')
dotenvConfig({ path: resolvePath(API_DIR, '.env'), quiet: true })

const { eq, sql } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { db } = await import(pathToFileURL(join(API_DIR, 'src', 'db', 'index.js')).href)
const { registerAllRelayAdapters } = await import(
  pathToFileURL(join(API_DIR, 'src', 'services', 'upstream-adapters', 'index.js')).href
)
const { getRelayAdapter, hasVerifiedQuotaEndpoint } = await import(
  pathToFileURL(join(API_DIR, 'src', 'services', 'relay-upstream-adapters.js')).href
)
const { decryptAccountCredentials } = await import(
  pathToFileURL(join(API_DIR, 'src', 'services', 'relay-account-pool-service.js')).href
)
const { resolveAccountProxyUrl } = await import(
  pathToFileURL(join(API_DIR, 'src', 'services', 'relay-proxy-pool.js')).href
)

const GUARD_KEY = 'qoderBalanceGuard'

interface BalanceRow {
  name: string
  uid: string
  enabled: boolean
  tempUnschedulable: boolean
  /** 余额（Qoder credits）；null = 未判定 */
  remaining: number | null
  ok: boolean
  error: string | null
  /** 本行是否由余额守护摘除 */
  guardMarked: boolean
}

function parseArgs(argv: string[]): { json: boolean; apply: boolean; threshold: number; concurrency: number } {
  let json = false
  let apply = false
  let threshold = 30
  let concurrency = 4
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') json = true
    else if (a === '--apply') apply = true
    else if (a === '--threshold') {
      const n = Number(argv[++i])
      if (Number.isFinite(n) && n >= 0) threshold = n
    } else if (a === '--concurrency') {
      const n = Number(argv[++i])
      if (Number.isFinite(n) && n > 0) concurrency = Math.min(n, 8)
    }
  }
  return { json, apply, threshold, concurrency }
}

async function readBalance(row: typeof aiRelayAccountPool.$inferSelect): Promise<BalanceRow> {
  const base: BalanceRow = {
    name: row.name ?? '',
    uid: row.uid ?? '',
    enabled: row.isEnabled === true,
    tempUnschedulable: row.tempUnschedulable === true,
    remaining: null,
    ok: false,
    error: null,
    guardMarked: Boolean(
      (row.extraMetadata as Record<string, unknown> | null)?.[GUARD_KEY],
    ),
  }
  const adapter = getRelayAdapter('qoder')
  if (!adapter || !hasVerifiedQuotaEndpoint(adapter)) {
    base.error = '适配器无已实证余额端点'
    return base
  }
  let credentials
  try {
    credentials = decryptAccountCredentials(row)
  } catch (e) {
    base.error = `凭据解密失败:${errorMessage(e)}`
    return base
  }
  try {
    const outcome = await adapter.getQuota(
      { row, credentials },
      { proxyUrl: resolveAccountProxyUrl(row.proxyUrl) },
    )
    if (outcome.ok && outcome.quota) {
      base.ok = true
      base.remaining = outcome.quota.remaining
    } else {
      base.error = (outcome.error ?? '余额查询未通过').slice(0, 200)
    }
  } catch (e) {
    base.error = `余额查询异常:${errorMessage(e)}`.slice(0, 200)
  }
  return base
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2))
  registerAllRelayAdapters()

  const rows = (await db
    .select()
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.providerCode, 'qoder'))
    .orderBy(aiRelayAccountPool.name)) as (typeof aiRelayAccountPool.$inferSelect)[]

  if (rows.length === 0) {
    process.stderr.write('qoder 号池 0 行\n')
    return 0
  }

  const results: BalanceRow[] = new Array(rows.length)
  let cursor = 0
  const now = new Date()
  const runners = Array.from({ length: Math.min(args.concurrency, rows.length) }, async () => {
    while (cursor < rows.length) {
      const idx = cursor++
      const row = rows[idx]
      if (!row) continue
      results[idx] = await readBalance(row)
    }
  })
  await Promise.all(runners)

  const schedulable = rows.filter((r) => r.isEnabled && !r.tempUnschedulable).length
  const low = results.filter((r) => r.ok && r.remaining !== null && r.remaining < args.threshold)
  const unjudged = results.filter((r) => !r.ok)

  const actions: Array<{ name: string; action: string; remaining: number | null }> = []
  // 2027-01-01:落库改成逐个 await + 记失败 —— 旧版 void db.update(...).catch(()=>{}) 既不等结果
  // 又吞掉异常,JSON 里报了「摘除/恢复」而库里可能没落;失败必须如实上报(退出码 2 = 未判定),
  // 不能把没落库的动作当成已生效。
  const writeFailures: Array<{ name: string; error: string }> = []
  if (args.apply) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      const r = results[i]!
      const patch = async (obj: Record<string, unknown>): Promise<void> => {
        await db
          .update(aiRelayAccountPool)
          .set({
            tempUnschedulable: obj.unsched as boolean,
            updatedAt: now,
            extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || ${JSON.stringify(
              obj.meta,
            )}::jsonb`,
          })
          .where(eq(aiRelayAccountPool.id, row.id))
      }
      let pending: { unsched: boolean; meta: Record<string, unknown>; text: string } | null = null
      if (r.ok && r.remaining !== null && r.remaining < args.threshold && !r.tempUnschedulable) {
        // 低余额 → 主动摘除（写守护标记，便于日后恢复）
        pending = {
          unsched: true,
          meta: { [GUARD_KEY]: { reason: 'low-balance', remaining: r.remaining, at: now.toISOString() } },
          text: `摘除(余额 ${r.remaining} < ${args.threshold})`,
        }
      } else if (
        r.ok &&
        r.remaining !== null &&
        r.remaining >= args.threshold &&
        r.tempUnschedulable &&
        r.guardMarked
      ) {
        // 余额回升且当初是本守护摘的 → 恢复（清标记）
        pending = { unsched: false, meta: { [GUARD_KEY]: null }, text: `恢复(余额 ${r.remaining} ≥ ${args.threshold})` }
      }
      if (!pending) continue
      try {
        await patch({ unsched: pending.unsched, meta: pending.meta })
        actions.push({ name: r.name, action: pending.text, remaining: r.remaining })
      } catch (e) {
        writeFailures.push({ name: r.name, error: errorMessage(e).slice(0, 200) })
      }
    }
  }

  const report = {
    asOf: now.toISOString(),
    threshold: args.threshold,
    applied: args.apply,
    total: results.length,
    schedulable,
    lowBalance: low.length,
    unjudged: unjudged.length,
    minRemaining: results.reduce<number | null>((m, r) => {
      if (r.remaining === null) return m
      return m === null ? r.remaining : Math.min(m, r.remaining)
    }, null),
    actions,
    writeFailures,
    balances: results,
  }

  if (args.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  } else {
    process.stdout.write(
      `qoder 余额看板 ${now.toISOString()} | 阈值=${args.threshold} 可调度=${schedulable}/${results.length}` +
        ` 低余额=${low.length} 未判定=${unjudged.length} 最低=${report.minRemaining ?? '未判定'}\n`,
    )
    for (const r of results) {
      const tag = r.ok ? 'ok' : '未判定'
      const rem = r.remaining === null ? '-' : String(r.remaining)
      const flags = [r.enabled ? '' : 'disabled', r.tempUnschedulable ? 'unsched' : '', r.guardMarked ? 'guard' : '']
        .filter(Boolean)
        .join(',')
      process.stdout.write(
        `  ${r.name.padEnd(22, ' ')} remaining=${rem.padEnd(10, ' ')} ${tag}${flags ? ' [' + flags + ']' : ''}` +
          `${r.error ? ' ' + r.error : ''}\n`,
      )
    }
    for (const a of actions) process.stdout.write(`  ACTION ${a.name}: ${a.action}\n`)
    for (const f of writeFailures) process.stdout.write(`  WRITE-FAILED ${f.name}: ${f.error}\n`)
  }

  // 守护退出码：落库失败 = 未判定(2,优先级最高);有低余额(1)属正常结论;未判定过半给 2
  if (writeFailures.length > 0) return 2
  if (low.length > 0) return 1
  if (unjudged.length > results.length / 2) return 2
  return 0
}

process.exitCode = await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
