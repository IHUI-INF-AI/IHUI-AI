// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 历史消息人民币费用快照回填(2026-12-05 立)。
 *
 * 背景:费用快照从本版起在消息落库时写入 `usageDetail.costCny`;此前的老消息没有快照,
 * 前端只能按“当前价目 × token”回退,`ai_pricing` 一调价老消息费用就跟着漂移。
 * 本脚本按每条消息的 `created_at` 找当时生效的定价行,补写:
 *   usageDetail.costCny / pricingEffectiveAt / costSource='ai_pricing'
 *
 * 安全边界:
 * - 默认 dry-run,只统计不写库;必须显式 `--apply` 才落库;
 * - 只补 `costCny` 缺失的消息,已有快照一律跳过(可重复执行);
 * - 只增三个展示字段,不动 tokens / costUsd / 积分结算 / ai_cost_records;
 * - 无有效价目、非 CNY、查询异常的消息保持原样,绝不写 0 元假账单。
 *
 * 用法(生产机,apps/api 目录):
 *   pnpm exec tsx scripts/backfill-usage-cost-snapshot.ts
 *   pnpm exec tsx scripts/backfill-usage-cost-snapshot.ts --apply
 */
import 'dotenv/config'
import postgres from 'postgres'
import { attachUsageCostSnapshot } from '../src/services/usage-cost-snapshot.js'

const APPLY = process.argv.includes('--apply')

interface Row {
  id: string
  metadata: { usageDetail?: Record<string, unknown> } & Record<string, unknown>
  created_at: Date
}

function main(): Promise<void> {
  return run()
}

async function run(): Promise<void> {
  const url = process.env.DATABASE_URL?.trim()
  if (!url) throw new Error('DATABASE_URL 未设置,拒绝回填(不猜默认值)。')
  const sql = postgres(url, { max: 2 })

  try {
    const rows = await sql<Row[]>`
      SELECT id, metadata, created_at
      FROM chat_messages
      WHERE metadata ? 'usageDetail'
        AND (metadata->'usageDetail'->>'costCny') IS NULL
        AND (metadata->'usageDetail'->>'totalTokens') IS NOT NULL
      ORDER BY created_at
    `

    const updates: Array<{ id: string; usageDetail: Record<string, unknown>; costCny: number }> = []
    const skipped: string[] = []
    for (const row of rows) {
      const usage = row.metadata?.usageDetail
      if (!usage || typeof usage !== 'object') {
        skipped.push(`${row.id}:usageDetail 非对象`)
        continue
      }
      const out = await attachUsageCostSnapshot(usage, undefined, row.created_at)
      const rec = out as Record<string, unknown> | undefined
      if (!rec || typeof rec.costCny !== 'number' || !Number.isFinite(rec.costCny)) {
        skipped.push(`${row.id}:无有效 CNY 价目`)
        continue
      }
      updates.push({ id: row.id, usageDetail: rec, costCny: rec.costCny })
    }

    const total = updates.reduce((sum, u) => sum + u.costCny, 0)
    console.log(
      JSON.stringify(
        {
          mode: APPLY ? 'apply' : 'dry-run',
          candidates: rows.length,
          updatable: updates.length,
          skipped: skipped.length,
          totalCostCny: Math.round(total * 1e6) / 1e6,
          skippedIds: skipped.slice(0, 20),
        },
        null,
        2,
      ),
    )

    if (!APPLY || updates.length === 0) return

    await sql.begin(async (tx) => {
      for (const u of updates) {
        await tx`
          UPDATE chat_messages
          SET metadata = jsonb_set(metadata, '{usageDetail}', ${tx.json(
            u.usageDetail as unknown as Parameters<typeof tx.json>[0],
          )}, false)  -- 列是 jsonb,行内 object 的静态形状比 postgres 的 JSONValue 宽;此处按 jsonb 收口
          WHERE id = ${u.id}
            AND (metadata->'usageDetail'->>'costCny') IS NULL
        `
      }
    })
    console.log(`applied=${updates.length}`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}

main().catch((e) => {
  console.error('ERR', e instanceof Error ? e.message : e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
