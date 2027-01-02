// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏 · 「最近运行」列表与空态（2026-12-18 从 MasterPulseRail.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'
import { ChevronRight, Clock, RefreshCw, Sparkles } from 'lucide-react'

import { refreshMasterRunPulse, type useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { buildRunFollowupText, type RunFollowupKind } from '@/stores/master-followup'
import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { runAgentLabel, statusText, timeText } from './master-pulse-helpers'
import { MasterRunErrorNotice } from './master-run-error'
import { MasterRunRecoveryActions } from './master-run-recovery-actions'
import { describeRunControlError } from './master-run-control'
import { askMaster } from './MasterQuickAsk'
import type { MasterPulseRailProps } from './use-master-pulse-rail'

export function MasterPulseRecentRuns({
  recent,
  activeRunsCount,
  loading,
  guest,
  unavailable,
  onOpen,
}: {
  recent: ReturnType<typeof useMasterRunPulse>['items']
  activeRunsCount: number
  loading: boolean
  guest: boolean
  unavailable: boolean
  onOpen: MasterPulseRailProps['onOpen']
}) {
  const t = useTranslations('masterPulse')
  const followT = useTranslations('masterSessionTasks')
  const controlT = useTranslations('masterRunControl')
  const followupTextT = useTranslations()
  /**
   * 失败行三选一（2026-12-27 补）：恢复文案与任务页 / 会话任务坞 / 手机端任务屏共用
   * buildRunFollowupText，「问总管」同一条 askMaster 出口（打开总管面板并入队）；
   * 动态栏里不另造派单或重跑逻辑，真去办仍由总管按工具链执行。
   */
  const followup = (kind: RunFollowupKind, run: (typeof recent)[number], revisedGoal?: string) => {
    const text = buildRunFollowupText(
      kind,
      {
        runId: run.id,
        definitionName: run.definitionDisplayName?.trim() || run.definitionName,
        goal: run.goal ?? '',
        revisedGoal,
        errorMessage: run.errorMessage,
      },
      followupTextT,
    )
    if (!askMaster(text)) return
    toast.success(followT('handedTitle'), {
      description:
        kind === 'modify'
          ? followT('handedModifyDesc')
          : kind === 'takeover'
            ? followT('handedTakeoverDesc')
            : followT('handedFollowupDesc'),
    })
  }
  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col px-3 pb-3">
      <div className="flex items-center justify-between">
        <span className="text-label font-medium text-master-ink-muted">{t('recentTitle')}</span>
        <div className="flex items-center gap-0.5">
          {/* 正常态也要能手动拉一次：不想等 30 秒轮询，就点这枚。游客不轮询，不摆一个点了没用的刷新键。 */}
          {guest ? null : (
            <Button
              variant="icon-muted"
              size="icon-xs"
              type="button"
              onClick={refreshMasterRunPulse}
              aria-label={t('refreshAria')}
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
            </Button>
          )}
          <Button padX="1" padY="0.5"
            variant="ghost"
            size="auto"
            onClick={() => (guest ? openLoginDialogOnce('/master') : onOpen?.('tasks'))}
            className="gap-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            {t('all')}
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        </div>
      </div>

      {recent.length === 0 ? (
        guest ? (
          <div className="mt-3">
            <p className="text-size-label leading-5 text-master-ink-subtle">{t('guestLedger')}</p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2">
              {t('guestAction')}
            </Button>
          </div>
        ) : (
          <div className="mt-3">
            <p className="text-size-label leading-5 text-master-ink-subtle">
              {loading
                ? t('loading')
                : unavailable
                  ? t('unavailable')
                  : activeRunsCount > 0
                    ? t('noEnded')
                    : t('empty')}
            </p>
            {/* 空态必须能行动：只留一句话等于让人自己猜怎么跑第一件活。 */}
            {!loading && !unavailable && activeRunsCount === 0 ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => useAiPanelStore.getState().openMaster()}
                className="mt-1 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink"
              >
                {t('runFirst')}
                <ChevronRight className="h-3 w-3" aria-hidden />
              </Button>
            ) : null}
          </div>
        )
      ) : (
        <ul className="mt-2 min-h-0 space-y-1 overflow-y-auto">
          {recent.map((run) => {
            const agentName = runAgentLabel(run, t)
            const failed = run.status === 'failed'
            return (
              <li key={run.id} className="rounded-md transition hover:bg-master-soft">
                <div className="flex items-start gap-0.5">
                  <TapTarget
                    type="button"
                    onClick={() => onOpen?.('tasks', { runId: run.id })}
                    aria-label={[
                      t('viewTaskPrefix'),
                      agentName,
                      statusText(run.status, t),
                      timeText(run.createdAt),
                    ]
                      .filter(Boolean)
                      .join('：')}
                    className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          failed ? 'bg-master-red' : 'bg-master-ink-faint',
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                        {agentName}
                      </span>
                      <span className="shrink-0 text-size-badge text-master-ink-subtle">
                        {statusText(run.status, t)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 pl-3 text-size-badge text-master-ink-subtle">
                      <Clock className="h-2.5 w-2.5" aria-hidden />
                      {timeText(run.createdAt)}
                    </div>
                    {/* 失败原因前置到列表（2026-12-15）：以前只有点进详情才看得到为什么失败，
                      动态栏里六条记录中最该被看见的那一条反而只写「失败」两个字。
                      这里用统一外观（MasterRunErrorNotice 会清洗英文布尔/内部 id），
                      单行截断，不撑高列表。 */}
                    {failed && run.errorMessage ? (
                      <div className="mt-0.5 pl-3">
                        <MasterRunErrorNotice
                          message={run.errorMessage}
                          variant="line"
                          lines={1}
                          className="text-size-badge"
                        />
                      </div>
                    ) : null}
                  </TapTarget>
                  {/* 失败行直接给「问总管」：复用驾驶舱常驻输入条的 askMaster 单一出口，
                    把运行编号与智能体名交给对话去查日志，不再逼用户先点进详情再切面板。 */}
                  {failed ? (
                    <Button
                      variant="ghost"
                      size="auto"
                      data-testid="master-recent-run-ask"
                      aria-label={t('whyAria', { name: agentName })}
                      onClick={(event) => {
                        event.stopPropagation()
                        askMaster(t('askWhyPrompt', { runId: run.id, agentName }))
                      }}
                      className="mr-1 mt-1 shrink-0 text-size-caption text-master-ink-subtle hover:bg-master-soft-3 hover:text-master-ink [&_svg]:size-3"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden />
                      {t('askWhyAction')}
                    </Button>
                  ) : null}
                </div>
                {/* 失败三选一（2026-12-27）：与任务页 / 会话任务坞 / 手机端任务屏同一组按钮、同一句人话，
                    点了就交给总管去办；只给「问总管」会让用户还得多打一句「帮我重试」。 */}
                {failed ? (
                  <div
                    className="flex flex-wrap items-center gap-1 pb-1.5 pl-3 pr-1"
                    data-testid="master-recent-run-recovery"
                  >
                    <MasterRunRecoveryActions
                      initialGoal={run.goal ?? run.definitionName}
                      labels={{
                        retry: followT('retry'),
                        reassign: followT('reassign'),
                        modify: followT('modify'),
                        modifyPlaceholder: followT('modifyPlaceholder'),
                        modifySubmit: followT('modifySubmit'),
                        modifyCancel: followT('modifyCancel'),
                        retrying: followT('retrying'),
                        retrySuccess: followT('retrySuccess'),
                        retryFailed: followT('retryFailed'),
                        reassignPlaceholder: followT('reassignPlaceholder'),
                        reassignSubmit: followT('reassignSubmit'),
                        reassignCancel: followT('reassignCancel'),
                      }}
                      runId={run.id}
                      onRetried={() => refreshMasterRunPulse()}
                      describeRetryError={(error) => describeRunControlError(error, controlT).text}
                      onFollowup={(kind, revisedGoal) => followup(kind, run, revisedGoal)}
                    />
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
