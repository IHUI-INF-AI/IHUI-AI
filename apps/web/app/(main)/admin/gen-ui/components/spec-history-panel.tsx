// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { Loader2, Upload } from 'lucide-react'
import { summarizeDiff, type SpecDiffSummary } from '@/gen-ui/spec/diff'
import type {
  PageSpecHistoryEntry,
  PageSpecHistoryState,
  PageSpecMeta,
} from '@/gen-ui/spec/store'
import { formatMetaTime, SPEC_SOURCE_LABEL } from '../gen-ui-shared'

interface SpecHistoryPanelProps {
  history?: PageSpecHistoryState
  historyLoading: boolean
  historyError?: string
  meta?: PageSpecMeta | null
  metaLoading: boolean
  published: boolean
  busy: boolean
  pendingRollback: PageSpecHistoryEntry | null
  onRequestRollback: (entry: PageSpecHistoryEntry | null) => void
  rollbackDiff: SpecDiffSummary | null
  liveLoading: boolean
  rollbackPending: boolean
  onRollback: (entry: PageSpecHistoryEntry) => void
}

export function SpecHistoryPanel({
  history,
  historyLoading,
  historyError,
  meta,
  metaLoading,
  published,
  busy,
  pendingRollback,
  onRequestRollback,
  rollbackDiff,
  liveLoading,
  rollbackPending,
  onRollback,
}: SpecHistoryPanelProps) {
  return (
    <div
      data-testid="gen-ui-history-panel"
      className="space-y-2 rounded-lg border border-stroke-field p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label font-medium">
          版本历史{history ? `（${history.entries.length}）` : ''}
        </span>
        <span className="text-size-caption text-muted-foreground">
          发布/回滚覆盖生产前自动归档，最多保留 20 版
        </span>
      </div>

      {published && (
        <div
          data-testid="gen-ui-current-meta"
          className="space-y-0.5 rounded-md bg-muted/40 px-2 py-1.5 text-size-caption"
        >
          {metaLoading ? (
            <div className="text-muted-foreground">读取当前生产版来源…</div>
          ) : meta ? (
            <>
              <div>
                当前生产版来源：
                <span className="font-medium">{SPEC_SOURCE_LABEL[meta.source]}</span>
                {' · '}
                {meta.actor}
                {' · '}
                {formatMetaTime(meta.at)}
              </div>
              {meta.model && <div>模型：{meta.model}</div>}
              {meta.instruction && (
                <div className="truncate" title={meta.instruction}>
                  指令：{meta.instruction}
                </div>
              )}
              {meta.note && <div>备注：{meta.note}</div>}
            </>
          ) : (
            <div className="text-muted-foreground">
              当前生产版来源：未记录（旧版发布时还没有来源信息）
            </div>
          )}
        </div>
      )}

      {historyLoading ? (
        <div className="flex items-center text-size-caption text-muted-foreground">
          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
          读取历史…
        </div>
      ) : history && history.entries.length > 0 ? (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {history.entries.map((entry) => {
            const title = entry.spec.title?.fallback || entry.spec.id
            return (
              <li
                key={entry.version}
                data-testid={`gen-ui-history-entry-${entry.version}`}
                className="space-y-1 rounded-md border border-stroke-field px-2 py-1.5"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-size-caption text-muted-foreground">
                    v{entry.version}
                  </span>
                  <span className="text-size-caption text-muted-foreground">
                    {entry.savedAt
                      ? new Date(entry.savedAt).toLocaleString('zh-CN', { hour12: false })
                      : '时间未知'}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {entry.action === 'rollback' ? '被回滚覆盖' : '被发布覆盖'}
                  </span>
                  <Button
                    variant="outline"
                    type="button"
                    data-testid={`gen-ui-history-rollback-${entry.version}`}
                    onClick={() => onRequestRollback(entry)}
                    disabled={busy}
                    className="ml-auto rounded-md border border-stroke-field px-2 py-1 text-size-caption text-primary hover:bg-primary/5 disabled:opacity-50"
                  >
                    回滚
                  </Button>
                </div>
                <div className="font-[weight:inherit] break-all text-label" title={title}>
                  {title}
                </div>
                <div
                  data-testid={`gen-ui-history-meta-${entry.version}`}
                  className="space-y-0.5 text-size-caption text-muted-foreground"
                >
                  {entry.meta ? (
                    <>
                      <div>
                        来源：{SPEC_SOURCE_LABEL[entry.meta.source]} · {entry.meta.actor}
                        {entry.meta.model ? ` · 模型 ${entry.meta.model}` : ''}
                      </div>
                      {entry.meta.instruction && (
                        <div className="truncate" title={entry.meta.instruction}>
                          指令：{entry.meta.instruction}
                        </div>
                      )}
                      {entry.meta.note && <div>备注：{entry.meta.note}</div>}
                    </>
                  ) : (
                    <div>来源：未记录</div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-size-caption text-muted-foreground">
          {published
            ? '还没有历史版本；下次发布覆盖前会归档当前生产版。'
            : '尚未发布，没有历史版本。'}
        </p>
      )}

      {historyError && (
        <p className="text-size-caption text-destructive">历史读取失败：{historyError}</p>
      )}
      {history && history.errors.length > 0 && (
        <p className="text-size-caption text-destructive">
          {history.errors.slice(0, 3).join('；')}
        </p>
      )}

      {pendingRollback && (
        <div
          data-testid="gen-ui-history-confirm-panel"
          className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-2"
        >
          <p className="text-size-caption">
            确认回滚到 v{pendingRollback.version}「
            {pendingRollback.spec.title?.fallback || pendingRollback.spec.id}
            」？当前生产版会先写入历史，草稿会被这个版本覆盖。
          </p>
          <div
            data-testid="gen-ui-history-confirm-meta"
            className="text-size-caption text-muted-foreground"
          >
            {pendingRollback.meta ? (
              <>
                目标版本来源：{SPEC_SOURCE_LABEL[pendingRollback.meta.source]} ·{' '}
                {pendingRollback.meta.actor} · {formatMetaTime(pendingRollback.meta.at)}
                {pendingRollback.meta.model ? ` · 模型 ${pendingRollback.meta.model}` : ''}
                {pendingRollback.meta.instruction && (
                  <span className="block truncate" title={pendingRollback.meta.instruction}>
                    指令：{pendingRollback.meta.instruction}
                  </span>
                )}
              </>
            ) : (
              '目标版本来源：未记录'
            )}
          </div>
          <div
            data-testid="gen-ui-history-confirm-diff"
            className="space-y-1 rounded-md border border-stroke-field bg-background p-2 text-size-caption"
          >
            {liveLoading ? (
              <p className="flex items-center text-muted-foreground">
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                正在读取当前生产版…
              </p>
            ) : rollbackDiff ? (
              <>
                <p className="font-medium">{summarizeDiff(rollbackDiff)}</p>
                {rollbackDiff.status === 'changed' && (
                  <ul className="space-y-0.5 text-muted-foreground">
                    {rollbackDiff.changes.map((change, index) => (
                      <li key={index}>· {change}</li>
                    ))}
                  </ul>
                )}
                {rollbackDiff.status === 'same' && (
                  <p className="text-muted-foreground">
                    目标版本与当前生产版一致，回滚不会改变线上内容。
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">
                当前生产版尚未发布或读取失败；确认后会把目标版本直接发布为生产版。
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              data-testid="gen-ui-history-confirm"
              onClick={() => onRollback(pendingRollback)}
              disabled={rollbackPending || liveLoading || rollbackDiff?.status === 'same'}
            >
              {rollbackPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1 h-4 w-4" />
              )}
              确认回滚
            </Button>
            <Button variant="ghost" onClick={() => onRequestRollback(null)}>
              取消
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
