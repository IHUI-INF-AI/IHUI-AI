// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 卡片族金额/数字缩写只有一个出口 —— `@ihui/shared/utils/format`。
 *
 * 病根(2026-12-13 实测):AgentCard / CourseCard / VipCard 三张卡片各抄了一份
 *   `if (!Number.isFinite(cents) || cents < 0) return '¥0.00'; return `¥${formatPrice(cents)}``
 * 一字不差三份;AgentCard / CourseCard 又各抄一份 `formatCount`(`1.2w` / `1.2k` 口径)。
 *
 * 为什么要收:符号位置与非法值兜底属**展示口径**,散在三处必然漂 —— 只要有一处忘了
 * 判负数,用户就会看到 `¥-0.01`;而 `w/k` 与 `万/亿` 是两套口径,谁在哪个屏用没有据可查。
 * 收口后 `¥` 前缀只在 formatPriceCny 一处,缩写只在 formatCompactCount 一处,
 * 分转元仍只走 formatPrice(与守门 R15 同向)。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  formatCompactCount,
  formatPriceCny,
  formatYuanAmount,
  formatYuanCny,
  formatYuanOrFree,
} from '../../../packages/shared/src/utils/format'
import {
  formatDateByTemplateRaw,
  formatDateYmd,
  formatDateTimeYmdHm,
  formatLocalDateTime,
} from '../../../packages/shared/src/utils/date-utils'

const APP_SRC = resolve(__dirname, '../../../packages/app/src')
const RN_SRC = resolve(__dirname, '../src')

const readApp = (rel: string) => readFileSync(resolve(APP_SRC, rel), 'utf8')

