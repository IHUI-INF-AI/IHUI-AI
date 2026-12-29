// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板（2026-12-17 立，一人公司路线第二部）。
 *
 * 经营账本回答「花了多少」；这一屏回答「怎么把班子铺起来」：
 * 两条扩编路径 —— ① 顶部写一句经营目标，模型先拆出候选岗位给人过目、点头才建；
 * ② 下面是几套按业务线写好的现成班组，逐套列出岗位与一句话职责；
 * 已在编的同名岗位（三套体系全认）标「在位」，只把缺的岗位一键建成可派活的智能体。
 *
 * 三条硬规矩：
 * 1. 在位判据只有一处 —— `kitMissingRoles`（与在编花名册标题逐字比对）；花名册读不到时不许点，
 *    宁可让人刷新，也不凭空的「已齐」重复建岗；
 * 2. 每个岗位建的是个人作用域注册表定义（scope=personal、可派活、系统提示词带安全边界），
 *    与「新建智能体」表单同一条接口、同一套机器名生成（masterAgentSlug）；
 * 3. 建完不让人找下一站：当场给「让总管给新岗位派第一单」的入口，把建岗接到派活上。
 *
 * 2026-12-18 拆长：状态与动作在 `expand-board-state.ts`，目标拆岗位区 / 班组卡片 / 底栏
 * 分别在 `expand-board-goal-team.tsx`、`expand-board-kit-card.tsx`、`expand-board-footer.tsx`。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { LogIn, RefreshCw, UserPlus, X } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { useExpandBoard } from './expand-board-state'
import { ExpandBoardGoalTeam } from './expand-board-goal-team'
import { ExpandBoardKitCard } from './expand-board-kit-card'
import { ExpandBoardFooter } from './expand-board-footer'
import { localizeExpandKits } from './master-expand-kits'

export function MasterExpandBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const t = useTranslations('masterExpand')
  const rootT = useTranslations()
  const kits = React.useMemo(() => localizeExpandKits(rootT), [rootT])
  const {
    ledger,
    guest,
    loading,
    staffUnread,
    existing,
    busyKit,
    results,
    createdAll,
    lastBatch,
    alwaysOnState,
    hire,
    goal,
    setGoal,
    proposing,
    proposeError,
    proposals,
    hiringTeam,
    teamResult,
    proposeTeam,
    teamOnDuty,
    teamMissing,
    hireTeam,
    startAlwaysOn,
    teamBusy,
  } = useExpandBoard()
  const enabledKits = kits.length

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success(t('askedTitle'), { description: t('askedDesc') })
      onClose()
    },
    [onClose, t],
  )

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <UserPlus className="h-4 w-4 text-master-ink-muted" aria-hidden />
          {t('title')}
          <span className="text-caption font-normal text-master-ink-subtle">
            {t('subtitle', { count: enabledKits })}
          </span>
        </span>
        <div className="flex items-center gap-1">
          {guest ? null : (
            <Button
              variant="ghost"
              size="2xs"
              onClick={ledger.refresh}
              aria-label={t('refreshAria')}
              className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
              {t('refresh')}
            </Button>
          )}
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onClose}
            aria-label={t('closeAria')}
            className="flex text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      {guest ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">{t('guestDesc')}</p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2 gap-1">
              <LogIn className="h-3 w-3" aria-hidden />
              {t('guestAction')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="shrink-0 px-3 pb-1.5">
            <p className="text-size-badge leading-4 text-master-ink-faint">
              {t('intro')}
              <span className="ml-1">
                {ledger.roster
                  ? t('rosterCount', {
                      total: ledger.roster.total,
                      registry: ledger.roster.registry,
                      workspace: ledger.roster.workspace,
                      subagentRole: ledger.roster.subagentRole,
                    })
                  : loading
                    ? t('rosterLoading')
                    : t('rosterUnread')}
              </span>
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            <ExpandBoardGoalTeam
              goal={goal}
              onGoalChange={setGoal}
              teamBusy={teamBusy}
              proposing={proposing}
              proposeError={proposeError}
              proposals={proposals}
              teamOnDuty={teamOnDuty}
              teamMissing={teamMissing}
              teamResult={teamResult}
              hiringTeam={hiringTeam}
              staffUnread={staffUnread}
              loading={loading}
              onPropose={proposeTeam}
              onHireTeam={hireTeam}
            />

            {staffUnread ? (
              <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
                <p className="text-size-label leading-5 text-master-ink-muted">
                  {t('rosterUnreadNote')}
                </p>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={ledger.refresh}
                  className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-surface hover:text-master-ink"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden />
                  {t('retry')}
                </Button>
              </div>
            ) : null}

            <div className="space-y-2">
              {kits.map((kit) => (
                <ExpandBoardKitCard
                  key={kit.id}
                  kit={kit}
                  existing={existing}
                  result={results[kit.id]}
                  thisBusy={busyKit === kit.id}
                  blocked={!!busyKit || staffUnread || loading}
                  onHire={(target) => void hire(target)}
                />
              ))}
            </div>
          </div>
        </>
      )}

      {guest ? null : (
        <ExpandBoardFooter
          createdAll={createdAll}
          lastBatch={lastBatch}
          alwaysOnState={alwaysOnState}
          onAskMaster={askMaster}
          onStartAlwaysOn={startAlwaysOn}
        />
      )}
    </div>
  )
}
