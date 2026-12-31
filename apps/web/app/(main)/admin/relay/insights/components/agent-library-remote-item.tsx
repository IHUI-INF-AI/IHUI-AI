// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { LibraryMarketItem } from './agent-library-types'
import type { LibraryScanReport } from './agent-library-scan-types'

const KIND_KEYS: Record<string, string> = {
  instructions: 'kindInstructions',
  mcp: 'kindMcp',
  skills: 'kindSkills',
  subagents: 'kindSubagents',
}

type TFn = (key: string, values?: Record<string, string | number>) => string

interface Props {
  item: LibraryMarketItem
  report?: LibraryScanReport
  scanError?: string
  busy: boolean
  onInstall: () => void
  onViewScan: () => void
}

/** 远程市场单条卡片（2026-12-21 第 173 批）。 */
export function AgentLibraryRemoteItem({
  item,
  report,
  scanError,
  busy,
  onInstall,
  onViewScan,
}: Props) {
  const t = useTranslations('admin.agentLibraryRemoteItem') as unknown as TFn
  const warnings = report?.summary.warnings ?? 0
  const kindKey = KIND_KEYS[item.kind]
  return (
    <div className="space-y-2 rounded-lg bg-muted-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body font-medium">{item.name}</span>
        <span className="rounded-md bg-background px-1.5 py-0.5 text-label text-muted-foreground">
          {kindKey ? t(kindKey) : item.kind}
        </span>
        {item.version ? (
          <span className="text-label text-muted-foreground">v{item.version}</span>
        ) : null}
        {warnings > 0 ? (
          <span className="flex items-center gap-1 text-label text-destructive">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
            {t('warnBadge', { count: warnings })}
          </span>
        ) : null}
      </div>
      <p className="text-label text-muted-foreground">{item.description || t('noDesc')}</p>
      <p className="text-label text-muted-foreground">
        {item.author || t('anonymous')}
        {item.id ? ` · ${item.id}` : ''}
      </p>
      {scanError ? <p className="text-label text-destructive">{t('scanFailed', { error: scanError })}</p> : null}
      <div className="flex flex-wrap gap-2">
        {report ? (
          <Button type="button" size="sm" variant="outline" onClick={onViewScan}>
            {t('viewScan')}
          </Button>
        ) : null}
        <Button type="button" size="sm" disabled={busy} onClick={onInstall}>
          {t('install')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