/** 递归取源码文件(跳过测试与快照)。 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue
      walk(full, out)
      continue
    }
    if (/\.(ts|tsx)$/.test(name) && !/\.(test|spec)\./.test(name)) out.push(full)
  }
  return out
}

describe('卡片金额 / 数字缩写 / 单一出口', () => {
  it('三张卡片都从共享 format 取,不再自带 formatPrice / formatCount', () => {
    for (const rel of [
      'features/cards/AgentCard.tsx',
      'features/cards/CourseCard.tsx',
      'features/cards/VipCard.tsx',
    ]) {
      const src = readApp(rel)
      expect(src, rel).toMatch(/from '@ihui\/shared\/utils\/format'/)
      expect(src, rel).not.toMatch(/function formatPrice\s*\(/)
      expect(src, rel).not.toMatch(/function formatCount\s*\(/)
      expect(src, rel).toContain('formatPriceCny(')
    }
  })

  it('共享实现:分转元带符号、非法值与负数一律 ¥0.00', () => {
    expect(formatPriceCny(12345)).toBe('¥123.45')
    expect(formatPriceCny(0)).toBe('¥0.00')
    expect(formatPriceCny(-1)).toBe('¥0.00')
    expect(formatPriceCny(Number.NaN)).toBe('¥0.00')
    expect(formatPriceCny(Number.POSITIVE_INFINITY)).toBe('¥0.00')
  })

  it('共享实现:缩写口径固定为 w / k,负值与非法值回落 0', () => {
    expect(formatCompactCount(999)).toBe('999')
    expect(formatCompactCount(1200)).toBe('1.2k')
    expect(formatCompactCount(12000)).toBe('1.2w')
    expect(formatCompactCount(-5)).toBe('0')
    expect(formatCompactCount(Number.NaN)).toBe('0')
  })

  it('四屏的"日期只到天"六行包装已收敛到 formatDateYmd', () => {
    for (const rel of [
      'features/ai-workspace/AiWorkspaceProjectScreen.tsx',
      'features/knowledge-base/KnowledgeEntryReadingScreen.tsx',
      'features/news/NewsArticleScreen.tsx',
      'features/news/NewsCategoryScreen.tsx',
    ]) {
      const src = readApp(rel)
      expect(src, rel).not.toMatch(/function formatDate\s*\(/)
      expect(src, rel).toContain('formatDateYmd(')
      expect(src, rel).not.toContain('formatDateByTemplate')
    }
    expect(formatDateYmd('2026-12-13T10:00:00+08:00')).toBe('2026-12-13')
    expect(formatDateYmd(null)).toBe('-')
    expect(formatDateYmd('')).toBe('-')
    expect(formatDateYmd('not-a-date')).toBe('-')
  })

  it('时间到分的四屏包装已收敛到 formatDateTimeYmdHm,兜底符各自保留', () => {
    const cases: Array<[string, string, string]> = [
      ['features/ai-world/AiWorldDetailScreen.tsx', 'formatDateTimeYmdHm(iso)', 'iso: string'],
      [
        'features/patrol/PatrolScreen.tsx',
        "formatDateTimeYmdHm(value, '—')",
        'value: string | null | undefined',
      ],
    ]
    for (const [rel, call, argType] of cases) {
      const src = readApp(rel)
      expect(src, rel).not.toMatch(/function formatDateTime\s*\(/)
      expect(src, rel).toContain(call)
      expect(src, rel).not.toContain('formatDateByTemplate')
      expect(src, rel).toContain(argType)
    }
    for (const rel of ['screens/AutomationsScreen.tsx']) {
      const src = readFileSync(resolve(RN_SRC, rel), 'utf8')
      expect(src, rel).not.toMatch(/function formatDateTime\s*\(/)
      expect(src, rel).toContain('formatDateTimeYmdHm(')
    }
    // 2026-12-13 端内巡逻屏已收成宿主壳(渲染与格式化都在共享屏 features/patrol/PatrolScreen.tsx,
    // 上面 cases 已钉住那份实现) ⇒ 壳这一层只守"不得再自己写一份"。
    {
      const src = readFileSync(resolve(RN_SRC, 'screens/PatrolScreen.tsx'), 'utf8')
      expect(src, 'screens/PatrolScreen.tsx 壳里又出现本地 formatDateTime').not.toMatch(
        /function formatDateTime\s*\(/,
      )
    }
    expect(formatDateTimeYmdHm('2026-12-13T10:05:00+08:00')).toBe('2026-12-13 10:05')
    expect(formatDateTimeYmdHm(null)).toBe('-')
    expect(formatDateTimeYmdHm('', '—')).toBe('—')
    expect(formatDateTimeYmdHm('not-a-date', '—')).toBe('—')
    // 与 formatDateYmd 同一条固定模板口径,不随 locale 变成斜杠形态
    expect(formatDateTimeYmdHm('2026-12-13T10:05:00+08:00')).not.toContain('/')
  })

  it('UserInfoCard 不再自带第四份 Intl 版 formatDateTime', () => {
    const src = readFileSync(resolve(RN_SRC, 'components/UserInfoCard.tsx'), 'utf8')
    expect(src).not.toMatch(/function formatDateTime\s*\(/)
    expect(src).toContain("from '../lib/format-date'")
    expect(src).not.toContain('getCurrentLocale')
  })

  it('五屏"跟随语言的日期+时分"已收敛到 formatLocalDateTime', () => {
    const appScreens = ['features/devices/DevicesScreen.tsx']
    const rnScreens = [
      'screens/ConnectedAccountsScreen.tsx',
      'screens/DataRightsScreen.tsx',
      'screens/SecurityCenterScreen.tsx',
    ]
    for (const rel of appScreens) {
      const src = readApp(rel)
      expect(src, rel).not.toMatch(/function fmt\s*\(/)
      expect(src, rel).toContain('formatLocalDateTime(')
    }
    for (const rel of rnScreens) {
      const src = readFileSync(resolve(RN_SRC, rel), 'utf8')
      expect(src, rel).not.toMatch(/function fmt\s*\(/)
      expect(src, rel).toContain('formatLocalDateTime(')
    }
    // 端内设备屏壳:格式化随共享屏走,壳里只守"不得再写一份 fmt"
    {
      const src = readFileSync(resolve(RN_SRC, 'screens/DevicesScreen.tsx'), 'utf8')
      expect(src, 'screens/DevicesScreen.tsx 壳里又出现本地 fmt').not.toMatch(/function fmt\s*\(/)
    }
    // 三处不能顺手改成共享 formatDate:那个带秒、锁 Asia/Shanghai、且 hour12:false
    expect(formatLocalDateTime('2026-12-13T10:05:00+08:00', 'zh-CN')).not.toMatch(
      /\d{2}:\d{2}:\d{2}/,
    )
    expect(formatLocalDateTime('2026-12-13T10:05:00+08:00', 'en-US')).toMatch(/AM|PM/i)
    expect(formatLocalDateTime(null, 'zh-CN')).toBe('—')
    expect(formatLocalDateTime('not-a-date', 'zh-CN')).toBe('not-a-date')
  })

  it('端内与共享包不许再把这两份口径抄回去', () => {
    const offenders: string[] = []
    for (const file of [...walk(APP_SRC), ...walk(RN_SRC)]) {
      const src = readFileSync(file, 'utf8')
      // 本地再写一份 w/k 缩写
      if (/toFixed\(1\)\}\s*[wk]/.test(src)) offenders.push(`${file} (本地 w/k 缩写)`)
      // 本地把 ¥ 与 formatPrice 拼一遍(符号口径第二出口)
      if (/`¥\$\{formatPrice\(/.test(src)) offenders.push(`${file} (本地拼 ¥ 前缀)`)
    }
    expect(offenders).toEqual([])
  })
})

/**
 * 模板日期「非法回显原串」族(第 27 笔收编)。
 *
 * 守的是什么:VipCard / MyComments / MyResources / TagDetail 四屏各抄一份五行包装 ——
 * `new Date(iso)`;`Number.isNaN(getTime())` 就 `return iso`;否则 `formatDateByTemplate`。
 * 前三屏模板 `YYYY-MM-DD`,TagDetail 是 `MM-DD`。
 *
 * 与 formatDateYmd(非法 → '-')是两个出口而不是一个开关:前者说"这里没有可展示的日期",
 * 后者说"后端给了这个值但它不是合法日期,让你看见它"。并成一个布尔参数,读代码的人
 * 无法从名字判断是哪种语义。
 */
