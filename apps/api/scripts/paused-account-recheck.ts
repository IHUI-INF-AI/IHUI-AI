// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import os from 'node:os'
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
const LOCK_FILE = path.join(os.tmpdir(), 'ihui-paused-recheck.lock')
const LOG_FILE = path.join(process.cwd(), '.ihui-agent', 'state', 'paused-recheck.jsonl')
const RECHECK_MS = 30 * 60 * 1000
const MAX_PER_ROUND = 10

function acquireLock(): boolean {
  fs.mkdirSync(path.dirname(LOCK_FILE), { recursive: true })
  try {
    const stat = fs.statSync(LOCK_FILE)
    // 旧实现只看 mtime:进程被超时杀掉后锁会留 10 分钟,下一轮只能干等。
    // 先看锁里的 pid 是否还活着;死者立即收尸,活者才按 10 分钟窗口退避。
    const pid = Number(fs.readFileSync(LOCK_FILE, 'utf8').trim())
    let alive = false
    if (Number.isInteger(pid) && pid > 0) {
      try {
        process.kill(pid, 0)
        alive = true
      } catch {
        alive = false
      }
    }
    if (alive && Date.now() - stat.mtimeMs < 10 * 60 * 1000) return false
    fs.unlinkSync(LOCK_FILE)
  } catch {
    /* no lock / 已被上一轮释放 */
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
    // 判据单源:分类与额度读数一律取调度器导出的那一份,脚本不另写第二份(§0.6)。
    const { pausedKindOf, quotaBalanceOf } = await import(
      pathToFileURL(
        path.join(process.cwd(), 'apps/api/src/services/relay-account-pool-scheduler.ts'),
      ).href
    )
    registerAllRelayAdapters()

    // 先分类:把「额度/票型耗尽」的 down 行迁到 paused,再对 paused 行做额度复检。
    let classifiedDown = 0
    if (process.argv.includes('--classify-down')) {
      const downRows = await db
        .select()
        .from(aiRelayAccountPool)
        .where(
          and(
            eq(aiRelayAccountPool.isEnabled, true),
            eq(aiRelayAccountPool.healthStatus, 'down'),
          ),
        )
        .limit(50)
      for (const row of downRows) {
        const source = pausedKindOf(row.providerCode, null, row.lastErrorMessage ?? '')
        if (!source) continue
        if (apply) {
          const now = new Date()
          await db
            .update(aiRelayAccountPool)
            .set({
              healthStatus: 'paused',
              tempUnschedulable: true,
              refreshFailureCount: 0,
              consecutiveFailures: 0,
              healthCheckedAt: null,
              updatedAt: now,
              extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('unschedulableSource', ${source}::text, 'paused', true)`,
            })
            .where(
              and(
                eq(aiRelayAccountPool.id, row.id),
                eq(aiRelayAccountPool.healthStatus, 'down'),
              ),
            )
        }
        classifiedDown++
        console.log(
          `CLASSIFIED-DOWN ${row.providerCode} ${row.uid} source=${source} reason=${String(row.lastErrorMessage ?? '').slice(0, 120)} ${apply ? 'APPLIED' : 'DRY'}`,
        )
      }
    }

    const before = new Date(Date.now() - RECHECK_MS)
    const rows = await db
      .select()
      .from(aiRelayAccountPool)
      .where(
        and(
          eq(aiRelayAccountPool.isEnabled, true),
          // 不只认 healthStatus='paused':人工/巡检写下的 429 行常是 healthy+temp=true,
          // 但只要显式登记了 quota/credit 来源,就属于"额度暂停",必须参与复检。
          eq(aiRelayAccountPool.tempUnschedulable, true),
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
      classifiedDown,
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

// 只在被直接执行时跑主流程:被测试 import 时不得连库、不得抢锁。
const invokedDirectly =
  typeof process.argv[1] === 'string' && process.argv[1].replace(/\\/g, '/').endsWith('paused-account-recheck.ts')
if (invokedDirectly) {
  main().catch((e) => {
    releaseLock()
    console.error(e)
    process.exit(1)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
