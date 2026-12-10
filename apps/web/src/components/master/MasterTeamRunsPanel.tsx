// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 总管 · 团队运行面板(2026-12-07 立)。
// 总管在对话里派出去的并行/流水线/辩论/投票等团队任务，统一在这里看结果与失败原因。
// 数据源 = GET /api/subagents/all(全量派单,含终态,新→旧) + GET /api/subagents/stats。
// 这里只做读与回看，发起仍由总管在对话里调用 agent_ops 完成，避免两套派单入口。

'use client'

import { AlertCircle, RefreshCw, UsersRound } from 'lucide-react'

import { FILTERS, STATUS_DOT, STATUS_LABEL, formatTime } from './team-runs-meta'
import { TeamRunDetail } from './team-runs-detail'
import { useTeamRuns } from './team-runs-feed'
import { TapTarget } from '@ihui/ui-react'

export function MasterTeamRunsPanel() {
  const {
    actionError,
    busyId,
    confirmCancel,
    continueDispatch,
    dispatches,
    error,
    filter,
    filtered,
    loading,
    refresh,
    selected,
    setActionError,
    setConfirmCancel,
    setFilter,
    setSelected,
    stats,
    stopDispatch,
  } = useTeamRuns()

  if (selected) {
    return (
      <TeamRunDetail
        selected={selected}
        onBack={() => setSelected(null)}
        busyId={busyId}
        actionError={actionError}
        setActionError={setActionError}
        confirmCancel={confirmCancel}
        setConfirmCancel={setConfirmCancel}
        stopDispatch={stopDispatch}
        continueDispatch={continueDispatch}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2 text-size-strong font-medium text-master-ink">
          <UsersRound className="h-4 w-4 text-master-ink-muted" />
          团队运行
        </div>
        <div className="flex items-center gap-1 text-size-label text-master-ink-subtle">
          {stats && (
            <span>
              在跑 {stats.active} · 完成 {stats.completed} · 失败 {stats.failed}
            </span>
          )}
          <TapTarget
            type="button"
            onClick={() => void refresh()}
            aria-label="刷新团队运行"
            className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </TapTarget>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 px-4 pb-2 text-size-label">
        {FILTERS.map((item) => (
          <TapTarget
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            aria-pressed={filter === item.key}
            className={`rounded-md px-2.5 py-1 transition ${
              filter === item.key
                ? 'bg-master-ink font-medium text-master-ink-foreground'
                : 'text-master-ink-muted hover:bg-master-soft-2 hover:text-master-ink'
            }`}
          >
            {item.label}
          </TapTarget>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-md border border-master-soft-4 bg-master-soft-2 p-3 text-size-label text-master-red">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <button type="button" onClick={() => void refresh()} className="shrink-0 underline">
              重试
            </button>
          </div>
        )}

        {loading && dispatches.length === 0 && !error && (
          <p className="mt-8 text-center text-size-label text-master-ink-faint">正在读团队运行…</p>
        )}

        {!loading && filtered.length === 0 && !error && (
          <div className="mt-8 rounded-lg border border-dashed border-master-soft-4 px-4 py-8 text-center">
            <p className="text-size-label text-master-ink-muted">总管还没派过团队任务。</p>
            <p className="mt-1 text-size-label text-master-ink-faint">
              在对话里说“让三个智能体并行做这件事”，发起后就会出现在这里。
            </p>
          </div>
        )}

        <ul className="space-y-1">
          {filtered.map((dispatch) => (
            <li key={dispatch.id}>
              <TapTarget
                type="button"
                onClick={() => setSelected(dispatch)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition hover:bg-master-soft-2"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    STATUS_DOT[dispatch.status] ?? 'bg-master-ink-faint'
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-size-label leading-5 text-master-ink">
                    {dispatch.goal}
                  </span>
                  <span className="mt-0.5 block text-size-body-sm text-master-ink-subtle">
                    {STATUS_LABEL[dispatch.status] ?? dispatch.status}
                    {dispatch.agentRole ? ` · ${dispatch.agentRole}` : ''}
                    {dispatch.orchestration ? ` · ${dispatch.orchestration}` : ''}
                    {` · ${formatTime(dispatch.createdAt)}`}
                  </span>
                </span>
              </TapTarget>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
