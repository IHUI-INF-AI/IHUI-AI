// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { Activity, BarChart3, Globe2, Layers, RefreshCw, Sparkles, Trophy, Users } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import raw from '@/data/authoritative-leaderboard.json'
import { apiOrThrow } from '@/lib/api'
import { Tooltip } from '@/components/feedback'
import { formatTokens, MetricCard, type Data } from './benchmark-shared'
import {
  AaTable,
  BoardsTable,
  CrossTable,
  LmarenaTable,
  OpenRouterTable,
  OverallAllTable,
  SourcesFooter,
} from './benchmark-tables'

const VIEWS = [
  { key: 'overall' as const, label: '全源平均', icon: Trophy },
  { key: 'cross' as const, label: '三家交叉', icon: BarChart3 },
  { key: 'aa' as const, label: '智能指数', icon: Sparkles },
  { key: 'lmarena' as const, label: '人类偏好', icon: Users },
  { key: 'openrouter' as const, label: '真实用量', icon: Activity },
  { key: 'boards' as const, label: '更多分榜', icon: Layers },
]

export function AuthoritativeBenchmark() {
  const [view, setView] = React.useState<(typeof VIEWS)[number]['key']>('overall')
  const [data, setData] = React.useState<Data>(raw as Data)

  React.useEffect(() => {
    let cancelled = false
    apiOrThrow<Data>('/api/ai-world/authoritative-leaderboard')
      .then((next) => {
        if (cancelled) return
        if (next?.schemaVersion && Array.isArray(next.cross) && next.cross.length > 0) {
          setData(next)
        }
      })
      .catch(() => {
        // 接口不可用时保留构建期内置底稿，页面仍可用。
      })
    return () => {
      cancelled = true
    }
  }, [])

  const consensus = data.cross[0]
  const displayTitle = data.title === '全球模型权威榜' ? '全球模型榜' : data.title
  const overallTop = (data.overallAll ?? [])[0]
  const aaTop = data.aa[0]
  const lmTop = data.lmarena.overall[0]
  const lmCnTop = data.lmarena.chinese[0]
  const orTop = data.openrouter[0]

  return (
    <Card>
      <CardContent className="space-y-3 p-3 min-[640px]:p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-semibold">
              <Trophy className="h-4 w-4" />
              <span>{displayTitle}</span>
            </h2>
            <p className="mt-0.5 text-label text-muted-foreground">{data.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 text-label text-muted-foreground/70">
            <Tooltip content={`${data.refresh.schedule} ${data.refresh.timezone}`}>
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-badge font-medium ${
                  data.refresh.mode === 'auto'
                    ? data.refresh.stale
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <RefreshCw className="h-3 w-3" />
                {data.refresh.mode === 'auto'
                  ? data.refresh.stale
                    ? '自动同步 · 滞后'
                    : '自动同步'
                  : '内置快照'}
              </span>
            </Tooltip>
            <span className="hidden shrink-0 min-[640px]:inline">
              更新 {data.generatedAt.slice(0, 10)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 min-[1024px]:grid-cols-4">
          <MetricCard
            label="全源平均主榜第一"
            value={overallTop?.model ?? '—'}
            detail={`${overallTop ? overallTop.averagePercentile.toFixed(1) : '—'} / 100 · 覆盖 ${overallTop?.coverage ?? 0}/9 · 三交叉 #${consensus?.rank ?? '—'}`}
          />
          <MetricCard
            label="智能指数第一"
            value={aaTop?.model ?? '—'}
            detail={`${aaTop?.score.toFixed(1) ?? '—'} / 100 · AA #${aaTop?.rank ?? '—'}`}
          />
          <MetricCard
            label="人类偏好第一"
            value={lmTop?.model ?? '—'}
            detail={`${lmTop?.score.toFixed(1) ?? '—'} Elo · 中文 #${lmCnTop?.rank ?? '—'} ${lmCnTop?.model ?? ''}`}
          />
          <MetricCard
            label="真实用量第一"
            value={orTop?.model ?? '—'}
            detail={`${orTop ? formatTokens(orTop.tokens) : '—'} tokens · ${orTop ? (orTop.share * 100).toFixed(1) : '—'}%`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-card p-1">
          {VIEWS.map((v) => {
            const Icon = v.icon
            const active = view === v.key
            return (
              <Button
                variant="bare"
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                className={`h-auto font-[weight:inherit] inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-label transition-colors ${
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{v.label}</span>
              </Button>
            )
          })}
        </div>

        {view === 'overall' ? <OverallAllTable data={data} /> : null}
        {view === 'cross' ? <CrossTable data={data} /> : null}
        {view === 'aa' ? <AaTable data={data} /> : null}
        {view === 'lmarena' ? <LmarenaTable data={data} /> : null}
        {view === 'openrouter' ? <OpenRouterTable data={data} /> : null}
        {view === 'boards' ? <BoardsTable data={data} /> : null}

        <div className="flex items-start gap-1.5 rounded-md bg-muted/40 px-2.5 py-2 text-caption leading-relaxed text-muted-foreground">
          <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            “全源平均”把 9 家官方榜的名次百分位等权平均，覆盖 ≥5
            家进主榜、主榜按平均百分位排序，覆盖不足 5
            家放长尾参考；它是站内综合指数，不是任何一家官方总分。“三家交叉”只回答
            AA、LMArena、OpenRouter 三家可对齐榜单的交集：AA 看综合能力、LMArena
            看人类偏好、OpenRouter
            看真实用量。HELM、OpenCompass、SuperCLUE、LiveBench、SWE-bench、Epoch
            仍保留各自量纲，在“更多分榜”里单榜全量看。
          </span>
        </div>

        <SourcesFooter data={data} />
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