describe('模板日期「非法回显原串」单一出口', () => {
  const RAW_FAMILY = [
    'features/cards/VipCard.tsx',
    'features/student/MyCommentsScreen.tsx',
    'features/student/MyResourcesScreen.tsx',
    'features/tags/TagDetailScreen.tsx',
  ]

  it('四屏都不再有本地 formatDate 包装', () => {
    for (const rel of RAW_FAMILY) {
      const src = readApp(rel)
      expect(src, `${rel} 不应再定义 formatDate(iso)`).not.toMatch(
        /^function formatDate\(iso: string\)/m,
      )
      expect(src, `${rel} 应取 formatDateByTemplateRaw`).toContain('formatDateByTemplateRaw(')
    }
  })

  it('合法输入按模板出串,非法输入回显原串', () => {
    // 用带显式偏移的 ISO,避免本机时区影响
    expect(formatDateByTemplateRaw('2026-12-13T10:05:00+08:00', 'YYYY-MM-DD')).toBe('2026-12-13')
    expect(formatDateByTemplateRaw('2026-12-13T10:05:00+08:00', 'MM-DD')).toBe('12-13')
    for (const bad of ['', 'not-a-date', '2026-13-45']) {
      expect(formatDateByTemplateRaw(bad, 'YYYY-MM-DD')).toBe(bad)
    }
    expect(formatDateByTemplateRaw(null, 'MM-DD')).toBe('')
    expect(formatDateByTemplateRaw(undefined, 'MM-DD')).toBe('')
  })

  it('与 formatDateYmd 的分工没被抹平:同一个非法值两种展示语义', () => {
    expect(formatDateByTemplateRaw('not-a-date', 'YYYY-MM-DD')).toBe('not-a-date')
    expect(formatDateYmd('not-a-date')).toBe('-')
  })
})

/**
 * 课程价签族(第 28 笔收编)。
 *
 * 守的是什么:CourseTabScreen 与 MoreCourseScreen 各写一份
 * `if (isFree || price <= 0) return '免费'; return `¥${price.toFixed(2)}``,逐字相同。
 * 两屏都收 `t`,却都把中文「免费」写死 —— 英文用户会看到「¥199.00 / 免费」混排。
 *
 * 与 formatPriceCny 的分工是本族最容易被误合的一点:**那个收「分」,这个收「元」**。
 * 把元当分传,199 元的课会显示成 ¥1.99。
 */
