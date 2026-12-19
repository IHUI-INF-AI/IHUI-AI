// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池单账号强制换票（2026-12-08）。
 *
 * 用途：管理面/排障时对指定 pool id 立即走一次 refreshOne，不等待巡检窗口。
 * 换票仍走调度器同一把账号级锁 + token_journal WAL，不产生第二个轮换者。
 *
 * 用法（在仓库根执行）：
 *   pnpm --filter @ihui/api exec tsx scripts/relay-refresh-account.ts -- --id <uuid> [--id <uuid>]
 *
 * 退出码：0 至少一条刷新成功；1 全部失败；2 参数/依赖错误。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

async function main(): Promise<number> {
  const ids: string[] = []
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--id' && argv[i + 1]) {
      ids.push(argv[i + 1]!)
      i++
    }
  }
  if (ids.length === 0) {
    console.error('缺少 --id <pool uuid>')
    return 2
  }

  const requireApi = createRequire(path.join(process.cwd(), 'apps/api/package.json'))
  const dotenv = await import(pathToFileURL(requireApi.resolve('dotenv')).href)
  dotenv.config({ path: path.join(process.cwd(), 'apps/api/.env') })

  const { eq } = await import(pathToFileURL(requireApi.resolve('drizzle-orm')).href)
  const { aiRelayAccountPool } = await import(
    pathToFileURL(requireApi.resolve('@ihui/database')).href
  )
  const { db } = await import(
    pathToFileURL(path.join(process.cwd(), 'apps/api/src/db/index.js')).href
  )
  const { registerAllRelayAdapters } = await import(
    pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/upstream-adapters/index.ts')).href
  )
  const { refreshOne } = await import(
    pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/relay-account-pool-scheduler.ts')).href
  )
  registerAllRelayAdapters()

  let okCount = 0
  for (const id of ids) {
    const rows = await db
      .select()
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, id))
      .limit(1)
    const row = rows[0]
    if (!row) {
      console.error(`[refresh-account] not-found id=${id}`)
      continue
    }
    const before = {
      provider: row.providerCode,
      name: row.name,
      credVersion: row.credVersion,
      tokenExpiresAt: row.tokenExpiresAt?.toISOString() ?? null,
    }
    const ok = await refreshOne(row)
    if (ok) okCount++
    console.log(
      JSON.stringify({
        id,
        ok,
        before,
        after: {
          credVersion: row.credVersion,
          tokenExpiresAt: row.tokenExpiresAt?.toISOString() ?? null,
          healthStatus: row.healthStatus,
          lastRefreshAt: row.lastRefreshAt?.toISOString() ?? null,
        },
      }),
    )
  }
  return okCount > 0 ? 0 : 1
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error('[refresh-account] fatal', errorMessage(e))
    process.exit(2)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
