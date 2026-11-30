// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI E2E 时间字段 seed（幂等）。
 *
 * 为什么单独有这份数据：
 * - 第十六轮把 timestamp 字段从 `date` 控件升级为 `datetime-local`，并把 DB 静态默认值
 *   `2026-01-01 08:30:00` 归一成 `2026-01-01T08:30` 预填。只跑生成器单测证明不了
 *   「浏览器打开新建弹窗时真实看到这个值」，所以需要一张带静态 timestamp 默认值的表。
 * - 物理表放 ihui_e2e；`gen_table` 元数据由 E2E 的「导入并读取结构」流程建立，
 *   本脚本只保证物理表和两行种子存在，不写生成式 UI 元数据。
 *
 * 用法：
 *   DATABASE_URL=... pnpm --filter @ihui/api run seed:e2e-gen-ui-datetime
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
    '[seed-e2e-gen-ui-datetime] 拒绝执行：DATABASE_URL 指向生产库 ihui_dev。' +
      '请显式指向隔离库（如 ihui_e2e）。',
  )
  process.exit(1)
}

async function main(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS public.e2e_gen_schedule (
      id serial PRIMARY KEY,
      title varchar(120) NOT NULL,
      publish_at timestamp without time zone DEFAULT '2026-01-01 08:30:00'::timestamp without time zone,
      remark text,
      created_at timestamp with time zone NOT NULL DEFAULT now()
    )
  `)

  // 表里已有行就保留（E2E 可能刚在浏览器里新建过），只补空表。
  const countResult = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM public.e2e_gen_schedule
  `)
  const count = Number(countResult[0]?.count ?? 0)
  if (count === 0) {
    await db.execute(sql`
      INSERT INTO public.e2e_gen_schedule (title, publish_at, remark) VALUES
        ('E2E 日程一', '2026-01-01 08:30:00', '默认时间验证'),
        ('E2E 日程二', '2026-01-02 09:00:00', '第二条种子')
    `)
  }

  console.info(
    `[seed-e2e-gen-ui-datetime] 完成：e2e_gen_schedule 现有 ${Math.max(count, 2)} 行` +
      '（默认值 publish_at=2026-01-01 08:30:00）',
  )
  process.exit(0)
}

main().catch((error) => {
  console.error('[seed-e2e-gen-ui-datetime] 失败:', error)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
