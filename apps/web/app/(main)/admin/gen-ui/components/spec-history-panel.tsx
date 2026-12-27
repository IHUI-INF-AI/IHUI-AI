// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Loading, Button } from '@ihui/ui-react'
import { Upload } from 'lucide-react'
import { summarizeDiff, type SpecDiffSummary } from '@/gen-ui/spec/diff'
import type { PageSpecHistoryEntry, PageSpecHistoryState, PageSpecMeta } from '@/gen-ui/spec/store'
import { formatMetaTime, SPEC_SOURCE_KEYS } from '../gen-ui-shared'
import { Tooltip } from '@/components/feedback'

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
  const t = useTranslations('genUiPanels')
  const locale = useLocale()
  return (
    <div data-testid="gen-ui-history-panel" className="space-y-2 rounded-xl p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label font-medium">
          {history ? t('historyTitleCount', { count: history.entries.length }) : t('historyTitle')}
        </span>
        <span className="text-size-caption text-muted-foreground">{t('historyArchiveHint')}</span>
      </div>

      {published && (
        <div
          data-testid="gen-ui-current-meta"
          className="space-y-0.5 rounded-md bg-muted/40 px-2 py-1.5 text-size-caption"
        >
          {metaLoading ? (
            <div className="text-muted-foreground">{t('loadingCurrentSource')}</div>
          ) : meta ? (
            <>
              <div>
                {t('currentSource', {
                  source: t(SPEC_SOURCE_KEYS[meta.source]),
                  actor: meta.actor,
                  time: formatMetaTime(meta.at, locale),
                })}
              </div>
              {meta.model && <div>{t('modelPrefix', { model: meta.model })}</div>}
              {meta.instruction && (
                <Tooltip content={meta.instruction}>
                  <div className="truncate">
                    {t('instructionPrefix', { instruction: meta.instruction })}
                  </div>
                </Tooltip>
              )}
              {meta.note && <div>{t('notePrefix', { note: meta.note })}</div>}
            </>
          ) : (
            <div className="text-muted-foreground">{t('currentSourceUnrecorded')}</div>
          )}
        </div>
      )}

      {historyLoading ? (
        <div className="flex items-center text-size-caption text-muted-foreground">
          <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
          {t('loadingHistory')}
        </div>
      ) : history && history.entries.length > 0 ? (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
          {history.entries.map((entry) => {
            const title = entry.spec.title?.fallback || entry.spec.id
            return (
              <li
                key={entry.version}
                data-testid={`gen-ui-history-entry-${entry.version}`}
                className="space-y-1 rounded-md border border-line-container px-2 py-1.5"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-size-caption text-muted-foreground">
                    v{entry.version}
                  </span>
                  <span className="text-size-caption text-muted-foreground">
                    {entry.savedAt
                      ? new Date(entry.savedAt).toLocaleString(locale, { hour12: false })
                      : t('timeUnknown')}
                  </span>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {entry.action === 'rollback'
                      ? t('overwrittenByRollback')
                      : t('overwrittenByPublish')}
                  </span>
                  <Button
                    variant="outline"
                    type="button"
                    data-testid={`gen-ui-history-rollback-${entry.version}`}
                    onClick={() => onRequestRollback(entry)}
                    disabled={busy}
                    className="ml-auto rounded-md border border-line-container px-2 py-1 text-size-caption text-primary hover:bg-primary/5 disabled:opacity-50"
                  >
                    {t('rollback')}
                  </Button>
                </div>
                <Tooltip content={title}>
                  <div className="font-[weight:inherit] break-all text-label">{title}</div>
                </Tooltip>
                <div
                  data-testid={`gen-ui-history-meta-${entry.version}`}
                  className="space-y-0.5 text-size-caption text-muted-foreground"
                >
                  {entry.meta ? (
                    <>
                      <div>
                        {t('sourceLine', {
                          source: t(SPEC_SOURCE_KEYS[entry.meta.source]),
                          actor: entry.meta.actor,
                        })}
                        {entry.meta.model
                          ? ` · ${t('modelPrefix', { model: entry.meta.model })}`
                          : ''}
                      </div>
                      {entry.meta.instruction && (
                        <Tooltip content={entry.meta.instruction}>
                          <div className="truncate">
                            {t('instructionPrefix', { instruction: entry.meta.instruction })}
                          </div>
                        </Tooltip>
                      )}
                      {entry.meta.note && <div>{t('notePrefix', { note: entry.meta.note })}</div>}
                    </>
                  ) : (
                    <div>{t('sourceUnrecorded')}</div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-size-caption text-muted-foreground">
          {published ? t('noHistoryPublished') : t('noHistoryUnpublished')}
        </p>
      )}

      {historyError && (
        <p className="text-size-caption text-destructive">
          {t('historyLoadFailed', { error: historyError })}
        </p>
      )}
      {history && history.errors.length > 0 && (
        <p className="text-size-caption text-destructive">
          {history.errors.slice(0, 3).join('；')}
        </p>
      )}

      {pendingRollback && (
        <div
          data-testid="gen-ui-history-confirm-panel"
          className="space-y-2 rounded-md bg-amber-500/5 p-2"
        >
          <p className="text-size-caption">
            {t('confirmRollback', {
              version: pendingRollback.version,
              title: pendingRollback.spec.title?.fallback || pendingRollback.spec.id,
            })}
          </p>
          <div
            data-testid="gen-ui-history-confirm-meta"
            className="text-size-caption text-muted-foreground"
          >
            {pendingRollback.meta ? (
              <>
                {t('targetSource', {
                  source: t(SPEC_SOURCE_KEYS[pendingRollback.meta.source]),
                  actor: pendingRollback.meta.actor,
                  time: formatMetaTime(pendingRollback.meta.at, locale),
                })}
                {pendingRollback.meta.model
                  ? ` · ${t('modelPrefix', { model: pendingRollback.meta.model })}`
                  : ''}
                {pendingRollback.meta.instruction && (
                  <Tooltip content={pendingRollback.meta.instruction}>
                    <span className="block truncate">
                      {t('instructionPrefix', { instruction: pendingRollback.meta.instruction })}
                    </span>
                  </Tooltip>
                )}
              </>
            ) : (
              t('targetSourceUnrecorded')
            )}
          </div>
          <div
            data-testid="gen-ui-history-confirm-diff"
            className="space-y-1 rounded-md bg-background p-2 text-size-caption"
          >
            {liveLoading ? (
              <p className="flex items-center text-muted-foreground">
                <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
                {t('loadingCurrentLive')}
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
                  <p className="text-muted-foreground">{t('rollbackSameLive')}</p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">{t('rollbackNoLive')}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              data-testid="gen-ui-history-confirm"
              onClick={() => onRollback(pendingRollback)}
              disabled={rollbackPending || liveLoading || rollbackDiff?.status === 'same'}
            >
              {rollbackPending ? (
                <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
              ) : (
                <Upload className="mr-1 h-4 w-4" />
              )}
              {t('confirmRollbackButton')}
            </Button>
            <Button variant="ghost" onClick={() => onRequestRollback(null)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
