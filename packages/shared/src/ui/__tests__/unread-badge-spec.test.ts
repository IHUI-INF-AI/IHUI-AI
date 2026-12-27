// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  UNREAD_BADGE_MAX_COUNT,
  UNREAD_BADGE_STYLE,
  formatUnreadBadgeText,
  normalizeUnreadCount,
} from '../unread-badge-spec'

describe('unread-badge-spec 未读数字角标唯一口径', () => {
  it('1–999 原样显示，不做提前折叠', () => {
    expect(UNREAD_BADGE_MAX_COUNT).toBe(999)
    expect(formatUnreadBadgeText(1)).toBe('1')
    expect(formatUnreadBadgeText(9)).toBe('9')
    expect(formatUnreadBadgeText(10)).toBe('10')
    expect(formatUnreadBadgeText(99)).toBe('99')
    expect(formatUnreadBadgeText(100)).toBe('100')
    expect(formatUnreadBadgeText(999)).toBe('999')
  })

  it('超过 999 统一封顶为 999+', () => {
    expect(formatUnreadBadgeText(1000)).toBe('999+')
    expect(formatUnreadBadgeText(123456)).toBe('999+')
  })

  it('0 / 负数 / 非有限值 / 小数归一规则明确', () => {
    expect(formatUnreadBadgeText(0)).toBe('')
    expect(formatUnreadBadgeText(-5)).toBe('')
    expect(formatUnreadBadgeText(Number.NaN)).toBe('')
    expect(formatUnreadBadgeText(Number.POSITIVE_INFINITY)).toBe('')
    expect(normalizeUnreadCount(2.9)).toBe(2)
    expect(formatUnreadBadgeText(2.9)).toBe('2')
  })

  it('跨端锁:Windows 任务栏 Rust 侧封顶与字形规则必须跟本模块一致', () => {
    const rust = readFileSync(
      resolve(__dirname, '../../../../../apps/desktop/src-tauri/src/lib.rs'),
      'utf8',
    )
    expect(rust).toContain('const BADGE_MAX_UNREAD: u32 = 999;')
    // >999 画「999+」:四个字形 9,9,9,+；100–999 由 while 循环逐位展开真实数字
    expect(rust).toContain('return vec![9, 9, 9, 10];')
    expect(rust).toContain('if unread > BADGE_MAX_UNREAD')
  })

  it('跨端锁:任务栏与头像角标共用 UNREAD_BADGE_STYLE(描边/字重/色值/圆角),不再只有红底白字', () => {
    // 2026-12-25 李总实拍指出任务栏角标「数字太细、缺描边」——把视觉规格也变成跨端锁:
    // 头像角标 = 16px/6px 圆角/red-500/10px 600 白字/ring-2 ring-background(总视觉 20px);
    // Rust 任务栏 overlay 固定 16px 槽位按 20px→16px 等比收进(2px×0.8=1.6/16),逐项对齐。
    expect(UNREAD_BADGE_STYLE).toEqual({
      height: 16,
      minWidth: 16,
      paddingX: 4,
      radius: 6,
      ringWidth: 2,
      fontSize: 10,
      lineHeight: 1,
      fontWeight: 600,
      red: '#ef4444',
      ring: '#f5f5f5',
      text: '#ffffff',
    })
    const rust = readFileSync(
      resolve(__dirname, '../../../../../apps/desktop/src-tauri/src/lib.rs'),
      'utf8',
    )
    expect(rust).toContain('const BADGE_RADIUS_RATIO: f32 = 6.0 / 16.0;')
    expect(rust).toContain('const BADGE_RING_RATIO: f32 = 1.6 / 16.0;')
    expect(rust).toContain('const BADGE_FONT_RATIO: f32 = 10.0 / 16.0;')
    expect(rust).toContain('const BADGE_STROKE_RATIO: f32 = 0.4 / 24.0;')
    expect(rust).toContain('const BADGE_RED_RGB: [u8; 3] = [239, 68, 68];')
    expect(rust).toContain('const BADGE_RING_RGB: [u8; 3] = [245, 245, 245];')
    // 描边用 GDI+ 路径填充 + 同色描边加粗(纯 GdipDrawString fill 会细成一条线)
    expect(rust).toContain('GdipFillPath')
    expect(rust).toContain('GdipDrawPath')
    expect(rust).toContain('GdipAddPathString')
  })

  it('Web 唯一组件真正消费 UNREAD_BADGE_STYLE,组件与调用方不再手写第二套视觉值', () => {
    const badge = readFileSync(
      resolve(__dirname, '../../../../ui-react/src/components/unread-badge.tsx'),
      'utf8',
    )
    expect(badge).toContain('UNREAD_BADGE_STYLE')
    expect(badge).toContain('backgroundColor: s.red')
    expect(badge).toContain(
      'boxShadow: `0 0 0 ${s.ringWidth}px var(--color-background, ${s.ring})`',
    )
    // 组件里不得回潮 Tailwind 视觉字面值(否则规格改了组件不跟)
    for (const literal of [
      "'bg-red-500",
      'bg-red-500',
      'rounded-md',
      'text-badge',
      'font-semibold',
      'h-4',
      'min-w-4',
      'ring-2 ring-background',
    ]) {
      expect(badge).not.toContain(literal)
    }
    const sidebar = readFileSync(
      resolve(__dirname, '../../../../../apps/web/src/components/sidebar/SidebarUserRow.tsx'),
      'utf8',
    )
    expect(sidebar).toContain('withRing')
    expect(sidebar).not.toContain('ring-2 ring-background')
  })

  it('RN/扩展/侧栏导航的未读角标统一走唯一组件与 999+ 口径', () => {
    const rnBadge = readFileSync(
      resolve(__dirname, '../../../../ui-native/src/unread-badge.tsx'),
      'utf8',
    )
    expect(rnBadge).toContain('UNREAD_BADGE_STYLE')
    expect(rnBadge).toContain('formatUnreadBadgeText')
    const rnScreens = [
      '../../../../app/src/features/home/HomeScreen.tsx',
      '../../../../app/src/features/message-center/MessageCenterScreen.tsx',
      '../../../../app/src/features/messages/ConversationListBody.tsx',
      '../../../../app/src/features/chat-room/ChatRoomScreen.tsx',
    ]
    for (const rel of rnScreens) {
      const src = readFileSync(resolve(__dirname, rel), 'utf8')
      expect(src).toContain('UnreadCountBadge')
      expect(src).not.toContain("'99+'")
    }
    const webNav = readFileSync(
      resolve(__dirname, '../../../../../apps/web/src/components/sidebar/ExpandableNavItem.tsx'),
      'utf8',
    )
    expect(webNav).toContain('<UnreadCountBadge count={badgeCount}')
    expect(webNav).not.toContain('99+')
    const extBell = readFileSync(
      resolve(
        __dirname,
        '../../../../../apps/extension/entrypoints/components/NotificationBell.tsx',
      ),
      'utf8',
    )
    expect(extBell).toContain('<UnreadCountBadge count={count}')
    expect(extBell).not.toContain('99+')
  })

  it('通知中心/扩展侧栏/小程序/RN 页签与总管未读角标继续收口到唯一组件', () => {
    const readRepo = (rel: string) =>
      readFileSync(resolve(__dirname, '../../../../..', rel), 'utf8')

    const center = readRepo('apps/web/src/components/feature-center/NotificationCenter.tsx')
    expect(center).toContain('<UnreadCountBadge count={unreadCount}')
    expect(center).not.toContain('text-size-caption font-medium leading-none tabular-nums')

    for (const rel of [
      'apps/extension/entrypoints/sidepanel/SidepanelApp.tsx',
      'apps/extension/entrypoints/sidepanel/components/AppListPage.tsx',
      'apps/extension/entrypoints/components/QuickActionButton.tsx',
    ]) {
      const src = readRepo(rel)
      expect(src).toContain('UnreadCountBadge')
      expect(src).not.toContain('bg-destructive text-primary-foreground')
      expect(src).not.toContain('bg-destructive text-white')
    }

    const taroBadge = readRepo('apps/miniapp-taro/src/components/UnreadCountBadge.tsx')
    expect(taroBadge).toContain('UNREAD_BADGE_STYLE')
    expect(taroBadge).toContain('formatUnreadBadgeText')
    const taroList = readRepo('apps/miniapp-taro/src/components/PrivateMessageList.tsx')
    expect(taroList).toContain('<UnreadCountBadge')
    expect(taroList).not.toContain('bg-destructive')

    const tabs = readRepo('packages/app/src/components/common/SegmentedTabs.tsx')
    expect(tabs).toContain('<UnreadCountBadge count={item.unreadCount}')
    const centerScreen = readRepo(
      'packages/app/src/features/message-center/MessageCenterScreen.tsx',
    )
    expect(centerScreen).toContain('unreadCount: tab.unread')

    const reports = readRepo('packages/app/src/features/master/master-screen-reports-sheet.tsx')
    expect(reports).toContain('<UnreadCountBadge count={unread}')
    const more = readRepo('packages/app/src/features/master/master-screen-more-sheet.tsx')
    expect(more).toContain('<UnreadCountBadge count={item.badge}')

    const chatList = readRepo('apps/web/src/components/chat/conversation-list.tsx')
    expect(chatList).toContain('<UnreadCountBadge count={unreadCount}')
    expect(chatList).not.toContain('bg-primary/10 px-1 text-size-badge')

    for (const rel of [
      'apps/web/src/components/sidebar/SidebarQuickActions.tsx',
      'apps/web/src/components/ide/activity-bar.tsx',
      'apps/web/src/components/ide/terminal-tab-bar/RecordingDrawer.tsx',
    ]) {
      const src = readRepo(rel)
      expect(src).toContain('formatUnreadBadgeText')
      expect(src).not.toContain("'99+'")
    }
  })

  it('管理端会话/客服列表与总管值班汇报的未读数字角标继续收口到唯一组件', () => {
    const readRepo = (rel: string) =>
      readFileSync(resolve(__dirname, '../../../../..', rel), 'utf8')

    const wechat = readRepo('apps/web/app/(main)/admin/wechat-hub/ConversationsPanel.tsx')
    expect(wechat).toContain('UnreadCountBadge')
    expect(wechat).toContain('<UnreadCountBadge count={item.unreadCount}')
    expect(wechat).not.toContain("'99+'")
    expect(wechat).not.toContain('bg-cta')

    const customerService = readRepo('apps/web/app/(main)/admin/customer-service/page.tsx')
    expect(customerService).toContain('UnreadCountBadge')
    expect(customerService).toContain('<UnreadCountBadge count={s.unread}')
    expect(customerService).not.toContain('bg-red-500 px-1.5 text-label text-white')

    const masterInbox = readRepo('apps/web/src/components/master/MasterReportInbox.tsx')
    expect(masterInbox).toContain('<UnreadCountBadge count={v.unread}')
    expect(masterInbox).not.toContain(
      'rounded-md bg-master-red px-1 pt-px text-size-badge leading-none tabular-nums text-white',
    )
  })

  it('未读数字文案在各端收口到共享格式化，RN 头像角标消费共享描边规格', () => {
    const readRepo = (rel: string) =>
      readFileSync(resolve(__dirname, '../../../../..', rel), 'utf8')

    expect(readRepo('apps/extension/entrypoints/sidepanel/pages/NotificationsPage.tsx')).toContain(
      'formatUnreadBadgeText(unread)',
    )
    expect(readRepo('apps/extension/entrypoints/sidepanel/pages/MessagesPage.tsx')).toContain(
      'formatUnreadBadgeText(unreadCount)',
    )
    expect(readRepo('apps/web/app/(main)/notifications/page.tsx')).toContain(
      'formatUnreadBadgeText(unread)',
    )
    expect(readRepo('apps/web/app/(main)/news/NewsFeedToolbar.tsx')).toContain(
      'formatUnreadBadgeText(unreadCount)',
    )
    expect(readRepo('packages/app/src/features/agent-teams/AgentTeamsScreen.tsx')).toContain(
      'formatUnreadBadgeText(unreadOwnCount)',
    )

    const rnBadge = readRepo('packages/ui-native/src/unread-badge.tsx')
    expect(rnBadge).toContain('withRing')
    expect(rnBadge).toContain('S.ringWidth')
    const messageCenter = readRepo(
      'packages/app/src/features/message-center/MessageCenterScreen.tsx',
    )
    expect(messageCenter).toContain('withRing')
    expect(messageCenter).toContain('ringColor={tk.surface.card}')
  })
})
