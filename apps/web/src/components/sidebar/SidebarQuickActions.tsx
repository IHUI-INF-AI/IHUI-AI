// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { usePathname } from 'next/navigation'
import { useNavigateWithProgress } from '@/stores/navigation'
import { useTranslations } from 'next-intl'
import { Package, Clock, PackageOpen, Bot } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { CountBadge } from '@ihui/ui-react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { useFullPrefetch } from './use-nav-prefetch'
import { SidebarMenuItem } from './SidebarMenuItem'

/**
 * 新建任务加号图标。
 *
 * Lucide 原生 Plus 的路径只占 24×24 画布的 5–19(14×14),在 20px 盒子里实际只画约 11.7px;
 * 同列 AI总管 / 插件市场 / 自动化 / 产物 图标实际绘制范围是 16~20px,肉眼看起来加号小一圈。
 * 这里保持 20px 盒子和 2px 描边不变,只把横竖线扩到 3–21(18×18),与同列图标观感齐平,
 * 不靠放大盒子改变文字起点(仍为 x=48)。
 */
function NewTaskPlusIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 12h18" />
      <path d="M12 3v18" />
    </svg>
  )
}

/**
 * 侧边栏顶部快捷操作区:AI总管 / 新建任务 / 插件市场 / 自动化 / 产物。
 * 五枚入口(展开态与折叠态)统一经过 SidebarMenuItem —— 与下方所有导航菜单行共用同一个
 * 共享 Button 基座与同一组样式常量,不再出现「两枚走 Button、三枚裸 Link」的分裂。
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
  // 2026-10-30 G3 产物中心:入口文案放 artifacts.* 命名空间(与页面词同源,不动 nav)
  const tart = useTranslations('artifacts')
  const pathname = usePathname()
  // 2026-12-30:与侧栏其余导航入口统一走带进度反馈的导航,不再裸 router.push 静默等待
  const navigate = useNavigateWithProgress()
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
  const masterActive = masterMode && aiPanelOpen

  const isUnderPath = (base: string) => pathname === base || pathname.startsWith(`${base}/`)
  // 2026-12-30 修复:此前 pluginActive 会把 /plugins-xxx 等前缀相近路由误判为当前入口。
  const pluginActive = isUnderPath('/plugins')
  const automationsActive = isUnderPath('/automations')
  const artifactsActive = isUnderPath('/artifacts')

  // 新建任务 = 打开 AI 面板(若未开) + 新建会话。
  // 只派发 global-shortcut:new-chat 事件:streaming 门控 + 自动开面板 + 会话重置
  // 全部由 ai-side-panel 监听器单点收敛(DRY),侧边栏/Ctrl+Shift+N/桌面端快捷键行为完全一致。
  const handleNewTask = () => {
    window.dispatchEvent(new CustomEvent('global-shortcut:new-chat'))
    // 2026-12-30 修复:移动端抽屉点「新建任务」后收起抽屉,避免新会话被抽屉盖住
    onCloseMobile()
  }

  // 2026-12-20 首屏减负:快捷入口默认 Link 视口预取同样会在首屏水合后并发发 RSC 请求,
  // 改为悬停/聚焦显式 full 预取(与 NavLink 同口径,单一实现 useFullPrefetch):
  // 折叠态与展开态都要 prefetch={false} + onPointerEnter/onFocus,点击仍命中缓存,首屏不再抢带宽。
  const prefetch = useFullPrefetch()

  return (
    <>
      {/* AI总管入口(2026-11-28 用户定档):
          不新开页面,点击把现有 AI 面板切成总管形态,并落到 `/master` 工作台。 */}
      <div className={cn(collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={`${tchat('masterTitle')} · Ctrl+U`} side="right">
            <SidebarMenuItem
              collapsed
              type="button"
              onClick={() => {
                openMaster()
                navigate('/master')
                onCloseMobile()
              }}
              aria-label={tchat('masterTitle')}
              aria-pressed={masterActive}
              data-testid="quick-master"
              active={masterActive}
              className="relative"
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
            </SidebarMenuItem>
          </Tooltip>
        ) : (
          <SidebarMenuItem
            type="button"
            onClick={() => {
              openMaster()
              navigate('/master')
              onCloseMobile()
            }}
            aria-pressed={masterActive}
            data-testid="quick-master"
            active={masterActive}
          >
            <Bot className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate text-left">{tchat('masterTitle')}</span>
            {/* 快捷键可发现性(2026-12-07):Ctrl+U 原先只活在注册表里,用户不知道;
                角标常驻展示,不弹窗不打扰。
                2026-12-30 实测修复:160px 最小侧栏里「图标 20 + gap 10 + 中文标签 39.5 +
                gap 10 + 快捷键 46」比内容宽 124 多 1.5px,标签又没做截断(只写了 nowrap),
                文字整段溢出压在 Ctrl+U 上(英文 AI Steward 直接重叠 17px)。
                这里把快捷键左右内边距收到 px-0.5(省 4px,中文标签 42px 盒能完整放下),
                标签统一走 truncate:放不下时出省略号,绝不覆盖兄弟元素。 */}
            <kbd
              data-sidebar-expanded-only
              className="ml-auto shrink-0 rounded-md border border-line-divider px-0.5 py-0.5 font-mono text-badge leading-none text-muted-foreground"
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
          </SidebarMenuItem>
        )}
      </div>

      {/* 新建任务按钮：流式中禁用；折叠态保留 <span> 包裹以便禁用时 Tooltip 仍可触发。 */}
      <div className={cn(collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={tchat('newConversation')} side="right">
            <span className="inline-flex">
              <SidebarMenuItem
                collapsed
                type="button"
                onClick={handleNewTask}
                disabled={isStreaming}
                aria-label={tchat('newConversation')}
                aria-pressed={aiPanelOpen}
                data-testid="quick-new-task"
                className="disabled:cursor-not-allowed disabled:opacity-40"
              >
                <NewTaskPlusIcon className="h-5 w-5" />
              </SidebarMenuItem>
            </span>
          </Tooltip>
        ) : (
          <SidebarMenuItem
            type="button"
            onClick={handleNewTask}
            disabled={isStreaming}
            aria-pressed={aiPanelOpen}
            data-testid="quick-new-task"
            className="disabled:cursor-not-allowed disabled:opacity-40"
          >
            <NewTaskPlusIcon className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate text-left">{tchat('newConversation')}</span>
          </SidebarMenuItem>
        )}
      </div>

      {/* 插件市场按钮 */}
      <div className={cn(collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={t('pluginMarket')} side="right">
            <SidebarMenuItem
              href="/plugins"
              collapsed
              active={pluginActive}
              prefetch={false}
              onPointerEnter={() => prefetch('/plugins')}
              onFocus={() => prefetch('/plugins')}
              onClick={onCloseMobile}
              aria-label={t('pluginMarket')}
              aria-current={pluginActive ? 'page' : undefined}
            >
              <Package className="h-5 w-5" />
            </SidebarMenuItem>
          </Tooltip>
        ) : (
          <SidebarMenuItem
            href="/plugins"
            active={pluginActive}
            prefetch={false}
            onPointerEnter={() => prefetch('/plugins')}
            onFocus={() => prefetch('/plugins')}
            onClick={onCloseMobile}
            aria-current={pluginActive ? 'page' : undefined}
          >
            <Package className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate text-left">{t('pluginMarket')}</span>
          </SidebarMenuItem>
        )}
      </div>

      {/* 自动化按钮(2026-12-18 页面治理):指向统一的定时自动化中心 /automations */}
      <div className={cn(collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={t('automationsNav')} side="right">
            <SidebarMenuItem
              href="/automations"
              collapsed
              active={automationsActive}
              prefetch={false}
              onPointerEnter={() => prefetch('/automations')}
              onFocus={() => prefetch('/automations')}
              onClick={onCloseMobile}
              aria-label={t('automationsNav')}
              aria-current={automationsActive ? 'page' : undefined}
            >
              <Clock className="h-5 w-5" />
            </SidebarMenuItem>
          </Tooltip>
        ) : (
          <SidebarMenuItem
            href="/automations"
            active={automationsActive}
            prefetch={false}
            onPointerEnter={() => prefetch('/automations')}
            onFocus={() => prefetch('/automations')}
            onClick={onCloseMobile}
            aria-current={automationsActive ? 'page' : undefined}
          >
            <Clock className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate text-left">{t('automationsNav')}</span>
          </SidebarMenuItem>
        )}
      </div>

      {/* 产物中心按钮(2026-10-30 G3 新增,文案取 artifacts.navEntry) */}
      <div className={cn(collapsed && 'flex justify-center')}>
        {collapsed ? (
          <Tooltip content={tart('navEntry')} side="right">
            <SidebarMenuItem
              href="/artifacts"
              collapsed
              active={artifactsActive}
              prefetch={false}
              onPointerEnter={() => prefetch('/artifacts')}
              onFocus={() => prefetch('/artifacts')}
              onClick={onCloseMobile}
              aria-label={tart('navEntry')}
              aria-current={artifactsActive ? 'page' : undefined}
            >
              <PackageOpen className="h-5 w-5" />
            </SidebarMenuItem>
          </Tooltip>
        ) : (
          <SidebarMenuItem
            href="/artifacts"
            active={artifactsActive}
            prefetch={false}
            onPointerEnter={() => prefetch('/artifacts')}
            onFocus={() => prefetch('/artifacts')}
            onClick={onCloseMobile}
            aria-current={artifactsActive ? 'page' : undefined}
          >
            <PackageOpen className="h-5 w-5 shrink-0" />
            <span className="min-w-0 truncate text-left">{tart('navEntry')}</span>
          </SidebarMenuItem>
        )}
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
