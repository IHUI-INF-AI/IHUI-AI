// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  FolderGit2,
  LayoutDashboard,
  LayoutGrid,
  PanelRightOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { ArrowUpRight, ChevronDown } from '@/components/icons/lucide-safe'
import { getMasterStarterPromptItems } from '@ihui/shared'
import { Button, QuickActionButton } from '@ihui/ui-react'

import {
  useMasterPendingCount,
  useMasterPendingQueue,
  refreshMasterPendingCount,
} from '@/hooks/use-master-pending-count'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { askMaster } from './master-ask'
import { MasterPendingQueue } from './MasterPendingQueue'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MASTER_QUICK_LINKS } from './master-quick-links'
import { MasterStarterRoleTabs, useMasterStarterRole } from './master-starter-role'

/**
 * 驾驶舱首屏「三块」（2027-01-01 Y1-Q1-02 方案 B）。
 *
 * 默认只看今天要处理的：今日待你拍板 → 一句话派活 → 三条开口示例；
 * 原来的新手引导、智能体库、动态栏与全部深链入口降到二级（页签 / 下方入口行 / 全部入口折叠）。
 * 只复用现有数据源与按钮：待确认走 useMasterPendingCount，派活与示例走 askMaster，
 * 示例文案来自共享 getMasterStarterPromptItems，不另建第二套总管会话或第二套词条。
 */
interface MasterCockpitHomeProps {
  guest?: boolean
  /** 首屏输入条由 MasterCockpit 注入，沿用粗懒加载的 MasterQuickAsk（发送队列不变）。 */
  quickAsk: React.ReactNode
  onOpenAgents: () => void
  onOpenPulse: () => void
  onOpenOps: () => void
}

const CARD_CLASS =
  'rounded-xl border border-line-divider bg-master-surface px-4 py-3 shadow-elevation-sm'
const SECONDARY_BUTTON_CLASS = `gap-1.5 rounded-md text-size-caption font-normal text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink [&_svg]:size-3.5 ${MASTER_FOCUS_RING}`

