// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { isNum, isUnset, thresholdTone } from './unknown-state'
import { AlertTriangle, Cpu, Gauge, HardDrive, Radio, Server } from 'lucide-react'
import { EChart } from '@/components/charts/EChart'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { ChartEmpty, Dot, MiniBar, Panel, SourceGap, StatCell, fmtBytes, fmtPct } from './wallboard-primitives'
import { useWallboardModelContext } from './wallboard-context'

export function WallboardGridPrimary() {
  const { alerts, biz, bridge, events, fmtAgo, fmtCompact, fmtDuration, fmtInt, fmtRate, fmtStamp, gaugeOption, host, hostTrendOption, hourlyOption, http, no5xxBadge, ov, services, statusOption, t, trend, trendError, trendOption, trendStale } = useWallboardModelContext()
  return (
    <>
          {/* 主机资源 */}
          <Panel
            title={t('panelHost')}
            icon={<Cpu className="h-3.5 w-3.5" />}
            className="wb-c3"
            right={
              <span className="text-size-badge text-muted-foreground">
                {t('hostUptime', {
                  duration: fmtDuration(
                    isNum(host?.bootTimeEpochSec)
                      ? Date.now() / 1000 - host.bootTimeEpochSec
                      : null,
                  ),
                })}
              </span>
            }
            bodyClassName="overflow-y-auto"
          >
            <div className="relative">
              <EChart option={gaugeOption} height={150} merge ariaLabel={t('panelHost')} />
              {ov !== undefined && !isNum(host?.cpuPct) && !isNum(host?.memPct) ? (
                <ChartEmpty text={t('sourceUnreachable')} />
              ) : null}
            </div>
            <div className="mt-2 wb-cells grid gap-2">
              <StatCell
                label={t('memPhysical')}
                value={`${fmtBytes(typeof host?.memTotalBytes === 'number' && typeof host?.memFreeBytes === 'number' ? host.memTotalBytes - host.memFreeBytes : null)} / ${fmtBytes(host?.memTotalBytes)}`}
              />
              <StatCell
                label={t('netThroughput')}
                value={`↓ ${fmtRate(host?.netRxBytesPerSec)}`}
                unit={`↑ ${fmtRate(host?.netTxBytesPerSec)}`}
                tone="accent"
              />
            </div>
            <div className="mt-2.5">
              <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('cpuMemTrendTitle')}
              </div>
              <div className="relative">
                <EChart
                  option={hostTrendOption}
                  height={96}
                  merge
                  ariaLabel={t('cpuMemTrendTitle')}
                />
                {!trend || trend.cpuPct.length === 0 ? (
                  <ChartEmpty text={trendError ? t('trendLoadFailed') : t('noHostTrendData')} />
                ) : null}
              </div>
            </div>
            <div className="mt-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                <HardDrive className="h-3 w-3" /> {t('diskVolumes')}
              </div>
              {(host?.disks ?? []).map((d) => (
                <div key={d.volume}>
                  <div className="flex items-center justify-between text-size-caption">
                    <span className="wb-num text-foreground">{d.volume}</span>
                    <span className="text-muted-foreground">
                      {fmtBytes(d.sizeBytes - d.freeBytes)} / {fmtBytes(d.sizeBytes)}
                    </span>
                    <span
                      className={cn(
                        'wb-num',
                        d.usedPct >= 90
                          ? 'text-danger-text'
                          : d.usedPct >= 75
                            ? 'text-warning-text'
                            : 'text-info-text',
                      )}
                    >
                      {fmtPct(d.usedPct, 1)}
                    </span>
                  </div>
                  <div className="mt-1">
                    <MiniBar pct={d.usedPct} />
                  </div>
                </div>
              ))}
              {host !== null && ov !== undefined && (host.disks ?? []).length === 0 ? (
                <div className="py-1 text-size-badge text-muted-foreground">{t('noDiskData')}</div>
              ) : null}
            </div>
          </Panel>

          {/* 服务矩阵 */}
          <Panel
            title={t('panelServices')}
            icon={<Server className="h-3.5 w-3.5" />}
            className="wb-c3"
            right={
              services ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('svcRunning', {
                    running: services.windowsRunning,
                    total: services.windowsExpectedTotal,
                  })}
                </span>
              ) : (
                <SourceGap text={t('sourceUnreachable')} />
              )
            }
            bodyClassName="flex max-h-[540px] flex-col overflow-y-auto"
          >
            <div className="space-y-1">
              {ov !== undefined && services === null ? (
                <div className="flex justify-center py-3">
                  <SourceGap text={t('sourceUnreachable')} />
                </div>
              ) : null}
              {(services?.windows ?? []).map((s) => (
                <div
                  key={s.name}
                  className="flex items-center justify-between rounded-md border border-transparent bg-muted-soft px-2 py-[calc(var(--spacing-xs)_+_1px)] transition-colors hover:bg-muted"
                >
                  <span className="wb-num truncate text-size-caption text-foreground">
                    {s.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Dot
                      tone={
                        s.retired
                          ? 'idle'
                          : s.state === 'running'
                            ? 'ok'
                            : s.state === 'stopped'
                              ? 'bad'
                              : 'warn'
                      }
                    />
                    <span
                      className={cn(
                        'text-size-badge',
                        s.retired
                          ? 'text-muted-foreground'
                          : s.state === 'running'
                            ? 'text-success-text/90'
                            : s.state === 'stopped'
                              ? 'text-danger-text'
                              : 'text-warning-text',
                      )}
                    >
                      {s.retired
                        ? t('svcStateRetired')
                        : s.state === 'running'
                          ? t('svcStateRunning')
                          : s.state === 'stopped'
                            ? t('svcStateStopped')
                            : t('svcStateOther')}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-auto pt-4">
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('scrapeTargets', {
                  up: services ? String(services.targetsUp) : '—',
                  total: services ? String(services.targetsTotal) : '—',
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(services?.targets ?? []).map((target) => (
                  <Tooltip key={`${target.job}-${target.instance}`} content={target.instance}>
                    <span
                      className={cn(
                        'flex items-center gap-1 rounded-md border border-line-container px-1.5 py-0.5 text-size-badge',
                        target.up === 1
                          ? 'bg-success-tint text-success-text/90'
                          : 'bg-destructive-soft text-danger-text',
                      )}
                    >
                      <Dot tone={target.up === 1 ? 'ok' : 'bad'} />
                      {target.job}
                    </span>
                  </Tooltip>
                ))}
                {(services?.targets ?? []).length === 0 && services !== null ? (
                  <span className="text-size-badge text-muted-foreground">
                    {t('noScrapeTargets')}
                  </span>
                ) : null}
              </div>
            </div>
          </Panel>

          {/* 流量趋势 */}
          <Panel
            title={t('panelTraffic')}
            icon={<Radio className="h-3.5 w-3.5" />}
            className="wb-c6 wb-flow-first"
            right={
              <span className="flex items-center gap-2">
                {no5xxBadge}
                <span className="text-size-badge text-muted-foreground">{t('trendWindow')}</span>
                {trendStale ? (
                  <span className="flex items-center gap-1 text-size-badge text-warning-text/90">
                    <Dot tone="warn" />
                    {t('staleData')}
                  </span>
                ) : null}
              </span>
            }
            bodyClassName="flex flex-col gap-2"
          >
            <div className="relative min-h-[220px] flex-1">
              <EChart option={trendOption} height="100%" merge ariaLabel={t('panelTraffic')} />
              {!trend || trend.qps.length === 0 ? (
                <ChartEmpty text={trendError ? t('trendLoadFailed') : t('noTrendData')} />
              ) : null}
            </div>
            <div className="wb-cells grid gap-2">
              <StatCell
                label={t('wsConnections')}
                value={fmtInt(http?.wsConnections)}
                unit={t('unitConn')}
                tone="accent"
              />
              <StatCell
                label={t('apiCallsToday')}
                value={fmtCompact(biz?.apiCallsToday)}
                tone={biz ? 'ok' : 'unknown'}
              />
              <StatCell
                label={t('apiAvgLatency')}
                value={fmtInt(biz?.apiAvgLatencyMs)}
                unit={t('unitMs')}
                tone={biz ? 'ok' : 'unknown'}
              />
              <StatCell
                label={t('apiErrRateLabel')}
                value={typeof biz?.apiErrRate === 'number' ? fmtPct(biz.apiErrRate, 2) : '—'}
                tone={thresholdTone(biz?.apiErrRate, (n) =>
                  n > 5 ? 'bad' : n > 1 ? 'warn' : 'ok',
                )}
              />
            </div>
          </Panel>

          {/* 状态码分布 + 分时调用 */}
          <Panel
            title={t('panelQuality')}
            icon={<Gauge className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            bodyClassName="flex flex-col gap-1"
          >
            <div className="relative">
              <EChart option={statusOption} height={172} merge ariaLabel={t('panelQuality')} />
              {!http || http.statusRates.length === 0 ? (
                <ChartEmpty
                  text={ov !== undefined && !http ? t('sourceUnreachable') : t('noStatusData')}
                />
              ) : null}
            </div>
            <div className="mt-1 text-size-badge tracking-[0.14em] text-muted-foreground">
              {t('hourlyTitle')}
            </div>
            <div className="relative">
              <EChart option={hourlyOption} height={116} merge ariaLabel={t('hourlyTitle')} />
              {trendError ? (
                <ChartEmpty text={t('trendLoadFailed')} />
              ) : trend && trend.hourlyCalls.length === 0 ? (
                /* 分时数据来自业务库聚合(后端失败降级为 []);库不可达时不得把
                   全零柱渲染成「今日无流量」(§0.3) */
                <ChartEmpty
                  text={
                    ov?.sources?.database === 'down' ? t('sourceUnreachable') : t('noCallsToday')
                  }
                />
              ) : null}
            </div>
          </Panel>

          {/* 告警与事件 */}
          <Panel
            title={t('panelAlerts')}
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              <span className="flex items-center gap-2 text-size-badge text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Dot
                    tone={
                      isUnset(bridge?.mailUndelivered)
                        ? 'unknown'
                        : bridge.mailUndelivered
                          ? 'bad'
                          : 'ok'
                    }
                  />
                  {isUnset(bridge?.mailUndelivered)
                    ? t('statusUnknown')
                    : bridge.mailUndelivered === false
                      ? t('mailOk')
                      : t('mailWarn')}
                </span>
                <span>{t('dedupSuppressed', { count: fmtInt(bridge?.dedupSuppressed) })}</span>
                {/* 库内 firing **行数** > 去重告警名数 ⇒ 同一告警正落在多个资源上(严重度信号,
                    页头的「告警 N」按名去重看不见这一维)。2026-10-31 接线。 */}
                {isNum(alerts?.firingTotal) &&
                (alerts?.firingTotal ?? 0) > (alerts?.firingNames ?? []).length ? (
                  <span>
                    {t('firingRowsSplit', {
                      total: fmtInt(alerts?.firingTotal),
                      shown: fmtInt((alerts?.firingNames ?? []).length),
                    })}
                  </span>
                ) : null}
              </span>
            }
            bodyClassName="wb-split overflow-y-auto"
          >
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('activeAlerts')}
              </div>
              <div className="space-y-1.5">
                {(alerts?.promActive ?? []).slice(0, 5).map((a, i) => (
                  <div
                    key={`${a.name}-${i}`}
                    className="rounded-md bg-destructive/[0.08] px-2 py-1.5 transition-colors hover:bg-destructive/[0.12]"
                  >
                    <div className="flex items-center gap-1.5">
                      <Dot tone={a.severity === 'critical' ? 'bad' : 'warn'} />
                      <span className="truncate text-size-caption font-medium text-danger-text">
                        {a.name}
                      </span>
                      {/* severity 不能只靠圆点颜色区分(色盲不可辨),补文字徽章;复用最近告警那三档文案。 */}
                      <span
                        className={cn(
                          'shrink-0 rounded-md border border-line-container px-1 text-size-badge',
                          a.severity === 'critical'
                            ? 'bg-destructive-soft text-danger-text'
                            : a.severity === 'info'
                              ? 'bg-info-tint text-info-text'
                              : 'bg-warning-tint text-warning-text',
                        )}
                      >
                        {a.severity === 'critical'
                          ? t('sevCritical')
                          : a.severity === 'info'
                            ? t('sevInfo')
                            : t('sevWarning')}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-md border border-line-container px-1 text-size-badge',
                          a.state === 'active'
                            ? 'bg-destructive-soft text-danger-text'
                            : 'bg-warning-tint text-warning-text',
                        )}
                      >
                        {a.state === 'suppressed'
                          ? t('alertStateSuppressed')
                          : a.state === 'unprocessed'
                            ? t('alertStateUnprocessed')
                            : t('alertStateActive')}
                      </span>
                      <span className="ml-auto shrink-0 text-size-badge text-muted-foreground">
                        {fmtAgo(a.since)}
                      </span>
                    </div>
                    {a.summary ? (
                      <Tooltip content={a.summary}>
                        <div className="mt-0.5 truncate text-size-badge text-muted-foreground">
                          {a.summary}
                        </div>
                      </Tooltip>
                    ) : null}
                  </div>
                ))}
                {(alerts?.promActiveCount ?? alerts?.promActive?.length ?? 0) > 5 ? (
                  <div className="px-2 py-1 text-center text-size-badge text-muted-foreground">
                    {t('moreActiveAlerts', {
                      count: (alerts?.promActiveCount ?? alerts?.promActive?.length ?? 0) - 5,
                    })}
                  </div>
                ) : null}
                {alerts?.promActiveCount === 0 ? (
                  <div className="rounded-md bg-success/[0.06] px-2 py-3 text-center text-size-caption text-success-text/90">
                    {t('noActiveAlerts')}
                  </div>
                ) : null}
                {alerts?.promActive === null || alerts?.promActive === undefined ? (
                  <div className="rounded-md bg-warning/[0.06] px-2 py-3 text-center text-size-caption text-warning-text/90">
                    {t('alertmanagerDown')}
                  </div>
                ) : null}
              </div>
              <div className="mt-2 mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('recentAlerts')}
              </div>
              <div className="space-y-1">
                {(alerts?.recent ?? []).slice(0, 4).map((a, i) => (
                  <div
                    key={`${a.name}-${i}`}
                    className="rounded-md border border-transparent bg-muted-soft px-2 py-1 transition-colors hover:bg-muted"
                  >
                    <div className="flex items-center gap-1.5 text-size-badge">
                      <Dot tone={a.status === 'firing' ? 'bad' : 'ok'} />
                      <span
                        className={cn(
                          'shrink-0 rounded-md border border-line-container px-1 text-size-badge',
                          a.severity === 'critical'
                            ? 'bg-destructive-soft text-danger-text'
                            : a.severity === 'info'
                              ? 'bg-info-tint text-info-text'
                              : 'bg-warning-tint text-warning-text',
                        )}
                      >
                        {a.severity === 'critical'
                          ? t('sevCritical')
                          : a.severity === 'info'
                            ? t('sevInfo')
                            : t('sevWarning')}
                      </span>
                      <span className="truncate text-foreground">{a.name}</span>
                      <span className="ml-auto shrink-0 text-muted-foreground">
                        {fmtAgo(a.firedAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-size-badge text-muted-foreground">
                      <span className="shrink-0 text-info-text/70">{a.source}</span>
                      {a.resolvedAt ? (
                        <span className="truncate text-success-text/80">
                          {t('resolvedAgo', { ago: fmtAgo(a.resolvedAt) })}
                        </span>
                      ) : a.message ? (
                        <Tooltip content={toUserFriendlyMessage(a.message)}>
                          <span className="truncate">{toUserFriendlyMessage(a.message)}</span>
                        </Tooltip>
                      ) : null}
                    </div>
                  </div>
                ))}
                {(alerts?.recent.length ?? 0) > 4 ? (
                  <div className="px-2 py-1 text-center text-size-badge text-muted-foreground">
                    {t('moreRecentAlerts', { count: (alerts?.recent.length ?? 0) - 4 })}
                  </div>
                ) : null}
                {alerts === null ? (
                  <div className="flex justify-center rounded-md bg-muted/50 px-2 py-3">
                    <SourceGap text={t('sourceUnreachable')} />
                  </div>
                ) : alerts.recent.length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noRecentAlerts')}
                  </div>
                ) : null}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('eventsTitle')}
              </div>
              <div className="space-y-1">
                {(events ?? []).map((e, i) => (
                  <div
                    key={`${e.createdAt}-${i}`}
                    className="rounded-md border border-transparent bg-muted-soft px-2 py-1.5 transition-colors hover:bg-muted"
                  >
                    <div className="flex items-center gap-1.5">
                      <Dot
                        tone={
                          e.level === 'error' || e.level === 'critical'
                            ? 'bad'
                            : e.level === 'warning'
                              ? 'warn'
                              : 'ok'
                        }
                      />
                      <span className="shrink-0 text-size-badge tracking-[0.12em] text-info-text/80 uppercase">
                        {e.type}
                      </span>
                      <span className="ml-auto shrink-0 text-size-badge text-muted-foreground">
                        {fmtStamp(e.createdAt)}
                      </span>
                    </div>
                    <Tooltip content={toUserFriendlyMessage(e)}>
                      <div className="mt-0.5 line-clamp-2 text-size-badge text-muted-foreground">
                        {toUserFriendlyMessage(e)}
                      </div>
                    </Tooltip>
                  </div>
                ))}
                {events === null ? (
                  <div className="flex justify-center rounded-md bg-muted/50 px-2 py-3">
                    <SourceGap text={t('sourceUnreachable')} />
                  </div>
                ) : events.length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noEvents')}
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

    </>
  )
}
