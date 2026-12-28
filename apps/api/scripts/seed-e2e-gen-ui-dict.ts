// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI E2E 字典 seed（幂等）。
 *
 * 为什么单独有这份数据：
 * - 第十四轮的 `status/active/启用`、`status/paused/暂停` 是手工写进 ihui_e2e 的，
 *   新环境重建库后 gen-ui E2E 就没有字典可映射，等于「本地能跑、CI 不能跑」。
 * - 这里用表名限定的 dictType（e2e_gen_widget_status），既避开生产 sys_* 的通用 status，
 *   又能让 `tableName_columnName` 自动推断命中，E2E 不依赖手工 SQL。
 *
 * 用法：
 *   DATABASE_URL=... pnpm --filter @ihui/api run seed:e2e-gen-ui-dict
 *
 * 安全：与 seed-test-users 同一套防呆，默认拒绝写入生产库 ihui_dev。
 */
import 'dotenv/config'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import { sysDictData, sysDictTypes } from '@ihui/database'

const DATABASE_URL = process.env.DATABASE_URL ?? ''
let productionDb = false
try {
  productionDb = new URL(DATABASE_URL).pathname.replace(/^\//, '') === 'ihui_dev'
} catch {
  productionDb = DATABASE_URL.includes('ihui_dev')
}
if (productionDb && process.env.CI !== 'true' && process.env.E2E_ALLOW_LOCAL_DB !== '1') {
  console.error(
    '[seed-e2e-gen-ui-dict] 拒绝执行：DATABASE_URL 指向生产库 ihui_dev。' +
      '请显式指向隔离库（如 ihui_e2e）。',
  )
  process.exit(1)
}

interface DictDefinition {
  dictName: string
  dictType: string
  items: Array<{ value: string; label: string; sort: number }>
}

const DICTS: DictDefinition[] = [
  {
    dictName: 'E2E 组件状态',
    dictType: 'e2e_gen_widget_status',
    items: [
      { value: 'active', label: '启用', sort: 1 },
      { value: 'paused', label: '暂停', sort: 2 },
    ],
  },
  {
    // 第二轮字典：与自动推断的 e2e_gen_widget_status 同值不同文案，用来验证
    // 「管理台显式选择 dict_type 确实覆盖自动推断」，而不是碰巧命中。
    dictName: 'E2E 组件状态（显式覆盖）',
    dictType: 'e2e_gen_widget_status_alt',
    items: [
      { value: 'active', label: '使用中', sort: 1 },
      { value: 'paused', label: '已暂停', sort: 2 },
    ],
  },
]

async function upsertDict(definition: DictDefinition): Promise<void> {
  const [existingType] = await db
    .select({ dictId: sysDictTypes.dictId })
    .from(sysDictTypes)
    .where(eq(sysDictTypes.dictType, definition.dictType))
    .limit(1)

  if (existingType) {
    await db
      .update(sysDictTypes)
      .set({
        dictName: definition.dictName,
        status: '0',
        updateBy: 'seed-e2e-gen-ui-dict',
        updatedAt: new Date(),
      })
      .where(eq(sysDictTypes.dictId, existingType.dictId))
  } else {
    await db.insert(sysDictTypes).values({
      dictName: definition.dictName,
      dictType: definition.dictType,
      status: '0',
      createBy: 'seed-e2e-gen-ui-dict',
    })
  }

  for (const item of definition.items) {
    const [existingItem] = await db
      .select({ dictCode: sysDictData.dictCode })
      .from(sysDictData)
      .where(
        and(eq(sysDictData.dictType, definition.dictType), eq(sysDictData.dictValue, item.value)),
      )
      .limit(1)

    if (existingItem) {
      await db
        .update(sysDictData)
        .set({
          dictLabel: item.label,
          dictSort: item.sort,
          status: '0',
          updateBy: 'seed-e2e-gen-ui-dict',
          updatedAt: new Date(),
        })
        .where(eq(sysDictData.dictCode, existingItem.dictCode))
    } else {
      await db.insert(sysDictData).values({
        dictSort: item.sort,
        dictLabel: item.label,
        dictValue: item.value,
        dictType: definition.dictType,
        status: '0',
        createBy: 'seed-e2e-gen-ui-dict',
      })
    }
  }
}

async function main(): Promise<void> {
  for (const definition of DICTS) {
    await upsertDict(definition)
    console.log(`[seed-e2e-gen-ui-dict] ${definition.dictType}: ${definition.items.length} 项`)
  }
  console.log('[seed-e2e-gen-ui-dict] 完成')
}

main().catch((error) => {
  console.error('[seed-e2e-gen-ui-dict] 失败', error)
  process.exitCode = 1
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
