// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { isNum } from './unknown-state'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import { ArrowRight, BarChart3, Clock3, Layers, LineChart, MousePointerClick, Route, UserRoundCheck, Waypoints, Sparkles, Users } from 'lucide-react'
import { ShareGlyph } from '@ihui/ui-react'
import { EChart } from '@/components/charts/EChart'
import { cn } from '@/lib/utils'
import { ChartEmpty, Dot, MeterRow, Panel, platformPrefixOf, SourceGap, StatCell } from './wallboard-primitives'
import { useWallboardModelContext } from './wallboard-context'

export function WallboardGridTertiary() {
  const { audience, engagement, fmtCompact, fmtDuration, fmtInt, http, poolAccountDenom, poolKeyDenom, poolRefreshBudgetSec, relayPool, t, tChat, traffic, visitsHourlyOption } = useWallboardModelContext()
  return (
    <>
          {/* 访客与机器人(2026-10-23):PV/UV + 真人 vs 自动化 + 客户端族构成 */}
          <Panel
            title={t('panelTrafficRobot')}
            icon={<Users className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              traffic === null ? (
                <SourceGap text={t('sourceUnreachable')} />
              ) : isNum(traffic.aggregationAgeSec) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('trafficAggAge', { ago: fmtDuration(traffic.aggregationAgeSec) })}
                </span>
              ) : null
            }
            bodyClassName="wb-split"
          >
            <div>
              <div className="wb-cells wb-cells-6 grid gap-1.5">
                <StatCell
                  label={t('pv24h')}
                  value={fmtInt(traffic?.pv24h)}
                  unit={t('unitPv')}
                  tone="accent"
                />
                <StatCell
                  label={t('uv24h')}
                  value={fmtInt(traffic?.uv24h)}
                  unit={t('unitUser')}
                  tone="ok"
                />
                <StatCell
                  label={t('humanPv')}
                  value={fmtInt(traffic?.humanPv24h)}
                  unit={t('unitPv')}
                />
                <StatCell
                  label={t('botPv')}
                  value={fmtInt(traffic?.botPv24h)}
                  unit={t('unitPv')}
                  tone="warn"
                />
                <StatCell
                  label={t('pv1h')}
                  value={fmtInt(traffic?.pv1h)}
                  unit={t('unitPv')}
                  tone="accent"
                />
                <StatCell
                  label={t('uv1h')}
                  value={fmtInt(traffic?.uv1h)}
                  unit={t('unitUser')}
                  tone="ok"
                />
              </div>
              {traffic?.truncated ? (
                <div className="mt-1.5 text-size-badge text-warning-text">
                  {t('trafficTruncated')}
                </div>
              ) : null}
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('familyBreakdown')}
              </div>
              <div className="space-y-1">
                {(traffic?.families ?? []).slice(0, 6).map((f) => (
                  <div
                    key={f.family}
                    className="flex items-center gap-2 rounded-md bg-muted-soft px-2 py-1"
                  >
                    <span className="truncate text-size-badge text-foreground">{f.family}</span>
                    <span className="wb-num ml-auto shrink-0 text-size-badge text-info-text">
                      {fmtCompact(f.pv)}
                    </span>
                  </div>
                ))}
                {(traffic?.families.length ?? 0) > 6 ? (
                  <div className="px-2 py-1 text-center text-size-badge text-muted-foreground">
                    {t('moreFamilies', { count: (traffic?.families.length ?? 0) - 6 })}
                  </div>
                ) : null}
                {traffic === null ? (
                  <div className="flex justify-center px-2 py-3">
                    <SourceGap text={t('sourceUnreachable')} />
                  </div>
                ) : traffic.families.length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noTrafficData')}
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

          {/* 页面访问热度(2026-10-30 接线):访问面分桶 + 页面排行。
              排行带端前缀与占比条 —— 四端同表,不拆前缀就读不出"这页是谁在用";
              占比分母取 pageTotalPv,取不到时**不画条**(画条等于把"没判"画成"零")。 */}
          <Panel
            title={t('panelPageUsage')}
            icon={<BarChart3 className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              traffic === null ? (
                <SourceGap text={t('sourceUnreachable')} />
              ) : isNum(traffic.online5m) ? (
                <span className="flex items-center gap-1.5 text-size-badge text-muted-foreground">
                  <Dot tone="ok" />
                  {t('onlineNow', { count: fmtInt(traffic.online5m) })}
                  {isNum(traffic.pv5m) ? ` · ${t('pv5mNow', { count: fmtInt(traffic.pv5m) })}` : ''}
                </span>
              ) : null
            }
            bodyClassName="wb-split overflow-y-auto"
          >
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('pageUsageScope')}
              </div>
              <div className="space-y-1">
                {(
                  [
                    ['public', t('scopePublic')],
                    ['admin', t('scopeAdmin')],
                    ['auth', t('scopeAuth')],
                  ] as const
                ).map(([scope, label]) => {
                  const known = traffic?.scopeSplit !== null && traffic?.scopeSplit !== undefined
                  const row = known
                    ? (traffic?.scopeSplit ?? []).find((r) => r.scope === scope)
                    : null
                  return (
                    <MeterRow
                      key={scope}
                      label={label}
                      value={
                        known ? (
                          <>
                            <span>{fmtInt(row?.pv ?? 0)}</span> /{' '}
                            <span>{fmtInt(row?.uv ?? 0)}</span>
                          </>
                        ) : (
                          '— / —'
                        )
                      }
                    />
                  )
                })}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('pageUsageTop')}
              </div>
              <div className="space-y-1">
                {(traffic?.pageTop ?? []).slice(0, 8).map((row) => {
                  const { prefix, rest, tone } = platformPrefixOf(row.url)
                  const pct =
                    isNum(traffic?.pageTotalPv) && (traffic?.pageTotalPv ?? 0) > 0
                      ? Math.round((row.pv / (traffic?.pageTotalPv ?? 1)) * 100)
                      : null
                  const dwell = (traffic?.pageDwell ?? []).find((d) => d.url === row.url)
                  const dwellSec = isNum(dwell?.avgDwellSec) ? Math.round(dwell.avgDwellSec) : null
                  return (
                    <div
                      key={`${row.platform}:${row.url}`}
                      className="rounded-md bg-muted-soft px-2 py-1"
                    >
                      <div className="flex items-center gap-1.5">
                        {prefix ? (
                          <span className={cn('shrink-0 text-size-badge font-semibold', tone)}>
                            {prefix}
                          </span>
                        ) : null}
                        <span className="min-w-0 truncate text-size-badge text-foreground">
                          {rest}
                        </span>
                        <span className="wb-num ml-auto shrink-0 text-size-badge text-info-text">
                          {fmtInt(row.pv)} / {fmtInt(row.uv)}
                        </span>
                      </div>
                      {pct !== null || dwellSec !== null ? (
                        <div className="mt-1 flex items-center gap-1.5">
                          {pct === null ? (
                            <div className="flex-1" />
                          ) : (
                            <div className="h-1 flex-1 overflow-hidden rounded-xs bg-muted">
                              <div
                                className="h-full rounded-xs bg-info"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                          {dwellSec === null ? null : (
                            <span className="shrink-0 text-size-badge text-muted-foreground">
                              {t('avgDwellSec', { s: dwellSec })}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
                {traffic !== null &&
                traffic.pageTop !== null &&
                traffic.pageTop !== undefined &&
                traffic.pageTop.length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('pageUsageNoData')}
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

          {/* 分时访问(2026-10-30 接线):滚动 24h 逐小时,与「今日分时调用」的截断语义不同 */}
          <Panel
            title={t('panelHourlyVisits')}
            icon={<LineChart className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              <span className="text-size-badge text-muted-foreground">
                {t('hourlyVisitWindow')}
              </span>
            }
            bodyClassName="flex flex-col gap-1"
          >
            <div className="relative">
              <EChart
                option={visitsHourlyOption}
                height={150}
                merge
                ariaLabel={t('panelHourlyVisits')}
              />
              {traffic === null || traffic.pageHourly === null ? (
                <ChartEmpty text={t('sourceUnreachable')} />
              ) : (traffic.pageHourly ?? []).length === 0 ? (
                /* 空数组 = 窗口内真的一次访问都没有;null 才是"腿取不到"(上面那档) */
                <ChartEmpty text={t('noTrafficData')} />
              ) : null}
            </div>
          </Panel>

          {/* 各端使用量:四端同表。"零量"必须分两种说法(今日静默 / 90日未上报) */}
          <Panel
            title={t('panelPlatforms')}
            icon={<Layers className="h-3.5 w-3.5" />}
            className="wb-c3"
            bodyClassName="overflow-y-auto"
          >
            {(traffic?.platformSplit ?? []).length === 0 ? (
              <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                {t('platformNoData')}
              </div>
            ) : (
              <div className="space-y-1">
                {(traffic?.platformSplit ?? []).map((row) => (
                  <MeterRow
                    key={row.platform}
                    label={
                      row.platform === 'rn'
                        ? t('platformRn')
                        : row.platform === 'mp'
                          ? t('platformMp')
                          : row.platform === 'ex'
                            ? t('platformEx')
                            : t('platformWeb')
                    }
                    value={`${fmtInt(row.pv)} / ${fmtInt(row.uv)}`}
                    note={
                      row.pv90d === 0
                        ? t('platformNever')
                        : row.pv === 0
                          ? t('platformQuiet')
                          : undefined
                    }
                  />
                ))}
              </div>
            )}
          </Panel>

          {/* 访客构成:新访客 / 回访 / 回访率。取不到一律「—」,不折成 0 */}
          <Panel
            title={t('panelAudience')}
            icon={<UserRoundCheck className="h-3.5 w-3.5" />}
            className="wb-c3"
            right={
              audience === null ? (
                <SourceGap text={t('sourceUnreachable')} />
              ) : isNum(audience.activeUv) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('audienceTotal', { count: fmtInt(audience.activeUv) })}
                </span>
              ) : null
            }
            bodyClassName="overflow-y-auto"
          >
            <div className="space-y-1">
              <MeterRow label={t('audienceNew')} value={fmtInt(audience?.newUv)} />
              <MeterRow label={t('audienceReturning')} value={fmtInt(audience?.returningUv)} />
              <MeterRow
                label={t('audienceRevisitRate')}
                value={
                  isNum(audience?.returningRate)
                    ? `${Math.round((audience?.returningRate ?? 0) * 100)}%`
                    : '—'
                }
              />
            </div>
          </Panel>

          {/* 会话质量:单页占比 / 人均页数 / 深度四档 / 落地页 + 退出页(两头都有才看得出断在哪) */}
          <Panel
            title={t('panelSessionQuality')}
            icon={<Waypoints className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              isNum(traffic?.sessionQuality?.sessions) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('sessionQualitySessions', {
                    count: fmtInt(traffic?.sessionQuality?.sessions),
                  })}
                </span>
              ) : null
            }
            bodyClassName="flex flex-col gap-2 overflow-y-auto"
          >
            <div className="wb-cells">
              <StatCell
                label={t('sessionQualitySinglePage')}
                value={
                  isNum(traffic?.sessionQuality?.singlePageRate)
                    ? `${Math.round((traffic?.sessionQuality?.singlePageRate ?? 0) * 100)}%`
                    : '—'
                }
                tone={
                  traffic?.sessionQuality === undefined || traffic?.sessionQuality === null
                    ? 'unknown'
                    : 'accent'
                }
              />
              <StatCell
                label={t('sessionQualityAvgPv')}
                value={
                  isNum(traffic?.sessionQuality?.avgPvPerSession)
                    ? (traffic?.sessionQuality?.avgPvPerSession ?? 0).toFixed(1)
                    : '—'
                }
                tone={
                  traffic?.sessionQuality === undefined || traffic?.sessionQuality === null
                    ? 'unknown'
                    : 'ok'
                }
              />
            </div>
            <div>
              <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('sessionQualityDepth')}
              </div>
              <div className="space-y-1">
                {(traffic?.sessionQuality?.depth ?? []).map((d) => (
                  <MeterRow
                    key={d.bucket}
                    label={
                      d.bucket === '1'
                        ? t('sessionDepth1')
                        : d.bucket === '2-3'
                          ? t('sessionDepth23')
                          : d.bucket === '4-7'
                            ? t('sessionDepth47')
                            : t('sessionDepth8Plus')
                    }
                    value={fmtInt(d.sessions)}
                  />
                ))}
                {traffic?.sessionQuality === null && traffic !== null ? (
                  <div className="px-2 py-2 text-center text-size-caption text-muted-foreground">
                    {t('sessionQualityNoData')}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="wb-split">
              <div>
                <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                  {t('sessionQualityEntryTop')}
                </div>
                <div className="space-y-1">
                  {(traffic?.sessionQuality?.entryPages ?? []).map((row) => (
                    <MeterRow
                      key={`in:${row.url}`}
                      label={row.url}
                      value={`${fmtInt(row.sessions)} / ${fmtInt(row.singlePageSessions)}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                  {t('sessionQualityExitTop')}
                </div>
                <div className="space-y-1">
                  {(traffic?.sessionQuality?.exitPages ?? []).map((row) => (
                    <MeterRow
                      key={`out:${row.url}`}
                      label={row.url}
                      value={`${fmtInt(row.sessions)} / ${fmtInt(row.singlePageSessions)}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </Panel>

          {/* 交互热度:事件分布 / 热门点击 / 平均停留(analytics_events 口径) */}
          <Panel
            title={t('panelEngagement')}
            icon={<MousePointerClick className="h-3.5 w-3.5" />}
            className="wb-c3"
            right={
              isNum(engagement?.avgPageTimeSec) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('engagementAvgStay')} {fmtDuration(engagement?.avgPageTimeSec)}
                </span>
              ) : null
            }
            bodyClassName="flex flex-col gap-2 overflow-y-auto"
          >
            <div>
              <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('engagementEvents')}
              </div>
              <div className="space-y-1">
                {(engagement?.events ?? []).slice(0, 6).map((e) => (
                  <MeterRow key={e.event} label={e.event} value={fmtInt(e.n)} />
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('engagementClicks')}
              </div>
              <div className="space-y-1">
                {(engagement?.clickTop ?? []).slice(0, 6).map((c) => (
                  <MeterRow key={c.label} label={c.label} value={fmtInt(c.n)} />
                ))}
                {engagement !== null && (engagement.events ?? []).length === 0 ? (
                  <div className="px-2 py-2 text-center text-size-caption text-muted-foreground">
                    {t('engagementNoData')}
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

          {/* 访问来源:四类来源 + 主机榜。取不到时**一个来源格都不画**(画 0 = 把"没判"说成"没有流量") */}
          <Panel
            title={t('panelVisitSource')}
            icon={<ShareGlyph className="h-3.5 w-3.5" />}
            className="wb-c3"
            right={
              isNum(traffic?.visitSource?.totalPv) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('visitSourceTotal', { count: fmtInt(traffic?.visitSource?.totalPv) })}
                </span>
              ) : null
            }
            bodyClassName="flex flex-col gap-2 overflow-y-auto"
          >
            {traffic?.visitSource === null || traffic?.visitSource === undefined ? (
              <div className="flex justify-center px-2 py-3">
                <SourceGap text={t('sourceUnreachable')} />
              </div>
            ) : (
              <>
                <div>
                  <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                    {t('visitSourceBuckets')}
                  </div>
                  <div className="space-y-1">
                    {(traffic.visitSource.buckets ?? []).map((b) => (
                      <MeterRow
                        key={b.kind}
                        label={
                          b.kind === 'local'
                            ? t('visitSourceLocal')
                            : b.kind === 'internal'
                              ? t('visitSourceInternal')
                              : b.kind === 'external'
                                ? t('visitSourceExternal')
                                : t('visitSourceDirect')
                        }
                        value={fmtInt(b.pv)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                    {t('visitSourceHosts')}
                  </div>
                  <div className="space-y-1">
                    {(traffic.visitSource.hosts ?? []).slice(0, 6).map((h) => (
                      <MeterRow key={h.host} label={h.host} value={fmtInt(h.pv)} />
                    ))}
                    {traffic.visitSource.buckets.length === 0 ? (
                      <div className="px-2 py-2 text-center text-size-caption text-muted-foreground">
                        {t('visitSourceNoData')}
                      </div>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </Panel>

          {/* 页面流转:相邻页对(从哪页走到哪页 + 次数) —— 排行只说"哪页热",这格答"走到哪一步" */}
          <Panel
            title={t('panelVisitTransition')}
            icon={<Route className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              isNum(traffic?.visitTransition?.totalMoves) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('visitTransitionMoves', {
                    count: fmtInt(traffic?.visitTransition?.totalMoves),
                  })}
                </span>
              ) : null
            }
            bodyClassName="overflow-y-auto"
          >
            {traffic?.visitTransition === null || traffic?.visitTransition === undefined ? (
              <div className="flex justify-center px-2 py-3">
                <SourceGap text={t('sourceUnreachable')} />
              </div>
            ) : (
              <div>
                <div className="mb-1 text-size-badge tracking-[0.14em] text-muted-foreground">
                  {t('visitTransitionTop')}
                </div>
                <div className="space-y-1">
                  {(traffic.visitTransition.top ?? []).slice(0, 8).map((t2) => (
                    <div
                      key={`${t2.fromUrl}>${t2.toUrl}`}
                      className="flex items-center gap-1.5 rounded-md bg-muted-soft px-2 py-1"
                    >
                      <span className="min-w-0 truncate text-size-badge text-foreground">
                        {t2.fromUrl}
                      </span>
                      <ArrowRight className="h-2.5 w-2.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 truncate text-size-badge text-foreground">
                        {t2.toUrl}
                      </span>
                      <span className="wb-num ml-auto shrink-0 text-size-badge text-info-text">
                        {fmtInt(t2.n)}
                      </span>
                    </div>
                  ))}
                  {(traffic.visitTransition.top ?? []).length === 0 ? (
                    <div className="px-2 py-2 text-center text-size-caption text-muted-foreground">
                      {t('visitTransitionNoData')}
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </Panel>

          {/* AI 号池:key 池 / 账号池 / token 临期(后端现读两张池表 + 5 秒缓存,取不到一律"—")。
              2026-10-30 口径修正:①「可调度」与调度侧同一把尺子(账号含 health≠down);
              ②分母只算健康态可判定的行,脏值行单独成格;
              ③临期只算可调度账号 —— 停用/摘除/判死的号不再把面板永久钉在"已过期";
              ④"最久未刷新"按空闲保活窗口判色(旧版 1 小时阈值把正常闲置读成故障)。 */}
          <Panel
            title={t('panelRelayPool')}
            icon={<Sparkles className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={
              relayPool === null ? (
                <SourceGap text={t('sourceUnreachable')} />
              ) : isNum(relayPool.staleAgeSec) ? (
                <span className="text-size-badge text-muted-foreground">
                  {t('poolStale')} {fmtDuration(relayPool.staleAgeSec)}
                </span>
              ) : null
            }
            bodyClassName="wb-split wb-split-c3"
          >
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('poolKey')}
              </div>
              <div className="wb-cells wb-cells-c4 grid gap-1.5">
                <StatCell
                  label={t('poolKeySchedulable')}
                  value={`${fmtInt(relayPool?.keySchedulable)} / ${fmtInt(poolKeyDenom)}`}
                  tone={
                    isNum(relayPool?.keySchedulable) && isNum(poolKeyDenom)
                      ? relayPool.keySchedulable < poolKeyDenom
                        ? 'warn'
                        : 'accent'
                      : 'unknown'
                  }
                />
                <StatCell
                  label={t('poolKeyAbnormal')}
                  value={fmtInt(relayPool?.keyAbnormal)}
                  tone={
                    !isNum(relayPool?.keyAbnormal)
                      ? 'unknown'
                      : relayPool.keyAbnormal > 0
                        ? 'warn'
                        : 'ok'
                  }
                  hint={
                    isNum(relayPool?.keyAbnormalSchedulable) && (relayPool?.keyAbnormal ?? 0) > 0
                      ? t('poolKeyAbnormalHint', { count: relayPool.keyAbnormalSchedulable })
                      : undefined
                  }
                />
                <StatCell
                  label={t('poolBalanceLow')}
                  value={fmtInt(relayPool?.keyBalanceLow)}
                  tone={
                    !isNum(relayPool?.keyBalanceLow)
                      ? 'unknown'
                      : relayPool.keyBalanceLow > 0
                        ? 'warn'
                        : 'ok'
                  }
                />
                <StatCell
                  label={t('poolRowsUnclassified')}
                  value={fmtInt(relayPool?.rowsUnclassified)}
                  tone={
                    !isNum(relayPool?.rowsUnclassified)
                      ? 'unknown'
                      : relayPool.rowsUnclassified > 0
                        ? 'warn'
                        : 'ok'
                  }
                  hint={
                    isNum(relayPool?.keyRowsUnclassified) &&
                    isNum(relayPool?.accountRowsUnclassified)
                      ? `${t('poolKey')} ${fmtInt(relayPool.keyRowsUnclassified)} · ${t('poolAccount')} ${fmtInt(relayPool.accountRowsUnclassified)}`
                      : undefined
                  }
                />
              </div>
              {/* 健康四态:汇总格只说"异常 2",说不清是降级还是宕机、有多少还没被测过。
                  四档计数与「异常」同源折叠,2026-10-30 接线(此前字段一直回、界面无一格)。 */}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['healthy', t('poolHealthHealthy')],
                    ['degraded', t('poolHealthDegraded')],
                    ['down', t('poolHealthDown')],
                    ['unknown', t('poolHealthUnknown')],
                  ] as const
                ).map(([state, label]) => (
                  <span
                    key={state}
                    className="wb-num rounded-md border border-line-container bg-muted-soft px-1.5 py-0.5 text-size-badge text-muted-foreground"
                  >
                    {label}{' '}
                    <span
                      className={
                        state === 'down'
                          ? 'text-danger-text'
                          : state === 'degraded'
                            ? 'text-warning-text'
                            : 'text-foreground'
                      }
                    >
                      {fmtInt(relayPool?.keyHealth?.[state])}
                    </span>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('poolAccount')}
              </div>
              <div className="wb-cells wb-cells-c4 grid gap-1.5">
                <StatCell
                  label={t('poolAccountSchedulable')}
                  value={`${fmtInt(relayPool?.accountsSchedulable)} / ${fmtInt(poolAccountDenom)}`}
                  tone={
                    isNum(relayPool?.accountsSchedulable) && isNum(poolAccountDenom)
                      ? relayPool.accountsSchedulable < poolAccountDenom
                        ? 'warn'
                        : 'ok'
                      : 'unknown'
                  }
                />
                <StatCell
                  label={t('poolTokenExpiry')}
                  value={
                    !isNum(relayPool?.minTokenExpiresInSeconds)
                      ? '—'
                      : relayPool.minTokenExpiresInSeconds < 0
                        ? t('expired')
                        : fmtDuration(relayPool.minTokenExpiresInSeconds)
                  }
                  tone={
                    !isNum(relayPool?.minTokenExpiresInSeconds)
                      ? 'unknown'
                      : relayPool.minTokenExpiresInSeconds < 0
                        ? 'bad'
                        : relayPool.minTokenExpiresInSeconds < 86400
                          ? 'warn'
                          : 'ok'
                  }
                  hint={[
                    t('poolTokenExpiryScope'),
                    isNum(relayPool?.accountExpiring24h) && (relayPool?.accountExpiring24h ?? 0) > 0
                      ? `${t('poolExpiring24h')} ${fmtInt(relayPool?.accountExpiring24h)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
                <StatCell
                  label={t('poolBlockedAccounts')}
                  value={fmtInt(relayPool?.accountsBlocked)}
                  tone={
                    !isNum(relayPool?.accountsBlocked)
                      ? 'unknown'
                      : (relayPool?.accountsBlockedExpired ?? 0) > 0
                        ? 'warn'
                        : 'ok'
                  }
                  hint={
                    isNum(relayPool?.accountsBlockedExpired) && relayPool.accountsBlockedExpired > 0
                      ? t('poolBlockedExpiredHint', { count: relayPool.accountsBlockedExpired })
                      : undefined
                  }
                />
                <StatCell
                  label={t('accountRefreshAge')}
                  value={
                    !isNum(relayPool?.accountRefreshAgeSec)
                      ? '—'
                      : fmtDuration(relayPool.accountRefreshAgeSec)
                  }
                  tone={
                    !isNum(relayPool?.accountRefreshAgeSec) || poolRefreshBudgetSec === null
                      ? 'unknown'
                      : relayPool.accountRefreshAgeSec >= poolRefreshBudgetSec
                        ? 'warn'
                        : 'ok'
                  }
                  hint={
                    [
                      isNum(relayPool?.accountLatestRefreshAgeSec)
                        ? t('poolLatestRefreshHint', {
                            ago: fmtDuration(relayPool.accountLatestRefreshAgeSec),
                          })
                        : null,
                      isNum(relayPool?.keepaliveIdleDays)
                        ? t('poolRefreshBudgetHint', { days: relayPool.keepaliveIdleDays })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                />
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('poolProviderKeyTitle')}
              </div>
              <div className="space-y-1">
                {(relayPool?.keyByProvider ?? []).map((p) => (
                  <MeterRow
                    key={`k:${p.provider}`}
                    label={resolveVendorDisplayName(p.provider, tChat)}
                    value={`${fmtInt(p.schedulable)} / ${fmtInt(p.total)}`}
                    note={
                      p.abnormal > 0 ? `${t('poolKeyAbnormal')} ${fmtInt(p.abnormal)}` : undefined
                    }
                  />
                ))}
                {relayPool !== null && (relayPool.keyByProvider ?? []).length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noPoolRows')}
                  </div>
                ) : null}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-size-badge tracking-[0.14em] text-muted-foreground">
                {t('poolProviderAccountTitle')}
              </div>
              <div className="space-y-1">
                {(relayPool?.accountByProvider ?? []).map((p) => (
                  <MeterRow
                    key={`a:${p.provider}`}
                    label={resolveVendorDisplayName(p.provider, tChat)}
                    value={`${fmtInt(p.schedulable)} / ${fmtInt(p.total)}`}
                  />
                ))}
                {relayPool !== null && (relayPool.accountByProvider ?? []).length === 0 ? (
                  <div className="px-2 py-3 text-center text-size-caption text-muted-foreground">
                    {t('noPoolRows')}
                  </div>
                ) : null}
              </div>
            </div>
          </Panel>

          {/* 进程运行时长:http.uptimeSeconds(各进程自启动起运行时长,后端已返回,此前仅在页脚) */}
          <Panel
            title={t('panelUptime')}
            icon={<Clock3 className="h-3.5 w-3.5" />}
            className="wb-c6 wb-c3-md order-1"
            right={http === null ? <SourceGap text={t('sourceUnreachable')} /> : null}
            bodyClassName="max-h-[320px] overflow-y-auto"
          >
            {(http?.uptimeSeconds ?? []).length === 0 ? (
              <div className="flex justify-center py-3">
                <SourceGap text={t('sourceUnreachable')} />
              </div>
            ) : (
              <div className="space-y-1">
                {(http?.uptimeSeconds ?? []).map((u) => (
                  <div
                    key={u.job}
                    className="flex items-center justify-between rounded-md bg-muted-soft px-2 py-1"
                  >
                    <span className="wb-num truncate text-size-caption text-foreground">
                      {u.job}
                    </span>
                    <span className="wb-num ml-auto shrink-0 text-size-caption text-info-text">
                      {fmtDuration(u.seconds)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
