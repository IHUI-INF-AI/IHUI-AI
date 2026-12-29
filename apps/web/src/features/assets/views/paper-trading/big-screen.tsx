// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ComponentType, ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { Minimize2, ChevronDown } from '@/components/icons/lucide-safe'
import { WorkspaceScrollArea } from '@/components/layout/workspace-frame'
import {
  CyberBoltIcon,
  CyberCoreIcon,
  CyberCrystalIcon,
  CyberLedgerIcon,
  CyberRadarIcon,
  CyberShieldIcon,
  CyberSparkIcon,
  CyberTrendIcon,
} from './cyber-icons'
import { GlobalStockRadar } from './global-stock-radar'
import { DrawdownChart, PerformanceChart, PriceTradeChart } from './charts'
import { LiveTradingFloor } from './live-floor'
import {
  SIGNAL_LABELS,
  cleanReason,
  fmtCny,
  fmtMoney,
  fmtPct,
  fmtPrice,
  fmtProfitFactor,
  fmtQty,
  fmtSignedUsdt,
  fmtTime,
  fmtUsdt,
  type PaperAccount,
  type PaperAnalytics,
  type PaperBenchmarkResult,
  type PaperEquityPoint,
  type PaperOrder,
  type PaperPerformanceMetrics,
  type PaperRun,
  type PaperSchedulerRuntime,
  type PaperUsdCnyRate,
} from './types'
import { Button, useWorkspacePortalContainer, StatusPill } from '@ihui/ui-react'

interface QuantBigScreenProps {
  account: PaperAccount
  orders: PaperOrder[]
  runs: PaperRun[]
  analytics: PaperAnalytics | null
  sourceLabel: string
  sourceLive: boolean
  expanded: boolean
  syncedAt?: string
  scheduler?: PaperSchedulerRuntime | null
  fx?: PaperUsdCnyRate | null
  onToggleExpanded: () => void
}

const toneOf = (value: number) =>
  value > 0 ? 'text-emerald-300' : value < 0 ? 'text-rose-300' : 'text-slate-200'

const signalTone = (signal: string) => {
  if (signal === 'buy') return 'bg-emerald-400/15 text-emerald-300'
  if (signal === 'sell') return 'bg-rose-400/15 text-rose-300'
  return 'bg-white/10 text-slate-300'
}

const runKind = (run: PaperRun) =>
  run.auto ? '自动托管' : (run.reason || '').startsWith('回放｜') ? '历史回放' : '手动运行'

function Panel({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-xl bg-white/[0.035] p-3 ${className}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="text-label font-semibold text-slate-100">{title}</div>
        {subtitle ? <div className="text-label text-slate-400">{subtitle}</div> : null}
      </div>
      {children}
    </section>
  )
}

function KpiCard({
  label,
  value,
  valueClass = 'text-slate-50',
  detail,
  icon: Icon,
}: {
  label: string
  value: string
  valueClass?: string
  detail: ReactNode
  icon: ComponentType<{ className?: string }>
}) {
  return (
    <div className="rounded-xl bg-white/[0.045] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-label text-slate-400">{label}</span>
        <Icon className="h-3.5 w-3.5 shrink-0 text-cyan-300/80" />
      </div>
      <div className={`mt-1.5 text-heading font-semibold tabular-nums ${valueClass}`}>{value}</div>
      <div className="mt-1 text-label leading-snug text-slate-400">{detail}</div>
    </div>
  )
}

function buildFallbackCurve(account: PaperAccount, runs: PaperRun[]): PaperEquityPoint[] {
  return [...runs].reverse().map((run) => {
    const returnPct =
      account.initialCapitalCents > 0
        ? ((run.equityCents - account.initialCapitalCents) / account.initialCapitalCents) * 100
        : 0
    return {
      t: run.createdAt,
      equityCents: run.equityCents,
      priceCents: run.priceCents,
      benchmarkCents: account.initialCapitalCents,
      returnPct,
      benchmarkReturnPct: 0,
      drawdownPct: 0,
    }
  })
}

