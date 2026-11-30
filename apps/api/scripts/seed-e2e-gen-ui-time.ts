// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI E2E time-only 字段 seed（幂等）。
 *
 * 为什么单独有这份数据：
 * - 第十六轮只解决了 timestamp → datetime-local；纯 `time` 列仍会被归进 date 族，
 *   默认值 `08:30:00` 落不进日期控件，新建弹窗会静默丢值。
 * - 第十七轮补 `time` 控件（step=1，保留秒），需要一张真实带 time 列和静态默认值的表，
 *   在浏览器里断言控件类型与预填值，而不是只跑生成器单测。
 * - 物理表放 ihui_e2e；`gen_table` 元数据由 E2E 的「导入并读取结构」流程建立。
 *
 * 用法：
 *   DATABASE_URL=... pnpm --filter @ihui/api run seed:e2e-gen-ui-time
 *
 * 安全：与 seed-test-users 同一套防呆，默认拒绝写入生产库 ihui_dev。
 */
import 'dotenv/config'
import { sql } from 'drizzle-orm'
import { db } from '../src/db/index.js'

const DATABASE_URL = process.env.DATABASE_URL ?? ''
let productionDb = false
try {
  productionDb = new URL(DATABASE_URL).pathname.replace(/^\//, '') === 'ihui_dev'
} catch {
  productionDb = DATABASE_URL.includes('ihui_dev')
}
if (productionDb && process.env.CI !== 'true' && process.env.E2E_ALLOW_LOCAL_DB !== '1') {
  console.error(
    '[seed-e2e-gen-ui-time] 拒绝执行：DATABASE_URL 指向生产库 ihui_dev。' +
      '请显式指向隔离库（如 ihui_e2e）。',
  )
  process.exit(1)
}

async function main(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.e2e_gen_shift (
      id serial PRIMARY KEY,
      title varchar(120) NOT NULL,
      start_time time without time zone DEFAULT '08:30:00'::time without time zone,
      end_time time without time zone DEFAULT '17:30:00'::time without time zone,
      note text,
      created_at timestamp with time zone NOT NULL DEFAULT now()
    )
  `)

  // 表里已有行就保留（E2E 可能刚在浏览器里新建过），只补空表。
  const countResult = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM public.e2e_gen_shift
  `)
  const count = Number(countResult[0]?.count ?? 0)
  if (count === 0) {
    await db.execute(sql`
      INSERT INTO public.e2e_gen_shift (title, start_time, end_time, note) VALUES
        ('E2E 早班', '08:30:00', '17:30:00', 'time 默认值验证'),
        ('E2E 晚班', '13:00:00', '21:00:00', '第二条种子')
    `)
  }

  console.info(
    `[seed-e2e-gen-ui-time] 完成：e2e_gen_shift 现有 ${Math.max(count, 2)} 行` +
      '（默认值 start_time=08:30:00 / end_time=17:30:00）',
  )
  process.exit(0)
}

main().catch((error) => {
  console.error('[seed-e2e-gen-ui-time] 失败:', error)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
