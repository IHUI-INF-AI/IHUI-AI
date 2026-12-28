// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { useTranslations } from 'next-intl'
import { Download, Heart, Trash2 } from 'lucide-react'
import { Button, ShareGlyph } from '@ihui/ui-react'
import type { LibraryMarketItem } from './agent-library-types'
import type { LibraryScanReport } from './agent-library-scan-types'
import { ScanTags } from './agent-library-scan-ui'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function AgentLibraryMarketCard({
  item,
  tab,
  scanReport,
  busy,
  onInstall,
  onShare,
  onLike,
  onDelete,
  onViewScan,
}: {
  item: LibraryMarketItem
  tab: 'market' | 'shared'
  scanReport?: LibraryScanReport
  busy: boolean
  onInstall: (item: LibraryMarketItem) => void
  onShare: (item: LibraryMarketItem) => void
  onLike: (id: string) => void
  onDelete: (id: string) => void
  onViewScan: (report: LibraryScanReport) => void
}) {
  const t = useTranslations('admin.agentLibraryMarketCard') as unknown as TFn
  return (
    <div className="space-y-1.5 rounded-lg bg-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-body font-medium">{item.name}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-label">{item.kind}</span>
        <ScanTags report={scanReport} onOpen={onViewScan} />
        <span className="text-label text-muted-foreground">
          {t('stats', { uses: item.uses ?? 0, likes: item.likes ?? 0 })}
        </span>
      </div>
      <p className="text-label text-muted-foreground">{item.description}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          onClick={() => onInstall(item)}
          disabled={busy}
          data-testid={`agent-library-install-${item.id}`}
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          {t('install')}
        </Button>
        {tab === 'market' ? (
          <Button size="sm" variant="ghost" onClick={() => onShare(item)} disabled={busy}>
            <ShareGlyph className="h-3.5 w-3.5" />
            {t('share')}
          </Button>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => onLike(item.id)} disabled={busy}>
              <Heart className="h-3.5 w-3.5" aria-hidden />
              {t('like')}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => onDelete(item.id)}
              disabled={busy}
              aria-label={t('deleteShare', { name: item.name })}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
