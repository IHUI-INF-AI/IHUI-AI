// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Cpu, GitCompareArrows, RefreshCw, ShieldCheck } from 'lucide-react'
import {
  NEWS_MODEL_STEP_LABELS,
  type NewsModelStepStats,
  type NewsModelTelemetrySummary,
  type NewsSelectBenchModelComparison,
} from '@ihui/shared/news'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Input, Button } from '@ihui/ui-react'
import { AiAssistButton } from '@/components/ai/ai-assist'

function pct(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`
}

function num(value: number | null): string {
  return value === null ? '—' : String(value)
}

function splitModels(input: string): string[] {
  return [
    ...new Set(
      input
        .split(/[\s,，]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ].slice(0, 4)
}

function StepStatCard({ stat }: { stat: NewsModelStepStats }) {
  const rate = stat.recentSuccessRate
  return (
    <div className="space-y-1.5 rounded-lg bg-background/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-body-sm font-semibold">
          {NEWS_MODEL_STEP_LABELS[stat.step] ?? stat.step}
        </span>
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-caption tabular-nums',
            rate === null
              ? 'bg-muted text-muted-foreground'
              : rate >= 0.9
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
          )}
        >
          近期成功 {pct(rate)}
        </span>
      </div>
      <p
        className="truncate text-caption text-muted-foreground"
        data-tooltip={stat.currentModel || '未配置模型'}
      >
        当前模型：{stat.currentModel || '未配置'}
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-caption">
        <span>
          调用 {stat.total} 次（成功 {stat.succeeded} / 失败 {stat.failed}）
        </span>
        <span className="tabular-nums">总成功率 {pct(stat.successRate)}</span>
        <span className="tabular-nums">平均 {num(stat.avgDurationMs)} ms</span>
        <span className="tabular-nums">P95 {num(stat.p95DurationMs)} ms</span>
        <span className="tabular-nums">Token 合计 {stat.totalTokens}</span>
        <span className="tabular-nums">
          入 {stat.promptTokens} / 出 {stat.completionTokens}
        </span>
      </div>
      {stat.estimatedTokenRecords > 0 ? (
        <p className="text-caption text-muted-foreground">
          其中 {stat.estimatedTokenRecords} 次为字符估算用量
        </p>
      ) : null}
      {stat.lastErrorKind ? (
        <p className="text-caption text-amber-700 dark:text-amber-300">
          最近错误：{stat.lastErrorKind}
        </p>
      ) : null}
    </div>
  )
}

export function NewsPipelineModelPanels({ refreshKey = 0 }: { refreshKey?: number }) {
  const [stats, setStats] = React.useState<NewsModelTelemetrySummary | null>(null)
  const [useModel, setUseModel] = React.useState(false)
  const [statsLoading, setStatsLoading] = React.useState(false)
  const [statsError, setStatsError] = React.useState('')
  const [modelInput, setModelInput] = React.useState('')
  const [comparing, setComparing] = React.useState(false)
  const [compareError, setCompareError] = React.useState('')
  const [comparison, setComparison] = React.useState<NewsSelectBenchModelComparison | null>(null)

  const loadStats = React.useCallback(async () => {
    setStatsLoading(true)
    setStatsError('')
    try {
      const res = await fetchApi<{ stats: NewsModelTelemetrySummary; useModel: boolean }>(
        '/api/admin/news/pipeline/model-stats?limit=200',
      )
      if (!res.success) throw new Error(res.error || '读取模型调用统计失败')
      setStats(res.data.stats)
      setUseModel(res.data.useModel)
    } catch (err) {
      setStatsError(toFriendlyOr(err, '读取模型调用统计失败'))
    } finally {
      setStatsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadStats()
  }, [loadStats, refreshKey])

  async function handleCompare() {
    const models = splitModels(modelInput)
    if (models.length === 0) {
      setCompareError('请先填写至少一个模型名')
      return
    }
    setComparing(true)
    setCompareError('')
    try {
      const res = await fetchApi<{ comparison: NewsSelectBenchModelComparison }>(
        '/api/admin/news/pipeline/select-bench/models',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ models, limit: 8 }),
        },
      )
      if (!res.success) throw new Error(res.error || '多模型对比失败')
      setComparison(res.data.comparison)
      void loadStats()
    } catch (err) {
      setCompareError(toFriendlyOr(err, '多模型对比失败'))
    } finally {
      setComparing(false)
    }
  }

  const visibleSteps = stats?.steps.filter((step) => step.total > 0 || step.currentModel) ?? []

  return (
    <>
      <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-body-sm font-semibold">
              <Cpu className="h-3.5 w-3.5" aria-hidden />
              模型调用观测
            </h3>
            <p className="text-caption text-muted-foreground">
              每一步当前模型、近期成功率、耗时与 token 用量
              {useModel ? '；模型通道已开启' : '；当前走规则回退'}
            </p>
          </div>
          <Button
            size="xs"
            variant="bare"
            type="button"
            onClick={() => void loadStats()}
            disabled={statsLoading}
            className="inline-flex items-center gap-1 rounded-md bg-background px-2.5 text-caption font-medium disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', statsLoading && 'animate-spin')} aria-hidden />
            刷新统计
          </Button>
        </div>
        {statsError ? (
          <p
            role="status"
            className="rounded-xl bg-amber-500/12 px-3 py-2 text-caption text-amber-800 dark:text-amber-300"
          >
            {statsError}
          </p>
        ) : statsLoading && !stats ? (
          <div
            className="h-20 animate-pulse rounded-xl bg-background/60"
            role="status"
            aria-label="正在加载模型调用统计"
          />
        ) : visibleSteps.length === 0 ? (
          <div className="space-y-2 rounded-xl bg-background/60 px-3 py-3">
            <p className="text-caption text-muted-foreground">
              暂无模型调用记录，也未配置步骤模型。配置模型并运行流水线后，这里会显示每一步的实时表现。
            </p>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'news.pipeline.no_model_steps' }} />
          </div>
        ) : (
          <div className="grid gap-2 lg:grid-cols-2">
            {visibleSteps.map((stat) => (
              <StepStatCard key={stat.step} stat={stat} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
        <div>
          <h3 className="flex items-center gap-1.5 text-body-sm font-semibold">
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden />
            多模型同批对比
          </h3>
          <p className="text-caption text-muted-foreground">
            同一批人工反馈样本最多送 4 个模型分别双评，按 F1、准确率排序，失败样本单独隔离。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={modelInput}
            onChange={(event) => setModelInput(event.target.value)}
            placeholder="输入模型名，用逗号或空格分隔，最多 4 个"
            aria-label="待对比的模型列表"
            className="h-8 min-w-0 flex-1 rounded-md border-0 bg-background px-2.5 text-caption shadow-none outline-none focus:ring-2 focus:ring-line-focus"
          />
          <Button
            size="sm"
            variant="bare"
            type="button"
            onClick={() => void handleCompare()}
            disabled={comparing}
            className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 text-caption font-medium text-background disabled:opacity-60"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            {comparing ? '正在对比…' : '开始对比'}
          </Button>
        </div>
        {compareError ? (
          <p
            role="status"
            className="rounded-xl bg-amber-500/12 px-3 py-2 text-caption text-amber-800 dark:text-amber-300"
          >
            {compareError}
          </p>
        ) : null}
        {comparison ? (
          <div className="space-y-2">
            <p className="text-caption text-muted-foreground">
              共 {comparison.sampleCount} 条样本（
              {comparison.sampleSource === 'human_feedback' ? '真实人工反馈' : '自定义样本'}）
            </p>
            <div className="grid grid-cols-2 gap-2 text-caption sm:grid-cols-4 lg:grid-cols-7">
              <span className="text-muted-foreground">排名 / 模型</span>
              <span className="text-muted-foreground">F1</span>
              <span className="text-muted-foreground">准确率</span>
              <span className="text-muted-foreground">查准率</span>
              <span className="text-muted-foreground">已评样本</span>
              <span className="text-muted-foreground">失败 / 调用</span>
              <span className="text-muted-foreground">耗时</span>
            </div>
            {comparison.entries.map((entry) => (
              <div
                key={entry.model}
                className="grid grid-cols-2 gap-2 rounded-xl bg-background/70 px-3 py-2 text-caption sm:grid-cols-4 lg:grid-cols-7"
              >
                <span className="truncate font-medium" data-tooltip={entry.model}>
                  #{entry.rank} {entry.model}
                </span>
                <span className="tabular-nums">{pct(entry.report.f1)}</span>
                <span className="tabular-nums">{pct(entry.report.accuracy)}</span>
                <span className="tabular-nums">{pct(entry.report.precision)}</span>
                <span className="tabular-nums">
                  {entry.evaluated}/{entry.attempted}
                </span>
                <span className="tabular-nums">
                  {entry.failed} / {entry.calls}
                </span>
                <span className="tabular-nums">{entry.durationMs} ms</span>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </>
  )
}
