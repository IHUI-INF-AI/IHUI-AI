// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom

/**
 * 折叠条(60px 收回态)底部动作组回归锁(2026-11-29)
 *
 * 病象:640–1023px 侧栏收成 60px 图标条后,底部只剩一个 24px 头像,
 * 图标列表走完就是一大段空白;用户反馈「移动端尺寸时左侧侧边栏收回态
 * 不显示下面的按钮,一片空白」。
 *
 * 三条判据:
 *  ① 动作组按传入顺序渲染出**全部**按钮,每枚都带 aria-label(折叠条没有文字,
 *    无障碍名/Tooltip 是唯一可发现性来源);
 *  ② 空数组不渲染容器(避免折叠条底部出现一个空 div 撑出多余间距);
 *  ③ 接线锁:SidebarUserRow 必须在 collapsed 态挂上 <SidebarRailActions>,
 *    否则改回"只有头像"的病象不会被任何用例拦住。
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import type { ReactElement } from 'react'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Bell, Languages, Sun } from 'lucide-react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { SidebarRailActions, type SidebarRailAction } from '../SidebarRailActions'

// Radix 浮层在 jsdom 下不需要真实弹出:这里只验"按钮有没有渲染出来",
// Dropdown 的 trigger / Tooltip 的 children 原样透传即可。
vi.mock('@/components/feedback', () => ({
  Dropdown: ({ trigger }: { trigger: ReactElement }) => trigger,
  Tooltip: ({ children }: { children: ReactElement }) => children,
}))

const HERE = dirname(fileURLToPath(import.meta.url))

afterEach(cleanup)

const actions: SidebarRailAction[] = [
  { key: 'messages', label: '站内消息', icon: Bell, items: [{ key: 'all', label: '查看全部' }] },
  { key: 'language', label: '语言', icon: Languages, items: [{ key: 'zh', label: '简体中文' }] },
  { key: 'themeToggle', label: '切换主题', icon: Sun, onSelect: () => {} },
]

describe('SidebarRailActions', () => {
  it('① 按顺序渲染全部动作按钮,且每枚都有无障碍名', () => {
    render(<SidebarRailActions actions={actions} />)
    const container = screen.getByTestId('sidebar-rail-actions')
    expect(container).toBeTruthy()
    const buttons = container.querySelectorAll('button')
    expect(buttons).toHaveLength(actions.length)
    expect(screen.getByRole('button', { name: '站内消息' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '语言' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '切换主题' })).toBeTruthy()
  })

  it('② 空数组不渲染容器', () => {
    render(<SidebarRailActions actions={[]} />)
    expect(screen.queryByTestId('sidebar-rail-actions')).toBeNull()
  })

  it('③ 接线锁:SidebarUserRow 在 collapsed 态挂载动作组(否则病象复现),且不重复挂通知按钮', () => {
    const src = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
    expect(src).toContain('{collapsed && <SidebarRailActions actions={railActions} />}')
    // 折叠条底部不得再回到"只有头像"的形态:railActions 必须由菜单条目 key 派生
    expect(src).toContain('const railActions: SidebarRailAction[] = [')
    expect(src).toContain('key: downloadItem.key')
    expect(src).toContain('key: settingsItem.key')
    expect(src).toContain('...(showAuthed')
    // 2026-12-22 李总定档:头像菜单已有通知/站内消息菜单项,折叠条不再重复挂消息按钮
    expect(src).not.toContain('key: messagesItem.key')
    expect(src).not.toContain('items: messagesItem.children')
    expect(src).not.toContain('badge: unreadCount')
  })

  it('④ 外观不再单列在折叠条收起态，只保留在头像菜单里(2026-12-19 李总定档)', () => {
    const src = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
    expect(src).not.toContain('key: appearanceItem.key')
    expect(src).not.toContain('items: appearanceItem.children')
    expect(src).toContain('\n    appearanceItem,')
    expect(src).not.toContain('SIDEBAR_MENU_GROUP_GAP_CLASS')
  })

  it('⑤ 数字角标按传入内容渲染在按钮右上角', () => {
    render(
      <SidebarRailActions
        actions={[{ key: 'messages', label: '站内消息', icon: Bell, badge: <span>14</span> }]}
      />,
    )
    expect(screen.getByText('14')).toBeTruthy()
  })

  it('⑥ 通知入口收敛到头像菜单:未读数字统一走 UnreadCountBadge + shared 口径(1–999 原样,>999 显示 999+),折叠条不再挂无数字小红点', () => {
    const src = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
    expect(src).toContain('const messagesItem: DropdownItem = {')
    expect(src).toContain("key: 'messages'")
    expect(src).toContain('<UnreadCountBadge count={unreadCount} />')
    expect(src).not.toContain('unreadBadgeText')
    expect(src).toContain('messagesViewAll')
    expect(src).not.toContain('h-1.5 w-1.5 rounded-full bg-red-500')
    expect(formatUnreadBadgeText(23)).toBe('23')
    expect(formatUnreadBadgeText(100)).toBe('100')
    expect(formatUnreadBadgeText(1000)).toBe('999+')
  })

  it('⑦ 顶部标签栏不再挂通知铃铛:通知入口统一收口头像菜单(2026-12-22 李总定档)', () => {
    const topbar = readFileSync(join(HERE, '..', '..', 'layout', 'GlobalTopBar.tsx'), 'utf8')
    expect(topbar).not.toContain('TopBarNotificationBell')
    expect(topbar).not.toContain('topbar-notification-bell')
  })

  it('⑧ 头像右上角显示真实未读消息数,与菜单项共用 UnreadCountBadge,超过 999 显示 999+(不再是无数字红点)', () => {
    const src = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
    expect(src).toContain('data-testid="sidebar-avatar-unread-badge"')
    expect(src).toMatch(/<UnreadCountBadge[\s\S]*count=\{unreadCount\}/)
    expect(src).not.toContain('unreadBadgeText')
    expect(src).not.toContain('h-2 w-2 rounded-full bg-red-500')
    expect(src).not.toMatch(/unreadCount\s*>\s*0\s*&&\s*\(\s*<span[^>]*rounded-full/)
  })

  it('⑨ 去掉冗余按钮不丢功能:头像菜单站内消息二级菜单保留弹窗入口与 /notifications 通知中心页直达', () => {
    const src = readFileSync(join(HERE, '..', 'SidebarUserRow.tsx'), 'utf8')
    expect(src).toContain("key: 'messages-view-all'")
    expect(src).toContain('setMsgOpen(true)')
    expect(src).toContain("key: 'messages-notification-center'")
    expect(src).toContain("t('notificationCenter')")
    expect(src).toContain("navigate('/notifications')")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
