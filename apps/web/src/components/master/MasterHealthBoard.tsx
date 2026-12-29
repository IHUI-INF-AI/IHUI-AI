// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 全员体检面板（2026-12-14 立，数据源 `use-master-health`）。
 *
 * 解决的问题：智能体一多，「谁不行了」只能逐个点开才看得出来。
 * 这一屏把每个智能体压成一行红灯 / 黄灯 / 灰灯 / 绿灯，并直接给人话结论。
 *
 * 三条硬规矩：
 * 1. 结论由后端给（verdict + reason），前端只展示，不再按列数据自己推一遍——
 *    两边各算一次，迟早两个口径打架。
 * 2. 「没派过活」（idle）单独一档灰灯，绝不并入绿色：拿 0 冒充「一切正常」
 *    正是本仓明令禁止的那条（没判不能写成判过）。
 * 3. 读不到就写读不到，不画 0。红黄绿都有明确数字才敢下结论。
 * 2026-12-19 拆分：档位元数据与诊断话术进 master-health-board-model，逐行清单进 MasterHealthRowList。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRight, LogIn, RefreshCw, Stethoscope, X } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { refreshMasterHealth, useMasterHealth, type HealthVerdict } from '@/hooks/use-master-health'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { MasterHealthRowList } from './MasterHealthRowList'
import { MasterEvalSummaryCard } from './MasterEvalSummaryCard'
import { VERDICT_META } from './master-health-board-model'

export function MasterHealthBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const t = useTranslations('masterHealth')
  const health = useMasterHealth()
  const [filter, setFilter] = React.useState<HealthVerdict | 'all'>('all')
  const guest = health.guest === true
  const filterLabel = filter === 'all' ? '' : t(VERDICT_META[filter].labelKey)

  const rows = health.rows
  const visible = filter === 'all' ? rows : rows.filter((row) => row.verdict === filter)
  const loading = !health.settled

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success(t('toastMasterQueued'), { description: t('toastMasterQueuedDesc') })
      onClose()
    },
    [onClose],
  )

  const tiles: Array<{ key: HealthVerdict; value: number | null }> = (
    ['critical', 'watch', 'idle', 'healthy'] as HealthVerdict[]
  ).map((key) => ({
    key,
    value: health.unavailable ? null : health.counts[key],
  }))

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <Stethoscope className="h-4 w-4 text-master-ink-muted" aria-hidden />
          {t('title')}
          {!health.unavailable ? (
            <span className="text-caption font-normal text-master-ink-subtle">
              {t('windowSummary', { days: health.windowDays, agents: health.counts.agents })}
            </span>
          ) : null}
        </span>
        <div className="flex items-center gap-1">
          {guest ? null : (
            <Button
              variant="ghost"
              size="2xs"
              onClick={refreshMasterHealth}
              aria-label={t('refreshHealthAria')}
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
        <div className="min-h-0 flex-1 px-3 pb-3">
          <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">{t('guestHint')}</p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2 gap-1">
              <LogIn className="h-3 w-3" aria-hidden />
              {t('loginToView')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* 四档数字块本身就是筛选器：点一下只看这一档，再点一下回到全部。
          原先它下面还压着一行同样内容的「全部/需处置/留意/未参战/正常」，
          右栏本来就窄，两套筛选器并列纯属占地方，也让人不知道该点哪一排。 */}
          <div className="grid shrink-0 grid-cols-4 gap-1.5 px-3 pb-2">
            {tiles.map((tile) => {
              const meta = VERDICT_META[tile.key]
              const active = filter === tile.key
              const label = t(meta.labelKey)
              const Icon = meta.icon
              return (
                <TapTarget
                  key={tile.key}
                  type="button"
                  onClick={() => setFilter(active ? 'all' : tile.key)}
                  aria-pressed={active}
                  aria-label={
                    active
                      ? t('tileActiveAria', {
                          label,
                          value: tile.value ?? t('tileUnavailable'),
                        })
                      : t('tileInactiveAria', {
                          label,
                          value: tile.value ?? t('tileUnavailable'),
                        })
                  }
                  className={cn(
                    'flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left transition hover:opacity-90',
                    meta.soft,
                    active && 'ring-1 ring-inset ring-line-selected',
                  )}
                >
                  <span
                    className={cn('inline-flex items-center gap-1 text-size-caption', meta.text)}
                  >
                    <Icon className="h-3 w-3" aria-hidden />
                    {label}
                  </span>
                  <span className={cn('text-base font-semibold tabular-nums', meta.text)}>
                    {tile.value === null ? (loading ? '…' : '—') : tile.value}
                  </span>
                </TapTarget>
              )
            })}
          </div>

          <MasterEvalSummaryCard />

          <div className="flex shrink-0 items-center gap-1 px-3 pb-1.5">
            <span className="text-size-badge leading-4 text-master-ink-faint">
              {filter === 'all'
                ? t('filterAllHint')
                : t('filterOnlyHint', { label: filterLabel, count: visible.length })}
            </span>
            {filter === 'all' ? null : (
              <Button
                variant="ghost"
                size="2xs"
                onClick={() => setFilter('all')}
                className="px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink"
              >
                {t('viewAll')}
              </Button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {loading ? (
              <p className="mt-4 text-size-label text-master-ink-subtle">{t('loadingHealth')}</p>
            ) : health.unavailable ? (
              <div className="mt-4 rounded-lg bg-master-soft px-3 py-2.5">
                <p className="text-size-label leading-5 text-master-ink-muted">
                  {t('unavailableHint')}
                </p>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={refreshMasterHealth}
                  className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-surface hover:text-master-ink"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden />
                  {t('retry')}
                </Button>
              </div>
            ) : visible.length === 0 ? (
              <p className="mt-4 text-size-label leading-5 text-master-ink-subtle">
                {rows.length === 0 ? t('emptyNoAgents') : t('emptyFiltered')}
              </p>
            ) : (
              <MasterHealthRowList
                rows={visible}
                windowDays={health.windowDays}
                askMaster={askMaster}
              />
            )}
          </div>

          {/* 底部动作条用一层浅底跟列表分开，不画单边分割线（本仓禁纯分隔线）。 */}
          <div className="shrink-0 bg-master-soft px-2 py-2">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => askMaster(t('askMasterPrompt'))}
              className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            >
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="h-3 w-3" aria-hidden />
                {t('askMasterExplain')}
              </span>
              <ChevronRight className="h-3 w-3" aria-hidden />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
