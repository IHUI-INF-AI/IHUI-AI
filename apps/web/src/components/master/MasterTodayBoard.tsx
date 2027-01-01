// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管开场「今日总账」（2026-12-16 立）。
 *
 * 进总管先看四个真实数字：在跑几件、待确认几件、今天还有几条定时活、近 24 小时失败几件。
 * 数据全部现读：在跑/失败来自运行账本轮询（useMasterRunPulse）、待确认来自审批计数
 * （useMasterPendingCount）、今日定时来自 `/api/master/schedule`。
 * 取不到就是「—」，不拿 0 冒充一切正常；同一份读数与驾驶舱动态栏共用，不另算一套。
 */

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Activity, AlertTriangle, Clock, LogIn, RefreshCw, ShieldCheck } from 'lucide-react'

import { fetchApi } from '@ihui/api-client'
import { countTodaySchedules, type TodayScheduleLite } from '@ihui/shared'
import { Button } from '@ihui/ui-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { refreshMasterPendingCount, useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { isPollingLoggedIn } from '@/lib/auth-poll-guard'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { MASTER_FOCUS_RING } from './master-form-fields'

interface MasterTodayBoardProps {
  className?: string
}

export function MasterTodayBoard({ className }: MasterTodayBoardProps) {
  const t = useTranslations('masterTodayBoard')
  const pulse = useMasterRunPulse()
  const pending = useMasterPendingCount()
  const [todaySchedule, setTodaySchedule] = React.useState<number | null>(null)
  const [scheduleLoading, setScheduleLoading] = React.useState(true)

  const loadSchedule = React.useCallback(async () => {
    if (!isPollingLoggedIn()) {
      setScheduleLoading(false)
      return
    }
    try {
      const body = await fetchApi<{ items?: TodayScheduleLite[] }>('/api/master/schedule', {
        credentials: 'include',
      })
      if (body.success && Array.isArray(body.data?.items)) {
        setTodaySchedule(countTodaySchedules(body.data.items))
      } else {
        setTodaySchedule(null)
      }
    } catch {
      setTodaySchedule(null)
    } finally {
      setScheduleLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadSchedule()
  }, [loadSchedule])

  const refresh = React.useCallback(() => {
    setScheduleLoading(true)
    void loadSchedule()
    refreshMasterRunPulse()
    refreshMasterPendingCount()
  }, [loadSchedule])

  const guest = pulse.guest === true
  const pulseLoading = !guest && pulse.settled === false
  const refreshing = pulseLoading || scheduleLoading
  const tiles = [
    {
      key: 'active',
      label: t('tileActive'),
      value: pulse.active,
      loading: pulseLoading,
      href: '/master?view=tasks',
      icon: Activity,
      tone: 'text-master-green',
    },
    {
      key: 'pending',
      label: t('tilePending'),
      value: pending,
      loading: pulseLoading,
      href: '/master/approvals',
      icon: ShieldCheck,
      tone: 'text-master-gold',
    },
    {
      key: 'schedule',
      label: t('tileSchedule'),
      value: todaySchedule,
      loading: scheduleLoading,
      href: '/master?view=schedule',
      icon: Clock,
      tone: 'text-master-ink',
    },
    {
      key: 'failed',
      label: t('tileFailed'),
      value: pulse.failed,
      loading: pulseLoading,
      href: '/master?view=tasks',
      icon: AlertTriangle,
      tone: 'text-master-red',
    },
  ] as const

  return (
    <section
      aria-label={t('sectionAria')}
      className={cn('rounded-xl bg-master-surface px-4 py-3 text-left', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-size-label font-medium text-master-ink">{t('title')}</p>
          <p className="mt-0.5 text-size-caption leading-4 text-master-ink-subtle">
            {guest ? t('guestSubtitle') : t('subtitle')}
          </p>
        </div>
        {guest ? null : (
          <Button
            variant="icon-muted"
            size="icon-xs"
            type="button"
            onClick={refresh}
            aria-label={t('refreshAria')}
            aria-busy={refreshing}
            className={`inline-flex shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
          </Button>
        )}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-1.5">
        {tiles.map((tile) => {
          const valueText = guest
            ? '—'
            : tile.value === null
              ? tile.loading
                ? '…'
                : '—'
              : String(tile.value)
          const tileBody = (
            <>
              {guest ? (
                <LogIn
                  className="absolute right-2 top-2 h-3 w-3 text-master-ink-faint opacity-50 transition group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden
                />
              ) : (
                <ArrowUpRight
                  className="absolute right-2 top-2 h-3 w-3 text-master-ink-faint opacity-40 transition group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden
                />
              )}
              <span className="flex items-center gap-1 pr-3 text-size-caption leading-none text-master-ink-subtle">
                <tile.icon className={cn('h-3 w-3 shrink-0', tile.tone)} aria-hidden />
                {tile.label}
              </span>
              <span
                className={cn(
                  'mt-1.5 text-base font-semibold leading-none tabular-nums',
                  tile.tone,
                )}
              >
                {valueText}
              </span>
            </>
          )
          const tileClass = `group relative flex h-full flex-col rounded-lg bg-master-soft-2 text-left transition hover:bg-master-soft-3 focus-visible:bg-master-soft-3 ${MASTER_FOCUS_RING}`
          return (
            <li key={tile.key}>
              {guest ? (
                <Button
                  variant="tertiary"
                  size="auto"
                  type="button"
                  data-testid={`master-today-${tile.key}`}
                  onClick={() => openLoginDialogOnce('/master')}
                  aria-label={t('guestTileAria', { label: tile.label })}
                  padX="2.5"
                  padY="1.5"
                  className={`${tileClass} w-full`}
                >
                  {tileBody}
                </Button>
              ) : (
                <Link
                  href={tile.href}
                  data-testid={`master-today-${tile.key}`}
                  aria-label={t('tileAria', { label: tile.label, value: valueText })}
                  className={`${tileClass} px-2.5 py-1.5`}
                >
                  {tileBody}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
