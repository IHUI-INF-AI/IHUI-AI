// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 侧边栏菜单按钮单一实现回归锁
 *
 * 2026-12-11 立颜色单源；2026-12-30 扩展为整个侧栏菜单行单源：
 * 快捷五入口、普通导航、可展开父项、二级子项、自定义空态引导、折叠条动作
 * 全部必须经 SidebarMenuItem 渲染，不再允许出现「这枚走 Button、那枚裸 Link、另一枚裸 button」。
 *
 * 本锁只读源码文本，不 import 常量模块（vitest 多文件同跑时模块图可能命中旧 transform）。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const NAV_STYLES_SRC = readFileSync(join(HERE, '..', '..', '..', 'lib', 'nav-styles.ts'), 'utf8')
const QUICK_ACTIONS_SRC = readFileSync(join(HERE, '..', 'SidebarQuickActions.tsx'), 'utf8')
const SIDEBAR_MENU_ITEM_SRC = readFileSync(join(HERE, '..', 'SidebarMenuItem.tsx'), 'utf8')
const NAV_LINK_SRC = readFileSync(join(HERE, '..', 'NavLink.tsx'), 'utf8')
const EXPANDABLE_NAV_ITEM_SRC = readFileSync(join(HERE, '..', 'ExpandableNavItem.tsx'), 'utf8')
const CUSTOM_NAV_SECTION_SRC = readFileSync(join(HERE, '..', 'CustomNavSection.tsx'), 'utf8')
const SIDEBAR_RAIL_ACTIONS_SRC = readFileSync(join(HERE, '..', 'SidebarRailActions.tsx'), 'utf8')
const CUSTOM_NAV_SORTABLE_LIST_SRC = readFileSync(
  join(HERE, '..', 'CustomNavSortableList.tsx'),
  'utf8',
)
const SIDEBAR_SRC = readFileSync(join(HERE, '..', 'Sidebar.tsx'), 'utf8')
const NAV_GROUP_SECTION_SRC = readFileSync(join(HERE, '..', 'NavGroupSection.tsx'), 'utf8')
const SIDEBAR_USER_ROW_SRC = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')

/** 从源码里取某个导出常量的右值文本(常量之间以空行分隔,模板字面量也吃得下) */
function readConstSource(name: string): string {
  const match = NAV_STYLES_SRC.match(
    new RegExp(`(?:export )?const ${name} =\\s*([\\s\\S]*?)\\r?\\n\\r?\\n`),
  )
  const body = match?.[1]
  if (body === undefined) throw new Error(`nav-styles.ts 里找不到常量 ${name}`)
  return body
}

