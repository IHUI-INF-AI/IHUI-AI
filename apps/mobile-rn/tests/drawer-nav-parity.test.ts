// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DRAWER_AUTOMATION_ITEM,
  DRAWER_HOME_ITEM,
  DRAWER_MAIN_ITEMS,
  DRAWER_NAV_GROUPS,
  DRAWER_NAV_HUBS,
  DRAWER_NAV_SECTIONS,
  DRAWER_SCAN_ITEM,
  type DrawerNavItem,
} from '../src/navigation/drawer-nav'
import { DRAWER_TAB_TO_RN_TAB } from '../src/navigation/tab-utils'

/**
 * 抽屉导航单源的**结构锁**(2026-10-20 立)。
 *
 * 立因:RN 抽屉与 web 侧边栏此前各写一份清单,漂移到"两端差距太大"才被发现。
 * 迁出单源(`navigation/drawer-nav.ts`)只解决了"只有一份",没解决"这份会不会烂":
 *  - 填一个不存在的 i18n 键 → 抽屉显示裸 key(不报错、只有用户看得见);
 *  - 填一个未注册的路由名 → 点击即崩(RN navigate 到未注册屏);
 *  - 同一路由登记两次 → 双条目 / React key 冲突(web nav-data 里已有同型病的注记)。
 * 这三种都不是类型错误,tsc 一律放行,只能靠本锁钉住。
 *
 * 判据全部读**真源**(五语言包 + RootNavigator 源码),不复制清单 —— 复制即漂移。
 */

const APP = process.cwd()
const I18N_DIR = join(APP, '../../packages/i18n/messages/mobile-rn')
// 运行时是 shared ⊕ mobile-rn 深合并(见 src/i18n/index.tsx),判据必须同口径:
// 只查端包会把 `nav.home` / `help.title` 这类住在 shared 的键误报成缺键。
const SHARED_DIR = join(APP, '../../packages/i18n/messages/shared')
const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW'] as const

function flatten(items: readonly DrawerNavItem[]): DrawerNavItem[] {
  return items.flatMap((item) => [item, ...(item.children ? flatten(item.children) : [])])
}

/**
 * 抽屉里实际会渲染出来的行(2026-12-08 收敛后):
 * 「更多」只在抽屉这一层留八行,组内条目全部落到域内清单(DRAWER_NAV_HUBS);
 * 所以判活面 = 八行 + 热门组 + 首页/快捷区 + 各域条目。
 */
const hubItems = Object.entries(DRAWER_NAV_HUBS).flatMap(([domain, hub]) =>
  hub.items.map((item) => ({ ...item, where: `域:${domain}` })),
)
const hotItems = (DRAWER_NAV_GROUPS.find((group) => group.key === 'hot')?.items ?? []).flatMap(
  (item) => [item],
)
const sectionRouteItems: DrawerNavItem[] = DRAWER_NAV_SECTIONS.flatMap((section) =>
  section.kind === 'route'
    ? [
        {
          labelKey: section.labelKey,
          Icon: section.Icon,
          route: section.target.name,
          target: section.target,
        },
      ]
    : [],
)

const renderedItems = [
  ...hubItems,
  ...hotItems,
  ...sectionRouteItems,
  DRAWER_HOME_ITEM,
  DRAWER_AUTOMATION_ITEM,
  DRAWER_SCAN_ITEM,
]

function lookup(pack: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, seg) =>
        node && typeof node === 'object' ? (node as Record<string, unknown>)[seg] : undefined,
      pack,
    )
}

