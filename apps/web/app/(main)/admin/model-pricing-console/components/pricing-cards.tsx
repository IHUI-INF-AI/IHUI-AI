// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button, Card, CardContent, CardHeader, CardTitle, SelectableChip } from '@ihui/ui-react'
import { AlertTriangle, CheckCircle2, Coins, Loader2, RefreshCw, ShieldCheck, TrendingUp, Wallet } from 'lucide-react'
import { type ChannelCostReport, type PointHoldHealth, type ProfitReport, type UnpricedAlertReport } from '../pricing-shared'
import { StatCard, fmtPct, fmtYuan } from '../pricing-shared'

type QueryLike<T> = { data?: T; isLoading: boolean; isError: boolean; error: Error | null }
type Mut = { mutate: () => void; isPending: boolean }

export function HoldHealthCard({ holdHealth }: { holdHealth: QueryLike<PointHoldHealth> }) {
  return (
<Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-[weight:inherit] text-body">
            积分冻结健康
            {holdHealth.data ? (
              <span className="ml-2 text-size-badge font-normal text-muted-foreground">
                更新于 {new Date(holdHealth.data.asOf).toLocaleTimeString('zh-CN')}
              </span>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {holdHealth.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> 加载冻结数据…
            </div>
          ) : holdHealth.isError ? (
            <div className="font-[weight:inherit] text-label text-red-600">
              冻结数据加载失败:{(holdHealth.error as Error).message}
            </div>
          ) : holdHealth.data ? (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatCard
                  icon={<Wallet className="size-5" />}
                  label="在途冻结"
                  value={`${holdHealth.data.held.count} 笔`}
                  hint={`${holdHealth.data.held.points.toLocaleString('zh-CN')} 积分 · 最老 ${holdHealth.data.held.oldestAgeMinutes} 分钟`}
                  tone={holdHealth.data.staleHeld.count > 0 ? 'warn' : 'ok'}
                />
                <StatCard
                  icon={<AlertTriangle className="size-5" />}
                  label="过期未回收"
                  value={`${holdHealth.data.staleHeld.count} 笔`}
                  hint={`${holdHealth.data.staleHeld.points.toLocaleString('zh-CN')} 积分;每日任务会自动回收`}
                  tone={holdHealth.data.staleHeld.count > 0 ? 'bad' : 'ok'}
                />
                <StatCard
                  icon={<CheckCircle2 className="size-5" />}
                  label="24h 结算"
                  value={`${holdHealth.data.last24h.settled.count} 笔`}
                  hint={`收回 ${holdHealth.data.last24h.settled.points.toLocaleString('zh-CN')} 积分 · 过期回收 ${holdHealth.data.last24h.expired.points.toLocaleString('zh-CN')} · 主动释放 ${holdHealth.data.last24h.released.points.toLocaleString('zh-CN')}`}
                  tone="ok"
                />
                <StatCard
                  icon={<ShieldCheck className="size-5" />}
                  label="reserved 账面偏差"
                  value={`${holdHealth.data.reservedMismatch.users} 户`}
                  hint={`差额 ${holdHealth.data.reservedMismatch.points.toLocaleString('zh-CN')} 积分;应为 0`}
                  tone={holdHealth.data.reservedMismatch.users > 0 ? 'bad' : 'ok'}
                />
              </div>
              {holdHealth.data.bySource.filter((r) => r.status === 'held').length > 0 ? (
                <div className="space-y-1">
                  <div className="font-[weight:inherit] text-size-badge text-muted-foreground">
                    在途冻结按来源(前 6)
                  </div>
                  {holdHealth.data.bySource
                    .filter((r) => r.status === 'held')
                    .slice(0, 6)
                    .map((r) => (
                      <div
                        key={`${r.source}-${r.status}`}
                        className="flex justify-between gap-4 font-mono text-label"
                      >
                        <span>{r.source}</span>
                        <span>
                          {r.count} 笔 · {r.points.toLocaleString('zh-CN')} 积分
                        </span>
                      </div>
                    ))}
                </div>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>
  )
}

export function UnpricedAlertsCard({ unpricedAlerts }: { unpricedAlerts: QueryLike<UnpricedAlertReport> }) {
  return (
    <>
      {unpricedAlerts.data &&
      (unpricedAlerts.data.publishedUnpriced > 0 || unpricedAlerts.data.callingUnpriced > 0) ? (
        <Card className="border-amber-500/50">
          <CardHeader className="pb-2">
            <CardTitle className="font-[weight:inherit] text-body text-amber-600 dark:text-amber-500">
              定价缺口告警
            </CardTitle>
          </CardHeader>
          <CardContent className="font-[weight:inherit] space-y-2 text-label">
            <div>
              近 {unpricedAlerts.data.days} 天:
              <span className="font-medium"> {unpricedAlerts.data.publishedUnpriced} </span>
              个模型在架但零价,
              <span className="font-medium"> {unpricedAlerts.data.callingUnpriced} </span>
              个零价模型仍被调用;零价调用已烧掉上游成本{' '}
              <span className="text-amber-600 dark:text-amber-500">
                {fmtYuan(unpricedAlerts.data.estimatedCostCents)}
              </span>
              。上架接口已拦截零价,以下是历史遗留,请在「模型价目」里逐个定价。
            </div>
            <div className="space-y-1">
              {unpricedAlerts.data.rows.slice(0, 6).map((r) => (
                <div
                  key={`${r.modelId}-${r.configId}`}
                  className="flex justify-between gap-4 font-mono"
                >
                  <span>
                    {r.modelId}
                    {r.isRelayPublic ? ' [在架]' : ''}
                  </span>
                  <span>
                    {r.calls} 次 · 成本 {fmtYuan(r.estimatedCostCents)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </>
  )
}

export function ProfitCard({ profit, profitModels, profitDays, setProfitDays, profitGroupBy, setProfitGroupBy }: {
  profit: QueryLike<ProfitReport>
  profitModels: QueryLike<ProfitReport>
  profitDays: number
  setProfitDays: (v: number) => void
  profitGroupBy: 'model' | 'provider'
  setProfitGroupBy: (v: 'model' | 'provider') => void
}) {
  return (
<Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-[weight:inherit] text-body">利润看板(估算)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label">
            <span className="text-muted-foreground">时间窗口</span>
            {[7, 30, 90].map((d) => (
              <SelectableChip
                key={d}
                size="sm"
                className="text-label"
                selected={profitDays === d}
                onClick={() => setProfitDays(d)}
              >
                近 {d} 天
              </SelectableChip>
            ))}
            <span className="ml-3 text-muted-foreground">分组</span>
            {(['model', 'provider'] as const).map((g) => (
              <SelectableChip
                key={g}
                size="sm"
                className="text-label"
                selected={profitGroupBy === g}
                onClick={() => setProfitGroupBy(g)}
              >
                {g === 'model' ? '按模型' : '按渠道'}
              </SelectableChip>
            ))}
            <span className="ml-auto text-muted-foreground">
              成本覆盖率 {profit.data ? fmtPct(profit.data.totals.costCoverage) : '—'}
              {profit.data && profit.data.totals.costCoverage < 1
                ? ' · 覆盖不足部分只计收入、不计毛利'
                : ''}
            </span>
          </div>

          {profit.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> 加载利润数据…
            </div>
          ) : profit.isError ? (
            <div className="font-[weight:inherit] text-label text-red-600">
              {(profit.error as Error).message}
            </div>
          ) : profit.data ? (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatCard
                  icon={<Wallet className="size-5" />}
                  label="实收"
                  value={fmtYuan(profit.data.totals.revenueCents)}
                  hint={`${profit.data.totals.calls} 次调用`}
                  tone="ok"
                />
                <StatCard
                  icon={<Coins className="size-5" />}
                  label="采购成本(估算)"
                  value={fmtYuan(profit.data.totals.costCents)}
                  hint={`已留痕 ${profit.data.totals.costedCalls} 次`}
                  tone="warn"
                />
                <StatCard
                  icon={<TrendingUp className="size-5" />}
                  label="毛利(估算)"
                  value={fmtYuan(profit.data.totals.profitCents)}
                  hint="仅统计成本已知调用"
                  tone={profit.data.totals.profitCents >= 0 ? 'ok' : 'bad'}
                />
                <StatCard
                  icon={<ShieldCheck className="size-5" />}
                  label="毛利率(估算)"
                  value={fmtPct(profit.data.totals.margin)}
                  hint="毛利 ÷ 已留痕收入"
                  tone={profit.data.totals.margin >= 0 ? 'ok' : 'bad'}
                />
              </div>

              <div className="overflow-x-auto">
                <table className="font-[weight:inherit] w-full text-label">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="px-2 py-1">{profitGroupBy === 'model' ? '模型' : '渠道'}</th>
                      <th className="px-2 py-1">调用</th>
                      <th className="px-2 py-1">实收</th>
                      <th className="px-2 py-1">成本(估算)</th>
                      <th className="px-2 py-1">毛利(估算)</th>
                      <th className="px-2 py-1">毛利率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(profitModels.data?.rows ?? []).map((r) => (
                      <tr key={r.bucket} className="even:bg-muted/30">
                        <td className="px-2 py-1 font-mono">{r.bucket}</td>
                        <td className="px-2 py-1">{r.calls}</td>
                        <td className="px-2 py-1">{fmtYuan(r.revenueCents)}</td>
                        <td className="px-2 py-1">{fmtYuan(r.costCents)}</td>
                        <td
                          className={`px-2 py-1 ${
                            r.profitCents < 0 ? 'text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          {fmtYuan(r.profitCents)}
                        </td>
                        <td className="px-2 py-1">{fmtPct(r.margin)}</td>
                      </tr>
                    ))}
                    {(profitModels.data?.rows ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-2 py-2 text-muted-foreground">
                          该时间窗口暂无调用记录
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
  )
}

export function ChannelCostCard({ channelCost, channelGroupBy, setChannelGroupBy, backfillCalls, syncConfigPrices }: {
  channelCost: QueryLike<ChannelCostReport>
  channelGroupBy: 'provider' | 'keypool'
  setChannelGroupBy: (v: 'provider' | 'keypool') => void
  backfillCalls: Mut
  syncConfigPrices: Mut
}) {
  return (
<Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-[weight:inherit] text-body">渠道成本与扣费对账</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label">
            <span className="text-muted-foreground">分组</span>
            {(['provider', 'keypool'] as const).map((g) => (
              <SelectableChip
                key={g}
                size="sm"
                className="text-label"
                selected={channelGroupBy === g}
                onClick={() => setChannelGroupBy(g)}
              >
                {g === 'provider' ? '按上游渠道' : '按上游 Key 池'}
              </SelectableChip>
            ))}
            <Button variant="outline"
              type="button"
              onClick={() => backfillCalls.mutate()}
              disabled={backfillCalls.isPending}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 hover:bg-muted disabled:opacity-50"
            >
              {backfillCalls.isPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              回填历史调用成本
            </Button>
            <Button variant="outline"
              type="button"
              onClick={() => syncConfigPrices.mutate()}
              disabled={syncConfigPrices.isPending}
              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 hover:bg-muted disabled:opacity-50"
            >
              {syncConfigPrices.isPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <RefreshCw className="size-3" />
              )}
              同步配置价
            </Button>
          </div>

          {channelCost.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> 加载渠道成本…
            </div>
          ) : channelCost.isError ? (
            <div className="font-[weight:inherit] text-label text-red-600">
              {(channelCost.error as Error).message}
            </div>
          ) : channelCost.data ? (
            <>
              <div className="font-[weight:inherit] rounded-md border border-border bg-muted/30 px-3 py-2 text-label">
                <span className="text-muted-foreground">生命周期对账:</span> 调用实收{' '}
                <span className="tabular-nums">
                  {fmtYuan(channelCost.data.reconciliation.logsRevenueCents)}
                </span>
                {' · '}
                API Key 累计已用{' '}
                <span className="tabular-nums">
                  {fmtYuan(channelCost.data.reconciliation.keysUsedTotalCents)}
                </span>
                {' · '}
                差异{' '}
                <span
                  className={`tabular-nums ${
                    Math.abs(channelCost.data.reconciliation.diffCents) > 0
                      ? 'text-amber-600 dark:text-amber-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {fmtYuan(channelCost.data.reconciliation.diffCents)}
                </span>
                {Math.abs(channelCost.data.reconciliation.diffCents) > 0
                  ? '(非零说明存在补数/人工调整/未落流水,需人工核对)'
                  : ''}
              </div>

              <div className="text-size-badge text-muted-foreground">
                成本按模型采购价反推。「定价前调用」= 模型定价生效之前发生的调用(当时价格为 0,
                系统按 0 记账,不是免费);「应计未计」按当前售价重算这些调用的应收金额,
                即漏计费敞口。BYOK 与缓存命中不计上游成本。
              </div>

              <div className="overflow-x-auto">
                <table className="font-[weight:inherit] w-full text-label">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="px-2 py-1">
                        {channelGroupBy === 'provider' ? '上游渠道' : '上游 Key 池'}
                      </th>
                      <th className="px-2 py-1">调用(失败)</th>
                      <th className="px-2 py-1">定价前调用(成本)</th>
                      <th className="px-2 py-1">应计未计</th>
                      <th className="px-2 py-1">实收</th>
                      <th className="px-2 py-1">采购成本</th>
                      <th className="px-2 py-1">毛利</th>
                      <th className="px-2 py-1">毛利率</th>
                      <th className="px-2 py-1">成本覆盖</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channelCost.data.rows.map((r) => (
                      <tr key={r.bucket} className="even:bg-muted/30">
                        <td className="px-2 py-1 font-mono">{r.bucket}</td>
                        <td className="px-2 py-1">
                          {r.calls}
                          {r.errorCalls > 0 ? (
                            <span className="text-red-600 dark:text-red-400">({r.errorCalls})</span>
                          ) : null}
                        </td>
                        <td className="px-2 py-1">
                          {r.zeroRevenueCalls > 0 ? (
                            <>
                              {r.zeroRevenueCalls}
                              <span className="text-size-badge text-muted-foreground">
                                ({fmtYuan(r.zeroRevenueCostCents)})
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-2 py-1">
                          {r.missedRevenueCents > 0 ? (
                            <span className="text-amber-600 dark:text-amber-500">
                              {fmtYuan(r.missedRevenueCents)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-2 py-1">{fmtYuan(r.revenueCents)}</td>
                        <td className="px-2 py-1">{fmtYuan(r.costCents)}</td>
                        <td
                          className={`px-2 py-1 ${
                            r.profitCents < 0 ? 'text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          {fmtYuan(r.profitCents)}
                        </td>
                        <td className="px-2 py-1">{fmtPct(r.margin)}</td>
                        <td className="px-2 py-1">{fmtPct(r.costCoverage)}</td>
                      </tr>
                    ))}
                    {channelCost.data.rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-2 py-2 text-muted-foreground">
                          该时间窗口暂无调用记录
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