function fallbackMetrics(account: PaperAccount, orders: PaperOrder[]): PaperPerformanceMetrics {
  const sells = orders.filter((order) => order.side === 'sell')
  const winningTrades = sells.filter((order) => order.pnlCents > 0).length
  const losingTrades = sells.filter((order) => order.pnlCents < 0).length
  const grossProfit = sells
    .filter((order) => order.pnlCents > 0)
    .reduce((sum, o) => sum + o.pnlCents, 0)
  const grossLoss = sells
    .filter((order) => order.pnlCents < 0)
    .reduce((sum, o) => sum - o.pnlCents, 0)
  return {
    finalEquityCents: account.equityCents,
    totalReturnPct: account.returnPct,
    maxDrawdownPct: 0,
    sharpe: 0,
    winRatePct: sells.length > 0 ? (winningTrades / sells.length) * 100 : 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0,
    tradeCount: sells.length,
    winningTrades,
    losingTrades,
    avgTradePnlCents: 0,
    feesCents: account.feeCents,
    exposurePct: account.positionQtySats > 0 ? 100 : 0,
  }
}

export function QuantBigScreen({
  account,
  orders,
  runs,
  analytics,
  sourceLabel,
  sourceLive,
  expanded,
  syncedAt,
  scheduler,
  fx,
  onToggleExpanded,
}: QuantBigScreenProps) {
  const metrics = analytics?.metrics ?? fallbackMetrics(account, orders)
  // 2026-12-28:大屏展开态属工作区页面内容:工作区内挂进卡片铺满卡片,不再整窗漂出盖住 AI 面板/标签栏。
  const workspaceContainer = useWorkspacePortalContainer()
  const curve = analytics?.equityCurve?.length
    ? analytics.equityCurve
    : buildFallbackCurve(account, runs)
  const benchmarks = analytics?.benchmarks ?? []
  const strategy = analytics?.strategy
  const decisionAccuracy = analytics?.decisionAccuracy
  const fxRate = fx && fx.rate > 0 ? fx.rate : null
  const profitCents = account.equityCents - account.initialCapitalCents
  const accuracyValue =
    decisionAccuracy && decisionAccuracy.evaluated > 0
      ? `${decisionAccuracy.accuracyPct.toFixed(1)}%`
      : '统计中'
  const accuracyValueClass =
    decisionAccuracy && decisionAccuracy.evaluated > 0
      ? decisionAccuracy.accuracyPct >= 50
        ? 'text-emerald-300'
        : 'text-rose-300'
      : 'text-slate-300'
  const buyHoldPct = analytics?.period.buyHoldReturnPct ?? 0
  const excessReturnPct = metrics.totalReturnPct - buyHoldPct
  const positionValue = Math.max(0, account.equityCents - account.cashCents)
  const positionRatio = account.equityCents > 0 ? (positionValue / account.equityCents) * 100 : 0
  const cashRatio = account.equityCents > 0 ? (account.cashCents / account.equityCents) * 100 : 100
  const signalLabel = SIGNAL_LABELS[account.lastSignal || 'hold'] || '观望'
  const bestReturnKey = benchmarks.reduce(
    (best, item) =>
      item.totalReturnPct > (best?.totalReturnPct ?? Number.NEGATIVE_INFINITY) ? item : best,
    null as PaperBenchmarkResult | null,
  )?.key
  const buyCount = orders.filter((order) => order.side === 'buy').length
  const sellCount = orders.filter((order) => order.side === 'sell').length

  const agents = [
    {
      role: '行情扫描员',
      icon: CyberRadarIcon,
      status: sourceLive ? '实时同步' : '离线兜底',
      detail: `BTC/USDT ${fmtPrice(account.lastPriceCents)} · ${analytics?.period.candleCount ?? 0} 根 1 小时 K 线 · 区间 ${fmtPct(buyHoldPct)}`,
    },
    {
      role: '风险评估员',
      icon: CyberShieldIcon,
      status:
        (account.lastSignalReason || '').includes('止损') ||
        (account.lastSignalReason || '').includes('移动止盈')
          ? '触发风控'
          : '风控正常',
      detail: `波动率动态止损 2.5 倍 / 止盈 4 倍 / 移动止盈 1.5 倍 · 当前仓位 ${positionRatio.toFixed(1)}%`,
    },
    {
      role: '仓位管理员',
      icon: CyberCrystalIcon,
      status: account.positionQtySats > 0 ? '持仓中' : '空仓待机',
      detail:
        account.positionQtySats > 0
          ? `${fmtQty(account.positionQtySats)} · 成本 ${fmtPrice(account.avgCostCents)} · 仓位 ${positionRatio.toFixed(1)}%`
          : `可用模拟资金占比 ${cashRatio.toFixed(1)}%`,
    },
    {
      role: '策略执行员',
      icon: CyberBoltIcon,
      status: signalLabel,
      detail: cleanReason(account.lastSignalReason) || '等待下一轮判断',
    },
    {
      role: '记录复盘员',
      icon: CyberLedgerIcon,
      status: `已记录 ${account.runCount} 轮`,
      detail: `模拟买入 ${buyCount} 笔 · 模拟卖出 ${sellCount} 笔 · 累计手续费 ${fmtMoney(account.feeCents)}`,
    },
  ]

  const body = (
    <>
      {expanded ? (
        <Button
          variant="bare"
          type="button"
          onClick={onToggleExpanded}
          className="fixed right-4 top-4 z-popover flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-label text-slate-100 hover:bg-white/15"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          退出全屏
        </Button>
      ) : null}
      <div className="quant-bigscreen-content mx-auto w-full min-w-0 max-w-[1500px] space-y-3">
        <LiveTradingFloor
          account={account}
          orders={orders}
          runs={runs}
          analytics={analytics}
          sourceLabel={sourceLabel}
          sourceLive={sourceLive}
          syncedAt={syncedAt ?? ''}
          scheduler={scheduler}
          fx={fx}
        />

        <GlobalStockRadar />

        <div className="quant-kpi-grid grid gap-2">
          <KpiCard
            icon={CyberCoreIcon}
            label="模拟总权益 · 模拟 USDT"
            value={fmtUsdt(account.equityCents)}
            detail={
              <>
                <span className="text-slate-300">
                  折合人民币约 {fmtCny(account.equityCents, fxRate)}
                </span>
                <span className="block text-slate-500">
                  仅模拟、非真钱 · 累计{' '}
                  <span className={toneOf(account.returnPct)}>{fmtPct(account.returnPct)}</span>
                  <span className={toneOf(profitCents)}>
                    {' '}
                    （{fmtSignedUsdt(profitCents)} ≈ {fmtCny(profitCents, fxRate)}）
                  </span>
                </span>
              </>
            }
          />
          <KpiCard
            icon={CyberTrendIcon}
            label="策略区间收益"
            value={fmtPct(metrics.totalReturnPct)}
            valueClass={toneOf(metrics.totalReturnPct)}
            detail={
              <>
                买入持有 <span className={toneOf(buyHoldPct)}>{fmtPct(buyHoldPct)}</span> · 超额{' '}
                <span className={toneOf(excessReturnPct)}>{fmtPct(excessReturnPct)}</span>
              </>
            }
          />
          <KpiCard
            icon={CyberShieldIcon}
            label="最大回撤 / 夏普比率"
            value={`-${metrics.maxDrawdownPct.toFixed(2)}%`}
            valueClass="text-rose-300"
            detail={
              <>
                夏普比率 <span className="text-slate-200">{metrics.sharpe.toFixed(2)}</span> ·
                持仓时间 <span className="text-slate-200">{metrics.exposurePct.toFixed(1)}%</span>
              </>
            }
          />
          <KpiCard
            icon={CyberCrystalIcon}
            label="胜率 / 盈亏因子"
            value={`${metrics.winRatePct.toFixed(1)}%`}
            detail={
              <>
                盈亏因子{' '}
                <span className="text-slate-200">
                  {fmtProfitFactor(metrics.profitFactor, metrics.winningTrades)}
                </span>{' '}
                · 完成 <span className="text-slate-200">{metrics.tradeCount}</span> 笔交易
              </>
            }
          />
          <KpiCard
            icon={CyberSparkIcon}
            label="决策正确率 / 错误率"
            value={accuracyValue}
            valueClass={accuracyValueClass}
            detail={
              decisionAccuracy && decisionAccuracy.evaluated > 0 ? (
                <>
                  错误率{' '}
                  <span className="text-rose-300">{decisionAccuracy.errorRatePct.toFixed(1)}%</span>{' '}
                  · 对 <span className="text-emerald-300">{decisionAccuracy.correct}</span> 次 / 错{' '}
                  <span className="text-rose-300">{decisionAccuracy.wrong}</span> 次 · 观望{' '}
                  {decisionAccuracy.holdCount} 次
                </>
              ) : (
                '按买入或卖出后的下一轮价格方向逐笔验证，观望不计对错'
              )
            }
          />
        </div>

        <div className="quant-charts-grid grid gap-3">
          <Panel
            title="策略净值 vs 买入持有"
            subtitle={`区间收益 ${fmtPct(metrics.totalReturnPct)} · 基准 ${fmtPct(buyHoldPct)}`}
          >
            <div className="mb-2 flex flex-wrap items-center gap-4 text-label text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-5 bg-emerald-300" />
                主策略收益率
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-5 bg-amber-300" />
                买入持有收益率
              </span>
            </div>
            <PerformanceChart points={curve} />
          </Panel>

          <Panel
            title="比特币行情与模拟买卖点"
            subtitle={`近端 ${fmtPct(buyHoldPct)} · ${curve.length} 个采样点`}
          >
            <div className="mb-2 flex flex-wrap items-center gap-4 text-label text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />1 小时收盘价
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                模拟买入
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                模拟卖出
              </span>
            </div>
            <PriceTradeChart points={curve} orders={orders} />
          </Panel>
        </div>

        <details className="group rounded-xl bg-white/[0.035]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-label text-slate-300 hover:bg-white/[0.03] [&::-webkit-details-marker]:hidden">
            <span className="font-medium text-slate-200">展开详细数据与记录</span>
            <span className="flex items-center gap-1.5 text-slate-500">
              策略对比 · 持仓规则 · 成交记录
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </span>
          </summary>

          <div className="space-y-3 px-3 pb-3">
            <Panel
              title="开源策略同场实测"
              subtitle={
                analytics
                  ? `${analytics.period.candleCount} 根真实 1 小时 K 线 · 初始资金 100,000 模拟 USDT`
                  : '等待同场回测数据'
              }
            >
              {benchmarks.length === 0 ? (
                <p className="py-6 text-center text-label text-slate-400">等待回测数据生成</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-label">
                    <thead className="text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-normal">策略</th>
                        <th className="px-3 py-2 font-normal">规则摘要</th>
                        <th className="px-3 py-2 text-right font-normal">区间收益</th>
                        <th className="px-3 py-2 text-right font-normal">最大回撤</th>
                        <th className="px-3 py-2 text-right font-normal">夏普比率</th>
                        <th className="px-3 py-2 text-right font-normal">完成交易</th>
                        <th className="px-3 py-2 text-right font-normal">胜率</th>
                        <th className="px-3 py-2 text-right font-normal">盈亏因子</th>
                        <th className="px-3 py-2 font-normal">结论</th>
                      </tr>
                    </thead>
                    <tbody>
                      {benchmarks.map((item) => (
                        <tr
                          key={item.key}
                          className={
                            item.isPrimary ? 'bg-emerald-400/[0.08]' : 'odd:bg-white/[0.025]'
                          }
                        >
                          <td className="rounded-l-md px-3 py-2.5">
                            <div className="font-medium text-slate-100">{item.name}</div>
                            <div className="text-slate-400">{item.tag}</div>
                          </td>
                          <td className="max-w-[280px] px-3 py-2.5 text-slate-400">
                            {item.description}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-medium tabular-nums ${toneOf(item.totalReturnPct)}`}
                          >
                            {fmtPct(item.totalReturnPct)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-rose-300">
                            -{item.maxDrawdownPct.toFixed(2)}%
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">
                            {item.sharpe.toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">
                            {item.tradeCount}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">
                            {item.winRatePct.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">
                            {fmtProfitFactor(item.profitFactor, item.winningTrades)}
                          </td>
                          <td className="rounded-r-md px-3 py-2.5">
                            {item.isPrimary ? (
                              <StatusPill toneClassName="bg-emerald-400/15 text-emerald-300 font-normal whitespace-normal">
                                当前主策略
                              </StatusPill>
                            ) : item.key === bestReturnKey ? (
                              <StatusPill toneClassName="bg-cyan-400/10 text-cyan-300 font-normal whitespace-normal">
                                基准最优
                              </StatusPill>
                            ) : (
                              <span className="text-slate-500">对比参照</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2 text-label text-slate-500">
                回测与模拟结果不代表未来收益；所有成交均为模拟，不触碰真钱。
              </p>
            </Panel>

            <div className="quant-detail-grid grid gap-4">
              <Panel
                title="当前模拟持仓"
                subtitle={account.positionQtySats > 0 ? '持有多头' : '当前空仓'}
              >
                {account.positionQtySats > 0 ? (
                  <div className="space-y-2.5 text-label">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">持仓数量</span>
                      <span className="font-medium tabular-nums text-slate-100">
                        {fmtQty(account.positionQtySats)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">平均成本 / 最新模拟价</span>
                      <span className="tabular-nums text-slate-200">
                        {fmtPrice(account.avgCostCents)} / {fmtPrice(account.lastPriceCents)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">持仓市值 / 仓位占比</span>
                      <span className="tabular-nums text-slate-200">
                        {fmtMoney(positionValue)} / {positionRatio.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">浮动盈亏</span>
                      <span className={`tabular-nums ${toneOf(account.unrealizedPnlCents)}`}>
                        {fmtSignedUsdt(account.unrealizedPnlCents)} 模拟 USDT
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg bg-white/[0.03] p-3 text-label leading-relaxed text-slate-400">
                    当前空仓，等待快慢趋势线金叉与强弱指标配合。可用模拟资金{' '}
                    {fmtMoney(account.cashCents)}。
                  </p>
                )}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-label text-slate-400">
                    <span>仓位 {positionRatio.toFixed(1)}%</span>
                    <span>现金 {cashRatio.toFixed(1)}%</span>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-md bg-white/10">
                    <div
                      className="bg-cyan-400"
                      style={{ width: `${Math.max(0, Math.min(100, positionRatio))}%` }}
                    />
                    <div className="flex-1 bg-emerald-400/30" />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-label">
                  <div className="rounded-md bg-white/[0.03] px-2.5 py-2">
                    <div className="text-slate-400">可用模拟资金</div>
                    <div className="mt-0.5 tabular-nums text-slate-100">
                      {fmtMoney(account.cashCents)}
                    </div>
                  </div>
                  <div className="rounded-md bg-white/[0.03] px-2.5 py-2">
                    <div className="text-slate-400">已实现盈亏</div>
                    <div className={`mt-0.5 tabular-nums ${toneOf(account.realizedPnlCents)}`}>
                      {fmtSignedUsdt(account.realizedPnlCents)} 模拟 USDT
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel title="策略规则与风控" subtitle={strategy?.badge ?? '开源经典结构'}>
                {strategy?.rules?.length ? (
                  <ol className="space-y-2.5">
                    {strategy.rules.map((rule, index) => (
                      <li
                        key={rule}
                        className="flex gap-2.5 text-label leading-relaxed text-slate-300"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-cyan-400/10 text-cyan-300">
                          {index + 1}
                        </span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-label text-slate-400">等待策略说明。</p>
                )}
                <div className="mt-3 rounded-lg bg-amber-400/[0.06] px-3 py-2 text-label text-amber-200/80">
                  所有下单均为模拟成交，不涉及真钱、银行卡或智汇值。
                </div>
              </Panel>

              <Panel
                title="回撤与波动"
                subtitle={`最大回撤 -${metrics.maxDrawdownPct.toFixed(2)}% · 持仓时间 ${metrics.exposurePct.toFixed(1)}%`}
              >
                <div className="mb-2 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-label text-slate-400">夏普比率</div>
                    <div className="mt-0.5 text-heading font-semibold tabular-nums text-slate-50">
                      {metrics.sharpe.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-label text-slate-400">累计手续费</div>
                    <div className="mt-0.5 tabular-nums text-slate-200">
                      {fmtMoney(metrics.feesCents)}
                    </div>
                  </div>
                </div>
                <DrawdownChart points={curve} />
              </Panel>
            </div>

            <Panel
              title="决策对错复核"
              subtitle={
                decisionAccuracy && decisionAccuracy.evaluated > 0
                  ? `正确率 ${decisionAccuracy.accuracyPct.toFixed(1)}% · 错误率 ${decisionAccuracy.errorRatePct.toFixed(1)}% · 已评估 ${decisionAccuracy.evaluated} 次（观望 ${decisionAccuracy.holdCount} 次不计）`
                  : '按买入或卖出后的下一轮价格方向逐笔验证'
              }
            >
              {decisionAccuracy && decisionAccuracy.recent.length > 0 ? (
                <div className="quant-decision-grid grid gap-2">
                  {decisionAccuracy.recent.map((item) => (
                    <div
                      key={`${item.time}-${item.signal}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-label"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-1.5 py-0.5 ${
                              item.signal === 'buy'
                                ? 'bg-emerald-400/15 text-emerald-300'
                                : 'bg-rose-400/15 text-rose-300'
                            }`}
                          >
                            {item.signal === 'buy' ? '模拟买入' : '模拟卖出'}
                          </span>
                          <span className="text-slate-500">{fmtTime(item.time)}</span>
                        </div>
                        <div className="mt-1 tabular-nums text-slate-400">
                          {fmtPrice(item.priceCents)} → {fmtPrice(item.nextPriceCents)}（
                          {fmtPct(item.changePct)}）
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 font-medium ${
                          item.correct
                            ? 'bg-emerald-400/15 text-emerald-300'
                            : 'bg-rose-400/15 text-rose-300'
                        }`}
                      >
                        {item.correct ? '判断正确' : '判断错误'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-label text-slate-400">
                  还没有可评估的买卖决策，出现模拟买入或卖出后会自动统计。
                </p>
              )}
            </Panel>

            <Panel title="AI 多智能体交易团队" subtitle={`已完成 ${account.runCount} 轮判断`}>
              <div className="quant-detail-agents-grid grid gap-3">
                {agents.map((agent) => {
                  const Icon = agent.icon
                  return (
                    <div key={agent.role} className="rounded-lg bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="quant-live-icon-frame flex h-8 w-8 items-center justify-center bg-cyan-400/10 text-cyan-300">
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <span className="text-label font-medium text-slate-200">
                            {agent.role}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-label text-slate-300">
                          {agent.status}
                        </span>
                      </div>
                      <p className="mt-2 text-label leading-relaxed text-slate-400 break-words">
                        {agent.detail}
                      </p>
                    </div>
                  )
                })}
              </div>
            </Panel>

            <div className="quant-bottom-grid grid gap-4">
              <Panel
                title="模拟成交记录"
                subtitle={`展示最近 ${Math.min(orders.length, 12)} / ${orders.length} 笔`}
              >
                {orders.length === 0 ? (
                  <p className="text-label text-slate-400">
                    还没有模拟成交，点击上方「让 AI 运行一轮」开始。
                  </p>
                ) : (
                  <div className="space-y-2">
                    {orders.slice(0, 12).map((order) => (
                      <div
                        key={order.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-label"
                      >
                        <div className="min-w-0">
                          <span
                            className={`mr-2 rounded-md px-1.5 py-0.5 ${
                              order.side === 'buy'
                                ? 'bg-emerald-400/15 text-emerald-300'
                                : 'bg-rose-400/15 text-rose-300'
                            }`}
                          >
                            {SIGNAL_LABELS[order.side] || order.side}
                          </span>
                          <span className="tabular-nums text-slate-200">
                            {fmtQty(order.qtySats)} @ {fmtPrice(order.priceCents)}
                          </span>
                          <div className="mt-1 text-slate-500">
                            {fmtTime(order.createdAt)} · {cleanReason(order.reason)}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="text-slate-200">{fmtMoney(order.amountCents)}</div>
                          <div className="text-slate-500">手续费 {fmtMoney(order.feeCents)}</div>
                          {order.side === 'sell' ? (
                            <div className={toneOf(order.pnlCents)}>
                              {fmtSignedUsdt(order.pnlCents)} 模拟 USDT
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel
                title="AI 运行记录"
                subtitle={`最近 ${Math.min(runs.length, 10)} / ${runs.length} 轮`}
              >
                {runs.length === 0 ? (
                  <p className="text-label text-slate-400">暂无运行记录。</p>
                ) : (
                  <div className="space-y-2">
                    {runs.slice(0, 10).map((run) => (
                      <div
                        key={run.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-label"
                      >
                        <span className="min-w-0 break-words text-slate-300">
                          <span className="text-slate-500">{fmtTime(run.createdAt)}</span> ·{' '}
                          {runKind(run)} ·{' '}
                          <span className={signalTone(run.signal)}>
                            {SIGNAL_LABELS[run.signal] || run.signal}
                          </span>{' '}
                          · {cleanReason(run.reason) || '无补充说明'}
                        </span>
                        <span className="shrink-0 tabular-nums text-slate-400">
                          权益 {fmtMoney(run.equityCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </details>
      </div>
    </>
  )

  if (expanded) {
    const overlay = (
      <div className="quant-expanded-shell fixed inset-0 z-overlay overflow-y-auto overflow-x-hidden bg-[#040a14] text-slate-100">
        {body}
      </div>
    )
    return typeof document !== 'undefined'
      ? createPortal(overlay, workspaceContainer ?? document.body)
      : null
  }

  return (
    <WorkspaceScrollArea className="quant-workspace-scroll bg-[#07111f] text-slate-100">
      {body}
    </WorkspaceScrollArea>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
