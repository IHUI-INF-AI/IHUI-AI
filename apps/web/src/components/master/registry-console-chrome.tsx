// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管注册台的顶部菜单栏、左侧栏与 embedded 页签条。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { FileText, Menu, PanelLeft, Plus, Search, Sparkles } from 'lucide-react'

import { MasterConsoleNav } from './MasterConsoleNav'
import type { RegistryConsoleData } from './registry-console-data'
import { TapTarget, Button } from '@ihui/ui-react'

export function RegistryConsoleHeader({
  ctx,
  sidebarOpen = true,
  onToggleSidebar,
  onSearch,
}: {
  ctx: RegistryConsoleData
  sidebarOpen?: boolean
  onToggleSidebar?: () => void
  onSearch?: () => void
}) {
  const t = useTranslations('registryConsole')
  return (
    <header className="flex h-[60px] shrink-0 items-center gap-1 bg-master-soft-4 px-3 text-size-body text-master-ink-muted">
      <Button
        asChild
        variant="bare"
        size="icon-sm"
        aria-label={t('backWorkspaceAria')}
        className="mr-1 text-master-ink-subtle transition hover:bg-master-soft-4 hover:text-master-ink-muted"
      >
        <Link href="/workspace">
          <PanelLeft />
        </Link>
      </Button>
      <Button
        variant="bare"
        size="icon-sm"
        type="button"
        aria-label={t('menuAria')}
        aria-expanded={sidebarOpen}
        aria-controls="master-console-sidebar"
        onClick={onToggleSidebar}
        className="flex text-master-ink-muted transition hover:bg-master-soft-4"
      >
        <Menu className="h-4 w-4" />
      </Button>
      <Button
        variant="bare"
        size="icon-sm"
        type="button"
        aria-label={t('searchAria')}
        onClick={onSearch ?? (() => ctx.setView('registry'))}
        className="flex text-master-ink-muted transition hover:bg-master-soft-4"
      >
        <Search className="h-4 w-4" />
      </Button>
      {(['menuFile', 'menuEdit', 'menuView', 'menuHelp'] as const).map((key) => (
        <span
          key={key}
          className="cursor-default rounded-md px-2 py-1 text-size-body text-master-ink-subtle"
        >
          {t(key)}
        </span>
      ))}
      <div className="ml-auto flex items-center gap-3 pr-1 text-size-caption text-master-ink-subtle">
        <Sparkles className="h-4 w-4 text-master-ink-faint" />
      </div>
    </header>
  )
}

/** 左侧栏：新建任务 + 主导航 + 最近智能体。 */
export function RegistryConsoleSidebar({ ctx }: { ctx: RegistryConsoleData }) {
  const t = useTranslations('registryConsole')
  return (
    <aside
      id="master-console-sidebar"
      className="flex w-[min(21rem,57%)] min-w-0 shrink-0 flex-col overflow-hidden px-3 pb-3"
    >
      <TapTarget
        type="button"
        onClick={ctx.newConversation}
        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-size-strong text-master-ink-muted transition hover:bg-master-soft-4"
      >
        <Plus className="h-[18px] w-[18px] text-master-ink-muted" />
        {t('newTask')}
      </TapTarget>

      <MasterConsoleNav
        items={ctx.navItems}
        view={ctx.view}
        onSelect={(key) => {
          ctx.setView(key)
        }}
        variant="sidebar"
      />

      <div className="mt-6 px-1">
        <p className="px-2 pb-1 text-size-body-sm text-master-ink-subtle">{t('recentAgents')}</p>
        <div className="space-y-0.5">
          {ctx.projectItems.map((item) => (
            <TapTarget
              key={item.id}
              type="button"
              onClick={() => {
                ctx.setView('registry')
                void ctx.inspect(item)
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-size-body-sm text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" />
              <span className="min-w-0 flex-1 truncate">
                {item.displayName || t('untitledAgent')}
              </span>
              {item.status === 'active' && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-master-info" />
              )}
            </TapTarget>
          ))}
          {ctx.projectItems.length === 0 && (
            <p className="px-2 py-2 text-size-body-sm text-master-ink-faint">{t('noAgents')}</p>
          )}
        </div>
      </div>
    </aside>
  )
}

/** embedded 形态下的页签条（含「关闭工作区」出口）。 */
export function RegistryConsoleTabs({
  ctx,
  keepPanelOpen,
  onCloseWorkspace,
}: {
  ctx: RegistryConsoleData
  keepPanelOpen: boolean
  onCloseWorkspace?: () => void
}) {
  const t = useTranslations('registryConsole')
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 px-3">
      <MasterConsoleNav
        items={ctx.embeddedItems}
        view={ctx.view}
        onSelect={(key) => {
          ctx.setView(key)
        }}
        variant="tabs"
      />
      {onCloseWorkspace && !keepPanelOpen && (
        <Button
          variant="bare"
          type="button"
          onClick={onCloseWorkspace}
          className="h-auto ml-auto inline-flex shrink-0 items-center rounded-md px-2.5 py-1 text-master-ink-muted transition hover:bg-master-soft-2 hover:text-master-ink"
        >
          {t('closeWorkspace')}
        </Button>
      )}
    </div>
  )
}

/** 智能体库（非 embedded）：新建表单 + 搜索筛状态 + 卡片网格。 */
