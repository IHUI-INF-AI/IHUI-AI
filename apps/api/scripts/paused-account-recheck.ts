// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

/**
 * 暂停号额度复检(2026-12-08 v3 独立腿)。
 *
 * 背景:生产调度器仍有更重要的轮换日志改动在飞,不能为了 paused 语义整文件覆盖。
 * 这条腿只做一件事:对 unschedulableSource ∈ {quota, credit} 的 paused 行调
 * 适配器 getQuota;额度回补 ⇒ 放回 unknown 并清暂停来源;仍为零 ⇒ 只推进复核时间。
 *
 * 单写者:同一条腿用文件锁,云端 15 分钟与生产 30 分钟同时跑也只一个在改。
 */
const LOCK_FILE = path.join(process.cwd(), '.ihui-agent', 'state', 'paused-recheck.lock')
const LOG_FILE = path.join(process.cwd(), '.ihui-agent', 'state', 'paused-recheck.jsonl')
const RECHECK_MS = 30 * 60 * 1000
const MAX_PER_ROUND = 10

function acquireLock(): boolean {
  fs.mkdirSync(path.dirname(LOCK_FILE), { recursive: true })
  try {
    const stat = fs.statSync(LOCK_FILE)
    if (Date.now() - stat.mtimeMs < 10 * 60 * 1000) return false
  } catch {
    /* no lock */
  }
  try {
    fs.writeFileSync(LOCK_FILE, String(process.pid), { flag: 'wx' })
    return true
  } catch {
    return false
  }
}

function releaseLock() {
  try {
    fs.unlinkSync(LOCK_FILE)
  } catch {
    /* ignore */
  }
}

function quotaBalanceOf(quota: any): number | null {
  if (!quota?.ok || !quota.quota) return null
  const q = quota.quota
  if (typeof q.remaining === 'number') return q.remaining
  if (typeof q.total === 'number' && typeof q.used === 'number') return q.total - q.used
  if (Array.isArray(q.packs) && q.packs.length > 0) {
    return q.packs.reduce(
      (sum: number, p: any) => sum + (typeof p.remaining === 'number' ? p.remaining : 0),
      0,
    )
  }
  return null
}

async function main() {
  const apply = process.argv.includes('--apply')
  if (!acquireLock()) {
    console.log('PAUSED-RECHECK skipped=lock-held')
    return
  }
  try {
    const requireApi = createRequire(path.join(process.cwd(), 'apps/api/package.json'))
    const dotenv = await import(pathToFileURL(requireApi.resolve('dotenv')).href)
    dotenv.config({ path: path.join(process.cwd(), 'apps/api/.env') })
    const { and, eq, isNull, lt, or, sql } = await import(
      pathToFileURL(requireApi.resolve('drizzle-orm')).href
    )
    const { aiRelayAccountPool } = await import(
      pathToFileURL(requireApi.resolve('@ihui/database')).href
    )
    const { db } = await import(
      pathToFileURL(path.join(process.cwd(), 'apps/api/src/db/index.js')).href
    )
    const { getRelayAdapter } = await import(
      pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/relay-upstream-adapters.ts'))
        .href
    )
    const { decryptAccountCredentials } = await import(
      pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/relay-account-pool-service.ts'))
        .href
    )
    const { registerAllRelayAdapters } = await import(
      pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/upstream-adapters/index.ts'))
        .href
    )
    registerAllRelayAdapters()

    const before = new Date(Date.now() - RECHECK_MS)
    const rows = await db
      .select()
      .from(aiRelayAccountPool)
      .where(
        and(
          eq(aiRelayAccountPool.isEnabled, true),
          eq(aiRelayAccountPool.healthStatus, 'paused'),
          sql`${aiRelayAccountPool.extraMetadata}->>'unschedulableSource' in ('quota', 'credit')`,
          or(
            isNull(aiRelayAccountPool.healthCheckedAt),
            lt(aiRelayAccountPool.healthCheckedAt, before),
          ),
        ),
      )
      .limit(MAX_PER_ROUND)

    const proxyUrl = (process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '').trim() || undefined
    let recovered = 0
    let stillPaused = 0
    let failed = 0

    for (const row of rows) {
      const adapter = getRelayAdapter(row.providerCode)
      if (!adapter?.getQuota) {
        console.log(
          `NO-QUOTA ${row.providerCode} ${row.uid} adapter=${!!adapter} keys=${adapter ? Object.keys(adapter).slice(0, 12).join(',') : 'none'}`,
        )
        failed++
        continue
      }
      try {
        const quota = await adapter.getQuota(
          { row, credentials: decryptAccountCredentials(row) } as any,
          { proxyUrl } as any,
        )
        const remaining = quotaBalanceOf(quota)
        const now = new Date()
        if (quota.ok && remaining !== null && remaining > 0) {
          if (apply) {
            await db
              .update(aiRelayAccountPool)
              .set({
                healthStatus: 'unknown',
                tempUnschedulable: false,
                consecutiveFailures: 0,
                lastErrorMessage: null,
                healthCheckedAt: now,
                updatedAt: now,
                extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) - 'unschedulableSource' - 'paused'`,
              })
              .where(eq(aiRelayAccountPool.id, row.id))
          }
          recovered++
          console.log(
            `RECOVERED ${row.providerCode} ${row.uid} remaining=${remaining} ${apply ? 'APPLIED' : 'DRY'}`,
          )
        } else {
          if (apply) {
            await db
              .update(aiRelayAccountPool)
              .set({
                healthCheckedAt: now,
                updatedAt: now,
                lastErrorMessage: quota.ok
                  ? `paused 复检:额度仍为 ${remaining ?? '未知'}`
                  : String(quota.error ?? 'paused 复检失败').slice(0, 500),
              })
              .where(eq(aiRelayAccountPool.id, row.id))
          }
          stillPaused++
          console.log(
            `STILL-PAUSED ${row.providerCode} ${row.uid} remaining=${remaining ?? 'unknown'} ${apply ? 'APPLIED' : 'DRY'}`,
          )
        }
      } catch (e) {
        failed++
        console.log(
          `FAILED ${row.providerCode} ${row.uid} ${e instanceof Error ? e.message.slice(0, 160) : String(e).slice(0, 160)}`,
        )
      }
    }

    const line = JSON.stringify({
      at: new Date().toISOString(),
      apply,
      candidates: rows.length,
      recovered,
      stillPaused,
      failed,
    })
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true })
    fs.appendFileSync(LOG_FILE, line + '\n')
    console.log('PAUSED-RECHECK ' + line)
    await db.$client?.end?.()
  } finally {
    releaseLock()
  }
}

main().catch((e) => {
  releaseLock()
  console.error(e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
