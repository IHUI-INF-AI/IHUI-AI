// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'
import { Download, Heart, Share2, Trash2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { LibraryMarketItem } from './agent-library-types'
import type { LibraryScanReport } from './agent-library-scan-types'
import { ScanTags } from './agent-library-scan-ui'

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
  return (
    <div className="space-y-1.5 rounded-lg bg-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-body font-medium">{item.name}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-label">{item.kind}</span>
        <ScanTags report={scanReport} onOpen={onViewScan} />
        <span className="text-label text-muted-foreground">
          用 {item.uses ?? 0} · 赞 {item.likes ?? 0}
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
          安装
        </Button>
        {tab === 'market' ? (
          <Button size="sm" variant="ghost" onClick={() => onShare(item)} disabled={busy}>
            <Share2 className="h-3.5 w-3.5" aria-hidden />
            分享到本地
          </Button>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => onLike(item.id)} disabled={busy}>
              <Heart className="h-3.5 w-3.5" aria-hidden />
              点赞
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onDelete(item.id)}
              disabled={busy}
              aria-label={`删除分享 ${item.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