/** 去掉模板字面量/字符串字面量的引号后再切词,否则首尾 token 会粘着 ` 或 ' */
const tokens = (value: string): string[] =>
  value.replace(/['"`]/g, ' ').split(/\s+/).filter(Boolean)

const countMatches = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0

describe('侧边栏菜单按钮:单一实现与单一真相源', () => {
  it('① 展开态菜单行默认是次级灰,不再写死正文主色', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_MENU_ITEM_CLASS'))
    expect(classTokens).toContain('text-muted-foreground')
    expect(classTokens).toContain('hover:text-foreground')
    expect(classTokens).not.toContain('text-foreground')
  })

  it('② 折叠态与展开态同口径', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_ICON_ACTION_CLASS'))
    expect(classTokens).toContain('text-muted-foreground')
    expect(classTokens).toContain('hover:text-foreground')
    expect(classTokens).not.toContain('text-foreground')
    expect(readConstSource('SIDEBAR_MENU_ICON_CLASS')).toContain('SIDEBAR_ICON_ACTION_CLASS')
  })

  it('③ active 反色锁定,hover 不跌回主色', () => {
    for (const name of ['SIDEBAR_MENU_ITEM_ACTIVE_CLASS', 'SIDEBAR_MENU_ICON_ACTIVE_CLASS']) {
      const classTokens = tokens(readConstSource(name))
      expect(classTokens, name).toContain('text-cta-foreground')
      expect(classTokens, name).toContain('hover:text-cta-foreground')
    }
  })

  it('④ 快捷区五枚入口(展开+折叠共 10 处)全部走 SidebarMenuItem,不直接拼 Button/Link', () => {
    expect(countMatches(QUICK_ACTIONS_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(10)
    expect(QUICK_ACTIONS_SRC).not.toMatch(/<Button\b/)
    expect(QUICK_ACTIONS_SRC).not.toMatch(/<Link\b/)
    expect(QUICK_ACTIONS_SRC).not.toContain('BTN_NEW_CONVERSATION_CLASS')
    expect(QUICK_ACTIONS_SRC).not.toContain(
      'text-muted-foreground hover:bg-sidebar-item-hover-bg hover:text-foreground',
    )
  })

  it('⑤ 几何必须左对齐:不被共享 Button 基座的 justify-center 带偏(2026-12-29 线上复发)', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_MENU_ITEM_BASE_CLASS'))
    expect(classTokens).toContain('justify-start')
    // 所有兼容别名/子项几何必须引用同一份基础常量,不得再写字面量第二套
    expect(readConstSource('NAV_ITEM_BASE_CLASS')).toContain('SIDEBAR_MENU_ITEM_BASE_CLASS')
    expect(readConstSource('NAV_CHILD_CLASS')).toContain('SIDEBAR_MENU_ITEM_BASE_CLASS')
  })

  it('⑥ 图标尺寸与同列导航项一致:覆盖共享 Button 基座的 [&_svg]:size-4', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_MENU_ITEM_BASE_CLASS'))
    expect(classTokens).toContain('[&_svg]:size-5')
  })

  it('⑦ SidebarMenuItem 是唯一渲染壳:内部 Button/asChild 保留真实 Link 语义', () => {
    expect(countMatches(SIDEBAR_MENU_ITEM_SRC, /<Button\b/g)).toBeGreaterThanOrEqual(2)
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('asChild')
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('SIDEBAR_MENU_ITEM_CLASS')
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('SIDEBAR_MENU_ICON_CLASS')
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('SIDEBAR_MENU_ITEM_ACTIVE_CLASS')
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('SIDEBAR_MENU_ICON_ACTIVE_CLASS')
    expect(SIDEBAR_MENU_ITEM_SRC).not.toContain('BTN_NEW_CONVERSATION_CLASS')
  })

  it('⑧ 新建任务加号实际绘制范围与同列图标一致:不再用原生 14×14 的 Plus', () => {
    expect(QUICK_ACTIONS_SRC).toContain('function NewTaskPlusIcon')
    expect(QUICK_ACTIONS_SRC).toContain('d="M3 12h18"')
    expect(QUICK_ACTIONS_SRC).toContain('d="M12 3v18"')
    expect(QUICK_ACTIONS_SRC).not.toMatch(/import\s*\{[^}]*\bPlus\b[^}]*\}\s*from\s*'lucide-react'/)
    expect(countMatches(QUICK_ACTIONS_SRC, /<NewTaskPlusIcon\b/g)).toBeGreaterThanOrEqual(2)
  })

  it('⑨ 全部侧栏导航菜单行统一走 SidebarMenuItem,禁止各写裸 Link / 裸 button / 第二套常量', () => {
    // 普通导航:展开+折叠两态
    expect(countMatches(NAV_LINK_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(2)
    expect(NAV_LINK_SRC).not.toMatch(/<Link\b/)
    expect(NAV_LINK_SRC).not.toMatch(/<Button\b/)
    expect(NAV_LINK_SRC).not.toContain('NAV_ITEM_BASE_CLASS')

    // 可展开父项:折叠 trigger + 展开父项 + 全部子项
    expect(countMatches(EXPANDABLE_NAV_ITEM_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(3)
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toMatch(/<Link\b/)
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toMatch(/<Button\b/)
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toContain('NAV_ITEM_BASE_CLASS')
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toContain('NAV_CHILD_CLASS')

    // 自定义栏:分组标题 + 折叠 + 按钮 + 展开态空态引导行
    expect(countMatches(CUSTOM_NAV_SECTION_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(3)
    expect(CUSTOM_NAV_SECTION_SRC).not.toContain('<TapTarget')

    // 分组折叠标题(热门/更多)与底部账号/登录行:同一菜单组件,禁止再散落裸 TapTarget
    expect(countMatches(NAV_GROUP_SECTION_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(1)
    expect(NAV_GROUP_SECTION_SRC).not.toContain('<TapTarget')
    expect(countMatches(SIDEBAR_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(1)
    expect(SIDEBAR_SRC).not.toContain('<TapTarget')
    expect(countMatches(SIDEBAR_USER_ROW_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(2)
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('<TapTarget')

    // 折叠条底部动作
    expect(countMatches(SIDEBAR_RAIL_ACTIONS_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(1)
    expect(SIDEBAR_RAIL_ACTIONS_SRC).not.toContain('RAIL_BTN_CLASS')

    // 行内拖拽/删除图标按钮共用同一套图标动作颜色口径
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).toContain('SIDEBAR_ICON_ACTION_CLASS')
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).not.toContain('hover:bg-foreground/10')
  })

  it('⑩ 分组折叠标题也归 SidebarMenuItem variant="section" 单源,不再各写一套 TapTarget 样式', () => {
    expect(SIDEBAR_MENU_ITEM_SRC).toContain('SIDEBAR_SECTION_TOGGLE_CLASS')
    expect(SIDEBAR_MENU_ITEM_SRC).toContain("variant?: 'item' | 'child' | 'section'")
    const sectionTokens = tokens(readConstSource('SIDEBAR_SECTION_TOGGLE_CLASS'))
    expect(sectionTokens).toContain('h-9')
    expect(sectionTokens).toContain('px-2.5')
    expect(sectionTokens).toContain('justify-start')
    expect(sectionTokens).toContain('section-title-sm')
    expect(sectionTokens).toContain('[&_svg]:size-4')
    for (const src of [NAV_GROUP_SECTION_SRC, CUSTOM_NAV_SECTION_SRC, SIDEBAR_SRC]) {
      expect(src).toContain('variant="section"')
      expect(src).not.toContain('<TapTarget')
    }
  })

  it('⑪ 旧的双套命名常量已收口为指向同一真相源的兼容别名', () => {
    for (const name of [
      'SIDEBAR_QUICK_ITEM_CLASS',
      'SIDEBAR_QUICK_ITEM_ACTIVE_CLASS',
      'SIDEBAR_QUICK_ICON_CLASS',
      'SIDEBAR_QUICK_ICON_ACTIVE_CLASS',
    ]) {
      const source = readConstSource(name)
      expect(source, name).toMatch(/^SIDEBAR_MENU_(ITEM|ICON)/)
    }
    expect(NAV_STYLES_SRC).not.toContain('BTN_NEW_CONVERSATION_CLASS')
  })
})
