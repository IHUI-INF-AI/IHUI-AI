// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { isNum, isUnset, thresholdTone } from './unknown-state'
import { Database, Globe, Wallet } from 'lucide-react'
import { EChart } from '@/components/charts/EChart'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { ChartEmpty, Dot, MeterRow, Panel, SourceGap, StatCell, fmtBytes, fmtPct } from './wallboard-primitives'
import { useWallboardModelContext } from './wallboard-context'

export function WallboardGridSecondary() {
  const { EDGE_LEG_LABEL, biz, bridge, edge, edgeHitTone, edgeLastTone, edgeOption, fmtAgo, fmtCompact, fmtDuration, fmtInt, modelOption, ov, pg, redis, signInOption, t, userGrowthOption } = useWallboardModelContext()
  return (
    <>
          {/* 数据层 */}
          <Panel
            title={t('panelDatastore')}
            icon={<Database className="h-3.5 w-3.5" />}
            className="wb-c6 order-1"
            bodyClassName="flex flex-col gap-2"
          >
            <div>
              <div className="mb-1 flex items-center justify-between text-size-badge tracking-[0.14em] text-muted-foreground">
                <span>{t('pgLabel')}</span>
                {pg === null && ov !== undefined ? (
                  <SourceGap text={t('sourceUnreachable')} />
                ) : (
                  <span className="text-muted-foreground">
                    {t('pgConnections', { count: fmtInt(pg?.backends) })}
                  </span>
                )}
              </div>
              <div className="wb-cells grid gap-1.5">
                <StatCell label={t('dbSize')} value={fmtBytes(pg?.sizeBytes)} tone="accent" />
                <StatCell
                  label={t('bufferHit')}
                  value={typeof pg?.hitRatio === 'number' ? fmtPct(pg.hitRatio * 100, 1) : '—'}
                  tone={thresholdTone(pg?.hitRatio, (n) => (n >= 0.95 ? 'ok' : 'warn'))}
                />
                <StatCell label={t('txnPerSec')} value={fmtInt(pg?.commitPerSec)} />
                <StatCell label={t('rowsPerSec')} value={fmtInt(pg?.tupReturnedPerSec)} />
                <StatCell label={t('rowsFetchedPerSec')} value={fmtInt(pg?.tupFetchedPerSec)} />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-size-badge tracking-[0.14em] text-muted-foreground">
                <span>{t('redisLabel')}</span>
                {redis === null && ov !== undefined ? (
                  <SourceGap text={t('sourceUnreachable')} />
                ) : (
                  <span className="text-muted-foreground">
                    {t('memUsage', {
                      used: `${fmtBytes(redis?.memUsedBytes)}${redis?.memMaxBytes ? ` / ${fmtBytes(redis.memMaxBytes)}` : ''}`,
                    })}
                  </span>
                )}
              </div>
              <div className="wb-cells wb-cells-6 grid gap-1.5">
                <StatCell label={t('redisClients')} value={fmtInt(redis?.clients)} tone="accent" />
                <StatCell label={t('redisKeys')} value={fmtInt(redis?.keys)} />
                <StatCell
                  label={t('redisHit')}
                  value={
                    typeof redis?.hitRatio === 'number' ? fmtPct(redis.hitRatio * 100, 1) : '—'
                  }
                  tone={thresholdTone(redis?.hitRatio, (n) => (n >= 0.8 ? 'ok' : 'warn'))}
                />
                <StatCell label={t('redisOps')} value={fmtInt(redis?.opsPerSec)} />
                <StatCell label={t('redisEvicted')} value={fmtInt(redis?.evicted)} />
                <StatCell label={t('redisUptime')} value={fmtDuration(redis?.uptimeSeconds)} />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-size-badge tracking-[0.14em] text-muted-foreground">
                <span>{t('llmBridge')}</span>
                {biz === null && ov !== undefined ? (
                  <SourceGap text={t('sourceUnreachable')} />
                ) : null}
              </div>
              <div className="wb-cells grid gap-1.5">
                <StatCell
                  label={t('llmCallsToday')}
                  value={fmtCompact(biz?.llmCallsToday)}
                  tone="accent"
                />
                <StatCell
                  label={t('llmErrRate')}
                  value={biz ? fmtPct(biz.llmErrRate, 2) : '—'}
                  tone={thresholdTone(biz?.llmErrRate, (n) =>
                    n > 5 ? 'bad' : n > 1 ? 'warn' : 'ok',
                  )}
                />
                <StatCell
                  label={t('llmP95')}
                  value={biz ? fmtInt(biz.llmP95LatencyMs) : '—'}
                  unit={t('unitMs')}
                />
                <StatCell
                  label={t('llmCost')}
                  value={biz ? (biz.llmCostCentsToday / 100).toFixed(2) : '—'}
                  unit={t('unitYuan')}
                  tone="warn"
                />
                <StatCell
                  label={t('alertsReceived')}
                  value={fmtInt(bridge?.alertsReceived)}
                  tone="accent"
                />
              </div>
            </div>
          </Panel>

          {/* 业务纵深 */}
          <Panel
            title={t('panelBusiness')}
            icon={<Wallet className="h-3.5 w-3.5" />}
            className="wb-c6 wb-business-early"
            bodyClassName="wb-split overflow-y-auto"
          >
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('topEndpoints')}
              </div>
              <div className="space-y-1">
                {(biz?.topEndpoints ?? []).map((e, i) => (
                  <div
                    key={`${e.method}-${e.path}-${i}`}
                    className="flex items-center gap-2 rounded-md bg-muted-soft px-2 py-1"
                  >
                    <span className="wb-num w-4 text-size-badge text-muted-foreground">
                      {i + 1}
                    </span>
                    <span className="shrink-0 rounded-md px-1 text-size-badge text-info-text/90">
                      {e.method}
                    </span>
                    <Tooltip content={e.path}>
                      <span className="truncate text-size-badge text-foreground">{e.path}</span>
                    </Tooltip>
                    <span className="wb-num ml-auto shrink-0 text-size-badge text-info-text">
                      {fmtCompact(e.calls)}
                    </span>
                  </div>
                ))}
                {biz === null ? (
                  <div className="flex justify-center px-2 py-3">
                    <SourceGap text={t('sourceUnreachable')} />
                  </div>
                ) : biz.topEndpoints.length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noCallsToday')}
                  </div>
                ) : null}
              </div>
              <div className="mt-2 wb-cells grid gap-1.5">
                <StatCell
                  label={t('usersRegistered')}
                  value={fmtInt(biz?.usersTotal)}
                  tone="accent"
                />
                <StatCell label={t('usersActive')} value={fmtInt(biz?.usersActive)} />
                <StatCell label={t('usersNewToday')} value={fmtInt(biz?.usersTodayNew)} tone="ok" />
              </div>
              {/* 用户构成 / 等级分布 / 近14日增长(2026-10-31 接线):后端早在算、文案与测试夹具
                  也全齐,页面却一格没有 —— 同族"造好没装车"的最后一块。 */}
              <div className="mt-2">
                <div className="wb-cells grid gap-1.5">
                  <StatCell label={t('usersVip')} value={fmtInt(biz?.usersVip)} tone="accent" />
                  <StatCell label={t('usersTrader')} value={fmtInt(biz?.usersTrader)} />
                  <StatCell label={t('usersInvited')} value={fmtInt(biz?.usersInvited)} />
                  <StatCell label={t('usersInvited7d')} value={fmtInt(biz?.usersInvited7d)} />
                  <StatCell label={t('activeUsers7d')} value={fmtInt(biz?.activeUsers7d)} />
                </div>
              </div>
              <div className="mt-2">
                <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                  {t('levelDistTitle')}
                </div>
                <div className="space-y-1">
                  {[t('level0'), t('level1'), t('level2'), t('level3')].map((label, i) => (
                    <MeterRow
                      key={label}
                      label={label}
                      value={fmtInt(biz?.usersByLevel?.[i] ?? null)}
                    />
                  ))}
                </div>
              </div>
              <div className="relative mt-2">
                <div className="mb-0.5 text-size-badge tracking-[0.12em] text-muted-foreground">
                  {t('userGrowth14d')}
                </div>
                {biz && (biz.userGrowth ?? []).length > 0 ? (
                  <EChart
                    option={userGrowthOption}
                    height={62}
                    merge
                    ariaLabel={t('userGrowth14d')}
                  />
                ) : (
                  <div style={{ height: 62 }} aria-hidden="true" />
                )}
                {!biz || (biz.userGrowth ?? []).length === 0 ? (
                  <ChartEmpty text={t('sourceUnreachable')} />
                ) : null}
              </div>
              {/* 签到:数据来自 sign_in_records(与积分体系同源);取不到 ⇒ 各格渲染"—",不写 0 */}
              <div className="mt-2">
                <div className="mb-1.5 flex items-center gap-2 text-size-badge tracking-[0.14em] text-muted-foreground">
                  <span>{t('signInTitle')}</span>
                  {biz && !biz.signIn ? <SourceGap text={t('sourceUnreachable')} /> : null}
                </div>
                <div className="wb-cells grid gap-1.5">
                  <StatCell
                    label={t('signInToday')}
                    value={fmtInt(biz?.signIn?.todayUsers)}
                    unit={t('unitUser')}
                    tone="ok"
                  />
                  <StatCell
                    label={t('signInUnsigned')}
                    value={fmtInt(biz?.signIn?.unsignedActiveUsers)}
                    unit={t('unitUser')}
                    tone="warn"
                  />
                  <StatCell
                    label={t('signInStreak')}
                    value={fmtInt(biz?.signIn?.maxStreakDays)}
                    unit={t('unitDay')}
                  />
                  <StatCell
                    label={t('signInReward')}
                    value={fmtInt(biz?.signIn?.todayRewardPoints)}
                    unit={t('unitPoint')}
                    tone="accent"
                  />
                </div>
                <div className="relative mt-1.5">
                  <div className="mb-0.5 text-size-badge tracking-[0.12em] text-muted-foreground">
                    {t('signIn7d')}
                  </div>
                  {biz?.signIn && biz.signIn.last7d.length > 0 ? (
                    <EChart option={signInOption} height={62} merge ariaLabel={t('signIn7d')} />
                  ) : (
                    <div style={{ height: 62 }} aria-hidden="true" />
                  )}
                  {!biz?.signIn || biz.signIn.last7d.length === 0 ? (
                    <ChartEmpty text={biz?.signIn ? t('noSignIn7d') : t('sourceUnreachable')} />
                  ) : null}
                </div>
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('topModels')}
              </div>
              <div className="relative">
                {biz && biz.llmTopModels.length > 0 ? (
                  <EChart option={modelOption} height={148} merge ariaLabel={t('topModels')} />
                ) : (
                  <div style={{ height: 148 }} aria-hidden="true" />
                )}
                {!biz || biz.llmTopModels.length === 0 ? (
                  <ChartEmpty
                    text={ov !== undefined && !biz ? t('sourceUnreachable') : t('noModelCalls')}
                  />
                ) : null}
              </div>
              <div className="mt-2 wb-cells grid gap-1.5">
                <StatCell
                  label={t('ordersToday')}
                  value={fmtInt(biz?.ordersTodayPaid)}
                  unit={t('unitOrder')}
                  tone="accent"
                />
                <StatCell
                  label={t('ordersYesterday')}
                  value={fmtInt(biz?.ordersYesterdayPaid)}
                  unit={t('unitOrder')}
                />
                <StatCell
                  label={t('bridgeMail')}
                  value={fmtInt(bridge?.mailDelivered)}
                  unit={t('unitMail')}
                  tone={
                    isUnset(bridge?.mailUndelivered)
                      ? 'unknown'
                      : bridge.mailUndelivered
                        ? 'bad'
                        : 'ok'
                  }
                />
              </div>
              <div className="mt-2">
                <div className="mb-0.5 text-size-badge tracking-[0.12em] text-muted-foreground">
                  {t('paymentMethodsToday')}
                </div>
                {biz && biz.paymentMethodsToday && biz.paymentMethodsToday.length > 0 ? (
                  <div className="space-y-0.5">
                    {biz.paymentMethodsToday.map((row) => (
                      <div
                        key={row.channel}
                        className="flex items-center justify-between gap-2 text-size-label"
                      >
                        <span className="min-w-0 truncate text-muted-foreground">{row.label}</span>
                        <span className="shrink-0 tabular-nums">
                          {fmtInt(row.orders)} {t('unitOrder')} · {fmtCompact(row.amountCents / 100)}{' '}
                          {t('unitYuan')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-size-label text-muted-foreground">
                    {ov !== undefined && !biz
                      ? t('sourceUnreachable')
                      : biz && biz.paymentMethodsToday === null
                        ? t('sourceUnreachable')
                        : t('noOrdersToday')}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* 访客访问耗时 · 国内加速命中率(edge 块独立降级:null ⇒ 未判定,绝不渲染 0) */}
          <Panel
            title={t('panelEdge')}
            icon={<Globe className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              edge ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('edgeUpdatedAgo', { ago: fmtAgo(edge.at) })}
                </span>
              ) : (
                <SourceGap text={t('sourceUnreachable')} />
              )
            }
            bodyClassName="flex flex-col gap-2"
          >
            {edge === null ? (
              ov !== undefined ? (
                <div className="flex flex-1 items-center justify-center py-4">
                  <SourceGap text={t('sourceUnreachable')} />
                </div>
              ) : null
            ) : (
              <>
                <div className="wb-cells grid gap-2">
                  <div className="rounded-lg bg-muted-soft px-2.5 py-2">
                    <div className="text-size-badge tracking-[0.12em] text-muted-foreground">
                      {t('edgeHeadlineMs')}
                    </div>
                    <div
                      className={cn(
                        'wb-num whitespace-nowrap mt-0.5 text-size-display-xl leading-none font-bold',
                        edgeLastTone === 'bad'
                          ? 'text-danger-text'
                          : edgeLastTone === 'warn'
                            ? 'text-warning-text'
                            : edgeLastTone === 'unknown'
                              ? 'text-muted-foreground'
                              : 'text-info-text',
                      )}
                    >
                      {isNum(edge.stats.lastMs) ? fmtInt(edge.stats.lastMs) : '—'}
                      {isNum(edge.stats.lastMs) ? (
                        <span className="ml-1 text-size-label text-muted-foreground">
                          {t('unitMs')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted-soft px-2.5 py-2">
                    <div className="text-size-badge tracking-[0.12em] text-muted-foreground">
                      {t('edgeHeadlineHit')}
                    </div>
                    <div
                      className={cn(
                        'wb-num whitespace-nowrap mt-0.5 text-size-display-xl leading-none font-bold',
                        edgeHitTone === 'bad'
                          ? 'text-danger-text'
                          : edgeHitTone === 'warn'
                            ? 'text-warning-text'
                            : edgeHitTone === 'unknown'
                              ? 'text-muted-foreground'
                              : 'text-success-text',
                      )}
                    >
                      {isNum(edge.stats.hitRatio) ? fmtPct(edge.stats.hitRatio * 100, 1) : '—'}
                    </div>
                  </div>
                </div>
                <div className="wb-cells wb-cells-4 grid gap-2">
                  <StatCell
                    label={t('edgeStatP50')}
                    value={isNum(edge.stats.p50Ms) ? fmtInt(edge.stats.p50Ms) : '—'}
                    unit={t('unitMs')}
                  />
                  <StatCell
                    label={t('edgeStatP95')}
                    value={isNum(edge.stats.p95Ms) ? fmtInt(edge.stats.p95Ms) : '—'}
                    unit={t('unitMs')}
                  />
                  <StatCell
                    label={t('edgeStatWorst')}
                    value={isNum(edge.stats.worstMs) ? fmtInt(edge.stats.worstMs) : '—'}
                    unit={t('unitMs')}
                    tone={thresholdTone(edge.stats.worstMs, (n) => (n >= 5000 ? 'bad' : 'warn'))}
                  />
                  <StatCell label={t('edgeStatSamples')} value={fmtInt(edge.stats.samples)} />
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-muted-soft px-2.5 py-2">
                  <Dot tone={edge.legs.originViaCf.ok ? 'ok' : 'bad'} />
                  <span className="text-size-badge tracking-[0.12em] text-muted-foreground">
                    {t('edgeControlLeg')}
                  </span>
                  <span
                    className={cn(
                      'wb-num ml-auto text-size-body font-semibold',
                      isNum(edge.legs.originViaCf.totalMs)
                        ? 'text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {isNum(edge.legs.originViaCf.totalMs)
                      ? fmtInt(edge.legs.originViaCf.totalMs)
                      : '—'}
                    <span className="ml-0.5 text-size-caption text-muted-foreground">
                      {t('unitMs')}
                    </span>
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  {(
                    [
                      ['edgeHomepage', edge.legs.edgeHomepage],
                      ['apexRedirect', edge.legs.apexRedirect],
                      ['edgeStatic', edge.legs.edgeStatic],
                    ] as const
                  ).map(([legKey, leg]) => (
                    <Tooltip
                      key={legKey}
                      content={`HTTP ${leg.status ?? '—'} · TTFB ${leg.ttfbMs ?? '—'}ms${leg.encoding ? ` · ${leg.encoding}` : ''}`}
                    >
                      <div className="flex items-center gap-2 rounded-md bg-muted-soft px-2.5 py-1.5">
                        <Dot tone={leg.ok ? 'ok' : 'bad'} />
                        <span className="text-size-badge tracking-[0.12em] text-muted-foreground">
                          {t(EDGE_LEG_LABEL[legKey])}
                        </span>
                        <span
                          className={cn(
                            'wb-num ml-auto text-size-body-sm font-semibold',
                            isNum(leg.totalMs) ? 'text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {isNum(leg.totalMs) ? fmtInt(leg.totalMs) : '—'}
                          <span className="ml-0.5 text-size-badge text-muted-foreground">
                            {t('unitMs')}
                          </span>
                        </span>
                      </div>
                    </Tooltip>
                  ))}
                </div>
                <div className="min-h-0 flex-1">
                  <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                    {t('edgeSparkTitle')}
                  </div>
                  <div className="relative">
                    <EChart option={edgeOption} height={116} merge ariaLabel={t('panelEdge')} />
                    {edge.series.length === 0 ? <ChartEmpty text={t('edgeNoSeries')} /> : null}
                  </div>
                </div>
              </>
            )}
          </Panel>

    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
