// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI E2E 种子重置（第二十七轮）。
 *
 * 只动隔离库 ihui_e2e 里的 POC 夹具：
 * - 清空 admin_page_spec（生产）、_draft（草稿）、_history（版本历史）、
 *   _meta（来源记录）、_events（追加审计）这些 system_configs key；
 * - 清空 e2e_gen_widget / e2e_gen_schedule / e2e_gen_shift 的 gen_table 元数据，
 *   让 E2E 每次都重新走「导入表结构」链路；
 * - 重置三张物理表的种子行。
 *
 * 用法：
 *   DATABASE_URL=postgresql://.../ihui_e2e pnpm --filter @ihui/api run reset:gen-ui-e2e
 *
 * 防呆：默认拒绝 ihui_dev / 非 ihui_e2e 库；确需本地演练时显式 E2E_ALLOW_LOCAL_DB=1。
 */
import 'dotenv/config'
import { sql } from 'drizzle-orm'
import { db } from '../src/db/index.js'

const DATABASE_URL = process.env.DATABASE_URL ?? ''
let databaseName = ''
try {
  databaseName = new URL(DATABASE_URL).pathname.replace(/^\//, '')
} catch {
  databaseName = ''
}

if (
  databaseName !== 'ihui_e2e' &&
  process.env.E2E_ALLOW_LOCAL_DB !== '1' &&
  process.env.CI !== 'true'
) {
  console.error(
    `[reset-gen-ui-e2e] 拒绝执行：当前库为 ${databaseName || '(未配置)'}，` +
      '只允许 ihui_e2e。确需本地演练请显式设置 E2E_ALLOW_LOCAL_DB=1。',
  )
  process.exit(1)
}

const FIXTURE_TABLES = ['e2e_gen_widget', 'e2e_gen_schedule', 'e2e_gen_shift'] as const

async function tableExists(table: string): Promise<boolean> {
  const result = await db.execute<{ exists: boolean }>(
    sql`SELECT to_regclass(${`public.${table}`}) IS NOT NULL AS exists`,
  )
  return Boolean(result[0]?.exists)
}

async function main(): Promise<void> {
  const deleted = await db.execute<{ key: string }>(sql`
    DELETE FROM public.system_configs
    WHERE key LIKE 'admin_page_spec%'
    RETURNING key
  `)
  console.info(`[reset-gen-ui-e2e] 已清空生成式 UI 配置 key：${deleted.length} 个`)

  for (const table of FIXTURE_TABLES) {
    if (!(await tableExists(table))) continue

    // 先删字段元数据，再删表元数据，避免留下孤儿列。
    await db.execute(sql`
      DELETE FROM public.gen_table_column
      WHERE table_id IN (
        SELECT table_id FROM public.gen_table WHERE table_name = ${table}
      )
    `)
    await db.execute(sql`DELETE FROM public.gen_table WHERE table_name = ${table}`)
    console.info(`[reset-gen-ui-e2e] 已清空 gen_table 元数据：${table}`)

    await db.execute(sql.raw(`TRUNCATE TABLE public.${table} RESTART IDENTITY`))
  }

  if (await tableExists('e2e_gen_widget')) {
    await db.execute(sql`
      INSERT INTO public.e2e_gen_widget (name, status, score, enabled, remark) VALUES
        ('周报自动汇总', 'active', 90, true, '第一行种子'),
        ('客户回访提醒', 'pending', 60, false, '第二行种子')
    `)
  }

  if (await tableExists('e2e_gen_schedule')) {
    await db.execute(sql`
      INSERT INTO public.e2e_gen_schedule (title, publish_at, remark) VALUES
        ('E2E 日程一', '2026-01-01 08:30:00', '默认时间验证'),
        ('E2E 日程二', '2026-01-02 09:00:00', '第二条种子')
    `)
  }

  if (await tableExists('e2e_gen_shift')) {
    await db.execute(sql`
      INSERT INTO public.e2e_gen_shift (title, start_time, end_time, note) VALUES
        ('E2E 早班', '08:30:00', '17:30:00', 'time 默认值验证'),
        ('E2E 晚班', '13:00:00', '21:00:00', '第二条种子')
    `)
  }

  console.info('[reset-gen-ui-e2e] 完成：配置、表元数据、三张夹具表均已回到基线。')
  process.exit(0)
}

main().catch((error) => {
  console.error('[reset-gen-ui-e2e] 失败:', error)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
