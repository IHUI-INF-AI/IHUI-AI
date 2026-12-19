// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Timer } from 'lucide-react'
import { TapTarget, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { Subagent } from '@/hooks/use-agent-progress'
import { BatchHeader, type BatchStatus } from './progress-sections/batch-header'
import { SubAgentTaskTree } from './progress-sections/sub-agent-task-tree'
import {
  FAILED_SUMMARY_MAX,
  type FailedAgentSummary,
} from './progress-sections/failed-agent-summary'
import {
  FAILURE_KIND_META,
  FAILURE_SOURCE_META,
  KNOWN_FAILURE_KINDS,
  KNOWN_FAILURE_SOURCES,
} from './progress-sections/failure-kind-meta'
import { formatDuration } from './progress-sections/foldable-section'
import { formatTokenCount } from '@ihui/shared/utils'
import { Tooltip } from '@/components/feedback'

export interface SubagentBatchStats {
  agentCount: number
  completedCount: number
  failedCount: number
  runningCount: number
  status: BatchStatus
  bottleneck: { handle: string; elapsedMs: number; spawnedAt: string } | null
  totalTokens: number
  avgDurationMs: number | null
  failureKindDist: Record<string, number>
  failureSourceDist: Record<string, number>
}

export interface AgentTaskSubagentBatchProps {
  t: (key: string, values?: Record<string, string | number>) => string
  stats: SubagentBatchStats
  batchCollapsed: boolean
  onBatchCollapsedChange: (next: boolean) => void
  bottleneckLiveMs: number | null
  failedSummaries: FailedAgentSummary[]
  sortedSubagents: Subagent[]
  onJumpFailedByKind: (kind: string) => void
  onJumpFailedBySource: (source: string) => void
}

/**
 * Phase 19 子代理批次区：批次头 + 瓶颈提示 + 跨代理聚合 + 失败模式/来源分布 +
 * 折叠态失败归因行 + 展开态子代理任务树。
 * 深化 G/I/J/K/Q/R/V/W/X/Y 的展示逻辑全在这里，父件只负责算统计与定位回调。
 */
export function AgentTaskSubagentBatch(props: AgentTaskSubagentBatchProps) {
  const {
    t,
    stats,
    batchCollapsed,
    onBatchCollapsedChange,
    bottleneckLiveMs,
    failedSummaries,
    sortedSubagents,
    onJumpFailedByKind,
    onJumpFailedBySource,
  } = props

  return (
    <>
      <BatchHeader
        batchIndex={1}
        title={t('subagentBatch')}
        agentCount={stats.agentCount}
        completedCount={stats.completedCount}
        failedCount={stats.failedCount}
        runningCount={stats.runningCount}
        status={stats.status}
        collapsed={batchCollapsed}
        onCollapsedChange={onBatchCollapsedChange}
        defaultCollapsed={true}
        className="mx-1.5 mt-1.5"
        data-testid="subagent-batch-header"
      />
      {/* 深化G:瓶颈提示 —— 运行中最久的子代理一眼可见,不重排列表只是加一行提示 */}
      {stats.bottleneck && stats.status === 'running' && (
        <div
          className="mx-1.5 mt-0.5 flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-0.5 text-size-badge text-amber-600/90"
          data-testid="subagent-batch-bottleneck"
        >
          <span className="inline-flex shrink-0 items-center gap-1">
            <Timer className="h-3 w-3" aria-hidden />
            {t('subagentUi.bottleneck')}
          </span>
          <span className="shrink-0 font-mono">{stats.bottleneck.handle}</span>
          <span className="shrink-0 text-muted-foreground/60">
            {t('subagentUi.elapsed')}{' '}
            {formatDuration(bottleneckLiveMs ?? stats.bottleneck.elapsedMs)}
          </span>
        </div>
      )}
      {/* 深化I:跨子代理聚合对比 —— 有 token 或有已完成 durationMs 时显示一行摘要 */}
      {(stats.totalTokens > 0 || stats.avgDurationMs !== null) && (
        <div
          className="mx-1.5 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md bg-muted/40 px-2 py-0.5 text-size-badge text-muted-foreground/70"
          data-testid="subagent-batch-aggregate"
        >
          {stats.totalTokens > 0 && (
            <span className="shrink-0 tabular-nums">
              {t('subagentUi.totalTokens')}
              <span className="font-medium">{formatTokenCount(stats.totalTokens)}</span>
            </span>
          )}
          {stats.avgDurationMs !== null && (
            <span className="shrink-0 tabular-nums">
              {t('subagentUi.avgDuration')}
              <span className="font-medium">{formatDuration(stats.avgDurationMs)}</span>
            </span>
          )}
        </div>
      )}
      {/* 深化J:失败模式分布 —— 不展开详情就能看到"失败集中在哪类",指导是等还是改。
          仅在有已知桶失败时显示;每桶计数只报≥1 的。
          深化V:hover 显示处置建议(advice)。
          深化W:可点击 —— 折叠态点徽章展开批次并滚动到首个该类失败子代理;
          已展开态点徽章仅滚动定位(避免重复点击无反馈)。 */}
      {Object.keys(stats.failureKindDist).length > 0 && (
        <div
          className="mx-1.5 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md bg-destructive/[0.06] px-2 py-0.5 text-size-badge text-destructive/80"
          data-testid="subagent-batch-failure-dist"
        >
          <span className="shrink-0">{t('subagentUi.failureMode')}</span>
          {Object.entries(stats.failureKindDist)
            .filter(([kind]) => KNOWN_FAILURE_KINDS.has(kind))
            .map(([kind, count]) => {
              const meta = FAILURE_KIND_META[kind]
              if (!meta) return null
              const label = t(meta.labelKey)
              const ariaLabel = t('subagentUi.failedBadgeAria', { label, count })
              return (
                <Tooltip
                  content={t('subagentUi.failedBadgeTitle', {
                    label,
                    count,
                    advice: t(meta.adviceKey),
                  })}
                >
                  <Button
                    variant="bare"
                    key={kind}
                    type="button"
                    className={cn(
                      'h-auto',
                      'shrink-0 cursor-pointer rounded-md bg-muted/60 px-1 py-0.5 tabular-nums transition-colors hover:bg-muted',
                      meta.tone,
                    )}
                    data-testid={`subagent-batch-failure-dist-${kind}`}
                    aria-label={ariaLabel}
                    onClick={() => onJumpFailedByKind(kind)}
                  >
                    {label} ×{count}
                  </Button>
                </Tooltip>
              )
            })}
        </div>
      )}
      {/* 深化K:失败来源分布 —— 与"失败模式"正交,回答"失败发生在哪一环"(上游/本地/网络/工具)。
          仅在有已知来源失败时显示;每桶计数只报≥1 的。
          深化V:hover 显示环节定义,用户不用猜"上游模型"具体指啥。
          深化X:四桶分 tone(amber/muted/sky/violet)提升信息密度。
          深化Y:可点击 —— 与深化W 对称,点徽章展开批次并滚动到首个该来源失败子代理。 */}
      {Object.keys(stats.failureSourceDist).length > 0 && (
        <div
          className="mx-1.5 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md bg-destructive/[0.06] px-2 py-0.5 text-size-badge text-destructive/80"
          data-testid="subagent-batch-failure-source-dist"
        >
          <span className="shrink-0">{t('subagentUi.failureSource')}</span>
          {Object.entries(stats.failureSourceDist)
            .filter(([source]) => KNOWN_FAILURE_SOURCES.has(source))
            .map(([source, count]) => {
              const sourceMeta = FAILURE_SOURCE_META[source]
              if (!sourceMeta) return null
              const label = t(sourceMeta.labelKey)
              return (
                <Tooltip content={t('subagentUi.sourceBadgeTitle', { label, count })}>
                  <Button
                    variant="bare"
                    key={source}
                    type="button"
                    className={cn(
                      'h-auto',
                      'shrink-0 cursor-pointer rounded-md border border-line-divider px-1 py-0.5 tabular-nums transition-colors hover:bg-muted',
                      sourceMeta.tone,
                    )}
                    data-testid={`subagent-batch-failure-source-dist-${source}`}
                    aria-label={t('subagentUi.failedBadgeAria', { label, count })}
                    onClick={() => onJumpFailedBySource(source)}
                  >
                    {label} ×{count}
                  </Button>
                </Tooltip>
              )
            })}
        </div>
      )}
      {/* 深化Q+R:失败子代理折叠态归因行 —— 不展开批次即知"谁挂了+为什么"。
          折叠/展开都可见(在 {!batchCollapsed} 外);每条 @handle + 归因标签 + 截断原因;
          超过 FAILED_SUMMARY_MAX 条折叠成"还有 X 个失败"。
          深化R:批次折叠态点失败行自动展开批次(免去找折叠按钮的摩擦);已展开态行不可点。 */}
      {failedSummaries.length > 0 && (
        <div
          className="mx-1.5 mt-0.5 space-y-0.5 text-size-badge text-destructive/80"
          data-testid="subagent-batch-failed-summary"
        >
          {failedSummaries.slice(0, FAILED_SUMMARY_MAX).map((f) => {
            const row = (
              <>
                <span className="shrink-0 font-mono">{f.handle}</span>
                {f.kindKey && (
                  <span className="shrink-0 rounded-md bg-muted/60 px-1 py-0.5 font-medium">
                    {t(f.kindKey)}
                  </span>
                )}
                {f.reason && <span className="break-all">{f.reason}</span>}
              </>
            )
            // 折叠态:整行可点,点击展开批次看该子代理详情
            if (batchCollapsed) {
              return (
                <TapTarget
                  key={f.id}
                  type="button"
                  onClick={() => onBatchCollapsedChange(false)}
                  className="flex w-full flex-wrap items-center gap-x-1.5 rounded-md px-0.5 py-0.5 text-left transition-colors hover:bg-destructive/10"
                  aria-label={t('subagentUi.viewFailedAria', { handle: f.handle })}
                  data-testid={`subagent-batch-failed-${f.id}`}
                >
                  {row}
                </TapTarget>
              )
            }
            // 已展开态:纯展示(详情就在下方,无需点)
            return (
              <div
                key={f.id}
                className="flex flex-wrap items-center gap-x-1.5"
                data-testid={`subagent-batch-failed-${f.id}`}
              >
                {row}
              </div>
            )
          })}
          {failedSummaries.length > FAILED_SUMMARY_MAX && (
            <div className="pl-1 text-muted-foreground/60">
              {t('subagentUi.moreFailed', {
                count: failedSummaries.length - FAILED_SUMMARY_MAX,
              })}
            </div>
          )}
        </div>
      )}
      {!batchCollapsed && (
        <div className="mx-1.5 mt-1 space-y-1" data-testid="subagent-batch-body">
          {sortedSubagents.map((sa: Subagent) => (
            <SubAgentTaskTree
              key={sa.id}
              subagent={sa}
              data-testid={`subagent-task-tree-${sa.id}`}
            />
          ))}
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
