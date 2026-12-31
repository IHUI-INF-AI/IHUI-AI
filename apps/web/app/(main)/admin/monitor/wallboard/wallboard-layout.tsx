// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { thresholdTone } from './unknown-state'
import { DeployProgressCard } from './deploy-progress-card'
import { AppReleaseCard } from './app-release-card'
import {
  Activity,
  AlertTriangle,
  Bell,
  Clock3,
  Gauge,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { WALLBOARD_CSS } from './wallboard-css'
import { Dot, LiveClock, fmtPct, sourceTone } from './wallboard-primitives'
import { Button, StatusPill } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { useWallboardModelContext } from './wallboard-context'
import { WallboardGridPrimary } from './wallboard-grid-primary'
import { WallboardGridSecondary } from './wallboard-grid-secondary'
import { WallboardGridTertiary } from './wallboard-grid-tertiary'

export function WallboardLayout({ headerExtra }: { headerExtra: React.ReactNode }) {
  const { alertCount, biz, dataAgeMs, dataStale, dataUpdatedAt, dutyMode, fmtClock, fmtCompact, fmtDuration, fmtInt, http, locale, ov, ovError, overallTone, refetchOv, refetchTrend, t, toggleDutyMode, trendError } = useWallboardModelContext()
  return (

    <TooltipProvider>
      <PageShell adminSurface className="wb-root min-h-full px-0 text-foreground">
        <style>{WALLBOARD_CSS}</style>

        {/* overview/trend 整体失败(网络/500):顶部横幅 + 一键重试,避免整屏「—」或旧快照无解释 */}
        {ovError || trendError ? (
          <div className="mx-4 mt-3 flex items-center gap-2 rounded-md bg-destructive-soft px-3 py-2 text-size-caption text-danger-text">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t('loadFailed')}</span>
            <Button size="xs"
              variant="outline"
              type="button"
              onClick={() => {
                void refetchOv()
                void refetchTrend()
              }}
              className="ml-auto shrink-0 text-size-badge text-destructive hover:text-destructive"
            >
              {t('retry')}
            </Button>
          </div>
        ) : null}

        {/* ===== 顶部横梁 ===== */}
        <header className="wb-header sticky top-0 z-sticky flex items-center gap-3 bg-shell-panel px-4 py-2">
          <div className="wb-hdr-title flex min-w-0 items-center gap-2.5">
            {/* 豁免类别:大屏页头图标的状态灯效果光(取 --color-info 同色 12px 外扩,非层级投影) */}
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-info/10 shadow-[0_0_12px_color-mix(in_srgb,var(--color-info)_28%,transparent)]">
              <Gauge className="h-4 w-4 text-info-text" />
            </div>
            <div className="min-w-0">
              <h1 className="wb-display truncate text-size-strong leading-tight font-bold tracking-[0.16em] text-foreground">
                {t('title')}
              </h1>
              <p className="truncate text-size-badge tracking-[0.24em] text-muted-foreground uppercase">
                {t('subtitle')}
              </p>
            </div>
          </div>

          <div className="wb-hdr-sources flex items-center gap-1.5">
            {(
              [
                [t('srcPrometheus'), ov?.sources?.prometheus],
                [t('srcAlertmanager'), ov?.sources?.alertmanager],
                [t('srcDatabase'), ov?.sources?.database],
                [t('srcEdge'), ov?.sources?.edge],
              ] as Array<[string, string | undefined]>
            ).map(([name, state]) => (
              <Tooltip key={name} content={name}>
                <span
                  role="img"
                  aria-label={name}
                  className="flex items-center gap-1.5 rounded-md border border-line-container bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground"
                >
                  <Dot tone={sourceTone(state)} />
                  <span className="wb-src-name">{name}</span>
                </span>
              </Tooltip>
            ))}
          </div>

          <div className="wb-hdr-status ml-auto flex shrink-0 items-center gap-2">
            <StatusPill
              className={cn(
                'flex  gap-1.5  border border-line-container   text-size-badge',
                overallTone === 'ok'
                  ? 'bg-success-tint text-success-text'
                  : overallTone === 'warn'
                    ? 'bg-warning-tint text-warning-text'
                    : 'border-line-container bg-muted-soft text-muted-foreground',
              )}
            >
              <Dot tone={overallTone} />
              {overallTone === 'ok'
                ? t('statusOk')
                : overallTone === 'warn'
                  ? t('statusWarn')
                  : t('statusUnknown')}
            </StatusPill>
            <StatusPill
              className={cn(
                'flex  gap-1.5  border border-line-container   text-size-badge',
                alertCount === null
                  ? 'border-line-container bg-muted-soft text-muted-foreground'
                  : alertCount > 0
                    ? 'bg-destructive-soft text-danger-text'
                    : 'border-line-container bg-muted-soft text-muted-foreground',
              )}
            >
              <Bell className="h-3 w-3" />
              {alertCount === null
                ? t('alertCountUnknown')
                : t('alertCount', { count: alertCount })}
            </StatusPill>
            <div className="text-right">
              <LiveClock />
              <div
                className={cn(
                  'text-size-badge tracking-[0.2em]',
                  dataStale ? 'text-warning-text/90' : 'text-muted-foreground',
                )}
              >
                {dataStale ? `${t('staleData')} · ` : ''}
                {t('refreshedAt', {
                  time: ov?.generatedAt
                    ? fmtClock(ov.generatedAt)
                    : dataUpdatedAt
                      ? fmtClock(new Date(dataUpdatedAt).toISOString())
                      : '—',
                })}
              </div>
            </div>
            <Tooltip content={dutyMode ? t('exitDutyMode') : t('dutyMode')}>
              <Button size="xs"
                variant="tertiary"
                type="button"
                onClick={() => void toggleDutyMode()}
                aria-pressed={dutyMode}
                aria-label={dutyMode ? t('exitDutyMode') : t('dutyMode')}
                className="flex gap-1 text-size-badge"
              >
                {dutyMode ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                <span className="wb-src-name">{dutyMode ? t('exitDutyMode') : t('dutyMode')}</span>
              </Button>
            </Tooltip>
            {headerExtra}
          </div>
        </header>

        {/* ===== KPI 带 ===== */}
        <section className="wb-cells-lg grid gap-2.5 px-4 pt-3">
          {[
            {
              icon: <Activity className="h-4 w-4" />,
              label: t('kpiQps'),
              value: typeof http?.qps === 'number' ? http.qps.toFixed(2) : '—',
              sub: t('kpiQpsSub', { count: fmtInt(http?.activeConnections) }),
              tone: 'accent' as const,
            },
            {
              icon: <ShieldAlert className="h-4 w-4" />,
              label: t('kpiErrRate'),
              value: typeof http?.errRate === 'number' ? fmtPct(http.errRate * 100, 3) : '—',
              sub: t('errRateWindow'),
              tone: thresholdTone(http?.errRate, (n) =>
                n > 0.01 ? 'bad' : n > 0.001 ? 'warn' : 'ok',
              ),
            },
            {
              icon: <Clock3 className="h-4 w-4" />,
              label: t('kpiApiP95'),
              value: typeof http?.p95ApiMs === 'number' ? fmtInt(http.p95ApiMs) : '—',
              unit: t('unitMs'),
              sub: t('kpiApiP95Sub', {
                value: typeof http?.p95AiMs === 'number' ? fmtInt(http.p95AiMs) : '—',
              }),
              // 延迟是中性读数:正常取前景色,超 500ms 转琥珀、超 1s 转红 —— 原来恒绿,
              // 绿色在大屏上同时承担「成交/用户/正常」三种含义,异常色反而失去对比。
              tone:
                typeof http?.p95ApiMs !== 'number' || !Number.isFinite(http.p95ApiMs)
                  ? ('unknown' as const)
                  : http.p95ApiMs >= 1000
                    ? ('bad' as const)
                    : http.p95ApiMs >= 500
                      ? ('warn' as const)
                      : ('default' as const),
            },
            {
              icon: <Users className="h-4 w-4" />,
              label: t('kpiUsers'),
              value: fmtInt(biz?.usersTotal),
              sub: t('kpiUsersSub', { count: fmtInt(biz?.usersTodayNew) }),
              tone: biz ? ('accent' as const) : ('unknown' as const),
            },
            {
              icon: <Wallet className="h-4 w-4" />,
              label: t('kpiTurnover'),
              // 金额 ≥1 万元走紧凑记法(避免 6 位整数把卡片撑破);其余保留至多两位小数。
              value: biz
                ? biz.ordersTodayAmountCents >= 1_000_000
                  ? fmtCompact(biz.ordersTodayAmountCents / 100)
                  : (biz.ordersTodayAmountCents / 100).toLocaleString(locale, {
                      maximumFractionDigits: 2,
                    })
                : '—',
              unit: t('unitYuan'),
              sub: t('kpiTurnoverSub', { count: fmtInt(biz?.ordersTodayPaid) }),
              tone: biz ? ('default' as const) : ('unknown' as const),
            },
            {
              icon: <Sparkles className="h-4 w-4" />,
              label: t('kpiAiCalls'),
              value: fmtCompact(biz?.llmCallsToday),
              sub: t('kpiAiCallsSub', { count: fmtCompact(biz?.llmTokensToday) }),
              tone: biz ? ('accent' as const) : ('unknown' as const),
            },
          ].map((k) => (
            <div
              key={k.label}
              className="ui-lift ui-panel wb-panel wb-rise relative overflow-hidden rounded-xl bg-card px-3 py-2"
            >
              <div className="flex items-center gap-2 text-size-badge tracking-[0.16em] text-muted-foreground">
                <span className="text-info-text/70">{k.icon}</span>
                {k.label}
              </div>
              <div
                className={cn(
                  'wb-num whitespace-nowrap mt-1 text-size-display-xl leading-none font-bold',
                  k.tone === 'bad'
                    ? 'text-danger-text'
                    : k.tone === 'warn'
                      ? 'text-warning-text'
                      : k.tone === 'accent'
                        ? 'text-info-text'
                        : k.tone === 'unknown'
                          ? 'text-muted-foreground'
                          : k.tone === 'default'
                            ? 'text-foreground'
                            : 'text-success-text',
                )}
              >
                {k.value}
                {k.unit ? (
                  <span className="ml-1 text-size-label text-muted-foreground">{k.unit}</span>
                ) : null}
              </div>
              <div className="mt-1 text-size-badge text-muted-foreground">{k.sub}</div>
            </div>
          ))}
        </section>

        {/* ===== 部署与启动进度(2026-11-29):开机自检 + 当前/最近部署 + 自愈 ===== */}
        <section className="px-4 pt-2.5">
          <DeployProgressCard />
        </section>

        {/* ===== 应用发布看板(2027-01-01):各安卓商店 / 小程序 / 其他渠道实时发布与审核状态 ===== */}
        <section className="px-4 pt-2.5">
          <AppReleaseCard />
        </section>

        {/* ===== 主体网格 ===== */}
        <section className="wb-grid grid gap-2.5 p-4">

          <WallboardGridPrimary />
          <WallboardGridSecondary />
          <WallboardGridTertiary />
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 pt-1 pb-2 text-size-badge text-muted-foreground">
          <span>{t('footerSources', { url: ov?.prometheusUrl ?? '—' })}</span>
          <span className={cn('wb-num', dataStale && 'text-warning-text/90')}>
            {t('footerDataAge', {
              duration: dataAgeMs === null ? '—' : fmtDuration(dataAgeMs / 1000),
            })}
          </span>
        </footer>
      </PageShell>
    </TooltipProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