describe('抽屉导航单源(对齐 web 侧边栏)', () => {
  const packs = () =>
    LOCALES.map((locale) => ({
      locale,
      end: JSON.parse(readFileSync(join(I18N_DIR, `${locale}.json`), 'utf-8')) as unknown,
      shared: JSON.parse(readFileSync(join(SHARED_DIR, `${locale}.json`), 'utf-8')) as unknown,
    }))

  it('竖排序列引用的分组/域/单页路由都真实存在', () => {
    const groupKeys = new Set(DRAWER_NAV_GROUPS.map((group) => group.key))
    const src = readFileSync(join(APP, 'src/navigation/RootNavigator.tsx'), 'utf-8')
    for (const section of DRAWER_NAV_SECTIONS) {
      if (section.kind === 'group') {
        expect(groupKeys.has(section.key), `序列引用了不存在的分组: ${section.key}`).toBe(true)
      } else if (section.kind === 'domain') {
        expect(
          DRAWER_NAV_HUBS[section.domain],
          `序列引用了不存在的域: ${section.domain}`,
        ).toBeTruthy()
      } else {
        expect(
          src.includes(`name="${section.target.name}"`),
          `单页域引用了未注册路由: ${section.target.name}`,
        ).toBe(true)
      }
    }
  })

  // 2026-12-08:web 160px 侧栏「更多」默认展开态是七行(人事部/财务部/AI智能体/AI教育/
  // 内容/交易/个人);「开发者」在 web 是 advancedOnly,默认档位下不显示,故本端同样不单列,
  // 其条目并入「个人」二级屏。行数差一行,首屏骨架就对不上,故把七行连同顺序一起钉住。
  it('「更多」与 web 默认态同形七行,顺序为 人事→财务→AI→教育→内容→交易→个人', () => {
    const rows = DRAWER_NAV_SECTIONS.filter((section) => section.kind !== 'group')
    expect(rows.length, `「更多」应恰好七行,实际 ${rows.length}`).toBe(7)
    const labels = rows.map((section) =>
      section.kind === 'domain' ? DRAWER_NAV_HUBS[section.domain].titleKey : section.labelKey,
    )
    expect(labels).toEqual([
      'drawer.groupHr',
      'financeAi.title',
      'drawer.groupAi',
      'drawer.groupEdu',
      'drawer.groupContent',
      'drawer.groupTrade',
      'drawer.groupPersonal',
    ])
  })

  it('扫一扫是纯图标入口(2026-11-06 用户定),其余快捷入口仍图文同行', () => {
    expect(DRAWER_SCAN_ITEM.iconOnly).toBe(true)
    expect(DRAWER_HOME_ITEM.iconOnly).toBeUndefined()
    expect(DRAWER_AUTOMATION_ITEM.iconOnly).toBeUndefined()
  })

  it('每个条目的 labelKey 五语言齐全(裸 key 只有用户看得见)', () => {
    for (const item of renderedItems) {
      for (const { locale, end, shared } of packs()) {
        const value = lookup(end, item.labelKey) ?? lookup(shared, item.labelKey)
        expect(typeof value, `${locale} 缺键 ${item.labelKey}`).toBe('string')
      }
    }
  })

  it('每个条目的目标路由都在 RootNavigator 注册(不放假入口)', () => {
    const src = readFileSync(join(APP, 'src/navigation/RootNavigator.tsx'), 'utf-8')
    for (const item of renderedItems) {
      if (!item.route) continue
      // Main Tab 容器不是根栈路由(HomeMain/ProfileMain 由 Main 栈承载)
      if (item.route === 'HomeMain' || item.route === 'ProfileMain') continue
      expect(src.includes(`name="${item.route}"`), `未注册路由: ${item.route}`).toBe(true)
    }
  })

  it('收敛后全局路由不重复(同一张侧边栏不得出现两个同名入口)', () => {
    const seen = new Map<string, string>()
    for (const item of renderedItems) {
      if (!item.route) continue
      if (item.route === 'HomeMain' || item.route === 'ProfileMain') continue
      const prev = seen.get(item.route)
      expect(prev, `路由 ${item.route} 重复登记:${prev} 与 ${item.labelKey}`).toBeUndefined()
      seen.set(item.route, item.labelKey)
    }
  })

  // 收敛不是删入口:原九个分组里的每一项都必须能在域内清单里找到同一目标,
  // 少一枚就是用户少一条路,本锁直接判红。
  it('原有分组条目零丢失:每条都落在某个域入口里', () => {
    // 域内清单的 route.name 是宽 string(见 domain-hub 的 HubTarget),故这里只按 type 取键
    const targetId = (
      target:
        | { type: 'drawerTab'; tab: string }
        | { type: 'route'; name: string }
        | { type: 'main'; screen: string },
    ) =>
      target.type === 'route'
        ? `route:${target.name}`
        : target.type === 'main'
          ? `main:${target.screen}`
          : `tab:${target.tab}`
    const reachable = new Set(
      [...hubItems, ...hotItems, ...sectionRouteItems]
        .filter((item) => item.target.type !== 'drawerTab')
        .map((item) => targetId(item.target)),
    )
    for (const group of DRAWER_NAV_GROUPS) {
      if (group.key === 'hot') continue
      for (const item of flatten(group.items)) {
        if (item.target.type === 'drawerTab') continue
        expect(
          reachable.has(targetId(item.target)),
          `${group.key} 组的 ${item.labelKey} 在八个域入口里找不到(入口被吞)`,
        ).toBe(true)
      }
    }
  })

  it('五个主入口各自绑定自己的 Main Tab 路由(同 route 会让整排一起高亮)', () => {
    const routes = DRAWER_MAIN_ITEMS.map((item) => item.route)
    expect(new Set(routes).size).toBe(DRAWER_MAIN_ITEMS.length)
    for (const item of DRAWER_MAIN_ITEMS) {
      if (item.target.type !== 'drawerTab') throw new Error(`主入口目标不是 tab: ${item.labelKey}`)
      expect(item.route, `${item.labelKey} 的 active 路由与跳转 tab 不一致`).toBe(
        DRAWER_TAB_TO_RN_TAB[item.target.tab],
      )
    }
  })

  // 2026-12-08 机主验收「同形同色同骨架」:web 热门组固定两枚(/ecosystem + /all),
  // RN 少一行/多一行都会让首屏骨架与 web 对不上,故行数与对照项一起钉住。
  // 生态市场在 RN 无原生路由(既有「不放假入口」纪律),空位由移动端高频的远程控制电脑占;
  // 第二行必须是 ProfileAllFunctions —— 它与 web /all 同义(搜索 + 分组折叠的功能索引页)。
  it('热门组与 web 同形两枚:远程控制电脑 + 全部功能', () => {
    const hot = DRAWER_NAV_GROUPS.find((group) => group.key === 'hot')
    expect(hot, '抽屉数据面缺热门组').toBeTruthy()
    expect(hot?.items.map((item) => item.route)).toEqual(['Remote', 'ProfileAllFunctions'])
    expect(DRAWER_NAV_SECTIONS.filter((s) => s.kind === 'group' && s.key === 'hot').length).toBe(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
