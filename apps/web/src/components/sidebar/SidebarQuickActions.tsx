// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Plus, Package, Clock, PackageOpen, Bot, AudioLines } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getDesktopSkydiveSettings, wakeDesktopVoice } from '@/lib/desktop-hud-voice'
import { useDesktop } from '@/hooks/use-desktop'
import {
  SIDEBAR_QUICK_ICON_ACTIVE_CLASS,
  SIDEBAR_QUICK_ICON_CLASS,
  SIDEBAR_QUICK_ITEM_ACTIVE_CLASS,
  SIDEBAR_QUICK_ITEM_CLASS,
} from '@/lib/nav-styles'
import { Tooltip } from '@/components/feedback'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { Button, CountBadge } from '@ihui/ui-react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'

/**
 * 侧边栏顶部快捷操作区:新建任务 / 插件市场 / 自动化任务 / 产物中心 四个按钮(展开态显示文字,折叠态只显图标)。
 * 从原 Sidebar.navContent 抽出,主组件直接渲染 <SidebarQuickActions />。
 */
export function SidebarQuickActions({
  collapsed,
  onCloseMobile,
}: {
  collapsed: boolean
  onCloseMobile: () => void
}) {
  const t = useTranslations('nav')
  const tchat = useTranslations('aiChat')
  const tdesktop = useTranslations('chat')
  const { isDesktop } = useDesktop()
  const [wakeShortcut, setWakeShortcut] = React.useState('Ctrl+Alt+H')
  React.useEffect(() => {
    if (!isDesktop) {
      setWakeShortcut('Ctrl+Alt+H')
      return
    }
    let cancelled = false
    void getDesktopSkydiveSettings().then((settings) => {
      if (!cancelled && settings?.hudShortcut) setWakeShortcut(settings.hudShortcut)
    })
    return () => {
      cancelled = true
    }
  }, [isDesktop])
  // 2026-10-30 G3 产物中心:入口文案放 artifacts.* 命名空间(与页面词同源,不动 nav)
  const tart = useTranslations('artifacts')
  const pathname = usePathname()
  const router = useRouter()
  const aiPanelOpen = useAiPanelStore((s) => s.open)
  // 2026-11-28 用户定档:总管不再单独做页,作为 AI 面板的一种内容形态;
  // 侧边栏入口放在「新建任务」上方,点击 = 打开面板 + 切到总管。
  const masterMode = useAiPanelStore((s) => s.masterMode)
  const openMaster = useAiPanelStore((s) => s.openMaster)
  // 2026-08-29 迁移整合:AI 面板 header"新建任务"按钮已移除,能力统一到此按钮。
  // isStreaming 时禁用(原 header 按钮 disabled={isStreaming} 能力)。
  const isStreaming = useChatStore((s) => s.isStreaming)
  // 有删除申请卡着时，入口自己长红点 —— 不必先点进去才知道有事。
  const masterPending = useMasterPendingCount()

  // 新建任务 = 打开 AI 面板(若未开) + 新建会话。
  // 只派发 global-shortcut:new-chat 事件:streaming 门控 + 自动开面板 + 会话重置
  // 全部由 ai-side-panel 监听器单点收敛(DRY),侧边栏/Ctrl+Shift+N/桌面端快捷键行为完全一致。
  const handleNewTask = () => {
    window.dispatchEvent(new CustomEvent('global-shortcut:new-chat'))
  }

  // 2026-12-20 首屏减负:快捷入口默认 <Link> 视口预取同样会在首屏水合后并发发 RSC 请求,
  // 改为悬停/聚焦显式 full 预取(与 NavLink 同口径):点击仍命中缓存,首屏不再抢带宽。
  const prefetchFull = (href: string) => () => {
    router.prefetch(href, { kind: 'full' } as Parameters<typeof router.prefetch>[1])
  }

  return (
    <>
      {/* 2026-12-29(唤醒入口):桌面端常驻「唤醒语音」按钮。
          此前只有聊天输入框里一枚小图标、头像菜单里的「打开协作条」和隐藏的 Ctrl+Alt+H,
          普通用户找不到唤醒入口;这里给到可见文字、图标与快捷键角标,点一下直接唤醒 HUD + 实时语音。
          属于平台独占:Windows 桌面端。 */}
      {isDesktop && (
        <div className={cn('mb-1', collapsed && 'flex justify-center')}>
          {collapsed ? (
            <Tooltip content={`${tdesktop('desktopSkydiveWake')} · ${wakeShortcut}`} side="right">
              <Button
                variant="bare"
                size="icon-lg"
                type="button"
                onClick={() => void wakeDesktopVoice()}
                aria-label={tdesktop('desktopSkydiveWake')}
                data-testid="quick-desktop-voice-wake"
                className={SIDEBAR_QUICK_ICON_CLASS}
              >
                <AudioLines className="h-5 w-5" />
              </Button>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={() => void wakeDesktopVoice()}
              data-testid="quick-desktop-voice-wake"
              className={SIDEBAR_QUICK_ITEM_CLASS}
            >
              <AudioLines className="h-5 w-5 shrink-0" />
              <span className="min-w-0 whitespace-nowrap text-left">
                {tdesktop('desktopSkydiveWake')}
              </span>
              <kbd
                data-sidebar-expanded-only
                className="ml-auto shrink-0 rounded-md border border-line-divider px-1 py-0.5 font-mono text-badge leading-none text-muted-foreground"
              >
                {wakeShortcut}
              </kbd>
            </button>
          )}
        </div>
      )}

      {/* AI总管入口(2026-11-28 用户定档):
          不新开页面,点击把现有 AI 面板切成总管形态,并落到 `/master` 工作台;
          工作台不再单独占侧栏入口,日常队列和八卡都收进总管工作展示区。 */}
      <div className={cn('mb-1', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={`${tchat('masterTitle')} · Ctrl+U`} side="right">
            <Button
              variant="bare"
              size="icon-lg"
              type="button"
              onClick={() => {
                openMaster()
                router.push('/master')
                onCloseMobile()
              }}
              aria-label={tchat('masterTitle')}
              aria-pressed={masterMode && aiPanelOpen}
              data-testid="quick-master"
              className={cn(
                SIDEBAR_QUICK_ICON_CLASS,
                'relative',
                masterMode && aiPanelOpen && SIDEBAR_QUICK_ICON_ACTIVE_CLASS,
              )}
            >
              <Bot className="h-5 w-5" />
              {masterPending !== null && masterPending > 0 && (
                <CountBadge
                  count={masterPending}
                  toneClassName="bg-master-red-soft text-master-red"
                  aria-label={t('pendingCountAria', { count: masterPending })}
                  className="absolute -right-0.5 -top-0.5"
                />
              )}
            </Button>
          </Tooltip>
        ) : (
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => {
              openMaster()
              router.push('/master')
              onCloseMobile()
            }}
            aria-pressed={masterMode && aiPanelOpen}
            data-testid="quick-master"
            className={cn(
              SIDEBAR_QUICK_ITEM_CLASS,
              masterMode && aiPanelOpen && SIDEBAR_QUICK_ITEM_ACTIVE_CLASS,
            )}
          >
            <Bot className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{tchat('masterTitle')}</span>
            {/* 快捷键可发现性(2026-12-07):Ctrl+U 原先只活在注册表里,用户不知道;
                角标常驻展示,不弹窗不打扰。 */}
            <kbd
              data-sidebar-expanded-only
              className="ml-auto shrink-0 rounded-md border border-line-divider px-1 py-0.5 font-mono text-badge leading-none text-muted-foreground"
            >
              Ctrl+U
            </kbd>
            {masterPending !== null && masterPending > 0 && (
              <CountBadge
                aria-label={t('pendingCountAria', { count: masterPending })}
                toneClassName="bg-master-red-soft text-master-red"
                className="ml-1 shrink-0"
              >
                {formatUnreadBadgeText(masterPending)}
              </CountBadge>
            )}
          </Button>
        )}
      </div>

      {/* 新建任务按钮(对齐旧架构 .nav-new-chat,黑白对调主题)
            2026-07-19 用户反馈:整体偏灰,不再用极端黑/白对比;
            2026-11-11 用户反馈:该按钮与导航项不同,不需要「选中」语义,却常驻灰底,
            看起来像一直处于激活态 —— 与首页误高亮同型观感问题。
            现改为与下方导航项/快捷钮完全一致的默认透明 + hover 弱底(sidebar-item-hover-bg),
            不再有常驻底色;文字仍用 text-foreground 保持可读性。
            2026-08-29 迁移整合:AI 面板 header"新建任务"按钮已移除,入口统一到此按钮。
            能力 = 打开 AI 面板 + 新建会话(handleNewTask);流式中禁用(原 header 按钮能力)。 */}
      <div className={cn('mb-1', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={tchat('newConversation')} side="right">
            <span className="inline-flex">
              <Button
                variant="bare"
                size="icon-lg"
                type="button"
                onClick={handleNewTask}
                disabled={isStreaming}
                aria-label={tchat('newConversation')}
                aria-pressed={aiPanelOpen}
                data-testid="quick-new-task"
                // 2026-11-26 起 4px 档删除,control 与 chip 同为 md=6px:
                // 三枚快捷钮与导航项统一取 rounded-md,不再有 sm/md 两档并存。
                className={cn(
                  SIDEBAR_QUICK_ICON_CLASS,
                  'disabled:cursor-not-allowed disabled:opacity-40',
                )}
              >
                <Plus className="h-5 w-5" />
              </Button>
            </span>
          </Tooltip>
        ) : (
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={handleNewTask}
            disabled={isStreaming}
            aria-pressed={aiPanelOpen}
            data-testid="quick-new-task"
            className={cn(
              SIDEBAR_QUICK_ITEM_CLASS,
              'disabled:cursor-not-allowed disabled:opacity-40',
            )}
          >
            <Plus className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{tchat('newConversation')}</span>
          </Button>
        )}
      </div>

      {/* 插件市场按钮(2026-07-22 新增,位于"新建任务"按钮正下方)
            - 与新建任务按钮共用 SIDEBAR_QUICK_ITEM_CLASS(几何来自快捷区基类,颜色由快捷区常量统一)
            - 2026-12-11 起颜色/悬停/active 全部走 nav-styles 的 SIDEBAR_QUICK_* 四件套,调用点不再写色
            - 2026-07-22 用户反馈:默认不应与新建任务一样有灰底,改为透明 */}
      <div className={cn('mb-1', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={t('pluginMarket')} side="right">
            <Button
              asChild
              variant="bare"
              size="icon-lg"
              aria-label={t('pluginMarket')}
              className={cn(
                SIDEBAR_QUICK_ICON_CLASS,
                pathname.startsWith('/plugins') && SIDEBAR_QUICK_ICON_ACTIVE_CLASS,
              )}
            >
              <Link
                href="/plugins"
                prefetch={false}
                onPointerEnter={prefetchFull('/plugins')}
                onFocus={prefetchFull('/plugins')}
                onClick={onCloseMobile}
                aria-current={pathname.startsWith('/plugins') ? 'page' : undefined}
              >
                <Package className="h-5 w-5" />
              </Link>
            </Button>
          </Tooltip>
        ) : (
          <Link
            href="/plugins"
            onClick={onCloseMobile}
            aria-current={pathname.startsWith('/plugins') ? 'page' : undefined}
            className={cn(
              SIDEBAR_QUICK_ITEM_CLASS,
              pathname.startsWith('/plugins') && SIDEBAR_QUICK_ITEM_ACTIVE_CLASS,
            )}
          >
            <Package className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{t('pluginMarket')}</span>
          </Link>
        )}
      </div>

      {/* 自动化按钮(2026-12-18 页面治理):指向统一的定时自动化中心 /automations；
          原自媒体自动化旧页已真删，其内置定时任务管理并入 /automations 第二个标签页。 */}
      <div className={cn('mb-1', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={t('automationsNav')} side="right">
            <Button
              asChild
              variant="bare"
              size="icon-lg"
              aria-label={t('automationsNav')}
              className={cn(
                SIDEBAR_QUICK_ICON_CLASS,
                pathname.startsWith('/automations') && SIDEBAR_QUICK_ICON_ACTIVE_CLASS,
              )}
            >
              <Link
                href="/automations"
                prefetch={false}
                onPointerEnter={prefetchFull('/automations')}
                onFocus={prefetchFull('/automations')}
                onClick={onCloseMobile}
                aria-current={pathname.startsWith('/automations') ? 'page' : undefined}
              >
                <Clock className="h-5 w-5" />
              </Link>
            </Button>
          </Tooltip>
        ) : (
          <Link
            href="/automations"
            onClick={onCloseMobile}
            aria-current={pathname.startsWith('/automations') ? 'page' : undefined}
            className={cn(
              SIDEBAR_QUICK_ITEM_CLASS,
              pathname.startsWith('/automations') && SIDEBAR_QUICK_ITEM_ACTIVE_CLASS,
            )}
          >
            <Clock className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{t('automationsNav')}</span>
          </Link>
        )}
      </div>

      {/* 产物中心按钮(2026-10-30 G3 新增,快捷区第4个)
            - 样式与插件市场/自动化同款:默认透明仅 hover 出 sidebar-item-hover-bg 弱底,
              active 态(/artifacts 路由命中)用反色锁定(亮色黑底白字 / 暗色白底黑字);折叠态 36×36 图标按钮
            - 文案取 artifacts.navEntry(与产物中心页面词同源) */}
      <div className={cn('mb-1', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={tart('navEntry')} side="right">
            <Button
              asChild
              variant="bare"
              size="icon-lg"
              aria-label={tart('navEntry')}
              className={cn(
                SIDEBAR_QUICK_ICON_CLASS,
                pathname.startsWith('/artifacts') && SIDEBAR_QUICK_ICON_ACTIVE_CLASS,
              )}
            >
              <Link
                href="/artifacts"
                prefetch={false}
                onPointerEnter={prefetchFull('/artifacts')}
                onFocus={prefetchFull('/artifacts')}
                onClick={onCloseMobile}
                aria-current={pathname.startsWith('/artifacts') ? 'page' : undefined}
              >
                <PackageOpen className="h-5 w-5" />
              </Link>
            </Button>
          </Tooltip>
        ) : (
          <Link
            href="/artifacts"
            onClick={onCloseMobile}
            aria-current={pathname.startsWith('/artifacts') ? 'page' : undefined}
            className={cn(
              SIDEBAR_QUICK_ITEM_CLASS,
              pathname.startsWith('/artifacts') && SIDEBAR_QUICK_ITEM_ACTIVE_CLASS,
            )}
          >
            <PackageOpen className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{tart('navEntry')}</span>
          </Link>
        )}
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
