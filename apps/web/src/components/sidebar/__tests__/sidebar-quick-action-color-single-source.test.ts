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
const CUSTOM_NAV_DIALOG_SRC = readFileSync(join(HERE, '..', 'CustomNavDialog.tsx'), 'utf8')
const MOVE_TO_GROUP_DIALOG_SRC = readFileSync(join(HERE, '..', 'move-to-group-dialog.tsx'), 'utf8')
const CONVERSATION_BATCH_BAR_SRC = readFileSync(
  join(HERE, '..', 'conversation-batch-bar.tsx'),
  'utf8',
)
const CONVERSATION_FOLDER_ADMIN_SRC = readFileSync(
  join(HERE, '..', '..', 'chat', 'conversation-folder-admin.tsx'),
  'utf8',
)
const CONVERSATION_ORG_DIALOG_SRC = readFileSync(
  join(HERE, '..', '..', 'chat', 'conversation-org-dialog.tsx'),
  'utf8',
)
const SIDEBAR_RAIL_ACTIONS_SRC = readFileSync(join(HERE, '..', 'SidebarRailActions.tsx'), 'utf8')
const CUSTOM_NAV_SORTABLE_LIST_SRC = readFileSync(
  join(HERE, '..', 'CustomNavSortableList.tsx'),
  'utf8',
)
const SIDEBAR_SRC = readFileSync(join(HERE, '..', 'Sidebar.tsx'), 'utf8')
const SIDEBAR_CHAT_HISTORY_SRC = readFileSync(
  join(HERE, '..', '..', 'sidebar-chat-history.tsx'),
  'utf8',
)
const NAV_GROUP_SECTION_SRC = readFileSync(join(HERE, '..', 'NavGroupSection.tsx'), 'utf8')
const SIDEBAR_USER_ROW_SRC = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
const SIDEBAR_HEADER_SRC = readFileSync(join(HERE, '..', 'SidebarHeader.tsx'), 'utf8')
const FEEDBACK_DROPDOWN_SRC = readFileSync(
  join(HERE, '..', '..', 'feedback', 'Dropdown.tsx'),
  'utf8',
)
const UPDATE_READY_MINI_SRC = readFileSync(
  join(HERE, '..', '..', '..', 'components', 'common', 'UpdateReadyMini.tsx'),
  'utf8',
)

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

    // 自定义功能弹窗的候选行也是侧栏菜单行，禁止在弹窗里另写一套 TapTarget 几何
    expect(countMatches(CUSTOM_NAV_DIALOG_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(1)
    expect(CUSTOM_NAV_DIALOG_SRC).not.toContain('<TapTarget')
    expect(CUSTOM_NAV_DIALOG_SRC).toContain('SIDEBAR_MENU_LIST_CLASS')
    expect(CUSTOM_NAV_DIALOG_SRC).not.toContain('gap-0.5')
    expect(CUSTOM_NAV_DIALOG_SRC).not.toContain('rounded-xl')

    // 移动到分组弹窗的目标行同样复用侧栏菜单行，不再保留 14px 图标与手写内边距
    expect(countMatches(MOVE_TO_GROUP_DIALOG_SRC, /<SidebarMenuItem\b/g)).toBeGreaterThanOrEqual(2)
    expect(MOVE_TO_GROUP_DIALOG_SRC).not.toContain('<TapTarget')
    expect(MOVE_TO_GROUP_DIALOG_SRC).toContain('SIDEBAR_MENU_LIST_CLASS')
    expect(MOVE_TO_GROUP_DIALOG_SRC).not.toContain('h-3.5')
    expect(MOVE_TO_GROUP_DIALOG_SRC).not.toContain('h-3 w-3')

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
    // 分区标题与菜单行都必须是定高 36px 且不可被纵向 flex 压缩：
    // 「更多」直接挂在定高 nav 下，曾因 flex-1(flex-basis:0%) 被压成 20px 高，与其余 36px 行高矮不齐。
    expect(sectionTokens).toContain('shrink-0')
    expect(sectionTokens).not.toContain('flex-1')
    expect(tokens(readConstSource('SIDEBAR_MENU_ITEM_BASE_CLASS'))).toContain('shrink-0')
    // 横向「自定义」标题行需靠 flex-1 占据加号按钮之外的剩余宽度（父容器是横向 flex，不会压高度）。
    expect(CUSTOM_NAV_SECTION_SRC).toContain('className="group/cgrp flex-1"')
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

  it('⑫ 侧栏菜单行纵向间距只认单一档:所有列表/分组/折叠容器统一走 SIDEBAR_MENU_LIST_CLASS', () => {
    expect(tokens(readConstSource('SIDEBAR_MENU_LIST_GAP_CLASS'))).toEqual(['gap-1'])
    const listSource = readConstSource('SIDEBAR_MENU_LIST_CLASS')
    expect(tokens(listSource)).toContain('flex')
    expect(tokens(listSource)).toContain('flex-col')
    expect(listSource).toContain('SIDEBAR_MENU_LIST_GAP_CLASS')

    // 每个承载菜单行的列表/分组容器都必须引用同一个常量,不能再各自拼 mb-1/space-y-1/gap-0.5/pt-2/mt-0.5。
    for (const [name, src] of [
      ['Sidebar', SIDEBAR_SRC],
      ['CustomNavSection', CUSTOM_NAV_SECTION_SRC],
      ['CustomNavSortableList', CUSTOM_NAV_SORTABLE_LIST_SRC],
      ['NavGroupSection', NAV_GROUP_SECTION_SRC],
      ['ExpandableNavItem', EXPANDABLE_NAV_ITEM_SRC],
      ['SidebarRailActions', SIDEBAR_RAIL_ACTIONS_SRC],
      ['SidebarUserRow', SIDEBAR_USER_ROW_SRC],
    ] as const) {
      expect(src, `${name} 未接入 SIDEBAR_MENU_LIST_CLASS`).toContain('SIDEBAR_MENU_LIST_CLASS')
    }

    // 快捷区/任务卡/更多区/折叠动作不得再靠子块自身外边距顶开间距
    expect(QUICK_ACTIONS_SRC).not.toContain("'mb-1'")
    expect(SIDEBAR_CHAT_HISTORY_SRC).not.toContain('mb-1')
    expect(SIDEBAR_SRC).not.toContain('space-y-1')
    expect(SIDEBAR_SRC).not.toContain('mb-1 w-full rounded-lg')
    expect(SIDEBAR_RAIL_ACTIONS_SRC).not.toContain('gap-0.5')
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('mb-1 flex justify-center')
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('"px-2 py-2 bg-background"')

    // 分组/自定义/子项列表不得再保留旧的 2px/8px 硬编码间距
    expect(CUSTOM_NAV_SECTION_SRC).not.toContain('flex flex-col gap-0.5')
    expect(CUSTOM_NAV_SECTION_SRC).not.toContain("'pt-2'")
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).not.toContain('flex flex-col gap-0.5')
    expect(NAV_GROUP_SECTION_SRC).not.toContain("'pt-2'")
    expect(NAV_GROUP_SECTION_SRC).not.toContain('flex flex-col gap-0.5')
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toContain('flex flex-col gap-0.5')
    expect(EXPANDABLE_NAV_ITEM_SRC).not.toContain('mt-0.5')
  })

  it('⑬ 侧栏 header / nav / footer 边界也只留 4px,且空重启胶囊不得占 flex 位', () => {
    // 顶部：展开态 header 44px(按钮 y8..44) + nav pt-1(4px) = 4px；折叠态 header pb-0 + nav pt-1 = 4px。
    expect(SIDEBAR_HEADER_SRC).not.toContain('pt-2 pb-1')
    expect(SIDEBAR_HEADER_SRC).toContain('pt-2 pb-0 mx-0')
    expect(SIDEBAR_SRC).not.toContain("overflow-x-hidden overflow-y-auto py-2'")
    expect(SIDEBAR_SRC).toContain("overflow-x-hidden overflow-y-auto pt-1 pb-0'")

    // 底部：nav pb-0 + SidebarUserRow pt-1 = 4px；footer 底部保留 8px。
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('px-2 py-2 bg-background')
    expect(SIDEBAR_USER_ROW_SRC).toContain('px-2 pt-1 pb-2 bg-background')

    // 折叠条重启胶囊：必须由组件在 visible 后才包层，禁止在调用点常驻外层 div。
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('<div className="flex justify-center">')
    expect(SIDEBAR_USER_ROW_SRC).toContain(
      '<UpdateReadyMini collapsed wrapperClassName="flex justify-center" />',
    )
    expect(UPDATE_READY_MINI_SRC).toContain('wrapperClassName?: string')
    expect(UPDATE_READY_MINI_SRC).toContain(
      'return wrapperClassName ? <div className={wrapperClassName}>{content}</div> : content',
    )
  })

  it('⑭ 侧栏浮层菜单(头像/折叠动作/折叠子菜单)统一 36px 行高与 4px 行间距', () => {
    const itemTokens = tokens(readConstSource('SIDEBAR_MENU_POPUP_ITEM_CLASS'))
    expect(itemTokens).toEqual(
      expect.arrayContaining([
        'h-9',
        'gap-2.5',
        'px-2.5',
        'py-0',
        'text-sm',
        'font-medium',
        '[&>svg]:size-5',
      ]),
    )
    expect(tokens(readConstSource('SIDEBAR_MENU_POPUP_LIST_CLASS'))).toEqual(['space-y-1'])
    expect(NAV_STYLES_SRC).not.toContain('SIDEBAR_MENU_GROUP_GAP_CLASS')

    // Dropdown 默认项与二级子菜单项都继承调用点统一样式；单项样式仍可覆盖（如富内容 h-auto）。
    expect(FEEDBACK_DROPDOWN_SRC).toContain('itemClassName?: string')
    expect(FEEDBACK_DROPDOWN_SRC).toContain('subMenuClassName?: string')
    expect(FEEDBACK_DROPDOWN_SRC).toContain('cn(itemClassName, item.itemClassName)')
    expect(FEEDBACK_DROPDOWN_SRC).toContain('subMenuClassName, item.contentClassName')
    expect(FEEDBACK_DROPDOWN_SRC).toContain('itemClassName={itemClassName}')
    expect(FEEDBACK_DROPDOWN_SRC).toContain('subMenuClassName={subMenuClassName}')

    for (const [name, src] of [
      ['ExpandableNavItem', EXPANDABLE_NAV_ITEM_SRC],
      ['SidebarRailActions', SIDEBAR_RAIL_ACTIONS_SRC],
      ['SidebarUserRow', SIDEBAR_USER_ROW_SRC],
    ] as const) {
      expect(src, `${name} 浮层菜单未接入统一样式`).toContain(
        'itemClassName={SIDEBAR_MENU_POPUP_ITEM_CLASS}',
      )
      expect(src, `${name} 浮层菜单未接入统一间距`).toContain('SIDEBAR_MENU_POPUP_LIST_CLASS')
      expect(src, `${name} 仍残留分组 mt-1 旧间距`).not.toContain('SIDEBAR_MENU_GROUP_GAP_CLASS')
    }

    // 富内容行必须显式 h-auto，统一 36px 只作用于标准单行菜单按钮。
    expect(SIDEBAR_USER_ROW_SRC).toContain(
      "itemClassName: 'h-auto items-start rounded-md px-2.5 py-2 font-[weight:inherit]'",
    )
    expect(SIDEBAR_USER_ROW_SRC).toContain("itemClassName: 'h-auto py-1.5'")
    expect(SIDEBAR_USER_ROW_SRC).toContain('h-auto cursor-default justify-center')
    expect(SIDEBAR_USER_ROW_SRC).toContain(
      "itemClassName: 'h-auto items-start rounded-md px-2.5 py-1.5'",
    )
    expect(SIDEBAR_USER_ROW_SRC).not.toContain('itemClassName: SIDEBAR_MENU_GROUP_GAP_CLASS')
  })

  it('⑮ 任务卡下拉菜单（含更多菜单子菜单）与批量操作条也接入侧栏菜单规范', () => {
    const menuEntryCount = countMatches(
      SIDEBAR_CHAT_HISTORY_SRC,
      /<(?:DropdownMenuItem|DropdownMenuSubTrigger)\b/g,
    )
    expect(menuEntryCount).toBeGreaterThanOrEqual(20)
    expect(
      countMatches(SIDEBAR_CHAT_HISTORY_SRC, /SIDEBAR_MENU_POPUP_ITEM_CLASS/g),
    ).toBeGreaterThanOrEqual(menuEntryCount)
    // 行内菜单与任务列表头部「更多」菜单各一个顶层浮层；分组筛选/排序/导出/压缩走子菜单浮层。
    expect(countMatches(SIDEBAR_CHAT_HISTORY_SRC, /<DropdownMenuContent\b/g)).toBe(2)
    expect(
      countMatches(SIDEBAR_CHAT_HISTORY_SRC, /<DropdownMenuSubContent\b/g),
    ).toBeGreaterThanOrEqual(4)
    expect(
      countMatches(SIDEBAR_CHAT_HISTORY_SRC, /SIDEBAR_MENU_POPUP_LIST_CLASS/g),
    ).toBeGreaterThanOrEqual(5)
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain("cn('w-44', SIDEBAR_MENU_POPUP_LIST_CLASS)")
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain(
      "'text-destructive focus:bg-destructive/10 focus:text-destructive'",
    )

    // 任务卡触发器/头部动作与批量条图标不再写 12px/14px + 额外 mr-1 的第二套尺寸
    for (const stale of [
      '<MoreVertical className="h-3',
      '<Search className="h-3',
      '<ListFilter className="h-3',
      '<ArrowUpDown className="h-3',
      '<Pencil className="h-3.5',
      '<Trash2 className="h-3.5',
    ]) {
      expect(SIDEBAR_CHAT_HISTORY_SRC).not.toContain(stale)
    }
    expect(CONVERSATION_BATCH_BAR_SRC).not.toContain('h-3.5')
    expect(CONVERSATION_BATCH_BAR_SRC).not.toContain('mr-1')
  })

  it('⑯ 自定义常用功能排序行与整理会话分组管理不再另起一套图标/行高', () => {
    for (const stale of [
      '<GripVertical className="h-',
      '<Check className="h-',
      '<X className="h-',
      '<Pin className="h-',
      '<Pencil className="h-',
    ]) {
      expect(CUSTOM_NAV_SORTABLE_LIST_SRC).not.toContain(stale)
      expect(CONVERSATION_FOLDER_ADMIN_SRC).not.toContain(stale)
    }
    expect(CONVERSATION_FOLDER_ADMIN_SRC).not.toContain('iconClassName')
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).not.toContain('gap-0.5')
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).toContain('items-center gap-1 opacity-0')
    expect(CUSTOM_NAV_SORTABLE_LIST_SRC).not.toContain(
      'flex items-center justify-center rounded-md',
    )

    expect(CONVERSATION_FOLDER_ADMIN_SRC).toContain('SIDEBAR_MENU_LIST_CLASS')
    expect(CONVERSATION_FOLDER_ADMIN_SRC).toContain(
      'flex h-9 items-center gap-1 rounded-md border border-line-container px-2.5',
    )
    expect(CONVERSATION_FOLDER_ADMIN_SRC).not.toContain('as="tap"')
    expect(CONVERSATION_FOLDER_ADMIN_SRC).not.toContain('inline-flex shrink-0 items-center')
    // 2026-12-31 收口：行内删除按钮统一走共享 RowDeleteButton 家族的 IconDeleteButton
    // （Trash2 封装在组件内部），本组件不得再自拼裸 <Trash2。
    expect(CONVERSATION_FOLDER_ADMIN_SRC).toContain('IconDeleteButton')
    expect(CONVERSATION_FOLDER_ADMIN_SRC).not.toContain('<Trash2')

    expect(CUSTOM_NAV_SECTION_SRC).not.toContain('SIDEBAR_QUICK_ICON_CLASS')
    expect(CUSTOM_NAV_SECTION_SRC).toContain('SIDEBAR_ICON_ACTION_CLASS')
    expect(CUSTOM_NAV_SECTION_SRC).not.toContain('<Plus className="h-4')
    expect(CUSTOM_NAV_SECTION_SRC).not.toContain('flex shrink-0 items-center justify-center')

    expect(CONVERSATION_ORG_DIALOG_SRC).not.toContain('h-3 w-3')
    expect(CONVERSATION_ORG_DIALOG_SRC).not.toContain('h-5 min-w-0')
    expect(CONVERSATION_ORG_DIALOG_SRC).toContain('h-7 min-w-0 items-center gap-1')
    // 分组推荐 chip 2026-12-30 起走共享 Button size="xs" variant="bare"：28px 高与圆角由基座统一提供，
    // 调用点不再自拼 h-7 / rounded-md（清理与基座重复的几何类后仍保持 h-7）。
    expect(CONVERSATION_ORG_DIALOG_SRC).toContain('size="xs"')
    expect(CONVERSATION_ORG_DIALOG_SRC).toContain(
      'max-w-full border border-line-container text-size-caption hover:bg-muted',
    )

    expect(MOVE_TO_GROUP_DIALOG_SRC).toContain(
      'flex h-9 items-center gap-1 overflow-hidden rounded-md border pr-1',
    )
    expect(MOVE_TO_GROUP_DIALOG_SRC).toContain("'h-full min-w-0 flex-1 rounded-none'")
    expect(MOVE_TO_GROUP_DIALOG_SRC).not.toContain("'mr-1 flex shrink-0")
  })

  it('⑰ 任务卡头部固定四枚按钮，分组筛选与排序收进更多菜单：窄侧栏不再冒出第五枚图标或被裁切', () => {
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain('data-testid="conversation-total-badge"')
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain('gap-x-1 gap-y-1 px-1 pb-1')
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain(
      'ml-auto flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-end gap-1',
    )
    expect(SIDEBAR_CHAT_HISTORY_SRC).not.toContain('ml-auto flex shrink-0 items-center gap-1')
    // 头部顶层只保留四枚共享 icon-xs 按钮：搜索/归档/多选/更多。
    for (const testid of [
      'conversation-search-toggle',
      'conversation-archive-toggle',
      'conversation-select-toggle',
      'conversation-more-actions',
    ]) {
      expect(SIDEBAR_CHAT_HISTORY_SRC).toContain(`data-testid="${testid}"`)
    }
    expect(SIDEBAR_CHAT_HISTORY_SRC).not.toContain('data-testid="conversation-favorites-filter"')
    // 文件夹筛选与排序只作为「更多」菜单内的子菜单入口，不再作为头部顶层图标冒出第五枚。
    const moreIndex = SIDEBAR_CHAT_HISTORY_SRC.indexOf('data-testid="conversation-more-actions"')
    const folderIndex = SIDEBAR_CHAT_HISTORY_SRC.indexOf('data-testid="conversation-folder-filter"')
    const sortIndex = SIDEBAR_CHAT_HISTORY_SRC.indexOf('data-testid="conversation-sort-toggle"')
    expect(moreIndex).toBeGreaterThan(0)
    expect(folderIndex).toBeGreaterThan(moreIndex)
    expect(sortIndex).toBeGreaterThan(folderIndex)
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain('data-testid="conversation-sort-pinned-first"')
    expect(SIDEBAR_CHAT_HISTORY_SRC).toContain('data-testid="conversation-sort-by-time"')
  })

  it('⑱ 侧栏收起/展开按钮 hover 底色与菜单行同源:不得在同一列残留顶栏 accent 底', () => {
    const toggleTokens = tokens(readConstSource('SIDEBAR_TOGGLE_BTN_CLASS'))
    expect(toggleTokens).toContain('hover:bg-sidebar-item-hover-bg')
    expect(toggleTokens).toContain('focus-visible:bg-transparent')
    expect(toggleTokens).not.toContain('focus-visible:bg-accent')
    expect(toggleTokens).toContain('active:bg-sidebar-item-hover-bg')
    expect(tokens(readConstSource('SIDEBAR_ICON_ACTION_CLASS'))).toContain(
      'hover:bg-sidebar-item-hover-bg',
    )
    expect(tokens(readConstSource('SIDEBAR_MENU_ITEM_CLASS'))).toContain(
      'hover:bg-sidebar-item-hover-bg',
    )
  })
})