describe('课程价签单一出口', () => {
  const PRICE_SCREENS = [
    'features/course-tab/CourseTabScreen.tsx',
    'features/more-course/MoreCourseScreen.tsx',
  ]

  it('两屏都不再自造价签函数,免费文案改由 t 传入', () => {
    for (const rel of PRICE_SCREENS) {
      const src = readApp(rel)
      expect(src, `${rel} 不应再定义 formatPrice(price, isFree)`).not.toMatch(
        /^function formatPrice\(price: number, isFree: boolean\)/m,
      )
      expect(src, `${rel} 应取共享 formatYuanOrFree`).toContain('formatYuanOrFree(')
      expect(src, `${rel} 免费文案应走 t('common.free')`).toContain("t('common.free')")
    }
  })

  it('元价签口径:免费/0/非法值走调用方文案,其余两位小数', () => {
    expect(formatYuanOrFree(199, true, '免费')).toBe('免费')
    expect(formatYuanOrFree(0, false, '免费')).toBe('免费')
    expect(formatYuanOrFree(-1, false, '免费')).toBe('免费')
    // NaN / Infinity 不印成 ¥NaN
    expect(formatYuanOrFree(Number.NaN, false, '免费')).toBe('免费')
    expect(formatYuanOrFree(Number.POSITIVE_INFINITY, false, '免费')).toBe('免费')
    expect(formatYuanOrFree(199, false, '免费')).toBe('¥199.00')
    expect(formatYuanOrFree(9.9, false, 'Free')).toBe('¥9.90')
  })

  it('分/元两个口径没被互换:同一数字两个函数给出不同量级', () => {
    expect(formatPriceCny(19900)).toBe('¥199.00')
    expect(formatYuanOrFree(19900, false, '免费')).toBe('¥19900.00')
  })
})

/**
 * 千元价签族(第 31 笔收编)。
 *
 * 两个购买弹层各写一份逐字相同的 formatYuan:
 *   if (!Number.isFinite(price)) return '0'
 *   return price % 1 === 0 ? String(price) : price.toFixed(2)
 * 「整元不补零、带角分补两位」是价签口径(¥199 比 ¥199.00 省半行),
 * 但 ConfirmPurchasePopUp 同时还自带一份 formatPrice(元 → ¥199.00),
 * 同一份元价两个函数,口径迟早漂。
 */
describe('千元价签单一出口', () => {
  const PAY_POPUPS = ['components/ConfirmPurchasePopUp.tsx', 'components/HandPlatePops.tsx']

  it('两个购买弹层都不再自造 formatYuan / formatPrice', () => {
    for (const rel of PAY_POPUPS) {
      const src = readFileSync(resolve(RN_SRC, rel), 'utf8')
      expect(src, `${rel} 不应再定义 formatYuan`).not.toMatch(/^function formatYuan\(/m)
      expect(src, `${rel} 不应再定义 formatPrice`).not.toMatch(/^function formatPrice\(/m)
      expect(src, `${rel} 应取共享出口`).toContain('@ihui/shared/utils/format')
    }
  })

  it('整元省零口径:整数原样、带角分两位、非法值给纯数字 0', () => {
    expect(formatYuanAmount(199)).toBe('199')
    expect(formatYuanAmount(199.5)).toBe('199.50')
    expect(formatYuanAmount(0)).toBe('0')
    // 不给 ¥NaN —— 调用方自己拼 ¥,拿到纯数字串才安全
    expect(formatYuanAmount(Number.NaN)).toBe('0')
    expect(formatYuanAmount(Number.POSITIVE_INFINITY)).toBe('0')
  })

  it('元/分两个 ¥ 出口没被互换', () => {
    expect(formatYuanCny(199)).toBe('¥199.00')
    expect(formatYuanCny(199.5)).toBe('¥199.50')
    expect(formatYuanCny(Number.NaN)).toBe('¥0.00')
    expect(formatYuanCny(-1)).toBe('¥0.00')
    // 同一个数字:元口径 → ¥199.00,分口径 → ¥1.99
    expect(formatYuanCny(199)).toBe('¥199.00')
    expect(formatPriceCny(199)).toBe('¥1.99')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
