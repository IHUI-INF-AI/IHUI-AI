// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import postgres from 'postgres'
import { clipTitleChars, plainTitleText } from '@ihui/shared'

/**
 * 占位标题回填(2026-12-13 立)。
 *
 * 背景(实测):侧栏 59 条会话里 33 条标题都是「新对话」，创建时间全在
 * 2026-11-07 → 2026-12-02 之间 —— 早于前端 first-turn auto-title 真正生效的时点
 * (2026-12-04 之后的会话标题都正常)。这些历史会话没有任何后续机制会再改标题，
 * 于是侧栏永久一排同名，用户无法辨认。
 *
 * 修法:对 title 仍为 schema 默认「新对话」的会话，取该会话首条用户消息，
 * 走与 auto-title 同一份净化规则(plainTitleText + clipTitleChars，§0.6 单一真相源)
 * 截成 ≤24 字作标题；用户手动改过名(metadata.titleSource='manual')一律跳过，
 * 没有任何用户消息的空会话也跳过(保留「新对话」，等它真有内容时由 auto-title 接管)。
 *
 * 用法(默认 dry-run，只报数不写):
 *   DATABASE_URL=... pnpm --filter @ihui/api exec tsx scripts/backfill-placeholder-titles.ts
 *   DATABASE_URL=... pnpm --filter @ihui/api exec tsx scripts/backfill-placeholder-titles.ts --apply
 * 连库串只从 DATABASE_URL 取，不打印、不落日志。
 */

const APPLY = process.argv.includes('--apply')
/** 与 conversation-title.ts 的 TITLE_MAX_CHARS 同档 */
const TITLE_MAX_CHARS = 24
/** chat_conversations.title 的 schema 默认值 */
const DEFAULT_TITLE = '新对话'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('[backfill-title] 未判定: 缺少 DATABASE_URL(本脚本不读 .env，连库串由调用方注入)')
  process.exit(2)
}

const sql = postgres(url, { max: 1 })

interface Row {
  id: string
  metadata: Record<string, unknown> | null
  first_user: string | null
}

const rows = await sql<Row[]>`
  select c.id,
         c.metadata,
         (select m.content from chat_messages m
            where m.conversation_id = c.id and m.role = 'user'
              and coalesce(m.content, '') <> ''
            order by m.created_at asc limit 1) as first_user
  from chat_conversations c
  where c.title = ${DEFAULT_TITLE}
  order by c.created_at desc`

interface Plan {
  id: string
  after: string
  metadata: Record<string, unknown>
}

const plans: Plan[] = []
let skippedManual = 0
let skippedEmpty = 0

for (const row of rows) {
  const meta = (row.metadata ?? {}) as Record<string, unknown>
  if (meta.titleSource === 'manual') {
    skippedManual++
    continue
  }
  const source = String(row.first_user ?? '').trim()
  if (!source) {
    skippedEmpty++
    continue
  }
  const cleaned = plainTitleText(source)
  const after = cleaned ? clipTitleChars(cleaned, TITLE_MAX_CHARS) : ''
  if (!after || after === DEFAULT_TITLE) {
    skippedEmpty++
    continue
  }
  plans.push({
    id: row.id,
    after,
    metadata: { ...meta, titleSource: 'backfill', backfilledAt: new Date().toISOString() },
  })
}

console.log(
  `[backfill-title] 占位标题 ${rows.length} 条，可回填 ${plans.length} 条` +
    `（跳过手动改名 ${skippedManual}、无可用首条消息 ${skippedEmpty}）`,
)
for (const p of plans) console.log(` - ${p.id}  ${DEFAULT_TITLE} -> ${p.after}`)

if (!APPLY) {
  console.log('[backfill-title] DRY-RUN（加 --apply 才写）')
  await sql.end()
  process.exit(0)
}

let done = 0
for (const p of plans) {
  const r = await sql`
    update chat_conversations
       set title = ${p.after},
           metadata = ${sql.json(p.metadata as Parameters<typeof sql.json>[0])},
           updated_at = now()
     where id = ${p.id} and title = ${DEFAULT_TITLE}`
  if (r.count > 0) done++
}
console.log(`[backfill-title] 已写入 ${done} 条`)

await sql.end()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