export function MasterCockpitHome({
  guest = false,
  quickAsk,
  onOpenAgents,
  onOpenPulse,
  onOpenOps,
}: MasterCockpitHomeProps) {
  const t = useTranslations('masterCockpit')
  const rootT = useTranslations()
  const quickLinkT = useTranslations('masterQuickLinks')
  const pending = useMasterPendingCount()
  const pendingQueue = useMasterPendingQueue()
  const [starterRole, setStarterRole] = useMasterStarterRole()
  const starters = getMasterStarterPromptItems(rootT, { role: starterRole })

  const pendingKnown = !guest && pending !== null
  const pendingHasItems = pendingKnown && pending > 0
  const pendingStatus = guest
    ? t('homePendingGuest')
    : pending === null
      ? t('homePendingUnavailable')
      : pending === 0
        ? t('homePendingZero')
        : t('homePendingCountUnit')

  return (
    <div
      data-testid="master-cockpit-home"
      className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[720px] flex-col justify-center gap-3">
        <section
          data-testid="master-home-pending"
          aria-labelledby="master-home-pending-title"
          className={CARD_CLASS}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="master-home-pending-title"
                className="flex items-center gap-1.5 text-size-label font-medium text-master-ink"
              >
                <ShieldCheck className="h-4 w-4 text-master-ink-muted" aria-hidden />
                {t('homePendingTitle')}
              </h2>
              <p className="mt-1 text-size-caption text-master-ink-muted">
                {t('homePendingSubtitle')}
              </p>
            </div>
            {!guest ? (
              <Button
                variant="icon-muted"
                size="icon"
                aria-label={t('homeRefreshAria')}
                data-testid="master-home-pending-refresh"
                onClick={() => refreshMasterPendingCount()}
                className={`shrink-0 text-master-ink-muted hover:bg-master-soft hover:text-master-ink ${MASTER_FOCUS_RING}`}
              >
                <RefreshCw className="h-4 w-4" aria-hidden />
              </Button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-baseline gap-2 text-master-ink">
              {!guest ? (
                <span
                  data-testid="master-home-pending-count"
                  className="text-size-title font-semibold leading-none tabular-nums text-master-ink"
                >
                  {pending === null ? '—' : pending}
                </span>
              ) : null}
              <span className="text-size-body-sm text-master-ink-muted">{pendingStatus}</span>
            </p>
            {guest ? (
              <Button
                variant="outline"
                size="xs"
                data-testid="master-home-pending-login"
                onClick={() => openLoginDialogOnce('/master')}
              >
                {t('homePendingLogin')}
              </Button>
            ) : pendingHasItems ? (
              <Button asChild variant="outline" size="xs" className="gap-1">
                <Link href="/master/approvals" data-testid="master-home-pending-action">
                  {t('homePendingAction')}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </Button>
            ) : null}
          </div>
          {!guest && pendingHasItems && pendingQueue && pendingQueue.items.length > 0 ? (
            <MasterPendingQueue
              items={pendingQueue.items}
              limit={2}
              compact
              testIdPrefix="master-home-pending-item"
            />
          ) : null}
        </section>

        <section
          data-testid="master-home-ask"
          aria-labelledby="master-home-ask-title"
          className={CARD_CLASS}
        >
          <h2
            id="master-home-ask-title"
            className="flex items-center gap-1.5 text-size-label font-medium text-master-ink"
          >
            <Sparkles className="h-4 w-4 text-master-ink-muted" aria-hidden />
            {t('homeAskTitle')}
          </h2>
          <p className="mt-1 text-size-caption text-master-ink-muted">{t('homeAskDesc')}</p>
          <div className="mt-3">{quickAsk}</div>
        </section>

        <section
          data-testid="master-home-starters"
          aria-labelledby="master-home-starters-title"
          className={CARD_CLASS}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="master-home-starters-title"
              className="text-size-label font-medium text-master-ink"
            >
              {t('homeStartersTitle')}
            </h2>
            <MasterStarterRoleTabs role={starterRole} onChange={setStarterRole} />
          </div>
          <p className="mt-1 text-size-caption text-master-ink-muted">{t('homeStartersDesc')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {starters.map((item) => (
              <QuickActionButton
                key={item.prompt}
                data-testid="master-home-starter"
                data-tooltip={item.prompt}
                aria-label={item.prompt}
                onClick={() => askMaster(item.prompt, { guest })}
              >
                {item.label}
              </QuickActionButton>
            ))}
          </div>
        </section>

        <div
          data-testid="master-home-secondary"
          aria-label={t('homeSecondaryAria')}
          className="flex flex-wrap items-center gap-1 pt-0.5"
        >
          <Button
            variant="ghost"
            size="auto"
            padX="2.5"
            padY="1.5"
            type="button"
            onClick={onOpenAgents}
            className={SECONDARY_BUTTON_CLASS}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
            {t('homeOpenLibrary')}
          </Button>
          <Button
            variant="ghost"
            size="auto"
            padX="2.5"
            padY="1.5"
            type="button"
            onClick={onOpenPulse}
            className={SECONDARY_BUTTON_CLASS}
          >
            <PanelRightOpen className="h-3.5 w-3.5" aria-hidden />
            {t('homeOpenPulse')}
          </Button>
          <Button
            variant="ghost"
            size="auto"
            padX="2.5"
            padY="1.5"
            type="button"
            onClick={onOpenOps}
            className={SECONDARY_BUTTON_CLASS}
          >
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden />
            {t('homeOpenOps')}
          </Button>
        </div>

        <details
          data-testid="master-home-all-entries"
          className="group rounded-xl border border-line-divider bg-master-surface px-4 py-2.5 shadow-elevation-sm"
        >
          <summary
            className={`flex cursor-pointer list-none items-center justify-between gap-2 rounded-md py-1 text-size-caption text-master-ink-muted transition hover:text-master-ink [&::-webkit-details-marker]:hidden ${MASTER_FOCUS_RING}`}
          >
            <span>{t('homeAllEntries')}</span>
            <ChevronDown
              className="h-4 w-4 transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-master-soft p-2 sm:grid-cols-3">
            {MASTER_QUICK_LINKS.filter((link) => link.key !== 'agents').map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.key}
                  href={link.href}
                  data-testid={`master-home-entry-${link.key}`}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink ${MASTER_FOCUS_RING}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{quickLinkT(link.labelKey)}</span>
                </Link>
              )
            })}
            <Link
              href="/master?view=project"
              data-testid="master-home-entry-project"
              className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <FolderGit2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{t('homeProjectLabel')}</span>
            </Link>
          </div>
        </details>
      </div>
    </div>
  )
}
