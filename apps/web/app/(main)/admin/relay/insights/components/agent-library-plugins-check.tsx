// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Puzzle, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { libraryRequest, type LibraryStatus } from './agent-library-types'
import type { LibraryScanList, LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { ScanLegend, ScanTags } from './agent-library-scan-ui'

/** Library 的 plugins 目录安检卡片（2026-12-21，补齐 skillscan 插件目录 Web 入口）。 */
export function AgentLibraryPluginsCheck({ status }: { status: LibraryStatus }) {
  const t = useTranslations('admin.relayLibraryCheck') as unknown as TFn
  const [view, setView] = React.useState<LibraryScanReport | null>(null)
  const q = useQuery({
    queryKey: ['admin', 'relay', 'library', 'scan', 'plugins'],
    queryFn: () => libraryRequest<LibraryScanList>('/api/admin/relay/library/check/plugins'),
    enabled: status.skillCheckOff !== true,
    staleTime: 30000,
  })
  const items = q.data?.items ?? []
  const hasWarnings = items.some((r) => r.summary.warnings > 0)
  return (
    <section className="space-y-3" data-testid="agent-library-plugins-check">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-body font-medium">
            <Puzzle className="h-4 w-4" aria-hidden />
            {t('title')}
            <span className="text-label font-normal text-muted-foreground">
              {t('webOnly')}
            </span>
          </h3>
          <p className="text-label text-muted-foreground">
            {t('desc')}
          </p>
          <ScanLegend off={status.skillCheckOff === true} hasWarnings={hasWarnings} />
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => q.refetch()}
          disabled={status.skillCheckOff === true || q.isFetching}
        >
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {t('recheck')}
        </Button>
      </div>
      {status.skillCheckOff === true ? null : q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('checking')}
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? toUserFriendlyMessage(q.error) : t('checkFailed')}
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('emptyPlugins')}</p>
      ) : (
        <div className="space-y-2">
          {items.map((r) => (
            <div
              key={r.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-medium">{r.name}</span>
                  <ScanTags report={r} onOpen={setView} />
                </div>
                <p className="text-label text-muted-foreground">
                  {t('summary', { files: r.summary.files, warnings: r.summary.warnings, notes: r.summary.notes })}{r.missing ? t('missingSkillSuffix') : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      <AgentLibraryScanSheet report={view} onClose={() => setView(null)} />
    </section>
  )
}